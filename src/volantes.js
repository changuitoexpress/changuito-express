/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Volantes de publicidad: qué pasó con el volante en cada entrega.
// El repartidor lo marca antes de cerrar el pedido y se guarda en pedidos.volante
// con la función registrar_volante (supabase_volantes.sql).

// Si no hay volantes que repartir, se pone en false y la pregunta desaparece.
export const PEDIR_VOLANTE = true;

const TEXTOS = {
  entregado: "Volante entregado",
  sin_volantes: "No traía volantes",
};

/** Falta contestar: solo al cerrar una entrega que va en camino. */
export function faltaVolante(estatus, volante, pedir = PEDIR_VOLANTE) {
  return Boolean(pedir) && estatus === "en_camino" && !TEXTOS[volante];
}

/** Texto para el panel de administración. Vacío si el pedido no tiene respuesta. */
export function textoVolante(volante) {
  return TEXTOS[volante] ?? "";
}

/**
 * Guarda la respuesta. Nunca lanza error ni espera más de `limite`: si la base falla
 * o no hay señal, la entrega sigue y el pedido queda sin dato de volante.
 */
export async function registrarVolante(supabase, pedidoId, volante, limite = 4000) {
  if (!TEXTOS[volante]) return false;
  let reloj;
  try {
    const espera = new Promise(function (listo) {
      reloj = setTimeout(function () { listo({ data: false, error: { message: "tiempo agotado" } }); }, limite);
    });
    const { data, error } = await Promise.race([
      supabase.rpc("registrar_volante", { p_pedido_id: pedidoId, p_volante: volante }),
      espera,
    ]);
    if (error) console.warn("No se guardó el volante:", error.message);
    return !error && data === true;
  } catch (e) {
    console.warn("No se guardó el volante:", e);
    return false;
  } finally {
    clearTimeout(reloj);
  }
}
