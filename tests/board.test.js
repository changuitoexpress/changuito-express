import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { productionServer } from "../server/production.js";

test("GET /api/board requires a matching token", async function () {
  const oldToken = process.env.BOARD_TOKEN;
  process.env.BOARD_TOKEN = "board-test-token";
  const server = productionServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    assert.equal((await fetch(origin + "/api/board")).status, 401);
    assert.equal((await fetch(origin + "/api/board?token=wrong")).status, 401);
  } finally {
    if (oldToken === undefined) delete process.env.BOARD_TOKEN;
    else process.env.BOARD_TOKEN = oldToken;
    server.closeAllConnections();
    await new Promise(function (done) { server.close(done); });
  }
});

test("GET /api/board returns capped read-only order and WhatsApp summaries", async function () {
  const oldEnv = {
    BOARD_TOKEN: process.env.BOARD_TOKEN,
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  const oldFetch = globalThis.fetch;
  process.env.BOARD_TOKEN = "board-test-token";
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-only-test-key";

  const order = {
    id: "order-1",
    cliente_id: "customer-1",
    negocio_nombre: "Café de prueba",
    items_detalle: [{ nombre: "Cappuccino", cantidad: 2 }],
    total_pagar: 150,
    estatus: "en_camino",
    created_at: "2026-11-19T14:00:00.000Z",
  };
  const conversation = {
    id: "conversation-1",
    assigned_to: "courier-1",
    last_message_at: "2026-11-19T14:05:00.000Z",
    contact: { display_name: "Cliente CRM", phone: "5215555550123" },
  };
  const requests = [];
  globalThis.fetch = async function (input, options = {}) {
    const url = new URL(input);
    if (url.hostname === "127.0.0.1") return oldFetch(input, options);
    requests.push({ method: options.method || "GET", pathname: url.pathname });
    if (options.method === "HEAD") {
      return new Response(null, { status: 200, headers: { "content-range": "0-0/1" } });
    }
    if (url.pathname.endsWith("/pedidos")) return Response.json([order]);
    if (url.pathname.endsWith("/perfiles")) {
      return Response.json([
        { id: "customer-1", nombre: "Cliente App" },
        { id: "courier-1", nombre: "Repartidor CRM" },
      ]);
    }
    if (url.pathname.endsWith("/whatsapp_conversaciones")) return Response.json([conversation]);
    if (url.pathname.endsWith("/whatsapp_mensajes")) {
      return Response.json([{ body: "Ya voy en camino", kind: "text", created_at: conversation.last_message_at }]);
    }
    throw new Error("Unexpected Supabase request.");
  };

  const server = productionServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    const response = await fetch(origin + "/api/board?token=board-test-token");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.deepEqual(body.pedidos, [{
      id: "order-1",
      negocio: "Café de prueba",
      cliente: "Cliente App",
      productos: "2 × Cappuccino",
      total: 150,
      estado: "en_curso",
      canal: "app",
      creado_en: order.created_at,
    }]);
    assert.deepEqual(body.conversaciones, [{
      id: "conversation-1",
      cliente: "Cliente CRM",
      telefono_ultimos_4: "0123",
      repartidor: "Repartidor CRM",
      ultimo_mensaje: "Ya voy en camino",
      hora: conversation.last_message_at,
    }]);
    assert.deepEqual(body.contadores_hoy, {
      total_pedidos: 1,
      nuevo: 1,
      en_curso: 1,
      listo: 1,
      entregado: 1,
      cancelado: 1,
    });
    assert.ok(requests.every(function (request) {
      return ["GET", "HEAD"].includes(request.method);
    }));
  } finally {
    globalThis.fetch = oldFetch;
    for (const [key, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    server.closeAllConnections();
    await new Promise(function (done) { server.close(done); });
  }
});

test("GET /api/board returns empty order data when the orders table is missing", async function () {
  const oldEnv = {
    BOARD_TOKEN: process.env.BOARD_TOKEN,
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  const oldFetch = globalThis.fetch;
  process.env.BOARD_TOKEN = "board-test-token";
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-only-test-key";
  globalThis.fetch = async function (input) {
    const url = new URL(input);
    if (url.hostname === "127.0.0.1") return oldFetch(input);
    if (url.pathname.endsWith("/pedidos")) {
      return Response.json({ code: "PGRST205" }, { status: 404 });
    }
    if (url.pathname.endsWith("/whatsapp_conversaciones")) return Response.json([]);
    throw new Error("Unexpected Supabase request.");
  };

  const server = productionServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    const response = await fetch(origin + "/api/board?token=board-test-token");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.pedidos, []);
    assert.deepEqual(body.contadores_hoy, {
      total_pedidos: 0,
      nuevo: 0,
      en_curso: 0,
      listo: 0,
      entregado: 0,
      cancelado: 0,
    });
  } finally {
    globalThis.fetch = oldFetch;
    for (const [key, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    server.closeAllConnections();
    await new Promise(function (done) { server.close(done); });
  }
});
