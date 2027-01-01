import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { afterEach, mock, test } from "node:test";
import { handleMercadoPagoRequest } from "../server/mercadoPago.js";

const ids = {
  customer: "123e4567-e89b-42d3-a456-426614174000",
  merchant: "223e4567-e89b-42d3-a456-426614174001",
  product: "323e4567-e89b-42d3-a456-426614174002",
  checkout: "423e4567-e89b-42d3-a456-426614174003",
};

process.env.VITE_SUPABASE_URL = "https://fixture.supabase.co";
process.env.VITE_SUPABASE_ANON_KEY = "fixture-anon";
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service-role";
process.env.MERCADOPAGO_ACCESS_TOKEN = "fixture-test-token";

afterEach(function () {
  mock.restoreAll();
  delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
  delete process.env.VERCEL;
  delete process.env.MERCADOPAGO_MODE;
});

function createResponse() {
  const response = {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(value) {
      this.body = value ?? "";
    },
    json() {
      return JSON.parse(this.body);
    },
  };
  return response;
}

function createRequest(action, options = {}) {
  const headers = {
    "content-type": "application/json",
    ...(options.headers ?? {}),
  };
  return {
    method: options.method ?? (action === "status" ? "GET" : "POST"),
    url: options.url ?? "/api/mercadopago/" + action,
    headers,
    body: options.body,
    socket: { remoteAddress: "127.0.0.1" },
  };
}

test("payment preference uses live catalog prices and creates no order before approval", async function () {
  let checkoutBody;
  let preferenceBody;
  const clientIp = "192.0.2.10";
  mock.method(globalThis, "fetch", async function (input, init = {}) {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      return new Response(JSON.stringify({ id: ids.customer, email: "customer@example.test" }), {
        status: 200,
      });
    }
    if (url.pathname === "/rest/v1/products") {
      return new Response(JSON.stringify([{
        id: ids.product,
        merchant_id: ids.merchant,
        name: "Producto real",
        price: 100,
        is_available: true,
      }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/merchants") {
      return new Response(JSON.stringify([{
        id: ids.merchant,
        name: "Negocio de prueba",
        is_open: true,
      }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts" && init.method !== "POST" && init.method !== "PATCH") {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts" && init.method === "POST") {
      checkoutBody = JSON.parse(init.body);
      return new Response(JSON.stringify([{
        id: ids.checkout,
        ...checkoutBody,
      }]), { status: 201 });
    }
    if (url.pathname === "/checkout/preferences") {
      preferenceBody = JSON.parse(init.body);
      return new Response(JSON.stringify({
        id: "pref-test-1",
        sandbox_init_point: "https://sandbox.mercadopago.com.mx/checkout/test",
      }), { status: 201 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts" && init.method === "PATCH") {
      return new Response(null, { status: 204 });
    }
    throw new Error("Unexpected test request: " + url.pathname + " " + init.method);
  });

  const req = createRequest("create-preference", {
    headers: {
      authorization: "Bearer fixture-customer-token",
      origin: "https://sample.replit.dev",
      "x-forwarded-for": clientIp,
    },
    body: {
      items: [{ id: ids.product, quantity: 2, price: 0.01 }],
      address: "Calle de prueba 10",
      shipping_zone_id: null,
    },
  });
  const res = createResponse();
  await handleMercadoPagoRequest(req, res, "create-preference");

  assert.equal(res.statusCode, 200);
  assert.equal(res.json().total, 250);
  assert.equal(checkoutBody.total, 250);
  assert.equal(checkoutBody.orders_snapshot[0].items[0].precio_unitario, 100);
  assert.equal(preferenceBody.items[0].unit_price, 250);
  assert.equal(preferenceBody.external_reference, ids.checkout);
  const notificationUrl = new URL(preferenceBody.notification_url);
  assert.equal(notificationUrl.protocol, "https:");
  assert.equal(notificationUrl.pathname, "/api/mercadopago/webhook");
  assert.equal(res.json().mode, "test");
  assert.equal(res.json().init_point, "https://sandbox.mercadopago.com.mx/checkout/test");
});

test("payment webhook finalizes only a provider-confirmed MXN payment with matching amount", async function () {
  process.env.MERCADOPAGO_WEBHOOK_SECRET = "test-webhook-secret";
  process.env.MERCADOPAGO_MODE = "production";
  const paymentId = "9001";
  const requestId = "fixture-request-1";
  const timestamp = "1793360000000";
  const manifest = "id:" + paymentId + ";request-id:" + requestId + ";ts:" + timestamp + ";";
  const signature = createHmac("sha256", process.env.MERCADOPAGO_WEBHOOK_SECRET)
    .update(manifest)
    .digest("hex");
  let finalized = false;
  mock.method(globalThis, "fetch", async function (input, init = {}) {
    const url = new URL(String(input));
    if (url.hostname === "api.mercadopago.com" && url.pathname === "/v1/payments/9001") {
      return new Response(JSON.stringify({
        id: paymentId,
        status: "approved",
        live_mode: true,
        currency_id: "MXN",
        transaction_amount: 250,
        external_reference: ids.checkout,
      }), { status: 200 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts") {
      return new Response(JSON.stringify([{
        id: ids.checkout,
        cliente_id: ids.customer,
        total: 250,
        status: "pending",
        expires_at: "2099-01-01T00:00:00.000Z",
      }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/rpc/confirmar_checkout_mercadopago") {
      finalized = true;
      assert.equal(JSON.parse(init.body).p_mp_payment_id, paymentId);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url.pathname);
  });

  const req = createRequest("webhook", {
    url: "/api/mercadopago/webhook?data.id=9001&type=payment",
    headers: {
      "x-signature": "ts=" + timestamp + ",v1=" + signature,
      "x-request-id": requestId,
    },
    body: { data: { id: paymentId }, type: "payment" },
  });
  const res = createResponse();
  await handleMercadoPagoRequest(req, res, "webhook");

  assert.equal(res.statusCode, 200);
  assert.equal(finalized, true);
});

test("payment status requires the checkout owner", async function () {
  const res = createResponse();
  await handleMercadoPagoRequest(
    createRequest("status", { url: "/api/mercadopago/status?checkout_id=" + ids.checkout }),
    res,
    "status",
  );
  assert.equal(res.statusCode, 401);
});

// ── Modo de cobro (MERCADOPAGO_MODE) ───────────────────────────────────────

function preferenceFetch(preferenceResponse, capture = {}) {
  return async function (input, init = {}) {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") {
      return new Response(JSON.stringify({ id: ids.customer }), { status: 200 });
    }
    if (url.pathname === "/rest/v1/products") {
      return new Response(JSON.stringify([{
        id: ids.product, merchant_id: ids.merchant, name: "Producto real", price: 100, is_available: true,
      }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/merchants") {
      return new Response(JSON.stringify([{ id: ids.merchant, name: "Negocio", is_open: true }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts" && init.method === "POST") {
      return new Response(JSON.stringify([{ id: ids.checkout, ...JSON.parse(init.body) }]), { status: 201 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts" && init.method === "PATCH") {
      capture.patches = (capture.patches ?? []).concat([JSON.parse(init.body)]);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts") {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (url.pathname === "/checkout/preferences") {
      return new Response(JSON.stringify(preferenceResponse), { status: 201 });
    }
    throw new Error("Unexpected test request: " + url.pathname + " " + init.method);
  };
}

const BOTH_LINKS = {
  id: "pref-1",
  init_point: "https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-1",
  sandbox_init_point: "https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-1",
};

async function createPreferenceAs(ip) {
  const res = createResponse();
  await handleMercadoPagoRequest(createRequest("create-preference", {
    headers: { authorization: "Bearer fixture-customer-token", origin: "https://sample.replit.dev", "x-forwarded-for": ip },
    body: { items: [{ id: ids.product, quantity: 1 }], address: "Calle 1", shipping_zone_id: null },
  }), res, "create-preference");
  return res;
}

test("without MERCADOPAGO_MODE the checkout link is always the sandbox one", async function () {
  mock.method(globalThis, "fetch", preferenceFetch(BOTH_LINKS));
  const res = await createPreferenceAs("192.0.2.21");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().mode, "test");
  assert.equal(res.json().init_point, BOTH_LINKS.sandbox_init_point);
});

test("an unknown MERCADOPAGO_MODE value stays in test mode", async function () {
  process.env.MERCADOPAGO_MODE = "prod";
  mock.method(globalThis, "fetch", preferenceFetch(BOTH_LINKS));
  const res = await createPreferenceAs("192.0.2.22");
  assert.equal(res.json().mode, "test");
  assert.equal(res.json().init_point, BOTH_LINKS.sandbox_init_point);
});

test("MERCADOPAGO_MODE=production uses the real checkout link", async function () {
  process.env.MERCADOPAGO_MODE = "production";
  mock.method(globalThis, "fetch", preferenceFetch(BOTH_LINKS));
  const res = await createPreferenceAs("192.0.2.23");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().mode, "production");
  assert.equal(res.json().init_point, BOTH_LINKS.init_point);
});

test("test mode refuses a non-sandbox link and production refuses a sandbox or foreign link", async function () {
  mock.method(globalThis, "fetch", preferenceFetch({ id: "p", sandbox_init_point: BOTH_LINKS.init_point }));
  assert.equal((await createPreferenceAs("192.0.2.24")).statusCode, 502);
  mock.restoreAll();
  process.env.MERCADOPAGO_MODE = "production";
  mock.method(globalThis, "fetch", preferenceFetch({ id: "p", init_point: BOTH_LINKS.sandbox_init_point }));
  assert.equal((await createPreferenceAs("192.0.2.25")).statusCode, 502);
  mock.restoreAll();
  mock.method(globalThis, "fetch", preferenceFetch({ id: "p", init_point: "https://evil.example/mercadopago.com" }));
  assert.equal((await createPreferenceAs("192.0.2.26")).statusCode, 502);
});

function signedWebhook(paymentId) {
  process.env.MERCADOPAGO_WEBHOOK_SECRET = "test-webhook-secret";
  const requestId = "req-" + paymentId;
  const ts = "1793360000000";
  const v1 = createHmac("sha256", process.env.MERCADOPAGO_WEBHOOK_SECRET)
    .update("id:" + paymentId + ";request-id:" + requestId + ";ts:" + ts + ";").digest("hex");
  return createRequest("webhook", {
    url: "/api/mercadopago/webhook?data.id=" + paymentId + "&type=payment",
    headers: { "x-signature": "ts=" + ts + ",v1=" + v1, "x-request-id": requestId },
    body: { data: { id: paymentId }, type: "payment" },
  });
}

function webhookFetch(payment, state) {
  return async function (input) {
    const url = new URL(String(input));
    if (url.hostname === "api.mercadopago.com" && url.pathname.startsWith("/v1/payments/")) {
      return new Response(JSON.stringify(payment), { status: 200 });
    }
    if (url.pathname === "/rest/v1/mercadopago_checkouts") {
      return new Response(JSON.stringify([{
        id: ids.checkout, cliente_id: ids.customer, total: 250, status: "pending", expires_at: "2099-01-01T00:00:00.000Z",
      }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/rpc/confirmar_checkout_mercadopago") {
      state.finalized = true;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url.pathname);
  };
}

const APPROVED = { status: "approved", currency_id: "MXN", transaction_amount: 250, external_reference: ids.checkout };

test("in test mode an approved sandbox payment never confirms an order", async function () {
  const state = { finalized: false };
  mock.method(globalThis, "fetch", webhookFetch({ id: "9101", live_mode: false, ...APPROVED }, state));
  const res = createResponse();
  await handleMercadoPagoRequest(signedWebhook("9101"), res, "webhook");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().test, true);
  assert.equal(state.finalized, false);
});

test("in test mode even a live payment does not confirm an order", async function () {
  const state = { finalized: false };
  mock.method(globalThis, "fetch", webhookFetch({ id: "9102", live_mode: true, ...APPROVED }, state));
  const res = createResponse();
  await handleMercadoPagoRequest(signedWebhook("9102"), res, "webhook");
  assert.equal(state.finalized, false);
});

test("in production mode a sandbox (live_mode false) payment does not confirm an order", async function () {
  process.env.MERCADOPAGO_MODE = "production";
  const state = { finalized: false };
  mock.method(globalThis, "fetch", webhookFetch({ id: "9103", live_mode: false, ...APPROVED }, state));
  const res = createResponse();
  await handleMercadoPagoRequest(signedWebhook("9103"), res, "webhook");
  assert.equal(res.statusCode, 200);
  assert.equal(state.finalized, false);
});

test("on Vercel the webhook still rejects notices when MERCADOPAGO_WEBHOOK_SECRET is missing", async function () {
  process.env.VERCEL = "1";
  process.env.MERCADOPAGO_MODE = "production";
  mock.method(globalThis, "fetch", async function () { throw new Error("no network expected"); });
  const res = createResponse();
  await handleMercadoPagoRequest(createRequest("webhook", {
    url: "/api/mercadopago/webhook?data.id=9104&type=payment",
    body: { data: { id: "9104" }, type: "payment" },
  }), res, "webhook");
  assert.equal(res.statusCode, 503);
});

test("a webhook with a wrong signature is rejected", async function () {
  const req = signedWebhook("9105");
  req.headers["x-signature"] = "ts=1,v1=" + "0".repeat(64);
  mock.method(globalThis, "fetch", async function () { throw new Error("no network expected"); });
  const res = createResponse();
  await handleMercadoPagoRequest(req, res, "webhook");
  assert.equal(res.statusCode, 401);
});

test("status reports test_approved for a sandbox payment and creates no order", async function () {
  const state = { finalized: false };
  mock.method(globalThis, "fetch", async function (input) {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") return new Response(JSON.stringify({ id: ids.customer }), { status: 200 });
    if (url.pathname === "/v1/payments/search") {
      return new Response(JSON.stringify({ results: [{ id: "9106", live_mode: false, ...APPROVED }] }), { status: 200 });
    }
    return webhookFetch(null, state)(input);
  });
  const res = createResponse();
  await handleMercadoPagoRequest(createRequest("status", {
    url: "/api/mercadopago/status?checkout_id=" + ids.checkout,
    headers: { authorization: "Bearer fixture-customer-token" },
  }), res, "status");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().status, "test_approved");
  assert.equal(state.finalized, false);
});

test("the app only offers online payment when the server is fully configured", async function () {
  async function disponible() {
    const res = createResponse();
    await handleMercadoPagoRequest(createRequest("status", { url: "/api/mercadopago/status?disponible=1" }), res, "status");
    assert.equal(res.statusCode, 200);
    assert.deepEqual(Object.keys(res.json()), ["disponible"]);
    return res.json().disponible;
  }
  const entornoPrevio = process.env.VERCEL_ENV;
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  try {
    assert.equal(await disponible(), false, "falta la firma del webhook");
    process.env.MERCADOPAGO_WEBHOOK_SECRET = "fixture-secret";
    assert.equal(await disponible(), true);
    process.env.VERCEL_ENV = "production";
    assert.equal(await disponible(), false, "en producción no se ofrece el modo de prueba");
    process.env.MERCADOPAGO_MODE = "production";
    assert.equal(await disponible(), true);
    delete process.env.MERCADOPAGO_ACCESS_TOKEN;
    assert.equal(await disponible(), false, "falta el token");
  } finally {
    process.env.MERCADOPAGO_ACCESS_TOKEN = token;
    if (entornoPrevio === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = entornoPrevio;
  }
});
