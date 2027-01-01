import { assertSafeSender, fail, MAX_INBOUND_PHOTO } from "./config.js";

const BASE_360 = "https://waba-v2.360dialog.io/";

// Meta (Graph) and 360dialog take the same message bodies; only the address
// and the key header change.
function destino(config, path) {
  if (config.canal === "360dialog") {
    return { url: BASE_360 + path, headers: { "D360-API-KEY": config.token } };
  }
  return { url: "https://graph.facebook.com/" + config.version + "/" + path, headers: { Authorization: "Bearer " + config.token } };
}
function ruta(config, kind, id) {
  const propio = config.canal === "360dialog";
  if (kind === "messages") return propio ? "messages" : config.numberId + "/messages";
  if (kind === "media") return propio ? "media" : config.numberId + "/media";
  return propio ? encodeURIComponent(id) : encodeURIComponent(id) + "?phone_number_id=" + config.numberId;
}
export async function graph(config, path, options = {}) {
  const d = destino(config, path);
  const r = await fetch(d.url, {
    ...options, headers: { ...d.headers, ...options.headers },
    signal: AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    // Do not echo the provider's error text; it may include submitted content.
    const code = data?.error?.code ?? data?.meta?.code;
    const quien = config.canal === "360dialog" ? "360dialog" : "Meta";
    throw Object.assign(fail(502, code === 190 || r.status === 401
      ? "La clave de " + quien + " venció o no es válida."
      : quien + " rechazó la solicitud" + (Number.isInteger(code) ? " (código " + code + ")" : "") + "."),
    { providerRejected: true });
  }
  return data;
}
export async function verifyTestSender(config) {
  // 360dialog is tied to one number per key; its number comes from the config
  // and the webhook checks it on every event.
  if (config.canal === "360dialog") { assertSafeSender(config.displayNumber, config); return; }
  const sender = await graph(config, config.numberId + "?fields=display_phone_number");
  if (!sender?.display_phone_number) throw fail(503, "No se pudo verificar el número emisor.");
  assertSafeSender(sender.display_phone_number, config);
}
export async function uploadToMeta(config, bytes, mime, name) {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", mime);
  form.append("file", new Blob([bytes], { type: mime }), name);
  const data = await graph(config, ruta(config, "media"), { method: "POST", body: form });
  if (!data?.id) throw fail(502, "Meta no devolvió el identificador de la foto.");
  return data.id;
}
export async function sendToMeta(config, phone, text, mediaId) {
  const data = await graph(config, ruta(config, "messages"), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: phone,
      type: mediaId ? "image" : "text",
      ...(mediaId ? { image: { id: mediaId, ...(text ? { caption: text } : {}) } } : { text: { body: text } }),
    }),
  });
  if (!data?.messages?.[0]?.id) throw fail(502, "El proveedor no confirmó la aceptación del mensaje. No lo reenvíes automáticamente.");
  return data.messages[0].id;
}
export async function downloadMetaImage(config, mediaId) {
  if (!/^[0-9]{1,40}$/.test(String(mediaId))) throw fail(400, "Identificador de fotografía no válido.");
  const media = await graph(config, ruta(config, "info", mediaId));
  if (!["image/jpeg", "image/png"].includes(media?.mime_type)) throw fail(415, "El formato recibido no es JPEG o PNG.");
  if (Number(media.file_size) > MAX_INBOUND_PHOTO) throw fail(413, "La foto supera los 5 MB.");
  const url = new URL(media.url);
  if (url.protocol !== "https:" || !["facebook.com", "fbcdn.net", "fbsbx.com"].some(d => url.hostname === d || url.hostname.endsWith("." + d))) {
    throw fail(502, "Meta devolvió una dirección de fotografía no autorizada.");
  }
  // 360dialog serves the same file from its own host with its key.
  if (config.canal === "360dialog") {
    if (url.hostname !== "lookaside.fbsbx.com") throw fail(502, "360dialog devolvió una dirección de fotografía no autorizada.");
    url.hostname = new URL(BASE_360).hostname;
  }
  const r = await fetch(url, { headers: destino(config, "").headers,
    redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw fail(502, "No se pudo descargar la foto de Meta.");
  if (Number(r.headers.get("content-length")) > MAX_INBOUND_PHOTO) throw fail(413, "Foto demasiado grande.");
  const chunks = [];
  let size = 0;
  for await (const chunk of r.body) {
    size += chunk.byteLength;
    if (size > MAX_INBOUND_PHOTO) throw fail(413, "Foto demasiado grande.");
    chunks.push(Buffer.from(chunk));
  }
  return { bytes: Buffer.concat(chunks), mime: media.mime_type };
}
