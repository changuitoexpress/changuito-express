import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  armarPedidos, calcularEnvio, direccionParaMapa, guardarPedidos, intentoDe, VIGENCIA_INTENTO_MS, limpiarTelefono, mensajeWhatsApp,
  notaDetalle, productosDe, textoDireccion, totalDe, verTelefono,
} from "../src/pedidoCompleto.js";
import { getShippingCharge } from "../src/freeShippingProgress.ts";

const TACOS = "11111111-1111-4111-8111-111111111111";
const CAFE = "22222222-2222-4222-8222-222222222222";
const ZONA = { nombre: "Cluster 333", costo_envio: 65 };
const carrito = [
  { id: "a", nombre: "Orden de pastor", precio: 95.5, cantidad: 2, negocio: "Tacos Inventados", negocio_id: TACOS, tipo: "producto" },
  { id: "b", nombre: "Alitas x12", precio: 180, cantidad: 1, negocio: "Tacos Inventados", negocio_id: TACOS, tipo: "producto", salsas: ["Buffalo"] },
  { id: "c", nombre: "Comprar\n  leche y pan ", precio: 0, cantidad: 1, negocio: "Café Inventado", negocio_id: CAFE, tipo: "mandadito" },
];
function armar(extra) {
  return armarPedidos({ carrito, fraccionamiento: ZONA, salsas: function (i) { return (i.salsas ?? []).join(", "); }, ...extra });
}

test("separa un pedido por negocio y guarda cada producto", function () {
  const pedidos = armar();
  assert.equal(pedidos.length, 2);
  assert.deepEqual(pedidos[0].items, [
    { nombre: "Orden de pastor", cantidad: 2, importe: 191 },
    { nombre: "Alitas x12 (salsa: Buffalo)", cantidad: 1, importe: 180 },
  ]);
  assert.deepEqual(pedidos[1].items, [{ nombre: "Comprar / leche y pan", cantidad: 1, importe: 0 }]);
});

test("el envío va completo en el primer pedido y la suma es el total del cliente", function () {
  const pedidos = armar();
  assert.deepEqual(pedidos.map(function (p) { return [p.subtotal, p.costo_envio, p.total_pagar]; }), [[371, 80, 451], [0, 0, 0]]);
  assert.equal(totalDe(pedidos), 451);
  assert.equal(totalDe(armar({ envioGratis: true })), 386);
  assert.equal(totalDe(armar({ fraccionamiento: null })), 436);
});

test("calcula el envío igual que la caja", function () {
  for (const [tarifa, negocios, gratis] of [[50, 1, false], [65, 3, false], [65, 2, true], [0, 1, false], [80, 4, true]]) {
    assert.equal(calcularEnvio(tarifa, negocios, gratis), getShippingCharge(tarifa, (negocios - 1) * 15, gratis).total);
  }
  assert.equal(calcularEnvio(null, 1), 50);
  assert.equal(calcularEnvio(65, 3), 95);
  assert.equal(calcularEnvio(65, 2, true), 15);
  assert.equal(calcularEnvio(0, 1), 0);
});

test("un mandadito largo llega entero y con sus renglones separados", function () {
  const largo = Array.from({ length: 60 }, function (_, i) { return "artículo número " + (i + 1); }).join("\n");
  const [pedido] = armar({ carrito: [{ ...carrito[2], nombre: largo }] });
  assert.equal(pedido.items[0].nombre, largo.replaceAll("\n", " / "));
  const mensaje = mensajeWhatsApp({ pedidos: [pedido], telefono: "2221234567", direccion: "Calle 1", pago: "Efectivo" });
  assert.ok(mensaje.includes("artículo número 60"));
});

test("no acepta carritos vacíos ni de más de cuatro negocios", function () {
  assert.throws(function () { armar({ carrito: [] }); }, /vacío/);
  const muchos = [1, 2, 3, 4, 5].map(function (n) { return { ...carrito[0], negocio_id: "n" + n }; });
  assert.throws(function () { armar({ carrito: muchos }); }, /Máximo 4/);
});

test("el teléfono solo vale con sus diez dígitos", function () {
  assert.equal(limpiarTelefono("222 123 4567"), "2221234567");
  assert.equal(limpiarTelefono("+52 222 123 4567"), "2221234567");
  assert.equal(limpiarTelefono("521 222-123-4567"), "2221234567");
  for (const malo of ["", null, "222 123", "22212345678", "0000000000"]) assert.equal(limpiarTelefono(malo), "");
  assert.equal(verTelefono("2221234567"), "222 123 4567");
});

test("la dirección lleva fraccionamiento y el mapa no recibe las referencias", function () {
  const texto = textoDireccion({ calle: "Av. Sol", numero_casa: "12", referencias: "portón negro" }, "Cluster 333");
  assert.equal(texto, "Av. Sol 12, Cluster 333 · Ref: portón negro");
  assert.equal(direccionParaMapa(texto), "Av. Sol 12, Cluster 333");
  assert.equal(direccionParaMapa("Calle vieja 3"), "Calle vieja 3");
});

test("el mensaje de WhatsApp trae teléfono, fraccionamiento, productos y total", function () {
  const mensaje = mensajeWhatsApp({ pedidos: armar(), clienteNombre: "Ana Prueba", telefono: "2221234567", direccion: "Av. Sol 12, Cluster 333", fraccionamiento: "Cluster 333", instrucciones: "Tocar timbre", pago: "Efectivo" });
  for (const parte of ["222 123 4567", "Cluster 333", "Tocar timbre", "Orden de pastor x2 = $191.00", "salsa: Buffalo", "TOTAL A PAGAR: $451.00", "CAFÉ INVENTADO", "Efectivo"]) {
    assert.ok(mensaje.includes(parte), parte);
  }
});

function base(respuestas) {
  const llamadas = [];
  return {
    llamadas,
    rpc: async function (nombre, datos) { llamadas.push([nombre, datos]); return respuestas[nombre]; },
    from: function (tabla) { return { insert: async function (filas) { llamadas.push([tabla, filas]); return respuestas[tabla] ?? { error: null }; } }; },
  };
}
const datos = function (extra) {
  return { pedidos: armar(extra), clienteId: "cliente", clienteEmail: "", telefono: "2221234567", formaPago: "efectivo", direccion: "Av. Sol 12, Cluster 333", instrucciones: "Tocar timbre", fraccionamientoId: "zona", clave: "k1", direccionSinSql: "Av. Sol 12, Cluster 333 · Ref: portón negro", ...extra };
};
const AUSENTE = { data: null, error: { code: "PGRST202" } };
async function callado(f) {
  const antes = console.error;
  console.error = function () {};
  try { return await f(); } finally { console.error = antes; }
}

test("con la función nueva guarda todo en una sola llamada", async function () {
  const b = base({ crear_pedidos_app: { data: { ok: true, pedido_ids: ["p1", "p2"] }, error: null } });
  const r = await guardarPedidos(b, datos());
  assert.deepEqual(r, { completo: true, ids: ["p1", "p2"] });
  assert.equal(b.llamadas.length, 1);
  const enviado = b.llamadas[0][1];
  assert.equal(enviado.p_telefono, "2221234567");
  assert.equal(enviado.p_fraccionamiento_id, "zona");
  assert.equal(enviado.p_total, 451);
  assert.equal(enviado.p_clave, "k1");
  assert.equal(enviado.p_direccion, "Av. Sol 12, Cluster 333");
  assert.deepEqual(Object.keys(enviado.p_pedidos[0]), ["negocio_id", "items"]);
});

test("si la base rechaza el pedido, el cliente ve el motivo y no se guarda por otro lado", async function () {
  const b = base({ crear_pedidos_app: { data: { ok: false, error: "El total cambió." }, error: null } });
  await assert.rejects(guardarPedidos(b, datos()), function (e) { return /El total cambió/.test(e.message) && e.rechazado === true; });
  assert.equal(b.llamadas.length, 1);
  const c = base({ crear_pedidos_app: { data: null, error: { code: "57014", message: "timeout" } } });
  await callado(function () { return assert.rejects(guardarPedidos(c, datos()), function (e) { return /Revisa tu conexión/.test(e.message) && !e.rechazado; }); });
  assert.equal(c.llamadas.length, 1);
});

test("repetir la compra después de una falla usa la misma clave, y solo por un rato", function () {
  const uno = intentoDe("", "carrito A", true, 1000);
  assert.match(uno.clave, /^[0-9a-f-]{36}$/);
  const guardado = JSON.stringify(uno);
  // Al volver a la app la recompensa ya sale como usada: sigue siendo la misma compra.
  assert.deepEqual(intentoDe(guardado, "carrito A", false, 2000), uno);
  assert.notEqual(intentoDe(guardado, "carrito B", true, 2000).clave, uno.clave);
  const despues = intentoDe(guardado, "carrito A", false, 1000 + VIGENCIA_INTENTO_MS);
  assert.notEqual(despues.clave, uno.clave);
  assert.equal(despues.envioGratis, false);
  assert.ok(intentoDe("{dañado", "carrito A", false, 1).clave);
});

test("sin el SQL aplicado el pedido entra como antes, con subtotal y envío", async function () {
  const b = base({ crear_pedidos_app: AUSENTE });
  assert.deepEqual(await guardarPedidos(b, datos()), { completo: false, ids: [] });
  const filas = b.llamadas[1][1];
  assert.equal(filas.length, 2);
  // Solo columnas que hoy acepta la tabla: items_detalle todavía no se puede escribir desde la app.
  const permitidas = ["cliente_id", "negocio_id", "negocio_nombre", "subtotal", "costo_envio", "total_pagar", "estatus", "canal", "cliente_email", "forma_pago", "direccion"];
  assert.deepEqual(Object.keys(filas[0]).sort(), permitidas.sort());
  assert.equal(filas[0].total_pagar + filas[1].total_pagar, 451);
  assert.match(filas[0].direccion, /Ref: portón negro$/);
  assert.doesNotMatch(JSON.stringify(filas), /2221234567/);
});

test("sin el SQL aplicado el envío gratis sigue pasando por su función", async function () {
  const b = base({ crear_pedidos_app: AUSENTE, crear_pedidos_multinegocio: { data: { ok: true, pedido_ids: ["p1"] }, error: null } });
  await guardarPedidos(b, datos({ envioGratis: true }));
  assert.equal(b.llamadas[1][0], "crear_pedidos_multinegocio");
  assert.equal(b.llamadas[1][1].p_usar_envio_gratis, true);
  const c = base({ crear_pedidos_app: AUSENTE, crear_pedidos_multinegocio: { data: { ok: false, error: "Ya no está disponible." }, error: null } });
  await callado(function () { return assert.rejects(guardarPedidos(c, datos({ envioGratis: true })), function (e) { return /Ya no está disponible/.test(e.message) && e.rechazado === true; }); });
});

test("los paneles no repiten los productos y siguen mostrando pedidos viejos y del bot", function () {
  const [pedido] = armar();
  const detalle = "2 × Orden de pastor ($191)\n1 × Alitas x12 (salsa: Buffalo) ($180)\n1 × Pan · por cotizar ($0)\nEnvío: $80 (Cluster 333)\nCliente por la app: Ana Prueba";
  assert.equal(notaDetalle({ items_detalle: pedido.items, detalle }), "Envío: $80 (Cluster 333)\nCliente por la app: Ana Prueba");
  assert.equal(notaDetalle({ items_detalle: [], detalle: "2 × Algo ($50)" }), "2 × Algo ($50)");
  assert.equal(notaDetalle({ detalle: null }), "");
  assert.deepEqual(productosDe({ items_detalle: [{ nombre: "X" }] }), [{ nombre: "X", cantidad: 1, importe: null }]);
  assert.deepEqual(productosDe({}), []);
});

test("el SQL no abre permisos ni toca pedidos existentes", function () {
  const sql = readFileSync(new URL("../supabase_pedido_completo.sql", import.meta.url), "utf8");
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.pedido_contacto FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.crear_pedidos_app\([^)]*\) FROM PUBLIC, anon/);
  assert.doesNotMatch(sql, /DROP TABLE|DROP COLUMN|DELETE FROM|TRUNCATE|UPDATE public\.pedidos|GRANT (?:ALL|INSERT|UPDATE|DELETE)/i);
});
