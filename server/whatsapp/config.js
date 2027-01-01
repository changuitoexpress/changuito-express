import { createHmac, timingSafeEqual } from "node:crypto";

export const MAX_PHOTO = 2 * 1024 * 1024;
export const MAX_INBOUND_PHOTO = 5 * 1024 * 1024;
export function fail(status, message) {
  return Object.assign(new Error(message), { status });
}
export function normalizePhone(value) {
  const phone = String(value ?? "").replace(/[\s()+-]/g, "");
  if (!/^[1-9]\d{6,14}$/.test(phone)) throw fail(400, "Número internacional no válido.");
  return phone;
}
export function uuid(value) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value))) {
    throw fail(400, "Identificador no válido.");
  }
  return value;
}
// Conexión del número. Solo cambia por dónde salen y entran los mensajes; el
// bot, el CRM y los pedidos son los mismos en los tres canales.
//   meta_prueba: número de prueba de Meta (predeterminado, hasta 5 destinatarios).
//   meta:        app propia en Meta con un número nuevo (sin coexistencia).
//   360dialog:   proveedor autorizado; sirve para la coexistencia con el
//                WhatsApp Business del celular.
export const CANALES = ["meta_prueba", "meta", "360dialog"];
const ETIQUETAS = { meta_prueba: "Meta · número de prueba", meta: "Meta · app propia", "360dialog": "360dialog · coexistencia" };
const VARIABLES = {
  meta_prueba: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN",
    "WHATSAPP_TEST_PHONE_NUMBER_ID", "WHATSAPP_ALLOWED_RECIPIENTS"],
  meta: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ALLOWED_RECIPIENTS"],
  "360dialog": ["WHATSAPP_360DIALOG_API_KEY", "WHATSAPP_WEBHOOK_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_DISPLAY_NUMBER", "WHATSAPP_ALLOWED_RECIPIENTS"],
};
export function canalActual() {
  return (process.env.WHATSAPP_CANAL || "meta_prueba").trim();
}
export function configStatus() {
  const canal = canalActual();
  if (!CANALES.includes(canal)) {
    return { configured: false, missing: ["WHATSAPP_CANAL (meta_prueba, meta o 360dialog)"], mode: "test", channelLabel: "Canal no válido", pendingEvents: 0 };
  }
  const missing = VARIABLES[canal].filter(key => !process.env[key]?.trim());
  if (canal === "meta_prueba" && process.env.WHATSAPP_MODE !== "test") missing.push("WHATSAPP_MODE=test");
  if (canal === "360dialog" && (process.env.WHATSAPP_WEBHOOK_TOKEN ?? "").trim().length < 32) missing.push("WHATSAPP_WEBHOOK_TOKEN (32 caracteres o más)");
  if (canal === "meta_prueba" && process.env.WHATSAPP_ALLOWED_RECIPIENTS?.trim().toLowerCase() === "todos") {
    missing.push("WHATSAPP_ALLOWED_RECIPIENTS (el número de prueba necesita una lista, no \"todos\")");
  }
  return { configured: missing.length === 0, missing, mode: canal === "meta_prueba" ? "test" : "live",
    channelLabel: ETIQUETAS[canal], pendingEvents: 0 };
}
// "todos" deja que el bot conteste a cualquier cliente. Solo se acepta fuera
// del número de prueba; en el de prueba Meta exige una lista.
function destinatarios(canal) {
  const raw = process.env.WHATSAPP_ALLOWED_RECIPIENTS.trim();
  if (raw.toLowerCase() === "todos") {
    if (canal === "meta_prueba") throw fail(503, "El número de prueba necesita una lista de destinatarios, no \"todos\".");
    return { todos: true, has: () => true };
  }
  return new Set(raw.split(",").map(normalizePhone));
}
export function requireConfig() {
  const status = configStatus();
  if (!status.configured) throw fail(503, "WhatsApp no está configurado. Faltan: " + status.missing.join(", "));
  const canal = canalActual();
  const numberId = (canal === "meta_prueba" ? process.env.WHATSAPP_TEST_PHONE_NUMBER_ID : process.env.WHATSAPP_PHONE_NUMBER_ID).trim();
  if (!/^\d{5,30}$/.test(numberId)) throw fail(503, "El identificador del número no es válido.");
  const version = process.env.WHATSAPP_GRAPH_VERSION || "v27.0";
  if (!/^v\d{1,2}\.0$/.test(version)) throw fail(503, "Versión de Graph API no válida.");
  const config = {
    canal, numberId, version, allowed: destinatarios(canal),
    token: canal === "360dialog" ? process.env.WHATSAPP_360DIALOG_API_KEY.trim() : process.env.WHATSAPP_ACCESS_TOKEN,
    displayNumber: canal === "360dialog" ? normalizePhone(process.env.WHATSAPP_DISPLAY_NUMBER) : null,
  };
  if (config.displayNumber) assertSafeSender(config.displayNumber, config);
  return config;
}
// Only the channel's number id, without sender or recipient checks. Used to
// file HTTP orders under the same inbox; null when it is not set.
export function numeroDelCanal() {
  const canal = canalActual();
  if (!CANALES.includes(canal)) return null;
  const id = String((canal === "meta_prueba" ? process.env.WHATSAPP_TEST_PHONE_NUMBER_ID : process.env.WHATSAPP_PHONE_NUMBER_ID) ?? "").trim();
  return /^\d{5,30}$/.test(id) ? id : null;
}
// Nombre anterior; todo el código del CRM lo sigue usando.
export const requireTestConfig = requireConfig;

const NUMERO_REAL = ["2223339999", "522223339999", "5212223339999"];
function nacional(phone) {
  return phone.replace(/^521?(?=\d{10}$)/, "");
}
export function assertSafeSender(displayNumber, config = null) {
  // El número de los pedidos (222 333 9999) sigue protegido. Solo se puede usar
  // por coexistencia o app propia, y solo si Gallo lo autoriza poniendo ese
  // mismo número en WHATSAPP_NUMERO_REAL_AUTORIZADO. En el número de prueba, nunca.
  const phone = normalizePhone(displayNumber);
  if (!NUMERO_REAL.includes(phone)) return;
  const autorizado = String(process.env.WHATSAPP_NUMERO_REAL_AUTORIZADO ?? "").replace(/[\s()+-]/g, "");
  const permitido = config?.canal && config.canal !== "meta_prueba" && autorizado && nacional(autorizado) === nacional(phone);
  if (!permitido) {
    throw fail(403, "El número real está protegido. Para usarlo hace falta el sí de Gallo (WHATSAPP_NUMERO_REAL_AUTORIZADO).");
  }
}
export function verifySignature(raw, signature) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature ?? "")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}
export function safeEqual(a, b) {
  if (!a || !b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}
export async function rawBody(req, max = 3 * 1024 * 1024) {
  // The deployed webhook disables bodyParser: signatures MUST cover original bytes.
  if (req.body !== undefined) {
    if (!Buffer.isBuffer(req.body) && typeof req.body !== "string") {
      throw fail(400, "Se requiere el cuerpo original de la solicitud.");
    }
    const bytes = Buffer.from(req.body);
    if (bytes.length > max) throw fail(413, "Solicitud demasiado grande.");
    return bytes;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;
    if (size > max) throw fail(413, "Solicitud demasiado grande.");
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}
export function parseJson(raw) {
  try { return JSON.parse(raw.toString("utf8")); }
  catch { throw fail(400, "JSON no válido."); }
}
export function errorReply(res, error) {
  // Provider/database errors never expose URLs, credentials or raw payloads.
  sendJson(res, error.status || 503, { error: error.status ? error.message : "El CRM no pudo completar la operación. Intenta actualizar." });
}
