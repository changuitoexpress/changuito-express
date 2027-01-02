/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Comisión de Changuito por pedido.
// La tasa sale de merchants.commission (0.10 = 10%). Si un negocio no la tiene,
// se usa el 10%. La comisión se cobra sobre lo que vende el negocio, sin el envío.
// Un negocio sin comisión (cobroComision.ts) entra aquí con tasa 0.

export const COMISION_PREDETERMINADA = 0.1;

function numero(valor) {
  const n = typeof valor === "string" ? Number(valor) : valor;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function redondear(n) {
  return Math.round(n * 100) / 100;
}

// Acepta 0.10 o 10 y devuelve siempre la fracción (0.10).
export function tasaComision(commission) {
  const n = numero(commission);
  if (n === null || n < 0) return COMISION_PREDETERMINADA;
  if (n > 1 && n <= 100) return n / 100;
  if (n > 100) return COMISION_PREDETERMINADA;
  return n;
}

// Lo que vendió el negocio en el pedido: el subtotal, o el total menos el envío.
export function baseComisionable(pedido) {
  const subtotal = numero(pedido && pedido.subtotal);
  if (subtotal !== null && subtotal > 0) return redondear(subtotal);
  const total = numero(pedido && (pedido.total_pagar ?? pedido.total)) ?? 0;
  const envio = numero(pedido && pedido.costo_envio) ?? 0;
  return redondear(Math.max(0, total - envio));
}

// Cuánto le toca a Changuito y cuánto al negocio en un pedido.
// Si la base de datos ya guardó la ganancia, se respeta: también cuando guardó 0 para
// Changuito y toda la venta para el negocio. Los pedidos viejos traen 0 y 0: se estiman.
export function repartoPedido(pedido, commission) {
  const base = baseComisionable(pedido);
  const guardada = numero(pedido && pedido.ganancia_admin);
  const delNegocio = numero(pedido && pedido.ganancia_negocio);
  const comision =
    guardada !== null && (guardada > 0 || (guardada === 0 && delNegocio !== null && delNegocio > 0))
      ? redondear(Math.min(guardada, base))
      : redondear(base * tasaComision(commission));
  return { base: base, comision: comision, negocio: redondear(base - comision) };
}

// Suma de varios pedidos; tasas es un mapa negocio_id -> commission.
export function sumarComisiones(pedidos, tasas) {
  let base = 0;
  let comision = 0;
  (Array.isArray(pedidos) ? pedidos : []).forEach(function (p) {
    const tasa = tasas && p && p.negocio_id ? tasas[p.negocio_id] : undefined;
    const r = repartoPedido(p, tasa);
    base += r.base;
    comision += r.comision;
  });
  return { base: redondear(base), comision: redondear(comision), negocio: redondear(base - comision) };
}

export function porcentajeTexto(commission) {
  return Math.round(tasaComision(commission) * 1000) / 10 + "%";
}
