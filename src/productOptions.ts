/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Opciones sin costo dentro de un producto con precio.
//
// Wings Army: las salsas NO se venden por separado; van gratis con las alitas,
// los boneless y el combo. El cliente elige su salsa al agregar el producto y
// la elección viaja en el carrito (campo `salsas`), la caja y el WhatsApp.
//
// Las salsas eran productos sueltos en $0. Quedan inactivas en la base
// (is_available = false) y además se ocultan aquí por su id, sin borrar datos.
// El id del producto en el carrito no cambia, así Mercado Pago y el resto del
// carrito siguen funcionando igual.

export const WINGS_ARMY_ID = "3bcdd62a-2e65-4d06-8f26-82f2220f7db7";

export const SALSAS_WINGS_ARMY = ["Buffalo", "BBQ Clásica", "Mango Habanero"];

// Cuántas salsas incluye cada unidad del producto (por id de producto).
const SALSAS_POR_PRODUCTO: Record<string, number> = {
  "ad29cc01-35ce-4c5f-8feb-17fc7279b5f7": 1, // Alitas x6
  "70e0c6cf-9494-4e1b-9d79-de2f3aa183b8": 1, // Alitas x12
  "fcd7ea7a-baa2-4e1f-9f35-0031d3c04926": 1, // Alitas x24
  "d3f765ce-0eb2-40bf-86df-0406727e2c25": 1, // Boneless x6
  "537936f3-e87c-42d9-9629-4d0d8ff5fd41": 1, // Boneless x12
  "5865bd27-7aae-4340-bb08-1acf8d721d23": 2, // Combo Mixto x12 («con 2 salsas»)
};

// Antiguos productos sueltos de salsa: ocultos del catálogo, datos intactos.
const PRODUCTOS_OCULTOS = new Set<string>([
  "67f3b70a-d916-4ff0-8300-3247a137b27c", // Salsa BBQ Clasica
  "ea5d3551-d17a-4ea3-bf31-ef954c561af3", // Salsa Buffalo
  "030baa52-39b4-432f-b753-3c6a841ea123", // Salsa Mango Habanero
]);

export function esProductoOculto(productId: unknown): boolean {
  return PRODUCTOS_OCULTOS.has(String(productId));
}

/** Salsas que incluye una unidad del producto (0 si no lleva opción). */
export function salsasPorUnidad(productId: unknown): number {
  return SALSAS_POR_PRODUCTO[String(productId)] ?? 0;
}

interface ItemConSalsas {
  id: string;
  cantidad: number;
  salsas?: string[];
}

/** Salsas que faltan por elegir en una línea del carrito. */
export function salsasFaltantes(item: ItemConSalsas): number {
  const porUnidad = salsasPorUnidad(item.id);
  if (!porUnidad) return 0;
  const elegidas = Array.isArray(item.salsas) ? item.salsas.length : 0;
  return Math.max(0, porUnidad * item.cantidad - elegidas);
}

export function haySalsasPendientes(items: ItemConSalsas[]): boolean {
  return items.some(function (item) { return salsasFaltantes(item) > 0; });
}

/** «Buffalo ×2, BBQ Clásica» */
export function resumenSalsas(salsas: string[] | undefined): string {
  if (!Array.isArray(salsas) || salsas.length === 0) return "";
  const conteo: Record<string, number> = {};
  const orden: string[] = [];
  salsas.forEach(function (s) {
    if (!conteo[s]) { conteo[s] = 0; orden.push(s); }
    conteo[s] += 1;
  });
  return orden.map(function (s) { return conteo[s] > 1 ? s + " ×" + conteo[s] : s; }).join(", ");
}

/** Línea para el mensaje de WhatsApp (vacía si el producto no lleva salsa). */
export function lineaSalsasWhatsApp(item: ItemConSalsas): string {
  if (!salsasPorUnidad(item.id)) return "";
  const texto = resumenSalsas(item.salsas);
  return "      🌶️ Salsa: " + (texto || "por confirmar") + "\n";
}

/** Quita las salsas de las últimas unidades al bajar la cantidad. */
export function recortarSalsas(item: ItemConSalsas, nuevaCantidad: number): string[] | undefined {
  if (!Array.isArray(item.salsas)) return item.salsas;
  const porUnidad = salsasPorUnidad(item.id);
  if (!porUnidad) return item.salsas;
  return item.salsas.slice(0, Math.max(0, nuevaCantidad) * porUnidad);
}
