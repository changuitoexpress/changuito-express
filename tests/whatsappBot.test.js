import test from "node:test";
import assert from "node:assert/strict";
import { armarResumen, avisarEstatus, esConfirmacion, formaPagoDe, leerSalsas, nonceFrom, pideHumano, responderConBot } from "../server/whatsapp/bot.js";
import * as reglas from "../server/whatsapp/reglasCatalogo.js";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { uuid } from "../server/whatsapp/config.js";

const ids = {
  conversation: "20000000-0000-4000-8000-000000000001",
  courier: "10000000-0000-4000-8000-000000000002",
  pedido: "60000000-0000-4000-8000-000000000001",
  neg1: "50000000-0000-4000-8000-000000000001",
  neg2: "50000000-0000-4000-8000-000000000002",
};
const config = { numberId: "123456789012345", version: "v27.0", token: "fixture", allowed: new Set(["15555550123"]) };
const catalog = [
  { id: "p1", merchant_id: ids.neg1, name: "Taco de pastor", price: 25 },
  { id: "p2", merchant_id: ids.neg1, name: "Agua de horchata", price: 30 },
  { id: "p3", merchant_id: ids.neg2, name: "Tortillas 1 kg", price: 28 },
];

function harness(t, overrides = {}) {
  const savedFetch = global.fetch;
  const env = {
    VITE_SUPABASE_URL: "https://fixture.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "fixture-service",
    WHATSAPP_BOT_ENABLED: "true", GEMINI_API_KEY: "fixture-gemini",
  };
  const previous = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  Object.assign(process.env, env, overrides.env ?? {});
  t.after(() => {
    global.fetch = savedFetch;
    for (const [k, v] of Object.entries(previous)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  });
  const state = {
    sent: [], nonces: new Map(), failed: new Set(), estado: null, created: [], links: [], products: catalog.map(p => ({ ...p })),
    conversation: { id: ids.conversation, assigned_to: null, status: "abierta", phone_number_id: config.numberId,
      contact: { phone: "15555550123", display_name: "Vecina" } },
    pedido: { id: ids.pedido, estatus: "en_camino", negocio_nombre: "Los Cubiertos", repartidor_id: ids.courier },
    sender: "+1 555 555 0000",
    merchants: [{ id: ids.neg1, name: "Los Cubiertos", is_open: true }, { id: ids.neg2, name: "Tortillería", is_open: true }],
  };
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "Content-Type": "application/json" } });
  global.fetch = async function (input, options = {}) {
    const url = new URL(input);
    const method = options.method || "GET";
    const body = typeof options.body === "string" ? JSON.parse(options.body) : null;
    if (url.hostname === "graph.facebook.com") {
      if (url.pathname.endsWith("/messages")) {
        state.sent.push(body.text.body);
        return json({ messages: [{ id: "wamid.out" + state.sent.length }] });
      }
      return json({ display_phone_number: state.sender });
    }
    assert.equal(url.hostname, "fixture.supabase.co", "unexpected host " + url.hostname);
    const path = url.pathname.replace("/rest/v1/", "");
    const q = url.searchParams;
    if (path === "whatsapp_mensajes" && method === "GET" && !q.get("client_nonce")) {
      if (q.get("origen")) {
        assert.equal(q.get("origen"), "eq.celular");
        if (state.sinColumnaOrigen) return json({ code: "42703", message: "column does not exist" }, 400);
        state.desdeCelular = q.get("created_at");
        return json(state.phoneRecent ? [{ id: "e" }] : []);
      }
      assert.equal(q.get("actor_id"), "not.is.null");
      return json(state.humanRecent ? [{ id: "h" }] : []);
    }
    if (path === "whatsapp_mensajes" && method === "GET") {
      const nonce = q.get("client_nonce").replace("eq.", "");
      return json(state.nonces.has(nonce) ? [{ id: "m", status: state.failed.has(nonce) ? "failed" : "sent", body: state.nonces.get(nonce) }] : []);
    }
    if (path === "whatsapp_conversaciones") return json([state.conversation]);
    if (path === "whatsapp_bot_estado" && method === "GET") return json(state.estado ? [state.estado] : []);
    if (path === "whatsapp_bot_estado" && method === "POST") { state.estado = body; return new Response(null, { status: 201 }); }
    if (path === "products") return json(state.products);
    if (path === "merchants") return json(state.merchants);
    if (path === "rpc/whatsapp_bot_reserve_send") {
      if (state.windowClosed) return json({ code: "P0001", message: "La ventana de 24 horas terminó; se necesita una plantilla aprobada" }, 400);
      const existing = state.nonces.has(body.p_nonce) && !state.failed.has(body.p_nonce);
      state.failed.delete(body.p_nonce);
      if (!state.nonces.has(body.p_nonce)) state.nonces.set(body.p_nonce, body.p_text);
      return json({ existing, message: { id: "70000000-0000-4000-8000-00000000000" + state.nonces.size } });
    }
    if (path === "rpc/whatsapp_finish_send") return json({ ok: true });
    if (path === "rpc/whatsapp_crear_pedidos") { state.created.push(body); return json({ ok: true, existing: false, pedidos: [ids.pedido] }); }
    if (path === "whatsapp_pedidos" && method === "GET") {
      if (q.get("pedido_id")) return json(state.links);
      return json(state.links.map(l => ({ pedido_id: l.pedido_id, pedido: state.pedido })));
    }
    if (path === "whatsapp_pedidos" && method === "PATCH") { state.links[0].ultimo_estatus_avisado = body.ultimo_estatus_avisado; return new Response(null, { status: 204 }); }
    if (path === "pedidos") return json([state.pedido]);
    throw new Error("unexpected request " + method + " " + path);
  };
  let n = 0;
  const say = (text, consultar) => responderConBot(config, {
    direction: "in", kind: "text", body: text, wa_message_id: "wamid.in" + (++n), conversation_id: ids.conversation,
  }, { consultar });
  return { state, say };
}
const gemini = (items, reply = "Va, te preparo eso.") => async function (args) {
  assert.ok(args.catalog.length > 0);
  assert.match(args.channelNote, /WhatsApp/);
  return { ok: true, result: { reply, items } };
};

test("deterministic nonces are valid UUIDs and stable", () => {
  assert.equal(nonceFrom("bot:wamid.1"), nonceFrom("bot:wamid.1"));
  assert.notEqual(nonceFrom("bot:wamid.1"), nonceFrom("bot:wamid.2"));
  assert.equal(uuid(nonceFrom("x")), nonceFrom("x"));
});

test("intent helpers recognize confirmations, payment and human requests", () => {
  for (const yes of ["sí", "Si", "SÍ!", "dale", "ok", "👍", "Sí, confirmo"]) assert.ok(esConfirmacion(yes), yes);
  for (const no of ["si pero sin cebolla", "no", "quiero tacos"]) assert.ok(!esConfirmacion(no), no);
  assert.equal(formaPagoDe("En efectivo porfa"), "efectivo");
  assert.equal(formaPagoDe("transferencia"), "transferencia");
  assert.equal(formaPagoDe("tarjeta"), null);
  assert.ok(pideHumano("quiero hablar con una persona"));
});

test("summary uses catalog prices and shipping per business", () => {
  const items = catalog.map(p => ({ id: p.id, merchantId: p.merchant_id, name: p.name, price: p.price, merchantName: p.merchant_id === ids.neg1 ? "Los Cubiertos" : "Tortillería" }));
  const r = armarResumen([{ productId: "p1", quantity: 2 }, { productId: "p3", quantity: 1 }, { productId: "gone", quantity: 1 }], items);
  assert.equal(r.subtotal, 78);
  assert.equal(r.envio, 65);
  assert.equal(r.total, 143);
  assert.equal(r.faltantes.length, 1);
  assert.equal(r.grupos.length, 2);
});

test("full WhatsApp order: proposal, address, payment, confirmation and order creation", async t => {
  const { state, say } = harness(t);
  let r = await say("Quiero 2 tacos de pastor y una horchata", gemini([{ id: "p1", quantity: 2 }, { id: "p2", quantity: 1 }]));
  assert.equal(r.sent, true);
  assert.match(state.sent[0], /Taco de pastor — \$50/);
  assert.match(state.sent[0], /Total estimado: \$130/);
  assert.doesNotMatch(state.sent[0], /p1|p2/);
  r = await say("sí", () => assert.fail("model should not run on confirmation"));
  assert.equal(r.etapa, "direccion");
  assert.match(state.sent[1], /dirección/);
  r = await say("Calle Encino 12, Lomas de Angelópolis");
  assert.equal(r.etapa, "pago");
  r = await say("efectivo");
  assert.equal(r.etapa, "confirmar");
  assert.match(state.sent[3], /Entrega: Calle Encino 12/);
  assert.match(state.sent[3], /Pago: efectivo/);
  assert.equal(state.created.length, 0, "no order before explicit confirmation");
  r = await say("Sí");
  assert.equal(r.created, true);
  assert.equal(r.etapa, "en_curso");
  assert.equal(state.created.length, 1);
  const pedido = state.created[0];
  assert.equal(pedido.p_forma_pago, "efectivo");
  assert.equal(pedido.p_pedidos.length, 1);
  assert.equal(pedido.p_pedidos[0].negocio_id, ids.neg1);
  assert.equal(pedido.p_pedidos[0].total_pagar, 130);
  assert.equal(pedido.p_pedidos[0].subtotal, 80);
  assert.equal(pedido.p_pedidos[0].costo_envio, 50);
  assert.deepEqual(pedido.p_pedidos[0].items_detalle, [
    { nombre: "Taco de pastor", cantidad: 2, importe: 50 },
    { nombre: "Agua de horchata", cantidad: 1, importe: 30 },
  ]);
  assert.match(pedido.p_pedidos[0].detalle, /2 × Taco de pastor/);
  assert.match(pedido.p_pedidos[0].detalle, /\+15555550123/);
  assert.match(state.sent[4], /quedó registrado por \$130/);
});

test("price changes before the final yes are shown again instead of ordering", async t => {
  const { state, say } = harness(t);
  state.estado = { conversation_id: ids.conversation, etapa: "confirmar", borrador: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }],
    historial: [], direccion: "Calle Encino 12", forma_pago: "efectivo", updated_at: new Date().toISOString() };
  state.products = state.products.filter(p => p.id !== "p2");
  const r = await say("sí");
  assert.equal(state.created.length, 0);
  assert.match(state.sent[0], /Algo cambió/);
  assert.equal(r.etapa, "confirmar");
});

test("bot stays quiet once someone from the team has the conversation", async t => {
  const { state, say } = harness(t);
  state.conversation.assigned_to = ids.courier;
  const r = await say("¿Ya viene?", () => assert.fail("no model"));
  assert.equal(r.skipped, "human");
  assert.equal(state.sent.length, 0);
});

test("while an order is pending without courier the bot answers with its status", async t => {
  const { state, say } = harness(t);
  state.estado = { conversation_id: ids.conversation, etapa: "en_curso", borrador: [], historial: [], updated_at: new Date().toISOString() };
  state.links = [{ pedido_id: ids.pedido, conversation_id: ids.conversation }];
  state.pedido.estatus = "pendiente";
  await say("¿Cómo va mi pedido?", () => assert.fail("no model"));
  assert.match(state.sent[0], /está recibido/);
});

test("bot stays quiet when a team member wrote in the last two hours", async t => {
  const { state, say } = harness(t);
  state.humanRecent = true;
  assert.equal((await say("hola", () => assert.fail("no model"))).skipped, "human");
  assert.equal(state.sent.length, 0);
});

test("bot stays quiet 12 hours after the owner wrote from the phone", async t => {
  const { state, say } = harness(t);
  state.phoneRecent = true;
  assert.equal((await say("hola", () => assert.fail("no model"))).skipped, "human");
  assert.equal(state.sent.length, 0);
  const desde = Date.parse(state.desdeCelular.replace("gt.", ""));
  assert.ok(Math.abs(Date.now() - 12 * 3600 * 1000 - desde) < 60000, "12 hour window");
});

test("bot keeps working when the January SQL column is not there yet", async t => {
  const { state, say } = harness(t);
  state.sinColumnaOrigen = true;
  const r = await say("hola", async () => ({ ok: true, result: { reply: "Hola, ¿qué se te antoja?", items: [] } }));
  assert.notEqual(r.skipped, "human");
  assert.equal(state.sent.length, 1);
});

test("asking for a person pauses the bot", async t => {
  const { state, say } = harness(t);
  let r = await say("Quiero hablar con una persona", () => assert.fail("no model"));
  assert.equal(r.etapa, "humano");
  r = await say("hola?", () => assert.fail("no model"));
  assert.equal(r.skipped, "human");
  assert.equal(state.sent.length, 1);
});

test("the same inbound message is never answered twice", async t => {
  const { state } = harness(t);
  const inbound = { direction: "in", kind: "text", body: "Quiero tortillas", wa_message_id: "wamid.retry", conversation_id: ids.conversation };
  const consultar = gemini([{ id: "p3", quantity: 1 }]);
  await responderConBot(config, inbound, { consultar });
  const again = await responderConBot(config, inbound, { consultar });
  assert.equal(again.skipped, "answered");
  assert.equal(state.sent.length, 1);
});

test("bot is off unless WHATSAPP_BOT_ENABLED=true and ignores photos", async t => {
  const { state, say } = harness(t, { env: { WHATSAPP_BOT_ENABLED: "false" } });
  assert.equal((await say("hola", () => assert.fail("no model"))).skipped, "not_applicable");
  process.env.WHATSAPP_BOT_ENABLED = "true";
  const photo = await responderConBot(config, { direction: "in", kind: "image", body: "", wa_message_id: "w", conversation_id: ids.conversation });
  assert.equal(photo.skipped, "not_applicable");
  assert.equal(state.sent.length, 0);
});

test("the real business number is still refused as sender", async t => {
  const { state, say } = harness(t);
  state.sender = "+52 222 333 9999";
  await assert.rejects(say("hola", gemini([])), /número real está protegido/);
  assert.equal(state.sent.length, 0);
});

test("status notice goes once per stage and only for WhatsApp orders", async t => {
  const { state } = harness(t);
  assert.equal((await avisarEstatus(config, ids.pedido)).sent, false);
  state.links = [{ pedido_id: ids.pedido, conversation_id: ids.conversation, ultimo_estatus_avisado: null }];
  assert.equal((await avisarEstatus(config, ids.pedido)).sent, true);
  assert.match(state.sent[0], /va en camino/);
  assert.equal((await avisarEstatus(config, ids.pedido)).sent, false);
  state.pedido.estatus = "entregado";
  assert.equal((await avisarEstatus(config, ids.pedido)).sent, true);
  assert.match(state.sent[1], /fue entregado/);
  state.pedido.estatus = "cancelado";
  state.windowClosed = true;
  const closed = await avisarEstatus(config, ids.pedido);
  assert.equal(closed.sent, false);
  assert.match(closed.reason, /24 horas/);
});

const ALITAS = "ad29cc01-35ce-4c5f-8feb-17fc7279b5f7";
const OCULTO = "67f3b70a-d916-4ff0-8300-3247a137b27c";

test("catalog for the model leaves out closed businesses, unpriced and hidden products", async t => {
  const { state, say } = harness(t);
  state.merchants[1].is_open = false;
  state.products.push({ id: "p0", merchant_id: ids.neg1, name: "Sin precio", price: 0 });
  state.products.push({ id: OCULTO, merchant_id: ids.neg1, name: "Salsa suelta", price: 0 });
  let seen = [];
  await say("hola", async args => { seen = args.catalog.map(p => p.id); return { ok: true, result: { reply: "Hola", items: [] } }; });
  assert.deepEqual(seen.sort(), ["p1", "p2"]);
});

test("a closed business before the final yes updates the proposal instead of ordering", async t => {
  const { state, say } = harness(t);
  state.estado = { conversation_id: ids.conversation, etapa: "confirmar", borrador: [{ productId: "p1", quantity: 1 }, { productId: "p3", quantity: 1 }],
    historial: [], direccion: "Calle Encino 12", forma_pago: "efectivo", updated_at: new Date().toISOString() };
  state.merchants[1].is_open = false;
  await say("sí");
  assert.equal(state.created.length, 0);
  assert.match(state.sent[0], /negocio cerró/);
  assert.doesNotMatch(state.sent[0], /Tortillas/);
});

test("sauces are asked before the address and travel with the order", async t => {
  const { state, say } = harness(t);
  state.products.push({ id: ALITAS, merchant_id: ids.neg1, name: "Alitas x6", price: 120 });
  await say("2 órdenes de alitas", gemini([{ id: ALITAS, quantity: 2 }]));
  let r = await say("sí");
  assert.equal(r.etapa, "salsas");
  assert.match(state.sent[1], /elige 2 salsas/);
  r = await say("buffalo");
  assert.equal(r.etapa, "salsas", "one sauce is not enough for two orders");
  r = await say("una buffalo y una de mango");
  assert.equal(r.etapa, "direccion");
  await say("Calle Encino 12, Lomas");
  await say("transferencia");
  assert.match(state.sent.at(-1), /Alitas x6 \(Buffalo, Mango Habanero\)/);
  await say("si");
  const p = state.created[0].p_pedidos[0];
  assert.equal(p.items_detalle[0].nombre, "Alitas x6 (Buffalo, Mango Habanero)");
  assert.match(p.detalle, /^2 × Alitas x6 \(Buffalo, Mango Habanero\) \(\$240\)/);
  assert.match(p.detalle, /Cliente por WhatsApp: Vecina · \+15555550123/);
});

test("sauce reader understands counts and names", () => {
  assert.deepEqual(leerSalsas("2 buffalo y una de mango"), ["Buffalo", "Buffalo", "Mango Habanero"]);
  assert.deepEqual(leerSalsas("BBQ"), ["BBQ Clásica"]);
  assert.deepEqual(leerSalsas("la que sea"), []);
});

test("asking for a person works even while an order waits for a courier", async t => {
  const { state, say } = harness(t);
  state.estado = { conversation_id: ids.conversation, etapa: "en_curso", borrador: [], historial: [], updated_at: new Date().toISOString() };
  state.links = [{ pedido_id: ids.pedido, conversation_id: ids.conversation }];
  state.pedido.estatus = "pendiente";
  const r = await say("quiero hablar con una persona", () => assert.fail("no model"));
  assert.equal(r.etapa, "humano");
  assert.match(state.sent[0], /alguien del equipo/);
});

test("a reply Meta rejected is sent again on retry with the same text", async t => {
  const { state } = harness(t);
  const inbound = { direction: "in", kind: "text", body: "sí", wa_message_id: "wamid.fail", conversation_id: ids.conversation };
  const nonce = nonceFrom("bot:wamid.fail");
  state.nonces.set(nonce, "¡Listo! Tu pedido quedó registrado por $130.");
  state.failed.add(nonce);
  const r = await responderConBot(config, inbound, { consultar: () => assert.fail("no model") });
  assert.equal(r.resent, true);
  assert.deepEqual(state.sent, ["¡Listo! Tu pedido quedó registrado por $130."]);
  const again = await responderConBot(config, inbound, { consultar: () => assert.fail("no model") });
  assert.equal(again.skipped, "answered");
});

// The server copy of the catalog rules must match the app's TypeScript sources.
async function cargarTs(nombre) {
  const fuente = readFileSync(new URL("../src/" + nombre, import.meta.url), "utf8");
  const js = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const dir = mkdtempSync(join(tmpdir(), "reglas-"));
  const archivo = join(dir, nombre.replace(/\.ts$/, ".mjs"));
  writeFileSync(archivo, js);
  return import(pathToFileURL(archivo).href);
}
test("server catalog rules match src/horarioNegocio.ts, priceGuard.ts and productOptions.ts", async () => {
  const horario = await cargarTs("horarioNegocio.ts");
  const precio = await cargarTs("priceGuard.ts");
  const opciones = await cargarTs("productOptions.ts");
  const negocios = [
    { is_open: true }, { is_open: false }, {},
    { horario_apertura: "09:00", horario_cierre: "21:00" },
    { horario_apertura: "18:00", horario_cierre: "02:00" },
    { horario_semanal: [{ dia: 1, apertura: "08:00", cierre: "16:00" }, { dia: 5, apertura: "19:00", cierre: "03:00" }] },
    { horario_semanal: [{ dia: 0, apertura: "10:00", cierre: "10:00" }] },
  ];
  for (let h = 0; h < 7 * 24 * 4; h++) {
    const ahora = new Date(Date.UTC(2026, 11, 27, 6, 0) + h * 15 * 60 * 1000);
    for (const n of negocios) assert.equal(reglas.negocioAbierto(n, ahora), horario.negocioAbierto(n, ahora), JSON.stringify(n) + " " + ahora.toISOString());
  }
  for (const v of [null, undefined, "", " ", "0", 0, -1, 1, "12.5", "abc", NaN, Infinity, {}, true]) {
    assert.equal(reglas.tienePrecioConfirmado(v), precio.tienePrecioConfirmado(v), String(v));
  }
  assert.deepEqual(reglas.SALSAS_WINGS_ARMY, opciones.SALSAS_WINGS_ARMY);
  const fuente = readFileSync(new URL("../src/productOptions.ts", import.meta.url), "utf8");
  for (const id of new Set([ALITAS, OCULTO, "p1", ...(fuente.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g) ?? [])])) {
    assert.equal(reglas.salsasPorUnidad(id), opciones.salsasPorUnidad(id), id);
    assert.equal(reglas.esProductoOculto(id), opciones.esProductoOculto(id), id);
  }
  assert.equal(reglas.resumenSalsas(["Buffalo", "BBQ Clásica", "Buffalo"]), opciones.resumenSalsas(["Buffalo", "BBQ Clásica", "Buffalo"]));
});
