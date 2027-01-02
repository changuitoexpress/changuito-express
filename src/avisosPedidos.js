/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Reglas del aviso de pedido nuevo (administrador y repartidor). Sin pantalla ni red.

// Un pedido que lleva más de tres horas esperando ya no es «nuevo».
export const VIGENCIA_MS = 3 * 60 * 60 * 1000;
export const CADA_MS = 30 * 1000;
// El sonido se repite hasta que alguien lo atiende, pero no para siempre.
export const REPETIR_CADA_MS = 15 * 1000;
export const MAX_SONIDOS = 12;
const MAX_GUARDADOS = 200;

/** Pedidos que esperan repartidor y que esta persona todavía no ha atendido. */
export function pedidosPorAvisar(pedidos, atendidos, ahora) {
  const vistos = new Set(atendidos);
  return (pedidos ?? []).filter(function (p) {
    if (!p || p.estatus !== "pendiente" || p.repartidor_id || vistos.has(p.id)) return false;
    const creado = Date.parse(p.created_at);
    return Number.isFinite(creado) && ahora - creado < VIGENCIA_MS;
  });
}

/** Los que no estaban en la vuelta anterior: solo ellos vuelven a sonar. */
export function recienLlegados(porAvisar, anteriores) {
  const antes = new Set(anteriores);
  return porAvisar.filter(function (p) { return !antes.has(p.id); });
}

export function agregarAtendidos(atendidos, ids) {
  const nuevos = ids.filter(function (id) { return !atendidos.includes(id); });
  return atendidos.concat(nuevos).slice(-MAX_GUARDADOS);
}

/** Texto corto: dice de quién es el pedido, sin datos del cliente. */
export function textoAviso(pedidos) {
  const pesos = function (n) { return "$" + (Number(n) || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 }); };
  if (pedidos.length === 0) return { titulo: "", nota: "" };
  if (pedidos.length === 1) {
    return { titulo: "Pedido nuevo", nota: (pedidos[0].negocio_nombre || "Changuito") + " · " + pesos(pedidos[0].total_pagar) };
  }
  const nombres = Array.from(new Set(pedidos.map(function (p) { return p.negocio_nombre || "Changuito"; })));
  return {
    titulo: pedidos.length + " pedidos nuevos",
    nota: nombres.slice(0, 2).join(", ") + (nombres.length > 2 ? " y " + (nombres.length - 2) + " más" : ""),
  };
}
