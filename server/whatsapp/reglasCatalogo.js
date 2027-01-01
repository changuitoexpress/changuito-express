// Reglas del catálogo que la app aplica en el navegador, en JavaScript para el
// servidor del bot de WhatsApp. Copia fiel de:
//   src/horarioNegocio.ts  (negocioAbierto)
//   src/priceGuard.ts      (tienePrecioConfirmado)
//   src/productOptions.ts  (productos ocultos y salsas de Wings Army)
// tests/whatsappBot.test.js compara estas funciones con los archivos .ts para
// que no se separen: si cambias una regla allá, cámbiala aquí también.

const DIAS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
let formato = null;

function horaMexico(ahora) {
  try {
    if (!formato) {
      formato = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    }
    const partes = formato.formatToParts(ahora);
    const valor = tipo => partes.find(p => p.type === tipo)?.value ?? "";
    const dia = DIAS_EN.indexOf(valor("weekday"));
    const hora = Number(valor("hour")) % 24;
    const min = Number(valor("minute"));
    if (dia >= 0 && Number.isFinite(hora) && Number.isFinite(min)) return { dia, minuto: hora * 60 + min };
  } catch { /* sin zonas horarias: reloj local */ }
  return { dia: ahora.getDay(), minuto: ahora.getHours() * 60 + ahora.getMinutes() };
}
function aMinutos(hora) {
  if (!hora) return null;
  const partes = String(hora).split(":").map(Number);
  if (!Number.isFinite(partes[0]) || !Number.isFinite(partes[1])) return null;
  return partes[0] * 60 + partes[1];
}

export function negocioAbierto(m, ahora = new Date()) {
  if (!m) return false;
  const { dia: hoy, minuto } = horaMexico(ahora);
  const semanal = Array.isArray(m.horario_semanal) ? m.horario_semanal : null;
  if (semanal && semanal.length > 0) {
    const turno = dia => semanal.find(t => Number(t.dia) === dia) ?? null;
    const tAyer = turno((hoy + 6) % 7);
    if (tAyer) {
      const a = aMinutos(tAyer.apertura), c = aMinutos(tAyer.cierre);
      if (a !== null && c !== null && c <= a && minuto < c) return true;
    }
    const tHoy = turno(hoy);
    if (tHoy) {
      const a = aMinutos(tHoy.apertura), c = aMinutos(tHoy.cierre);
      if (a !== null && c !== null && minuto >= a && (c <= a || minuto < c)) return true;
    }
    return false;
  }
  const a = aMinutos(m.horario_apertura), c = aMinutos(m.horario_cierre);
  if (a !== null && c !== null && m.horario_apertura && m.horario_cierre) {
    return c > a ? minuto >= a && minuto < c : minuto >= a || minuto < c;
  }
  return Boolean(m.is_open);
}

export function tienePrecioConfirmado(price) {
  if (price === null || price === undefined) return false;
  if (typeof price === "string" && price.trim() === "") return false;
  if (typeof price !== "number" && typeof price !== "string") return false;
  const value = Number(price);
  return Number.isFinite(value) && value > 0;
}

export const SALSAS_WINGS_ARMY = ["Buffalo", "BBQ Clásica", "Mango Habanero"];
const SALSAS_POR_PRODUCTO = {
  "ad29cc01-35ce-4c5f-8feb-17fc7279b5f7": 1, // Alitas x6
  "70e0c6cf-9494-4e1b-9d79-de2f3aa183b8": 1, // Alitas x12
  "fcd7ea7a-baa2-4e1f-9f35-0031d3c04926": 1, // Alitas x24
  "d3f765ce-0eb2-40bf-86df-0406727e2c25": 1, // Boneless x6
  "537936f3-e87c-42d9-9629-4d0d8ff5fd41": 1, // Boneless x12
  "5865bd27-7aae-4340-bb08-1acf8d721d23": 2, // Combo Mixto x12
};
const PRODUCTOS_OCULTOS = new Set([
  "67f3b70a-d916-4ff0-8300-3247a137b27c",
  "ea5d3551-d17a-4ea3-bf31-ef954c561af3",
  "030baa52-39b4-432f-b753-3c6a841ea123",
]);
export function esProductoOculto(productId) {
  return PRODUCTOS_OCULTOS.has(String(productId));
}
export function salsasPorUnidad(productId) {
  return SALSAS_POR_PRODUCTO[String(productId)] ?? 0;
}
export function resumenSalsas(salsas) {
  if (!Array.isArray(salsas) || salsas.length === 0) return "";
  const conteo = {}, orden = [];
  for (const s of salsas) {
    if (!conteo[s]) { conteo[s] = 0; orden.push(s); }
    conteo[s] += 1;
  }
  return orden.map(s => conteo[s] > 1 ? s + " ×" + conteo[s] : s).join(", ");
}
