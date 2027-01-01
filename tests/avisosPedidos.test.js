import test from "node:test";
import assert from "node:assert/strict";
import { agregarAtendidos, pedidosPorAvisar, recienLlegados, textoAviso, VIGENCIA_MS } from "../src/avisosPedidos.js";

const AHORA = Date.parse("2027-01-01T20:00:00Z");
function pedido(id, extra) {
  return { id, negocio_nombre: "Tacos Inventados", total_pagar: 285, estatus: "pendiente", repartidor_id: null, created_at: new Date(AHORA - 60000).toISOString(), ...extra };
}

test("avisa de pedidos pendientes, sin repartidor, recientes y sin atender", function () {
  const lista = [
    pedido("nuevo"),
    pedido("visto"),
    pedido("tomado", { repartidor_id: "r1" }),
    pedido("en-camino", { estatus: "en_camino" }),
    pedido("viejo", { created_at: new Date(AHORA - VIGENCIA_MS - 1).toISOString() }),
    pedido("sin-fecha", { created_at: null }),
  ];
  assert.deepEqual(pedidosPorAvisar(lista, ["visto"], AHORA).map(function (p) { return p.id; }), ["nuevo"]);
  assert.deepEqual(pedidosPorAvisar(null, [], AHORA), []);
});

test("solo vuelve a sonar por los que acaban de llegar", function () {
  const lista = [pedido("a"), pedido("b")];
  assert.deepEqual(recienLlegados(lista, ["a"]).map(function (p) { return p.id; }), ["b"]);
  assert.deepEqual(recienLlegados(lista, ["a", "b"]), []);
});

test("recuerda lo atendido sin repetir ni crecer sin límite", function () {
  assert.deepEqual(agregarAtendidos(["a"], ["a", "b"]), ["a", "b"]);
  const muchos = agregarAtendidos(Array.from({ length: 200 }, function (_, i) { return "p" + i; }), ["ultimo"]);
  assert.equal(muchos.length, 200);
  assert.equal(muchos.at(-1), "ultimo");
});

test("el texto dice el negocio y el total, nunca datos del cliente", function () {
  assert.deepEqual(textoAviso([pedido("a", { direccion: "Calle 1", cliente_email: "x" })]), { titulo: "Pedido nuevo", nota: "Tacos Inventados · $285" });
  const varios = textoAviso([pedido("a"), pedido("b", { negocio_nombre: "Café" }), pedido("c", { negocio_nombre: "Pizza" })]);
  assert.deepEqual(varios, { titulo: "3 pedidos nuevos", nota: "Tacos Inventados, Café y 1 más" });
  assert.deepEqual(textoAviso([]), { titulo: "", nota: "" });
});
