import { timingSafeEqual } from "node:crypto";

const TIME_ZONE = "America/Mexico_City";

class MissingTableError extends Error {}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(body));
}

function isAuthorized(value) {
  const expected = process.env.BOARD_TOKEN;
  if (!expected || !value || value.length > 4096) return false;
  const receivedBytes = Buffer.from(value);
  const expectedBytes = Buffer.from(expected);
  return receivedBytes.length === expectedBytes.length &&
    timingSafeEqual(receivedBytes, expectedBytes);
}

async function requestSupabase(path, options = {}) {
  const origin = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!origin || !key) throw new Error("Supabase server configuration is unavailable.");

  const response = await fetch(new URL("/rest/v1/" + path, origin), {
    method: options.method || "GET",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      ...(options.count ? { Prefer: "count=exact" } : {}),
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const error = await response.json().catch(function () { return null; });
    if (response.status === 404 || error?.code === "PGRST205" || error?.code === "42P01") {
      throw new MissingTableError("A requested board table is not installed.");
    }
    throw new Error("Supabase could not read board data.");
  }
  return response;
}

async function readRows(path) {
  const response = await requestSupabase(path);
  return response.json();
}

async function exactCount(filters) {
  const params = new URLSearchParams({ select: "id", ...filters });
  params.set("limit", "1");
  const response = await requestSupabase("pedidos?" + params.toString(), {
    method: "HEAD",
    count: true,
  });
  const contentRange = response.headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+|\*)$/);
  return match && match[1] !== "*" ? Number(match[1]) : 0;
}

function dateKeyInZone(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(function (part) {
    return [part.type, part.value];
  }));
  return values.year + "-" + values.month + "-" + values.day;
}

function zonedMidnight(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  let instant = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(instant));
    const values = Object.fromEntries(parts.map(function (part) {
      return [part.type, part.value];
    }));
    const observed = Date.UTC(
      Number(values.year), Number(values.month) - 1, Number(values.day),
      Number(values.hour), Number(values.minute), Number(values.second),
    );
    instant += target - observed;
  }
  return new Date(instant).toISOString();
}

function getDateBounds() {
  const todayKey = dateKeyInZone(new Date());
  const todayUtc = new Date(todayKey + "T00:00:00Z");
  const yesterdayUtc = new Date(todayUtc.getTime() - 86400000);
  const tomorrowUtc = new Date(todayUtc.getTime() + 86400000);
  const yesterdayKey = yesterdayUtc.toISOString().slice(0, 10);
  const tomorrowKey = tomorrowUtc.toISOString().slice(0, 10);
  return {
    todayStart: zonedMidnight(todayKey),
    tomorrowStart: zonedMidnight(tomorrowKey),
    twoDaysStart: zonedMidnight(yesterdayKey),
    todayKey,
  };
}

function orderState(status) {
  const normalized = String(status || "").trim().toLowerCase();
  if (["pendiente", "nuevo"].includes(normalized)) return "nuevo";
  if (["listo", "listo_para_entregar", "ready"].includes(normalized)) return "listo";
  if (["entregado", "delivered"].includes(normalized)) return "entregado";
  if (["cancelado", "cancelled", "canceled"].includes(normalized)) return "cancelado";
  return "en_curso";
}

function productSummary(items) {
  if (!Array.isArray(items) || items.length === 0) return "Sin detalle de productos";
  const parts = items.slice(0, 20).map(function (item) {
    if (typeof item === "string") return item.trim();
    if (!item || typeof item !== "object") return "";
    const name = item.nombre || item.producto || item.name || item.title || "";
    if (!name) return "";
    const quantity = Number(item.cantidad ?? item.quantity ?? 1);
    return (Number.isFinite(quantity) && quantity > 1 ? quantity + " × " : "") + String(name);
  }).filter(Boolean);
  return (parts.join(", ") || "Sin detalle de productos").slice(0, 500);
}

function idFilter(values) {
  return encodeURIComponent("in.(" + values.join(",") + ")");
}

async function loadProfiles(ids) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (!uniqueIds.length) return new Map();
  const rows = await readRows("perfiles?select=id,nombre&id=" + idFilter(uniqueIds));
  return new Map(rows.map(function (row) { return [row.id, row.nombre || ""]; }));
}

async function loadOrders(bounds) {
  const params = new URLSearchParams({
    select: "id,cliente_id,negocio_nombre,items_detalle,total_pagar,estatus,created_at",
    canal: "eq.webapp",
    and: "(created_at.gte." + bounds.twoDaysStart + ",created_at.lt." + bounds.tomorrowStart + ")",
    order: "created_at.desc",
    limit: "30",
  });
  const rows = await readRows("pedidos?" + params.toString());
  const names = await loadProfiles(rows.map(function (row) { return row.cliente_id; }));
  return rows.map(function (row) {
    return {
      id: row.id,
      negocio: row.negocio_nombre || "Sin negocio",
      cliente: names.get(row.cliente_id) || "Cliente",
      productos: productSummary(row.items_detalle),
      total: Number(row.total_pagar) || 0,
      estado: orderState(row.estatus),
      canal: "app",
      creado_en: row.created_at,
    };
  });
}

async function loadLatestMessage(conversationId) {
  const messages = await readRows(
    "whatsapp_mensajes?select=body,kind,created_at&conversation_id=eq." +
    encodeURIComponent(conversationId) + "&order=created_at.desc&limit=1",
  );
  const message = messages[0];
  if (!message) return { text: "", time: null };
  const text = message.body?.trim() || (message.kind === "image" ? "Foto" : "");
  return { text: text.slice(0, 500), time: message.created_at || null };
}

async function loadConversations() {
  const rows = await readRows(
    "whatsapp_conversaciones?select=id,assigned_to,last_message_at,contact:whatsapp_contactos(phone,display_name)" +
    "&order=last_message_at.desc&limit=20",
  );
  if (!rows.length) return [];

  const courierNames = await loadProfiles(rows.map(function (row) { return row.assigned_to; }));
  const latestMessages = await Promise.all(rows.map(function (row) {
    return loadLatestMessage(row.id);
  }));
  return rows.map(function (row, index) {
    const phone = String(row.contact?.phone || "");
    const latest = latestMessages[index];
    return {
      id: row.id,
      cliente: row.contact?.display_name || "Cliente",
      telefono_ultimos_4: phone.slice(-4),
      repartidor: row.assigned_to ? (courierNames.get(row.assigned_to) || null) : null,
      ultimo_mensaje: latest.text,
      hora: latest.time || row.last_message_at || null,
    };
  });
}

async function loadTodayCounts(bounds) {
  const total_pedidos = await exactCount({
    created_at: "gte." + bounds.todayStart,
    canal: "eq.webapp",
    and: "(created_at.lt." + bounds.tomorrowStart + ")",
  });
  async function countStatus(statuses) {
    const params = new URLSearchParams({
      select: "id",
      created_at: "gte." + bounds.todayStart,
      canal: "eq.webapp",
      estatus: "in.(" + statuses.join(",") + ")",
      and: "(created_at.lt." + bounds.tomorrowStart + ")",
    });
    params.set("limit", "1");
    const response = await requestSupabase("pedidos?" + params.toString(), {
      method: "HEAD",
      count: true,
    });
    const match = (response.headers.get("content-range") || "").match(/\/(\d+|\*)$/);
    return match && match[1] !== "*" ? Number(match[1]) : 0;
  }
  const [nuevo, en_curso, listo, entregado, cancelado] = await Promise.all([
    countStatus(["pendiente", "nuevo"]),
    countStatus(["en_camino", "preparando", "en curso", "en_curso"]),
    countStatus(["listo", "listo_para_entregar", "ready"]),
    countStatus(["entregado", "delivered"]),
    countStatus(["cancelado", "cancelled", "canceled"]),
  ]);
  return { total_pedidos, nuevo, en_curso, listo, entregado, cancelado };
}

export async function handleBoard(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    sendJson(res, 405, { error: "Método no permitido." });
    return;
  }
  const url = new URL(req.url, "https://board.invalid");
  if (!isAuthorized(url.searchParams.get("token"))) {
    sendJson(res, 401, { error: "No autorizado." });
    return;
  }

  const bounds = getDateBounds();
  try {
    const [pedidos, conversaciones, contadores_hoy] = await Promise.all([
      loadOrders(bounds).catch(function (error) {
        if (error instanceof MissingTableError) return [];
        throw error;
      }),
      loadConversations().catch(function (error) {
        if (error instanceof MissingTableError) return [];
        throw error;
      }),
      loadTodayCounts(bounds).catch(function (error) {
        if (error instanceof MissingTableError) {
          return { total_pedidos: 0, nuevo: 0, en_curso: 0, listo: 0, entregado: 0, cancelado: 0 };
        }
        throw error;
      }),
    ]);
    sendJson(res, 200, { pedidos, conversaciones, contadores_hoy });
  } catch {
    sendJson(res, 503, { error: "No se pudo leer la información del tablero." });
  }
}
