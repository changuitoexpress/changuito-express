/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Bloqueo de productos sin precio confirmado (precio nulo, vacío, no numérico o <= 0).
// Un producto así se muestra «Precio por confirmar» y no puede entrar al carrito
// por ningún camino. Los mandaditos (pedidos por escrito, tipo "mandadito") se
// cotizan aparte y llevan precio 0 a propósito: no se bloquean.

export const PRECIO_POR_CONFIRMAR = "Precio por confirmar";

export function tienePrecioConfirmado(price: unknown): boolean {
  if (price === null || price === undefined) return false;
  if (typeof price === "string" && price.trim() === "") return false;
  if (typeof price !== "number" && typeof price !== "string") return false;
  const value = Number(price);
  return Number.isFinite(value) && value > 0;
}

interface ItemConPrecio {
  id?: unknown;
  precio?: unknown;
  tipo?: unknown;
}

export function esItemBloqueado(item: ItemConPrecio | null | undefined): boolean {
  if (!item) return true;
  if (item.tipo === "mandadito") return false;
  return !tienePrecioConfirmado(item.precio);
}

export function itemsBloqueados<T extends ItemConPrecio>(items: T[]): T[] {
  return items.filter(function (item) { return esItemBloqueado(item); });
}

// Guarda central del carrito: deja pasar los productos con precio, los
// mandaditos y los productos sin precio que YA estaban en el carrito anterior
// (para que caja los muestre y ofrezca quitarlos), pero nunca deja entrar uno
// nuevo sin precio ni permite aumentar su cantidad.
export function filtrarCarritoSeguro<T extends ItemConPrecio & { cantidad?: unknown }>(previo: T[], siguiente: T[]): T[] {
  const resultado: T[] = [];
  siguiente.forEach(function (item) {
    if (!esItemBloqueado(item)) { resultado.push(item); return; }
    const anterior = previo.find(function (p) { return p.id === item.id && esItemBloqueado(p); });
    if (!anterior) return;
    resultado.push(Number(item.cantidad) > Number(anterior.cantidad) ? { ...item, cantidad: anterior.cantidad } : item);
  });
  return resultado;
}
