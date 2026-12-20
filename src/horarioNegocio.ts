/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Fuente única del letrero abierto/cerrado de cada negocio (lista, página y Súper).
// Igual que la web QR: manda el horario por día (horario_semanal) y la hora se
// toma siempre en Ciudad de México, no la del reloj del celular.

export interface TurnoSemanal { dia: number; apertura: string; cierre: string; }

export interface HorarioNegocio {
  is_open?: boolean | null;
  horario_apertura?: string | null;
  horario_cierre?: string | null;
  horario_semanal?: TurnoSemanal[] | null;
}

export interface EstadoHorario { abierto: boolean; detalle: string; }

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
let formato: Intl.DateTimeFormat | null = null;

// Día (0 = domingo) y minuto del día en Ciudad de México.
export function horaMexico(ahora: Date): { dia: number; minuto: number } {
  try {
    if (!formato) {
      formato = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    }
    const partes = formato.formatToParts(ahora);
    const valor = function (tipo: string) { return partes.find(function (p) { return p.type === tipo; })?.value ?? ""; };
    const dia = DIAS_EN.indexOf(valor("weekday"));
    const hora = Number(valor("hour")) % 24;
    const min = Number(valor("minute"));
    if (dia >= 0 && Number.isFinite(hora) && Number.isFinite(min)) return { dia: dia, minuto: hora * 60 + min };
  } catch (_) { /* navegador sin zonas horarias: usa el reloj local */ }
  return { dia: ahora.getDay(), minuto: ahora.getHours() * 60 + ahora.getMinutes() };
}

function aMinutos(hora: string | null | undefined): number | null {
  if (!hora) return null;
  const partes = String(hora).split(":").map(Number);
  if (!Number.isFinite(partes[0]) || !Number.isFinite(partes[1])) return null;
  return partes[0] * 60 + partes[1];
}
function horaCorta(hora: string): string {
  const partes = String(hora).split(":");
  return Number(partes[0]) + ":" + (partes[1] ?? "00");
}

export function estadoHorario(m: HorarioNegocio, ahora: Date = new Date()): EstadoHorario {
  const { dia: hoy, minuto } = horaMexico(ahora);
  const semanal = Array.isArray(m.horario_semanal) ? m.horario_semanal : null;
  if (semanal && semanal.length > 0) {
    const turno = function (dia: number) {
      return semanal.find(function (t) { return Number(t.dia) === dia; }) ?? null;
    };
    // Turno de ayer que cruza la medianoche.
    const tAyer = turno((hoy + 6) % 7);
    if (tAyer) {
      const a = aMinutos(tAyer.apertura); const c = aMinutos(tAyer.cierre);
      if (a !== null && c !== null && c <= a && minuto < c) return { abierto: true, detalle: "cierra a las " + horaCorta(tAyer.cierre) };
    }
    const tHoy = turno(hoy);
    if (tHoy) {
      const a = aMinutos(tHoy.apertura); const c = aMinutos(tHoy.cierre);
      if (a !== null && c !== null) {
        if (minuto >= a && (c <= a || minuto < c)) return { abierto: true, detalle: "cierra a las " + horaCorta(tHoy.cierre) };
        if (minuto < a) return { abierto: false, detalle: "abre hoy a las " + horaCorta(tHoy.apertura) };
      }
    }
    for (let i = 1; i <= 7; i++) {
      const t = turno((hoy + i) % 7);
      if (t) return { abierto: false, detalle: "abre " + (i === 1 ? "mañana" : "el " + DIAS[(hoy + i) % 7]) + " a las " + horaCorta(t.apertura) };
    }
    return { abierto: false, detalle: "" };
  }
  const a = aMinutos(m.horario_apertura); const c = aMinutos(m.horario_cierre);
  if (a !== null && c !== null && m.horario_apertura && m.horario_cierre) {
    const dentro = c > a ? minuto >= a && minuto < c : minuto >= a || minuto < c;
    if (dentro) return { abierto: true, detalle: "cierra a las " + horaCorta(m.horario_cierre) };
    return { abierto: false, detalle: "abre " + (minuto < a ? "hoy" : "mañana") + " a las " + horaCorta(m.horario_apertura) };
  }
  return m.is_open ? { abierto: true, detalle: "" } : { abierto: false, detalle: "por ahora" };
}

export function negocioAbierto(m: HorarioNegocio | null | undefined, ahora: Date = new Date()): boolean {
  return !!m && estadoHorario(m, ahora).abierto;
}
