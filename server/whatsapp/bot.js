// ChanguiBot por WhatsApp (número de prueba de Meta, app propia o coexistencia
// por 360dialog; la conexión se elige con WHATSAPP_CANAL en config.js).
// Arma el pedido con el catálogo real, pide dirección y forma de pago, y crea
// los pedidos (canal "whatsapp") únicamente después de un "sí" explícito.
// Cuando un repartidor toma el pedido, la base de datos le asigna la
// conversación (trigger whatsapp_pedido_tomado) y el bot deja de contestar.
import { createHash } from "node:crypto";
import { consultarChanguiBot, sanitizeCatalog } from "../geminiChat.js";
import { getOrderTrackingStage } from "../../src/orderTracking.js";
import { fail, uuid } from "./config.js";
import { db, rpc } from "./store.js";
import { sendToMeta, verifyTestSender } from "./meta.js";
import { esProductoOculto, negocioAbierto, resumenSalsas, salsasPorUnidad, SALSAS_WINGS_ARMY, tienePrecioConfirmado } from "./reglasCatalogo.js";

export const COSTO_ENVIO_BASE = 50;
export const COSTO_NEGOCIO_EXTRA = 15;
export const MAX_NEGOCIOS = 4;
const HUMANO_PAUSA_MS = 12 * 60 * 60 * 1000;
const HUMANO_RECIENTE_MS = 2 * 60 * 60 * 1000;
const ETAPAS = ["armando", "salsas", "direccion", "pago", "confirmar", "en_curso", "humano"];
const MAX_CATALOGO = 2000;

export function botEnabled() {
  return process.env.WHATSAPP_BOT_ENABLED === "true";
}

// Deterministic UUID (version 8) so retries of the same webhook event or the
// same status change reuse one outbound message instead of sending twice.
export function nonceFrom(seed) {
  const h = createHash("sha256").update(String(seed)).digest("hex");
  const variant = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-8" + h.slice(13, 16) + "-" + variant + h.slice(17, 20) + "-" + h.slice(20, 32);
}

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function esConfirmacion(texto) {
  if (/^\s*(?:👍|✅|👌)+\s*$/u.test(String(texto ?? ""))) return true;
  return /^(si|sip|simon|ok|okay|dale|confirmo|confirmar|confirmado|va|vale|correcto|asi es|si confirmo|si por favor|si gracias|listo)$/
    .test(normalizar(texto));
}
export function esCancelacion(texto) {
  return /^(cancelar|cancela|cancelalo|ya no|no gracias|olvidalo|mejor no)$/.test(normalizar(texto));
}
export function pideHumano(texto) {
  return /\b(humano|una persona|asesor|asesora|encargado|encargada|hablar con alguien)\b/.test(normalizar(texto));
}
export function formaPagoDe(texto) {
  const n = normalizar(texto);
  if (/\befectivo\b|\bcash\b/.test(n)) return "efectivo";
  if (/\btransfer/.test(n)) return "transferencia";
  return null;
}

function dinero(n) {
  const v = Math.round(Number(n) * 100) / 100;
  return "$" + (Number.isInteger(v) ? String(v) : v.toFixed(2));
}

// Same rules as the app: only open businesses, confirmed prices (> 0) and
// products that are not hidden. Ordered and paged past the in-app 600 limit.
export async function cargarCatalogo(ahora = new Date()) {
  const [products, merchants] = await Promise.all([
    db("products?select=id,merchant_id,name,price&is_available=eq.true&order=id.asc&limit=" + MAX_CATALOGO),
    db("merchants?select=*&limit=500"),
  ]);
  const abiertos = new Map((merchants ?? []).filter(m => negocioAbierto(m, ahora)).map(m => [String(m.id), m.name]));
  return sanitizeCatalog((products ?? [])
    .filter(p => abiertos.has(String(p.merchant_id)) && tienePrecioConfirmado(p.price) && !esProductoOculto(p.id))
    .map(p => ({
      id: String(p.id),
      merchantId: String(p.merchant_id),
      name: p.name,
      price: Number(p.price),
      merchantName: abiertos.get(String(p.merchant_id)) || "Negocio local",
    })), MAX_CATALOGO);
}

function salsasValidas(productId, quantity, salsas) {
  const porUnidad = salsasPorUnidad(productId);
  if (!porUnidad) return undefined;
  if (!Array.isArray(salsas) || salsas.length !== porUnidad * quantity) return null;
  return salsas.every(s => SALSAS_WINGS_ARMY.includes(s)) ? salsas : null;
}
function nombreConSalsas(linea) {
  return linea.salsas ? linea.name + " (" + resumenSalsas(linea.salsas) + ")" : linea.name;
}
// Reads sauce names in order, e.g. "2 buffalo y una de mango".
export function leerSalsas(texto) {
  const n = normalizar(texto);
  const claves = [["buffalo", "Buffalo"], ["bufalo", "Buffalo"], ["bbq", "BBQ Clásica"], ["barbecue", "BBQ Clásica"], ["mango", "Mango Habanero"]];
  const numeros = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
  const palabras = n.split(" ");
  const salsas = [];
  palabras.forEach((p, i) => {
    const clave = claves.find(([k]) => p === k || p.startsWith(k));
    if (!clave) return;
    let cuantas = 1;
    for (const previa of [palabras[i - 1], palabras[i - 2]]) {
      if (!previa) continue;
      if (/^\d{1,2}$/.test(previa)) { cuantas = Number(previa); break; }
      if (numeros[previa]) { cuantas = numeros[previa]; break; }
      if (previa !== "de" && previa !== "salsa" && previa !== "salsas") break;
    }
    for (let k = 0; k < Math.min(cuantas, 40); k++) salsas.push(clave[1]);
  });
  return salsas;
}

// Prices always come from the current catalog, never from the model.
export function armarResumen(borrador, catalog) {
  const byId = new Map(catalog.map(p => [p.id, p]));
  const grupos = new Map();
  const faltantes = [];
  for (const item of borrador ?? []) {
    const product = byId.get(String(item.productId));
    if (!product) { faltantes.push(item); continue; }
    const quantity = Math.min(20, Math.max(1, Number(item.quantity) || 1));
    if (!grupos.has(product.merchantId)) {
      grupos.set(product.merchantId, { merchantId: product.merchantId, merchantName: product.merchantName, lineas: [], subtotal: 0 });
    }
    const g = grupos.get(product.merchantId);
    const subtotal = Math.round(product.price * quantity * 100) / 100;
    const salsas = salsasValidas(product.id, quantity, item.salsas);
    g.lineas.push({ productId: product.id, name: product.name, quantity, price: product.price, subtotal, salsas: salsas || undefined, faltanSalsas: salsas === null });
    g.subtotal = Math.round((g.subtotal + subtotal) * 100) / 100;
  }
  const lista = Array.from(grupos.values());
  const subtotal = lista.reduce((a, g) => a + g.subtotal, 0);
  const envio = lista.length ? COSTO_ENVIO_BASE + Math.max(0, lista.length - 1) * COSTO_NEGOCIO_EXTRA : 0;
  return {
    grupos: lista, faltantes,
    subtotal: Math.round(subtotal * 100) / 100,
    envio,
    total: Math.round((subtotal + envio) * 100) / 100,
    borrador: lista.flatMap(g => g.lineas.map(l => ({ productId: l.productId, quantity: l.quantity, ...(l.salsas ? { salsas: l.salsas } : {}) }))),
    faltanSalsas: lista.flatMap(g => g.lineas.filter(l => l.faltanSalsas)),
  };
}

export function textoResumen(resumen) {
  const partes = [];
  for (const g of resumen.grupos) {
    partes.push("*" + g.merchantName + "*");
    for (const l of g.lineas) partes.push("• " + l.quantity + " × " + nombreConSalsas(l) + " — " + dinero(l.subtotal));
  }
  partes.push("");
  partes.push("Productos: " + dinero(resumen.subtotal));
  partes.push("Envío estimado: " + dinero(resumen.envio));
  partes.push("*Total estimado: " + dinero(resumen.total) + "*");
  return partes.join("\n");
}

function detallePedido(grupo, envio, conversation) {
  const lineas = grupo.lineas.map(l => l.quantity + " × " + nombreConSalsas(l) + " (" + dinero(l.subtotal) + ")");
  if (envio > 0) lineas.push("Envío estimado: " + dinero(envio) + " (confírmalo según el fraccionamiento)");
  const nombre = conversation.contact?.display_name ? conversation.contact.display_name + " · " : "";
  lineas.push("Cliente por WhatsApp: " + nombre + "+" + conversation.contact?.phone);
  return lineas.join("\n");
}

// One row per business for whatsapp_crear_pedidos. The delivery fee goes on the
// first business. Same detalle and items_detalle format the board reads.
export function pedidosDesdeResumen(resumen, contacto) {
  const conversation = { contact: contacto };
  return resumen.grupos.map((g, i) => ({
    negocio_id: g.merchantId,
    negocio_nombre: g.merchantName,
    subtotal: g.subtotal,
    costo_envio: i === 0 ? resumen.envio : 0,
    total_pagar: Math.round((g.subtotal + (i === 0 ? resumen.envio : 0)) * 100) / 100,
    detalle: detallePedido(g, i === 0 ? resumen.envio : 0, conversation),
    // Same shape the app checkout stores, so God Mode and the business panel list the products.
    items_detalle: g.lineas.map(l => ({ nombre: nombreConSalsas(l), cantidad: l.quantity, importe: l.subtotal })),
  }));
}

const ESTADO_INICIAL = { etapa: "armando", borrador: [], historial: [], direccion: null, forma_pago: null, updated_at: null };

async function leerEstado(conversationId) {
  const rows = await db("whatsapp_bot_estado?conversation_id=eq." + conversationId + "&limit=1");
  const row = rows?.[0];
  if (!row || !ETAPAS.includes(row.etapa)) return { ...ESTADO_INICIAL };
  return {
    etapa: row.etapa,
    borrador: Array.isArray(row.borrador) ? row.borrador : [],
    historial: Array.isArray(row.historial) ? row.historial : [],
    direccion: row.direccion ?? null,
    forma_pago: row.forma_pago ?? null,
    updated_at: row.updated_at ?? null,
  };
}
async function guardarEstado(conversationId, estado) {
  await db("whatsapp_bot_estado?on_conflict=conversation_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      conversation_id: conversationId,
      etapa: estado.etapa,
      borrador: estado.borrador,
      historial: estado.historial.slice(-8),
      direccion: estado.direccion,
      forma_pago: estado.forma_pago,
      updated_at: new Date().toISOString(),
    }),
  });
}
async function leerConversacion(id) {
  uuid(id);
  const rows = await db("whatsapp_conversaciones?select=id,assigned_to,status,phone_number_id,contact:whatsapp_contactos(phone,display_name)&id=eq." + id + "&limit=1");
  if (!rows?.[0]) throw fail(503, "Conversación pendiente de guardar.");
  return rows[0];
}
async function pedidosLigados(conversationId) {
  const rows = await db("whatsapp_pedidos?select=pedido_id,pedido:pedidos(id,estatus,negocio_nombre,repartidor_id)&conversation_id=eq." + conversationId + "&order=created_at.desc&limit=20");
  return (rows ?? []).map(r => r.pedido).filter(Boolean);
}

// Reserves a bot message (idempotent by nonce), sends it through Meta and
// records the result. Returns false when the same nonce was already used.
export async function enviarComoBot(config, conversation, nonce, text) {
  await verifyTestSender(config);
  const reserved = await rpc("whatsapp_bot_reserve_send", { p_id: conversation.id, p_nonce: nonce, p_text: text });
  if (reserved.existing) return false;
  const message = reserved.message;
  let posting = false, wamid = null;
  try {
    posting = true;
    wamid = await sendToMeta(config, conversation.contact.phone, text, null);
    await rpc("whatsapp_finish_send", { p_message: message.id, p_status: "sent", p_wamid: wamid, p_error: null, p_image: null });
    return true;
  } catch (error) {
    const uncertain = posting && !error.providerRejected;
    await rpc("whatsapp_finish_send", {
      p_message: message.id, p_status: uncertain ? "unknown" : "failed", p_wamid: wamid,
      p_error: uncertain ? "Envío del bot sin confirmación. No se reenvía automáticamente." : (error.status ? error.message : "No se pudo enviar."),
      p_image: null,
    }).catch(() => {});
    throw error;
  }
}

function mensajeEstatus(pedido) {
  const etapa = getOrderTrackingStage(pedido.estatus);
  const negocio = pedido.negocio_nombre ? " de " + pedido.negocio_nombre : "";
  if (etapa < 0) return "Tu pedido" + negocio + " se canceló. Si tienes dudas, escríbenos por aquí.";
  if (etapa === 0) return "Tu pedido" + negocio + " está recibido. En cuanto un repartidor lo tome, te escribe por aquí.";
  if (etapa === 1) return "Tu pedido" + negocio + " ya se está preparando.";
  if (etapa === 2) return "🛵 Tu pedido" + negocio + " ya va en camino. Tu repartidor te escribe por aquí si necesita algo.";
  return "✅ Tu pedido" + negocio + " fue entregado. ¡Gracias por pedir con Changuito Express!";
}

function preguntaSalsas(linea) {
  const n = salsasPorUnidad(linea.productId) * linea.quantity;
  return "Para " + linea.quantity + " × " + linea.name + " elige " + (n === 1 ? "tu salsa" : n + " salsas") + ": " +
    SALSAS_WINGS_ARMY.join(", ") + ". Por ejemplo: \"" + (n === 1 ? "Buffalo" : "1 Buffalo y " + (n - 1) + " Mango") + "\".";
}
// After the proposal is accepted: pick any required sauces, then address.
function siguienteTrasSalsas(guardar, resumen) {
  const linea = resumen.faltanSalsas[0];
  if (linea) return { text: preguntaSalsas(linea), estado: { ...guardar, etapa: "salsas", borrador: resumen.borrador } };
  return {
    text: "Perfecto. ¿A qué dirección te lo llevamos? Escribe calle, número y fraccionamiento.",
    estado: { ...guardar, etapa: "direccion", borrador: resumen.borrador },
  };
}

const NOTA_CANAL = "El cliente escribe por WhatsApp. Debajo de tu respuesta se agrega automáticamente el resumen con precios reales; no lo repitas. Cuando la propuesta esté lista, el sistema le pide responder SÍ.";

// Decides the reply for one inbound text. Pure with respect to Meta: it reads
// and writes Supabase, and returns { text, estado, crear } for the caller.
async function decidir({ text, wamid, conversation, estado, consultar }) {
  let { etapa } = estado;
  const guardar = { ...estado };
  if (etapa === "humano") {
    const pausa = estado.updated_at ? Date.now() - Date.parse(estado.updated_at) : Infinity;
    if (pausa < HUMANO_PAUSA_MS) return null;
    Object.assign(guardar, ESTADO_INICIAL); etapa = "armando";
  }
  if (conversation.assigned_to) return null; // Alguien del equipo tomó la conversación.
  if (pideHumano(text)) {
    return { text: "Claro, te comunico con alguien del equipo. En un momento te escriben por aquí.", estado: { ...guardar, etapa: "humano" } };
  }
  if (etapa === "en_curso") {
    const pedidos = await pedidosLigados(conversation.id);
    const activos = pedidos.filter(p => { const s = getOrderTrackingStage(p.estatus); return s >= 0 && s < 3; });
    if (activos.length) {
      return { text: activos.map(mensajeEstatus).join("\n"), estado: guardar };
    }
    Object.assign(guardar, ESTADO_INICIAL); etapa = "armando";
  }
  if (esCancelacion(text) && (etapa !== "armando" || guardar.borrador.length)) {
    return { text: "Listo, cancelé la propuesta. Cuando quieras pedir algo, escríbeme.", estado: { ...ESTADO_INICIAL } };
  }

  if (etapa === "salsas") {
    const catalog = await cargarCatalogo();
    const resumen = armarResumen(guardar.borrador, catalog);
    const linea = resumen.faltanSalsas[0];
    if (!linea) return siguienteTrasSalsas(guardar, resumen);
    const necesarias = salsasPorUnidad(linea.productId) * linea.quantity;
    const elegidas = leerSalsas(text);
    if (elegidas.length !== necesarias) return { text: preguntaSalsas(linea), estado: { ...guardar, borrador: resumen.borrador } };
    const borrador = resumen.borrador.map(i => i.productId === linea.productId ? { ...i, salsas: elegidas } : i);
    return siguienteTrasSalsas({ ...guardar, borrador }, armarResumen(borrador, catalog));
  }
  if (etapa === "direccion") {
    const direccion = String(text).trim();
    if (direccion.length < 6 || direccion.length > 200) {
      return { text: "¿Me compartes la dirección de entrega? Calle, número y fraccionamiento, por favor.", estado: guardar };
    }
    return { text: "Gracias. ¿Cómo vas a pagar: *efectivo* o *transferencia*?", estado: { ...guardar, etapa: "pago", direccion } };
  }
  if (etapa === "pago") {
    const forma = formaPagoDe(text);
    if (!forma) return { text: "¿Pagas en *efectivo* o con *transferencia*?", estado: guardar };
    const catalog = await cargarCatalogo();
    const resumen = armarResumen(guardar.borrador, catalog);
    if (!resumen.grupos.length) {
      return { text: "Los productos de tu propuesta ya no están disponibles. ¿Qué te gustaría pedir?", estado: { ...ESTADO_INICIAL } };
    }
    return {
      text: textoResumen(resumen) + "\n\nEntrega: " + guardar.direccion + "\nPago: " + forma +
        "\n\n¿Confirmo tu pedido? Responde *SÍ* para enviarlo.",
      estado: { ...guardar, etapa: "confirmar", forma_pago: forma, borrador: resumen.borrador },
    };
  }
  if (etapa === "confirmar" && esConfirmacion(text)) {
    const catalog = await cargarCatalogo();
    const resumen = armarResumen(guardar.borrador, catalog);
    const antes = JSON.stringify(guardar.borrador);
    if (!resumen.grupos.length) {
      return { text: "Los productos de tu propuesta ya no están disponibles. ¿Qué te gustaría pedir?", estado: { ...ESTADO_INICIAL } };
    }
    if (resumen.faltantes.length || JSON.stringify(resumen.borrador) !== antes) {
      return {
        text: "Algo cambió desde tu propuesta (un negocio cerró o un producto ya no está disponible). La actualicé:\n\n" + textoResumen(resumen) + "\n\n¿La confirmo así? Responde *SÍ*.",
        estado: { ...guardar, borrador: resumen.borrador },
      };
    }
    if (resumen.faltanSalsas.length) return siguienteTrasSalsas(guardar, resumen);
    if (resumen.grupos.length > MAX_NEGOCIOS) {
      return { text: "Puedo juntar hasta " + MAX_NEGOCIOS + " negocios en un pedido. ¿Quitamos alguno?", estado: { ...guardar, etapa: "armando" } };
    }
    const pedidos = pedidosDesdeResumen(resumen, conversation.contact);
    return {
      crear: { p_conversation: conversation.id, p_wamid: wamid, p_pedidos: pedidos, p_direccion: guardar.direccion, p_forma_pago: guardar.forma_pago },
      text: "¡Listo! Tu pedido quedó registrado por " + dinero(resumen.total) + " (envío estimado incluido). " +
        "Te aviso por aquí cuando un repartidor lo tome.",
      estado: { ...ESTADO_INICIAL, etapa: "en_curso" },
    };
  }
  if (etapa === "armando" && esConfirmacion(text) && guardar.borrador.length) {
    const catalog = await cargarCatalogo();
    const resumen = armarResumen(guardar.borrador, catalog);
    if (resumen.grupos.length) return siguienteTrasSalsas(guardar, resumen);
  }

  // Cualquier otro mensaje: ChanguiBot ajusta la propuesta con el catálogo real.
  const catalog = await cargarCatalogo();
  if (!catalog.length) {
    return { text: "Ahorita no pude revisar el catálogo. ¿Me escribes de nuevo en un momento?", estado: guardar };
  }
  const outcome = await consultar({
    apiKey: process.env.GEMINI_API_KEY, message: String(text).slice(0, 900), catalog,
    history: guardar.historial.slice(-8), draft: guardar.borrador, channelNote: NOTA_CANAL, timeoutMs: 20_000,
  });
  if (!outcome.ok) {
    return { text: "Ahorita no pude revisar tu pedido. ¿Me lo escribes de nuevo en un momento?", estado: guardar };
  }
  const borrador = outcome.result.items.map(i => ({ productId: i.id, quantity: i.quantity }));
  const resumen = armarResumen(borrador, catalog);
  const respuesta = outcome.result.reply;
  if (!resumen.grupos.length) {
    return { text: respuesta, estado: { ...guardar, etapa: "armando", borrador: [] } };
  }
  return {
    text: respuesta + "\n\n" + textoResumen(resumen) + "\n\nSi está bien, responde *SÍ*. Si quieres cambiar algo, dime.",
    estado: { ...guardar, etapa: "armando", borrador: resumen.borrador },
  };
}

// Someone from the team wrote in the CRM in the last 2 hours, or the owner wrote
// from the phone (coexistence echo) in the last 12 hours.
export async function personaContestoHace(conversationId, ahora = Date.now()) {
  const hace = ms => encodeURIComponent(new Date(ahora - ms).toISOString());
  const crm = await db("whatsapp_mensajes?select=id&conversation_id=eq." + conversationId +
    "&direction=eq.out&actor_id=not.is.null&created_at=gt." + hace(HUMANO_RECIENTE_MS) + "&limit=1");
  if (crm?.length) return true;
  try {
    const celular = await db("whatsapp_mensajes?select=id&conversation_id=eq." + conversationId +
      "&direction=eq.out&origen=eq.celular&created_at=gt." + hace(HUMANO_PAUSA_MS) + "&limit=1");
    return Boolean(celular?.length);
  } catch {
    // The origen column arrives with the January SQL; without it there are no echoes.
    return false;
  }
}

export async function responderConBot(config, inbound, deps = {}) {
  if (!botEnabled() || inbound?.direction !== "in" || inbound?.kind !== "text") return { skipped: "not_applicable" };
  const text = String(inbound.body ?? "").trim();
  if (!text || !inbound.wa_message_id) return { skipped: "empty" };
  const nonce = nonceFrom("bot:" + inbound.wa_message_id);
  const already = await db("whatsapp_mensajes?select=id,status,body&client_nonce=eq." + nonce + "&limit=1");
  if (already?.length && already[0].status !== "failed") return { skipped: "answered" };
  const conversation = await leerConversacion(inbound.conversation_id);
  if (conversation.phone_number_id !== config.numberId) throw fail(403, "La conversación pertenece a otro canal.");
  if (!config.allowed.has(conversation.contact?.phone)) return { skipped: "not_allowed" };
  // Meta rejected the earlier reply (for example after the order was created):
  // send the same text again instead of deciding anew. "unknown" is never resent.
  if (already?.length) return { sent: await enviarComoBot(config, conversation, nonce, already[0].body), resent: true };
  // If someone from the team wrote in this chat recently (in the CRM or from
  // the WhatsApp Business app on the phone), let them handle it.
  if (await personaContestoHace(conversation.id)) return { skipped: "human" };
  const estado = await leerEstado(conversation.id);
  const decision = await decidir({
    text, wamid: inbound.wa_message_id, conversation, estado,
    consultar: deps.consultar ?? consultarChanguiBot,
  });
  if (!decision) return { skipped: "human" };
  if (decision.crear) {
    const created = await rpc("whatsapp_crear_pedidos", decision.crear);
    if (!created?.ok) throw fail(503, "No se pudo registrar el pedido de WhatsApp.");
  }
  const historial = [...estado.historial, { role: "user", text: text.slice(0, 700) }, { role: "bot", text: decision.text.slice(0, 700) }];
  await guardarEstado(conversation.id, { ...decision.estado, historial: decision.estado.etapa === "armando" || decision.estado.etapa === "salsas" || decision.estado.etapa === "direccion" || decision.estado.etapa === "pago" || decision.estado.etapa === "confirmar" ? historial : [] });
  const sent = await enviarComoBot(config, conversation, nonce, decision.text.slice(0, 4096));
  return { sent, etapa: decision.estado.etapa, created: Boolean(decision.crear) };
}

// Sends the customer a short WhatsApp update when a linked order changes.
export async function avisarEstatus(config, pedidoId) {
  uuid(pedidoId);
  const links = await db("whatsapp_pedidos?select=pedido_id,conversation_id,ultimo_estatus_avisado&pedido_id=eq." + pedidoId + "&limit=1");
  const link = links?.[0];
  if (!link) return { sent: false, reason: "Este pedido no vino de WhatsApp." };
  const pedidos = await db("pedidos?select=id,estatus,negocio_nombre,repartidor_id&id=eq." + pedidoId + "&limit=1");
  const pedido = pedidos?.[0];
  if (!pedido) return { sent: false, reason: "Pedido no encontrado." };
  const etapa = getOrderTrackingStage(pedido.estatus);
  if (etapa === 0) return { sent: false, reason: "Sin cambios que avisar." };
  if (link.ultimo_estatus_avisado === String(etapa)) return { sent: false, reason: "Ya se avisó este estatus." };
  const conversation = await leerConversacion(link.conversation_id);
  if (conversation.phone_number_id !== config.numberId) return { sent: false, reason: "Conversación de otro canal." };
  if (!config.allowed.has(conversation.contact?.phone)) return { sent: false, reason: "Destinatario fuera de la lista de prueba." };
  let sent;
  try {
    sent = await enviarComoBot(config, conversation, nonceFrom("estatus:" + pedidoId + ":" + etapa), mensajeEstatus(pedido));
  } catch (error) {
    if (error.status === 409) return { sent: false, reason: error.message };
    throw error;
  }
  await db("whatsapp_pedidos?pedido_id=eq." + pedidoId, {
    method: "PATCH", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ultimo_estatus_avisado: String(etapa) }),
  });
  return { sent };
}
