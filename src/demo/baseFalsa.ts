/* SOLO PARA PROBAR. Base de mentira con datos inventados: no se conecta a Supabase. No fusionar. */
type Fila = Record<string, any>;
const CLAVE = "changuito-demo-comision-v1";
const USUARIOS: Record<string, Fila> = {
  cliente: { id: "c0000000-0000-4000-8000-000000000001", email: "ana@demo.test", nombre: "Ana Prueba", rol: "cliente", telefono: null },
  repartidor: { id: "d0000000-0000-4000-8000-000000000001", email: "beto@demo.test", nombre: "Beto Prueba", rol: "repartidor", telefono: null },
  admin: { id: "b0000000-0000-4000-8000-000000000001", email: "admin@demo.test", nombre: "Gallo (prueba)", rol: "admin", telefono: null },
  tacos: { id: "e1000000-0000-4000-8000-000000000001", email: "tacos@demo.test", nombre: "Tacos de Prueba", rol: "negocio", telefono: null },
  cafe: { id: "e1000000-0000-4000-8000-000000000002", email: "cafe@demo.test", nombre: "Café de Prueba", rol: "negocio", telefono: null },
};
const T = "a0000000-0000-4000-8000-000000000001", C = "a0000000-0000-4000-8000-000000000002", M = "a0000000-0000-4000-8000-000000000003", S = "a0000000-0000-4000-8000-000000000004";
function negocio(id: string, name: string, category: string, commission = 0.15): Fila {
  return { id, name, category, rating: 4.8, delivery_time: "30-40 min", image_url: null, is_open: true, phone_number: "0000000000", commission, horario_apertura: null, horario_cierre: null, horario_semanal: null };
}
function producto(n: number, merchant_id: string, name: string, price: number, category: string): Fila {
  return { id: "e0000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0"), merchant_id, name, price, category, description: "Producto inventado para probar.", image_url: null, is_available: true, is_featured: n % 4 === 1 };
}
function venta(n: number, negocio_id: string, negocio_nombre: string, items: [string, number, number][], tasa: number, forma_pago: string, estatus: string, minutos: number): Fila {
  const subtotal = items.reduce(function (s, i) { return s + i[2]; }, 0);
  const comision = Math.round(subtotal * tasa * 100) / 100;
  return { id: "60000000-0000-4000-8000-00000000000" + n, created_at: new Date(Date.now() - minutos * 60000).toISOString(), cliente_id: USUARIOS.cliente.id, cliente_email: "ana@demo.test", repartidor_id: null, negocio_id, negocio_nombre, items_detalle: items.map(function (i) { return { nombre: i[0], cantidad: i[1], importe: i[2] }; }), subtotal, costo_envio: 50, total_pagar: subtotal + 50, estatus, canal: "webapp", forma_pago, direccion: "Calle Inventada 12", ganancia_admin: comision, ganancia_negocio: subtotal - comision };
}
const INICIO = function (): Record<string, Fila[]> {
  return {
    merchants: [negocio(T, "Tacos de Prueba", "taqueria"), negocio(C, "Café de Prueba", "cafeteria", 0.1), negocio("a0000000-0000-4000-8000-000000000005", "Pizzas de Prueba", "pizzeria"), negocio("a0000000-0000-4000-8000-000000000006", "Hamburguesas de Prueba", "hamburguesas"), negocio(M, "Farmacia de Prueba", "mandaditos"), negocio(S, "Súper de Prueba", "tiendita")],
    products: [
      producto(1, T, "Orden de pastor", 95, "Tacos"), producto(2, T, "Gringa", 78.5, "Tacos"), producto(3, T, "Agua de jamaica", 30, "Bebidas"),
      producto(4, C, "Capuchino", 55, "Café"), producto(5, C, "Panqué de elote", 48, "Pan"),
      producto(6, S, "Leche 1 L", 29, "Lácteos"), producto(7, S, "Pan de caja", 52, "Panadería"),
    ],
    fraccionamientos: [["Cluster Girasol (prueba)", 50], ["Cluster Nopal (prueba)", 65], ["Torre Bugambilia (prueba)", 70], ["Parque Jacaranda (prueba)", 80]]
      .map(function (f, i) { return { id: "f0000000-0000-4000-8000-00000000000" + (i + 1), nombre: f[0], costo_envio: f[1], activo: true }; }),
    perfiles: Object.values(USUARIOS).map(function (u) { return { ...u }; }),
    direcciones_cliente: [{ id: "90000000-0000-4000-8000-000000000001", cliente_id: USUARIOS.cliente.id, alias: "Casa (ya guardada)", calle: "Calle Inventada", numero_casa: "12", referencias: "portón negro", preferencias_entrega: null, es_principal: true, fraccionamiento_id: null, fraccionamiento_nombre: null }],
    merchant_admins: [{ id: "1", merchant_id: T, user_id: USUARIOS.tacos.id, rol: "owner" }, { id: "2", merchant_id: C, user_id: USUARIOS.cafe.id, rol: "owner" }],
    negocio_comision: [],
    pedidos: [
      venta(1, T, "Tacos de Prueba", [["Orden de pastor", 1, 95], ["Agua de jamaica", 1, 55]], 0.15, "transferencia", "entregado", 40),
      venta(2, T, "Tacos de Prueba", [["Gringa", 2, 157]], 0.15, "efectivo", "pendiente", 8),
      venta(3, C, "Café de Prueba", [["Capuchino", 2, 110]], 0.1, "efectivo", "entregado", 65),
    ],
    pedido_contacto: [], monedero_cliente: [],
  };
};
let base: Record<string, Fila[]>;
try { base = JSON.parse(localStorage.getItem(CLAVE) ?? "null") ?? INICIO(); } catch { base = INICIO(); }
const canal = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CLAVE);
const oyentes = new Set<{ tabla: string; f: (p: any) => void }>();
function avisar(tabla: string, fila?: Fila) { oyentes.forEach(function (o) { if (o.tabla === tabla) o.f({ eventType: "UPDATE", new: fila ?? {}, old: {} }); }); }
function guardar(tabla: string, fila?: Fila) {
  try { localStorage.setItem(CLAVE, JSON.stringify(base)); } catch { /* lleno */ }
  avisar(tabla, fila); canal?.postMessage(tabla);
}
if (canal) canal.onmessage = function (e) { try { base = JSON.parse(localStorage.getItem(CLAVE) ?? "null") ?? base; } catch { /* igual */ } avisar(String(e.data)); };

let rolPuesto = "admin";
try { rolPuesto = localStorage.getItem(CLAVE + "-rol") ?? "admin"; } catch { /* sin memoria */ }
export function rolActual(): string { return rolPuesto; }
function yo(): Fila { return USUARIOS[rolActual()] ?? USUARIOS.cliente; }
export function verComo(rol: string) { rolPuesto = rol; try { localStorage.setItem(CLAVE + "-rol", rol); } catch { /* sin memoria */ } }
export function empezarDeNuevo() { localStorage.removeItem(CLAVE); localStorage.removeItem("changuito-cart"); localStorage.removeItem(CLAVE + "-rol"); window.location.reload(); }

// Mismo permiso que la base real: cada quien ve solo lo suyo.
function visible(tabla: string, f: Fila): boolean {
  const u = yo();
  if (u.rol === "admin") return true;
  const mios = base.merchant_admins.filter(function (x) { return x.user_id === u.id; }).map(function (x) { return x.merchant_id; });
  if (tabla === "negocio_comision") return mios.includes(f.negocio_id);
  if (tabla === "pedidos" && u.rol === "negocio") return mios.includes(f.negocio_id);
  if (tabla === "pedidos") return f.cliente_id === u.id || (u.rol === "repartidor" && (f.repartidor_id === u.id || (f.estatus === "pendiente" && !f.repartidor_id)));
  if (tabla === "pedido_contacto") {
    const p = base.pedidos.find(function (x) { return x.id === f.pedido_id; });
    return !!p && (p.cliente_id === u.id || (p.repartidor_id === u.id && ["pendiente", "en_camino"].includes(p.estatus)));
  }
  if (tabla === "perfiles") return f.id === u.id;
  return true;
}
function consulta(tabla: string): any {
  const filtros: ((f: Fila) => boolean)[] = [], ordenes: [string, boolean][] = [];
  let accion = "select", datos: any = null, limite = Infinity, desde = 0, uno = "", contar = false, cabeza = false;
  function correr() {
    const filas = (base[tabla] ??= []);
    if (accion === "insert" || accion === "upsert") {
      const nuevas = (Array.isArray(datos) ? datos : [datos]).map(function (d: Fila) { return { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...d }; });
      nuevas.forEach(function (n: Fila) { const i = filas.findIndex(function (f) { return tabla === "negocio_comision" ? f.negocio_id === n.negocio_id : f.id === n.id; }); if (i >= 0) filas[i] = { ...filas[i], ...n }; else filas.push(n); });
      guardar(tabla);
      return { data: uno ? nuevas[0] : nuevas, error: null, count: nuevas.length };
    }
    let r = filas.filter(function (f) { return visible(tabla, f) && filtros.every(function (q) { return q(f); }); });
    if (accion === "update") { r.forEach(function (f) { Object.assign(f, datos); }); guardar(tabla, r[0]); }
    if (accion === "delete") { base[tabla] = filas.filter(function (f) { return !r.includes(f); }); guardar(tabla); }
    r = r.map(function (f) { return tabla === "products" ? { ...f, merchants: base.merchants.find(function (m) { return m.id === f.merchant_id; }) } : { ...f }; });
    const total = r.length;
    r.sort(function (a, b) { for (const [c, asc] of ordenes) { if (a[c] === b[c]) continue; return (a[c] > b[c] ? 1 : -1) * (asc ? 1 : -1); } return 0; });
    r = r.slice(desde, desde + limite);
    return { data: cabeza ? null : uno ? r[0] ?? null : r, error: uno === "single" && !r[0] ? { code: "PGRST116", message: "Sin datos" } : null, count: contar ? total : null };
  }
  const q: any = {
    select: function (_c?: string, o?: any) { contar = !!o?.count; cabeza = !!o?.head; return q; },
    insert: function (d: any) { accion = "insert"; datos = d; return q; }, upsert: function (d: any) { accion = "upsert"; datos = d; return q; },
    update: function (d: any) { accion = "update"; datos = d; return q; }, delete: function () { accion = "delete"; return q; },
    eq: function (c: string, v: any) { filtros.push(function (f) { return f[c] === v; }); return q; }, neq: function (c: string, v: any) { filtros.push(function (f) { return f[c] !== v; }); return q; },
    in: function (c: string, v: any[]) { filtros.push(function (f) { return v.includes(f[c]); }); return q; }, gte: function (c: string, v: any) { filtros.push(function (f) { return f[c] >= v; }); return q; },
    ilike: function (c: string, v: string) { const t = v.replace(/%/g, "").toLowerCase(); filtros.push(function (f) { return String(f[c]).toLowerCase().includes(t); }); return q; },
    is: function (c: string, v: any) { filtros.push(function (f) { return (f[c] ?? null) === v; }); return q; },
    order: function (c: string, o?: any) { ordenes.push([c, o?.ascending !== false]); return q; }, limit: function (n: number) { limite = n; return q; }, range: function (a: number, b: number) { desde = a; limite = b - a + 1; return q; },
    single: function () { uno = "single"; return q; }, maybeSingle: function () { uno = "quizas"; return q; },
    then: function (bien: any, mal: any) { return new Promise(function (ok) { setTimeout(ok, 120); }).then(correr).then(bien, mal); },
  };
  return new Proxy(q, { get: function (o, k) { return k in o ? o[k as string] : function () { return q; }; } });
}
// Lo mismo que hace la base real con cada pedido nuevo.
function reparto(negocioId: string, subtotal: number) {
  const apagado = base.negocio_comision.some(function (x) { return x.negocio_id === negocioId && !x.cobra; });
  const tasa = apagado ? 0 : base.merchants.find(function (m) { return m.id === negocioId; })?.commission ?? 0.1;
  const comision = Math.round(subtotal * tasa * 100) / 100;
  return { ganancia_admin: comision, ganancia_negocio: subtotal - comision };
}
function crearPedidos(a: Fila, clienteId: string) {
  const zona = base.fraccionamientos.find(function (f) { return f.id === a.p_fraccionamiento_id; });
  const envio = (zona ? zona.costo_envio : 50) + (a.p_pedidos.length - 1) * 15;
  const ids = a.p_pedidos.map(function (p: Fila, i: number) {
    const subtotal = p.items.reduce(function (s: number, x: Fila) { return s + x.importe; }, 0), costo = i === 0 ? envio : 0;
    const fila = { id: crypto.randomUUID(), created_at: new Date().toISOString(), cliente_id: clienteId, cliente_email: "ana@demo.test", repartidor_id: null, negocio_id: p.negocio_id, negocio_nombre: base.merchants.find(function (m) { return m.id === p.negocio_id; })?.name, items_detalle: p.items, detalle: p.items.map(function (x: Fila) { return x.cantidad + " × " + x.nombre + (x.importe ? "" : " · por cotizar") + " ($" + x.importe + ")"; }).join("\n") + "\nEnvío: " + (i === 0 ? "$" + costo + " (" + (zona?.nombre ?? "zona por confirmar") + ")" : "va en el primer pedido") + "\nCliente por la app: " + (clienteId === USUARIOS.cliente.id ? "Ana Prueba" : "Carla Prueba"), subtotal, costo_envio: costo, total_pagar: subtotal + costo, estatus: "pendiente", canal: "webapp", forma_pago: a.p_forma_pago, direccion: a.p_direccion, fraccionamiento: zona?.nombre ?? null, ...reparto(p.negocio_id, subtotal) };
    base.pedidos.push(fila);
    base.pedido_contacto.push({ pedido_id: fila.id, telefono: a.p_telefono, instrucciones: a.p_instrucciones, created_at: fila.created_at });
    return fila.id;
  });
  guardar("pedidos");
  return { ok: true, pedido_ids: ids };
}
async function rpc(nombre: string, a: Fila): Promise<any> {
  await new Promise(function (ok) { setTimeout(ok, 250); });
  const bien = function (data: any) { return { data, error: null }; };
  if (nombre === "crear_pedidos_app") return bien(crearPedidos(a, yo().id));
  const p = base.pedidos.find(function (x) { return x.id === (a?.p_pedido_id ?? a?.p_id); });
  if (nombre === "tomar_pedido_repartidor" && p) { if (p.repartidor_id) return bien({ ok: false, error: "Pedido no disponible." }); p.repartidor_id = yo().id; p.estatus = "en_camino"; guardar("pedidos", p); return bien({ ok: true }); }
  if (nombre === "cambiar_estatus_pedido" && p) { p.estatus = a.p_estatus; guardar("pedidos", p); return bien({ ok: true }); }
  if (nombre === "registrar_volante" && p) { p.volante = a.p_volante; guardar("pedidos", p); return bien(true); }
  return { data: null, error: { code: "PGRST202", message: "No existe en la prueba" } };
}
export function simularPedido() {
  crearPedidos({ p_pedidos: [{ negocio_id: T, items: [{ nombre: "Orden de pastor", cantidad: 2, importe: 190 }] }], p_telefono: "2220000000", p_instrucciones: "Referencias: casa azul · Avisar en caseta", p_forma_pago: "efectivo", p_direccion: "Av. Imaginaria 45, Cluster Nopal (prueba)", p_fraccionamiento_id: "f0000000-0000-4000-8000-000000000002" }, "c0000000-0000-4000-8000-000000000007");
}
export function sesion() { const u = yo(); return { access_token: "demo", user: { id: u.id, email: u.email } }; }
export function createClient(..._a: any[]): any {
  return {
    from: consulta, rpc,
    auth: {
      getSession: async function () { return { data: { session: sesion() }, error: null }; },
      getUser: async function () { return { data: { user: sesion().user }, error: null }; },
      onAuthStateChange: function (f: any) { setTimeout(function () { f("SIGNED_IN", sesion()); }, 0); return { data: { subscription: { unsubscribe: function () {} } } }; },
      signOut: async function () { return { error: null }; }, signInWithPassword: async function () { return { data: {}, error: null }; },
      signUp: async function () { return { data: {}, error: { message: "En la prueba no se crean cuentas." } }; }, signInAnonymously: async function () { return { data: {}, error: null }; }, resend: async function () { return { error: null }; },
    },
    channel: function () {
      const mios: any[] = [];
      const c: any = { on: function (_t: string, o: any, f: any) { const x = { tabla: o?.table, f }; mios.push(x); oyentes.add(x); return c; }, subscribe: function (f?: any) { setTimeout(function () { f?.("SUBSCRIBED"); }, 0); return c; }, unsubscribe: function () { mios.forEach(function (x) { oyentes.delete(x); }); }, send: async function () {}, track: async function () {} };
      return c;
    },
    removeChannel: async function (c: any) { c?.unsubscribe?.(); },
    storage: { from: function () { return { getPublicUrl: function () { return { data: { publicUrl: "" } }; }, upload: async function () { return { data: null, error: { message: "En la prueba no se suben archivos." } }; }, createSignedUrl: async function () { return { data: null, error: null }; }, remove: async function () { return { error: null }; } }; } },
  };
}
// En la prueba WhatsApp no se abre solo (está el botón) y nada llega al servidor,
// salvo la pregunta de si hay pago en línea.
window.open = function () { return null; } as typeof window.open;
const pedirRed = window.fetch.bind(window);
window.fetch = function (entrada: RequestInfo | URL, opciones?: RequestInit) {
  const u = new URL(typeof entrada === "string" || entrada instanceof URL ? String(entrada) : entrada.url, window.location.href);
  if (u.pathname.startsWith("/api/") && !u.pathname.endsWith("/mercadopago/status")) {
    return Promise.resolve(new Response(JSON.stringify({ error: "Apagado en la prueba." }), { status: 503, headers: { "Content-Type": "application/json" } }));
  }
  return pedirRed(entrada, opciones);
};
