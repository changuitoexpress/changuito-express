// Punto HTTP propio para que un pedido entre a la app: POST /api/whatsapp/pedido.
// Sirve para cualquier bot (el nuestro u otro) que ya tomó el pedido del
// cliente. Apagado salvo PEDIDOS_HTTP_ACTIVO=true.
//
// Seguridad:
// - Firma HMAC-SHA256 con PEDIDOS_HTTP_SECRETO (32 caracteres o más) sobre
//   "<X-Changuito-Tiempo>.<cuerpo exacto>", en X-Changuito-Firma: sha256=<hex>.
//   El tiempo (segundos Unix) vale 5 minutos, para que no se repita una
//   solicitud vieja.
// - Los precios nunca vienen en la solicitud: se calculan con el catálogo real,
//   con las mismas reglas del bot (negocios abiertos, precio confirmado, salsas).
// - "clave" identifica el pedido. Si llega dos veces, se crea una sola vez.
import { createHmac, timingSafeEqual } from "node:crypto";
import { errorReply, fail, normalizePhone, numeroDelCanal, parseJson, rawBody, sendJson } from "./config.js";
import { armarResumen, cargarCatalogo, formaPagoDe, MAX_NEGOCIOS, pedidosDesdeResumen } from "./bot.js";
import { db, rpc } from "./store.js";

const VENTANA_S = 300;

export function firmaPedido(secreto, tiempo, raw) {
  return "sha256=" + createHmac("sha256", secreto).update(String(tiempo) + ".").update(raw).digest("hex");
}

function verificarFirma(raw, headers, ahora = Date.now()) {
  const secreto = process.env.PEDIDOS_HTTP_SECRETO ?? "";
  if (secreto.length < 32) throw fail(503, "Falta PEDIDOS_HTTP_SECRETO (32 caracteres o más).");
  const tiempo = String(headers?.["x-changuito-tiempo"] ?? "");
  const firma = String(headers?.["x-changuito-firma"] ?? "");
  if (!/^\d{9,11}$/.test(tiempo) || Math.abs(ahora / 1000 - Number(tiempo)) > VENTANA_S) throw fail(401, "Hora de la solicitud no válida.");
  if (!/^sha256=[a-f0-9]{64}$/.test(firma)) throw fail(401, "Firma no válida.");
  const esperada = Buffer.from(firmaPedido(secreto, tiempo, raw));
  if (!timingSafeEqual(esperada, Buffer.from(firma))) throw fail(401, "Firma no válida.");
}

// Checks the body shape. Prices and names come from the catalog, never from here.
export function leerSolicitud(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw fail(400, "Cuerpo no válido.");
  const clave = String(body.clave ?? "");
  if (!/^[A-Za-z0-9:._-]{8,100}$/.test(clave)) throw fail(400, "Falta una clave única del pedido (8 a 100 letras, números, : . _ -).");
  const telefono = normalizePhone(body.telefono);
  const nombre = String(body.nombre ?? "").trim().slice(0, 160);
  const direccion = String(body.direccion ?? "").trim();
  if (direccion.length < 5 || direccion.length > 200) throw fail(400, "Falta la dirección de entrega.");
  const formaPago = formaPagoDe(String(body.forma_pago ?? ""));
  if (!formaPago) throw fail(400, "La forma de pago debe ser efectivo o transferencia.");
  if (!Array.isArray(body.productos) || body.productos.length < 1 || body.productos.length > 30) {
    throw fail(400, "El pedido necesita de 1 a 30 productos.");
  }
  const borrador = body.productos.map(p => {
    const cantidad = Number(p?.cantidad);
    if (!p || typeof p !== "object" || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) {
      throw fail(400, "Cada producto necesita id y una cantidad de 1 a 20.");
    }
    if (p.salsas !== undefined && (!Array.isArray(p.salsas) || p.salsas.length > 40 || !p.salsas.every(s => typeof s === "string"))) {
      throw fail(400, "Las salsas deben ser una lista de nombres.");
    }
    return { productId: String(p.id ?? ""), quantity: cantidad, ...(p.salsas ? { salsas: p.salsas } : {}) };
  });
  return { clave, telefono, nombre, direccion, formaPago, borrador };
}

// A repeated key returns what was stored, even if the catalog changed since.
async function yaRegistrado(clave, telefono, leer) {
  const links = await leer("whatsapp_pedidos?select=pedido_id,conversation:whatsapp_conversaciones(contact:whatsapp_contactos(phone))&origen_wamid=eq." + encodeURIComponent("http:" + clave) + "&limit=10");
  if (!links?.length) return null;
  const corto = x => String(x ?? "").replace(/^521?(?=\d{10}$)/, "");
  const guardado = links[0].conversation?.contact?.phone;
  if (!guardado || corto(guardado) !== corto(telefono)) throw fail(409, "Esa clave ya se usó para otro cliente.");
  const ids = links.map(l => l.pedido_id);
  const pedidos = await leer("pedidos?select=id,total_pagar,costo_envio&id=in.(" + ids.map(encodeURIComponent).join(",") + ")");
  const suma = (k) => Math.round((pedidos ?? []).reduce((a, p) => a + Number(p[k] ?? 0), 0) * 100) / 100;
  return { ok: true, repetido: true, pedidos: ids, total: suma("total_pagar"), envio: suma("costo_envio") };
}

export async function crearPedidoHttp(solicitud, deps = {}) {
  const previo = await yaRegistrado(solicitud.clave, solicitud.telefono, deps.db ?? db);
  if (previo) return previo;
  const catalog = await (deps.cargarCatalogo ?? cargarCatalogo)();
  const resumen = armarResumen(solicitud.borrador, catalog);
  if (resumen.faltantes.length) throw fail(409, "Hay productos que no existen, no tienen precio o su negocio está cerrado.");
  // armarResumen joins repeated products; compare units to catch anything dropped.
  const unidades = b => b.reduce((a, x) => a + x.quantity, 0);
  if (unidades(resumen.borrador) !== unidades(solicitud.borrador)) throw fail(409, "Revisa las cantidades del pedido.");
  if (resumen.faltanSalsas.length) throw fail(409, "Faltan o sobran salsas en: " + resumen.faltanSalsas.map(l => l.name).join(", ") + ".");
  if (resumen.grupos.length > MAX_NEGOCIOS) throw fail(409, "Un pedido puede juntar hasta " + MAX_NEGOCIOS + " negocios.");
  // Filed under the WhatsApp inbox when a channel is set; "http" otherwise.
  const numberId = numeroDelCanal() ?? "http";
  const result = await (deps.rpc ?? rpc)("whatsapp_pedido_http", {
    p_number: numberId, p_phone: solicitud.telefono, p_name: solicitud.nombre, p_clave: solicitud.clave,
    p_pedidos: pedidosDesdeResumen(resumen, { display_name: solicitud.nombre, phone: solicitud.telefono }),
    p_direccion: solicitud.direccion, p_forma_pago: solicitud.formaPago,
  });
  if (!result?.ok) throw fail(503, "No se pudo registrar el pedido.");
  return { ok: true, repetido: Boolean(result.existing), pedidos: result.pedidos, total: resumen.total, envio: resumen.envio };
}

export async function handlePedidoHttp(req, res) {
  try {
    if (req.method !== "POST") throw fail(405, "Método no permitido.");
    if (process.env.PEDIDOS_HTTP_ACTIVO !== "true") throw fail(503, "La entrada de pedidos por HTTP está apagada.");
    const raw = await rawBody(req, 64 * 1024);
    verificarFirma(raw, req.headers);
    const solicitud = leerSolicitud(parseJson(raw));
    sendJson(res, 200, await crearPedidoHttp(solicitud));
  } catch (error) {
    errorReply(res, error);
  }
}
