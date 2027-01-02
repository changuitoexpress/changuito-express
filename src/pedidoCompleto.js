/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Todo lo que lleva un pedido al confirmarse: productos, fraccionamiento, teléfono,
// envío y total. Lo usan las dos cajas de la app (la general y la de cada negocio).
//
// El texto de `pedidos.detalle` lo arma la base (supabase_pedido_completo.sql) con el mismo
// formato del bot de WhatsApp («2 × Nombre ($50)»), porque el tablero de pedidos lo lee así.

export const ENVIO_SIN_ZONA = 50;
export const RECARGO_NEGOCIO_EXTRA = 15;
export const MAX_NEGOCIOS = 4;
const CORTE_REFERENCIAS = " · Ref: ";

function redondear(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function unaLinea(texto, maximo) {
  const limpio = String(texto ?? "").replace(/\s+/g, " ").trim();
  return maximo && limpio.length > maximo ? limpio.slice(0, maximo - 1) + "…" : limpio;
}

/** Un encargo escrito en varios renglones queda en uno solo, sin perder nada: «2 leches / 3 panes». */
function unEncargo(texto) {
  return String(texto ?? "").split(/[\r\n]+/).map(function (r) { return unaLinea(r); }).filter(Boolean).join(" / ");
}

/** Deja solo los 10 dígitos de un celular de México; vacío si no está completo. */
export function limpiarTelefono(valor) {
  let digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length === 13 && digitos.startsWith("521")) digitos = digitos.slice(3);
  else if (digitos.length === 12 && digitos.startsWith("52")) digitos = digitos.slice(2);
  return digitos.length === 10 && !/^(\d)\1{9}$/.test(digitos) ? digitos : "";
}

/** 222 123 4567 */
export function verTelefono(valor) {
  const t = limpiarTelefono(valor);
  return t ? t.slice(0, 3) + " " + t.slice(3, 6) + " " + t.slice(6) : "";
}

/** «Av. Sol 12, Cluster 333 · Ref: portón negro» */
export function textoDireccion(dir, fraccionamiento) {
  if (!dir) return "";
  const calle = unaLinea(String(dir.calle ?? "") + " " + String(dir.numero_casa ?? ""), 200);
  const zona = unaLinea(fraccionamiento, 120);
  const referencias = unaLinea(dir.referencias, 300);
  return calle + (zona ? ", " + zona : "") + (referencias ? CORTE_REFERENCIAS + referencias : "");
}

/** La parte que entiende el mapa: sin referencias. */
export function direccionParaMapa(direccion) {
  return String(direccion ?? "").split(CORTE_REFERENCIAS)[0].trim();
}

/** Envío del pedido completo: tarifa de la zona más $15 por cada negocio extra. */
export function calcularEnvio(tarifaZona, negocios, gratis) {
  const base = tarifaZona === null || tarifaZona === undefined ? ENVIO_SIN_ZONA : Math.max(0, Number(tarifaZona) || 0);
  return redondear((gratis ? 0 : base) + Math.max(0, negocios - 1) * RECARGO_NEGOCIO_EXTRA);
}

/**
 * Un pedido por negocio, con sus productos. El envío completo va en el primero,
 * así la suma de los pedidos es igual al total que vio el cliente.
 */
export function armarPedidos(datos) {
  const grupos = new Map();
  datos.carrito.forEach(function (item) {
    if (!grupos.has(item.negocio_id)) grupos.set(item.negocio_id, []);
    grupos.get(item.negocio_id).push(item);
  });
  if (grupos.size === 0) throw new Error("Tu carrito está vacío.");
  if (grupos.size > MAX_NEGOCIOS) throw new Error("Máximo " + MAX_NEGOCIOS + " negocios por pedido.");

  const envio = calcularEnvio(datos.fraccionamiento ? datos.fraccionamiento.costo_envio : null, grupos.size, datos.envioGratis === true);

  return Array.from(grupos.entries()).map(function (grupo, indice) {
    const items = grupo[1].map(function (item) {
      const salsas = datos.salsas ? datos.salsas(item) : "";
      const linea = {
        nombre: unEncargo(item.nombre) + (salsas ? " (salsa: " + salsas + ")" : ""),
        cantidad: Math.max(1, Math.floor(Number(item.cantidad) || 1)),
        importe: 0,
      };
      // Un mandadito se cotiza después: se guarda con importe 0.
      if (item.tipo !== "mandadito") linea.importe = redondear(item.precio * linea.cantidad);
      return linea;
    });
    const subtotal = redondear(items.reduce(function (a, i) { return a + i.importe; }, 0));
    const costo = indice === 0 ? envio : 0;
    return {
      negocio_id: grupo[0],
      negocio_nombre: unaLinea(grupo[1][0].negocio, 120),
      items,
      subtotal,
      costo_envio: costo,
      total_pagar: redondear(subtotal + costo),
    };
  });
}

export function totalDe(pedidos) {
  return redondear(pedidos.reduce(function (a, p) { return a + p.total_pagar; }, 0));
}

/** Mensaje de WhatsApp que el cliente manda al confirmar. */
export function mensajeWhatsApp(datos) {
  const raya = "━━━━━━━━━━━━━━━━━━━━━━";
  const envio = redondear(datos.pedidos.reduce(function (a, p) { return a + p.costo_envio; }, 0));
  const lineas = [
    "*🛵 CHANGUITO EXPRESS APP*",
    raya,
    "👤 *Cliente:* " + (unaLinea(datos.clienteNombre, 80) || "Cliente de la app"),
    "📱 *Teléfono:* " + verTelefono(datos.telefono),
    "📍 *Dirección:* " + datos.direccion,
    "🏘️ *Fraccionamiento:* " + (unaLinea(datos.fraccionamiento, 120) || "por confirmar"),
  ];
  if (unaLinea(datos.instrucciones)) lineas.push("🔔 *Instrucciones:* " + unaLinea(datos.instrucciones, 300));
  lineas.push("💳 *Pago:* " + datos.pago, raya, "");
  datos.pedidos.forEach(function (p) {
    lineas.push("🍽️ *" + p.negocio_nombre.toUpperCase() + "*");
    p.items.forEach(function (i) {
      lineas.push(i.importe > 0
        ? "   • " + i.nombre + " x" + i.cantidad + " = $" + i.importe.toFixed(2)
        : "   📝 " + i.nombre + " (por cotizar)");
    });
    lineas.push(raya);
  });
  lineas.push("", "🚚 *Envío:* $" + envio.toFixed(2)
    + (datos.pedidos.length > 1 ? " [incluye $" + (datos.pedidos.length - 1) * RECARGO_NEGOCIO_EXTRA + " por varios negocios]" : ""));
  if (datos.envioGratis) lineas.push("🎁 *Envío gratis aplicado*");
  lineas.push("*💰 TOTAL A PAGAR: $" + totalDe(datos.pedidos).toFixed(2) + "*", raya);
  return lineas.join("\n");
}

export const VIGENCIA_INTENTO_MS = 15 * 60 * 1000;

/**
 * Clave del intento de compra. Repetir la misma compra poco después de una falla es el
 * mismo intento, aunque se haya recargado la app o la recompensa ya salga como usada.
 */
export function intentoDe(guardado, firma, envioGratis, ahora) {
  let previo = null;
  try { previo = JSON.parse(guardado || "null"); } catch { /* dañado: empieza de nuevo */ }
  const edad = ahora - Number(previo?.hora);
  if (previo?.clave && previo.firma === firma && edad >= 0 && edad < VIGENCIA_INTENTO_MS) {
    return { ...previo, envioGratis: envioGratis === true || previo.envioGratis === true };
  }
  return { clave: globalThis.crypto?.randomUUID?.() ?? null, firma, envioGratis: envioGratis === true, hora: ahora };
}

// La base contestó que no: se sabe que no quedó nada guardado.
function rechazo(mensaje) {
  return Object.assign(new Error(mensaje), { rechazado: true });
}

function faltaLaFuncion(error) {
  return error?.code === "PGRST202" || error?.code === "42883";
}

/**
 * Guarda los pedidos. Con `supabase_pedido_completo.sql` aplicado se guarda todo de una vez.
 * Si la base todavía no lo tiene, se guarda como antes (sin la lista de productos),
 * pero ya con subtotal, envío y fraccionamiento, para que nadie se quede sin pedir.
 */
export async function guardarPedidos(supabase, datos) {
  const gratis = datos.envioGratis === true;
  const completo = await supabase.rpc("crear_pedidos_app", {
    p_pedidos: datos.pedidos.map(function (p) {
      return { negocio_id: p.negocio_id, items: p.items };
    }),
    p_telefono: datos.telefono,
    p_forma_pago: datos.formaPago,
    p_direccion: datos.direccion,
    p_instrucciones: datos.instrucciones || null,
    p_fraccionamiento_id: datos.fraccionamientoId || null,
    p_usar_envio_gratis: gratis,
    p_total: totalDe(datos.pedidos),
    p_clave: datos.clave || null,
  });
  if (!completo.error) {
    if (!completo.data?.ok) throw rechazo(completo.data?.error ?? "No pudimos guardar tu pedido. Intenta de nuevo.");
    return { completo: true, ids: completo.data.pedido_ids ?? [] };
  }
  if (!faltaLaFuncion(completo.error)) {
    console.error("[Changuito] Error guardando el pedido:", completo.error);
    throw new Error("No pudimos guardar tu pedido. Revisa tu conexión y vuelve a intentar.");
  }

  if (gratis) {
    const r = await supabase.rpc("crear_pedidos_multinegocio", {
      p_pedidos: datos.pedidos.map(function (p) {
        return { negocio_id: p.negocio_id, negocio_nombre: p.negocio_nombre, total_pagar: p.total_pagar };
      }),
      p_cliente_email: datos.clienteEmail,
      p_forma_pago: datos.formaPago,
      p_direccion: datos.direccionSinSql ?? datos.direccion,
      p_usar_envio_gratis: true,
    });
    if (r.error || !r.data?.ok) {
      console.error("[Changuito] Error aplicando el envío gratis:", r.error ?? r.data);
      if (!r.error) throw rechazo(r.data?.error ?? "Tu envío gratis ya no está disponible. Revisa el total.");
      throw new Error("No pudimos aplicar tu envío gratis y no se creó el pedido. Intenta de nuevo o desactiva la recompensa.");
    }
    return { completo: false, ids: r.data.pedido_ids ?? [] };
  }

  const r = await supabase.from("pedidos").insert(datos.pedidos.map(function (p) {
    return {
      cliente_id: datos.clienteId,
      negocio_id: p.negocio_id,
      negocio_nombre: p.negocio_nombre,
      subtotal: p.subtotal,
      costo_envio: p.costo_envio,
      total_pagar: p.total_pagar,
      estatus: "pendiente",
      canal: "webapp",
      cliente_email: datos.clienteEmail,
      forma_pago: datos.formaPago,
      direccion: datos.direccionSinSql ?? datos.direccion,
    };
  }));
  if (r.error) {
    console.error("[Changuito] Error guardando el pedido:", r.error);
    throw new Error("No pudimos guardar tu pedido. Revisa tu conexión y vuelve a intentar.");
  }
  return { completo: false, ids: [] };
}

/** Productos guardados en el pedido, listos para mostrarse. */
export function productosDe(pedido) {
  if (!Array.isArray(pedido?.items_detalle)) return [];
  return pedido.items_detalle.filter(Boolean).map(function (i) {
    return {
      nombre: String(i.nombre ?? "Producto"),
      cantidad: Math.max(1, Number(i.cantidad) || 1),
      importe: typeof i.importe === "number" ? i.importe : null,
    };
  });
}

/** El detalle sin los renglones de productos, cuando la lista ya se muestra aparte. */
export function notaDetalle(pedido) {
  const texto = String(pedido?.detalle ?? "");
  if (productosDe(pedido).length === 0) return texto.trim();
  return texto.split("\n").filter(function (l) { return !/^\s*\d+ × .+\(\$[\d.,]+\)\s*$/.test(l); }).join("\n").trim();
}
