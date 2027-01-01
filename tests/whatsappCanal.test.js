import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { assertSafeSender, configStatus, requireConfig } from "../server/whatsapp/config.js";
import { downloadMetaImage, sendToMeta } from "../server/whatsapp/meta.js";
import { despues, extractEvents, firmaValida, handleWhatsAppWebhook } from "../server/whatsapp/webhook.js";
import { firmaPedido, handlePedidoHttp, leerSolicitud } from "../server/whatsapp/pedidoHttp.js";

const TOKEN = "t".repeat(40);
const SECRETO = "s".repeat(40);
const NEG1 = "50000000-0000-4000-8000-000000000001";
const NEG2 = "50000000-0000-4000-8000-000000000002";
const NEG_CERRADO = "50000000-0000-4000-8000-000000000003";
const CONV = "20000000-0000-4000-8000-000000000001";

const BASE_ENV = {
  VITE_SUPABASE_URL: "https://fixture.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "fixture-service",
  WHATSAPP_CANAL: undefined, WHATSAPP_MODE: undefined, WHATSAPP_ACCESS_TOKEN: undefined, WHATSAPP_APP_SECRET: undefined,
  WHATSAPP_VERIFY_TOKEN: undefined, WHATSAPP_TEST_PHONE_NUMBER_ID: undefined, WHATSAPP_PHONE_NUMBER_ID: undefined,
  WHATSAPP_360DIALOG_API_KEY: undefined, WHATSAPP_WEBHOOK_TOKEN: undefined, WHATSAPP_DISPLAY_NUMBER: undefined,
  WHATSAPP_ALLOWED_RECIPIENTS: undefined, WHATSAPP_NUMERO_REAL_AUTORIZADO: undefined, WHATSAPP_BOT_ENABLED: undefined,
  PEDIDOS_HTTP_ACTIVO: undefined, PEDIDOS_HTTP_SECRETO: undefined,
};
const DIALOG = {
  WHATSAPP_CANAL: "360dialog", WHATSAPP_360DIALOG_API_KEY: "fixture-d360", WHATSAPP_WEBHOOK_TOKEN: TOKEN,
  WHATSAPP_PHONE_NUMBER_ID: "998877665544332", WHATSAPP_DISPLAY_NUMBER: "+1 555 555 0000",
  WHATSAPP_ALLOWED_RECIPIENTS: "todos",
};

function entorno(t, vars) {
  const previous = Object.fromEntries(Object.keys({ ...BASE_ENV, ...vars }).map(k => [k, process.env[k]]));
  for (const [k, v] of Object.entries({ ...BASE_ENV, ...vars })) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  const savedFetch = global.fetch;
  t.after(() => {
    global.fetch = savedFetch;
    delete globalThis[Symbol.for("@vercel/request-context")];
    for (const [k, v] of Object.entries(previous)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  });
}
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "Content-Type": "application/json" } });

// Minimal Supabase + provider double. Records every call.
function red(state = {}) {
  state.calls = [];
  state.events = new Map();
  state.rpcs = [];
  global.fetch = async function (input, options = {}) {
    const url = new URL(input);
    const method = options.method || "GET";
    const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
    state.calls.push({ host: url.hostname, path: url.pathname, method, headers: options.headers ?? {}, body, search: url.searchParams });
    if (url.hostname === "waba-v2.360dialog.io") {
      if (url.pathname === "/messages") return json({ messages: [{ id: "wamid.d360" }] });
      if (url.pathname === "/987654321") return json({ url: "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1&ext=2&hash=3", mime_type: "image/png", file_size: 4 });
      if (url.pathname === "/whatsapp_business/attachments/") return new Response(Buffer.from([1, 2, 3, 4]));
    }
    assert.equal(url.hostname, "fixture.supabase.co", "unexpected host " + url.hostname);
    const table = url.pathname.split("/").pop();
    if (url.pathname.includes("/rpc/")) {
      state.rpcs.push({ name: table, body });
      if (table === "whatsapp_claim_event") { state.events.get(body.p_id).status = "processing"; return json(true); }
      if (table === "whatsapp_registrar_eco") return json({ ok: true, existing: false });
      if (table === "whatsapp_pedido_http") return json(state.pedidoRespuesta ?? { ok: true, existing: false, pedidos: ["p-1"] });
      throw new Error("Unhandled RPC " + table);
    }
    if (table === "whatsapp_webhook_events") {
      if (method === "POST") { for (const e of body) if (!state.events.has(e.id)) state.events.set(e.id, { ...e, status: "pending" }); return json(null); }
      const filter = url.searchParams.get("id");
      if (method === "PATCH") { Object.assign(state.events.get(filter.slice(3)), body); return json(null); }
      let events = [...state.events.values()];
      if (filter?.startsWith("eq.")) events = events.filter(e => e.id === filter.slice(3));
      if (url.searchParams.has("or")) events = events.filter(e => e.status !== "processed" && e.status !== "processing").slice(0, 1);
      return json(events);
    }
    if (table === "whatsapp_pedidos") {
      assert.match(url.searchParams.get("origen_wamid"), /^eq\.http:/);
      const guardada = state.claveGuardada && url.searchParams.get("origen_wamid") === "eq.http:" + state.claveGuardada;
      const contacto = { conversation: { contact: { phone: state.telefonoGuardado ?? "5215512345678" } } };
      return json(guardada ? [{ pedido_id: "p-1", ...contacto }, { pedido_id: "p-2", ...contacto }] : []);
    }
    if (table === "pedidos") return json([{ id: "p-1", total_pagar: 115, costo_envio: 65 }, { id: "p-2", total_pagar: 28, costo_envio: 0 }]);
    if (table === "products") return json([
      { id: "p1", merchant_id: NEG1, name: "Taco de pastor", price: 25 },
      { id: "p2", merchant_id: NEG2, name: "Tortillas 1 kg", price: 28 },
      { id: "p3", merchant_id: NEG_CERRADO, name: "Pozole", price: 90 },
    ]);
    if (table === "merchants") return json([
      { id: NEG1, name: "Los Cubiertos", is_open: true },
      { id: NEG2, name: "Tortillería", is_open: true },
      { id: NEG_CERRADO, name: "Cerrado", is_open: false },
    ]);
    throw new Error("Unhandled table " + table);
  };
  return state;
}
async function invoke(handler, { method = "POST", url = "/", body, headers = {} } = {}) {
  let raw = "";
  const res = { statusCode: 200, setHeader() {}, end(text) { raw = text; } };
  await handler({ method, url, headers, ...(body === undefined ? {} : { body }) }, res);
  let parsed; try { parsed = JSON.parse(raw); } catch { parsed = raw; }
  return { status: res.statusCode, body: parsed };
}
function payload360(field, value) {
  return { object: "whatsapp_business_account", entry: [{ changes: [{ field, value: {
    metadata: { phone_number_id: "998877665544332", display_phone_number: "+1 555 555 0000" }, ...value,
  } }] }] };
}

test("canal predeterminado sigue siendo el número de prueba y no acepta 'todos'", t => {
  entorno(t, { WHATSAPP_MODE: "test", WHATSAPP_ACCESS_TOKEN: "x", WHATSAPP_APP_SECRET: "x", WHATSAPP_VERIFY_TOKEN: "x",
    WHATSAPP_TEST_PHONE_NUMBER_ID: "123456789012345", WHATSAPP_ALLOWED_RECIPIENTS: "todos" });
  assert.equal(configStatus().channelLabel, "Meta · número de prueba");
  assert.equal(configStatus().mode, "test");
  assert.equal(configStatus().configured, false);
  assert.throws(() => requireConfig(), /necesita una lista/);
  process.env.WHATSAPP_ALLOWED_RECIPIENTS = "15555550123";
  const config = requireConfig();
  assert.equal(config.canal, "meta_prueba");
  assert.equal(config.allowed.has("15555550123"), true);
  assert.equal(config.allowed.has("15555550999"), false);
});

test("360dialog pide su clave, un token largo y el número; acepta 'todos'", t => {
  entorno(t, { ...DIALOG, WHATSAPP_WEBHOOK_TOKEN: "corto" });
  assert.equal(configStatus().configured, false);
  assert.match(configStatus().missing.join(","), /WHATSAPP_WEBHOOK_TOKEN/);
  process.env.WHATSAPP_WEBHOOK_TOKEN = TOKEN;
  const config = requireConfig();
  assert.equal(config.canal, "360dialog");
  assert.equal(config.mode, undefined);
  assert.equal(configStatus().mode, "live");
  assert.equal(config.allowed.has("5215512345678"), true);
  assert.equal(config.displayNumber, "15555550000");
  process.env.WHATSAPP_CANAL = "otro";
  assert.equal(configStatus().configured, false);
});

test("el número real de pedidos sigue protegido hasta que Gallo lo autorice", t => {
  entorno(t, { ...DIALOG, WHATSAPP_DISPLAY_NUMBER: "+52 1 222 333 9999" });
  assert.throws(() => requireConfig(), /protegido/);
  process.env.WHATSAPP_NUMERO_REAL_AUTORIZADO = "222 333 9999";
  assert.equal(requireConfig().displayNumber, "5212223339999");
  // En el número de prueba, nunca, aunque la variable exista.
  assert.throws(() => assertSafeSender("522223339999", { canal: "meta_prueba" }), /protegido/);
  assert.throws(() => assertSafeSender("522223339999"), /protegido/);
  process.env.WHATSAPP_NUMERO_REAL_AUTORIZADO = "2223330000";
  assert.throws(() => requireConfig(), /protegido/);
});

test("con 360dialog los mensajes y fotos salen por su servidor con su clave", async t => {
  entorno(t, DIALOG);
  const state = red();
  const config = requireConfig();
  assert.equal(await sendToMeta(config, "5215512345678", "Hola", null), "wamid.d360");
  const send = state.calls.find(c => c.path === "/messages");
  assert.equal(send.host, "waba-v2.360dialog.io");
  assert.equal(send.headers["D360-API-KEY"], "fixture-d360");
  assert.equal(send.headers.Authorization, undefined);
  assert.equal(send.body.text.body, "Hola");
  const image = await downloadMetaImage(config, "987654321");
  assert.equal(image.bytes.length, 4);
  const download = state.calls.find(c => c.path === "/whatsapp_business/attachments/");
  assert.equal(download.host, "waba-v2.360dialog.io");
  assert.equal(download.headers["D360-API-KEY"], "fixture-d360");
  assert.equal(state.calls.some(c => c.host === "graph.facebook.com" || c.host === "lookaside.fbsbx.com"), false);
});

test("el webhook de 360dialog se protege con un token propio, no con la firma de Meta", async t => {
  entorno(t, DIALOG);
  red();
  assert.equal(firmaValida(Buffer.from("{}"), { "x-changuito-token": TOKEN }), true);
  assert.equal(firmaValida(Buffer.from("{}"), { "x-changuito-token": TOKEN.slice(1) + "x" }), false);
  assert.equal(firmaValida(Buffer.from("{}"), {}), false);
  const body = Buffer.from(JSON.stringify(payload360("messages", {})));
  assert.equal((await invoke(handleWhatsAppWebhook, { body, headers: { "x-changuito-token": "mal" } })).status, 401);
  assert.equal((await invoke(handleWhatsAppWebhook, { method: "GET", url: "/?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1" })).status, 503);
});

test("lo que Gallo manda desde el celular se guarda y pausa al bot en ese chat", async t => {
  entorno(t, DIALOG);
  const state = red();
  const body = Buffer.from(JSON.stringify(payload360("smb_message_echoes", {
    message_echoes: [{ id: "wamid.eco1", from: "15555550000", to: "5215512345678", timestamp: String(Math.floor(Date.now() / 1000)),
      type: "text", text: { body: "Ya va tu pedido" } }],
  })));
  const res = await invoke(handleWhatsAppWebhook, { body, headers: { "x-changuito-token": TOKEN } });
  assert.equal(res.status, 200);
  const eco = state.rpcs.find(r => r.name === "whatsapp_registrar_eco");
  assert.ok(eco, "echo saved");
  assert.equal(eco.body.p_phone, "5215512345678");
  assert.equal(eco.body.p_text, "Ya va tu pedido");
  assert.equal(eco.body.p_number, "998877665544332");
  assert.equal(state.events.get("echo:wamid.eco1").status, "processed");
});

test("un evento de otro número se rechaza aunque traiga el token", t => {
  entorno(t, DIALOG);
  const config = requireConfig();
  const otro = payload360("messages", { messages: [] });
  otro.entry[0].changes[0].value.metadata.display_phone_number = "+1 555 555 1111";
  assert.throws(() => extractEvents(otro, config), /otro número/);
  const sinNumero = payload360("messages", { messages: [] });
  delete sinNumero.entry[0].changes[0].value.metadata.display_phone_number;
  assert.throws(() => extractEvents(sinNumero, config), /de qué número/);
  const formaLarga = payload360("messages", { messages: [] });
  formaLarga.entry[0].changes[0].value.metadata.display_phone_number = "+1 555 555 0000";
  assert.doesNotThrow(() => extractEvents(formaLarga, config));
  const otroId = payload360("messages", { messages: [] });
  otroId.entry[0].changes[0].value.metadata.phone_number_id = "111";
  assert.throws(() => extractEvents(otroId, config), /número configurado/);
});

test("en Vercel el webhook contesta de inmediato y deja el trabajo en segundo plano", async t => {
  entorno(t, DIALOG);
  red();
  const trabajos = [];
  globalThis[Symbol.for("@vercel/request-context")] = { get: () => ({ waitUntil: p => trabajos.push(p) }) };
  assert.equal(despues(Promise.resolve()), true);
  const body = Buffer.from(JSON.stringify(payload360("smb_message_echoes", {
    message_echoes: [{ id: "wamid.eco2", from: "15555550000", to: "5215512345678", timestamp: "1", type: "image", image: { id: "9" } }],
  })));
  const res = await invoke(handleWhatsAppWebhook, { body, headers: { "x-changuito-token": TOKEN } });
  assert.equal(res.status, 200);
  assert.equal(trabajos.length, 2);
  await Promise.all(trabajos);
  delete globalThis[Symbol.for("@vercel/request-context")];
  assert.equal(despues(Promise.resolve()), false);
});

function pedidoFirmado(cuerpo, { tiempo = Math.floor(Date.now() / 1000), secreto = SECRETO } = {}) {
  const raw = Buffer.from(JSON.stringify(cuerpo));
  return { body: raw, headers: { "x-changuito-tiempo": String(tiempo), "x-changuito-firma": firmaPedido(secreto, tiempo, raw) } };
}
const PEDIDO = {
  clave: "bot-externo-0001", telefono: "+52 1 55 1234 5678", nombre: "Vecina", direccion: "Calle Lomas 123, casa 4",
  forma_pago: "efectivo", productos: [{ id: "p1", cantidad: 2 }, { id: "p2", cantidad: 1 }],
};

test("el punto HTTP de pedidos está apagado por defecto y exige firma reciente", async t => {
  entorno(t, { PEDIDOS_HTTP_SECRETO: SECRETO });
  const state = red();
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO))).status, 503);
  process.env.PEDIDOS_HTTP_ACTIVO = "true";
  assert.equal((await invoke(handlePedidoHttp, { method: "GET" })).status, 405);
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO, { secreto: "x".repeat(40) }))).status, 401);
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO, { tiempo: Math.floor(Date.now() / 1000) - 600 }))).status, 401);
  const cambiado = pedidoFirmado(PEDIDO);
  cambiado.body = Buffer.from(JSON.stringify({ ...PEDIDO, direccion: "Otra dirección 99" }));
  assert.equal((await invoke(handlePedidoHttp, cambiado)).status, 401);
  process.env.PEDIDOS_HTTP_SECRETO = "corto";
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO, { secreto: "corto" }))).status, 503);
  assert.equal(state.rpcs.length, 0, "nothing created without a valid signature");
});

test("el punto HTTP calcula precios con el catálogo y guarda el formato del tablero", async t => {
  entorno(t, { PEDIDOS_HTTP_SECRETO: SECRETO, PEDIDOS_HTTP_ACTIVO: "true" });
  const state = red();
  const res = await invoke(handlePedidoHttp, pedidoFirmado({ ...PEDIDO, productos: [{ id: "p1", cantidad: 2, precio: 1 }, { id: "p2", cantidad: 1 }] }));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, { ok: true, repetido: false, pedidos: ["p-1"], total: 143, envio: 65 });
  const call = state.rpcs.find(r => r.name === "whatsapp_pedido_http").body;
  assert.equal(call.p_clave, "bot-externo-0001");
  assert.equal(call.p_phone, "5215512345678");
  assert.equal(call.p_number, "http");
  assert.equal(call.p_forma_pago, "efectivo");
  assert.equal(call.p_pedidos.length, 2);
  const [a, b] = call.p_pedidos;
  assert.equal(a.subtotal, 50);
  assert.equal(a.costo_envio, 65);
  assert.equal(a.total_pagar, 115);
  assert.equal(b.costo_envio, 0);
  assert.match(a.detalle, /^2 × Taco de pastor \(\$50\)/);
  assert.match(a.detalle, /Cliente por WhatsApp: Vecina · \+5215512345678$/);
  assert.deepEqual(a.items_detalle, [{ nombre: "Taco de pastor", cantidad: 2, importe: 50 }]);
});

test("una clave repetida regresa lo guardado, aunque el negocio ya haya cerrado", async t => {
  entorno(t, { PEDIDOS_HTTP_SECRETO: SECRETO, PEDIDOS_HTTP_ACTIVO: "true" });
  const state = red({ claveGuardada: "bot-externo-0001" });
  const res = await invoke(handlePedidoHttp, pedidoFirmado({ ...PEDIDO, productos: [{ id: "p3", cantidad: 1 }] }));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, { ok: true, repetido: true, pedidos: ["p-1", "p-2"], total: 143, envio: 65 });
  assert.equal(state.rpcs.length, 0);
  assert.equal(state.calls.some(c => c.path.endsWith("/products")), false);
  // Same key from the 52 form of the same phone is the same customer.
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado({ ...PEDIDO, telefono: "525512345678" }))).status, 200);
  state.telefonoGuardado = "5215599999999";
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO))).status, 409);
});

test("el pedido por HTTP se archiva en la bandeja del canal sin revisar remitentes", async t => {
  entorno(t, { PEDIDOS_HTTP_SECRETO: SECRETO, PEDIDOS_HTTP_ACTIVO: "true", ...DIALOG, WHATSAPP_DISPLAY_NUMBER: "522223339999" });
  const state = red();
  // The real number is not authorized, so WhatsApp sends would refuse; orders still enter.
  assert.throws(() => requireConfig(), /protegido/);
  const res = await invoke(handlePedidoHttp, pedidoFirmado(PEDIDO));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(state.rpcs.find(r => r.name === "whatsapp_pedido_http").body.p_number, "998877665544332");
});

test("el punto HTTP no crea pedidos con productos cerrados, inexistentes o datos incompletos", async t => {
  entorno(t, { PEDIDOS_HTTP_SECRETO: SECRETO, PEDIDOS_HTTP_ACTIVO: "true" });
  const state = red();
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado({ ...PEDIDO, productos: [{ id: "p3", cantidad: 1 }] }))).status, 409);
  assert.equal((await invoke(handlePedidoHttp, pedidoFirmado({ ...PEDIDO, productos: [{ id: "nada", cantidad: 1 }] }))).status, 409);
  assert.equal(state.rpcs.length, 0);
  assert.throws(() => leerSolicitud({ ...PEDIDO, clave: "corta" }), /clave/);
  assert.throws(() => leerSolicitud({ ...PEDIDO, direccion: "" }), /dirección/);
  assert.throws(() => leerSolicitud({ ...PEDIDO, forma_pago: "tarjeta" }), /forma de pago/);
  assert.throws(() => leerSolicitud({ ...PEDIDO, productos: [] }), /productos/);
  assert.throws(() => leerSolicitud({ ...PEDIDO, productos: [{ id: "p1", cantidad: 0 }] }), /cantidad/);
  assert.throws(() => leerSolicitud({ ...PEDIDO, telefono: "abc" }), /Número/);
});

test("el reintento automático de 360dialog solo toca estados, no mensajes viejos", async t => {
  entorno(t, DIALOG);
  const state = red();
  const body = Buffer.from(JSON.stringify(payload360("smb_message_echoes", {
    message_echoes: [{ id: "wamid.eco3", from: "15555550000", to: "5215512345678", timestamp: "1", type: "text", text: { body: "x" } }],
  })));
  await invoke(handleWhatsAppWebhook, { body, headers: { "x-changuito-token": TOKEN } });
  const retry = state.calls.filter(c => c.path.endsWith("/whatsapp_webhook_events") && c.method === "GET" && c.search.has("or"));
  assert.equal(retry.length, 1);
  assert.equal(retry[0].search.get("id"), "like.status:*");
  assert.equal(retry[0].search.get("attempts"), "lt.5");
});
