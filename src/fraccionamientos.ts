/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Lugares a los que se reparte: salen de la tabla «fraccionamientos», nunca se
// escriben aquí. En la base vienen en mayúsculas y sin acentos; aquí solo se
// ponen legibles (igual que en la página web).
export interface Lugar { id: string; nombre: string; zona: string; envio: number }

const ACENTOS: Record<string, string> = {
  rincon: "rincón", mexico: "méxico", leon: "león", michoacan: "michoacán", queretaro: "querétaro", yucatan: "yucatán", potosi: "potosí",
  sofia: "sofía", capellania: "capellanía", dublin: "dublín", monaco: "mónaco", jose: "josé", pabellon: "pabellón", opera: "ópera",
  milan: "milán", mediterraneo: "mediterráneo", anahuac: "anáhuac", arcangeles: "arcángeles", sinfonia: "sinfonía", cañadio: "cañadío",
  via: "vía", cubico: "cúbico", serenisima: "serenísima",
};
const CHICAS = new Set(["de", "del", "la", "las", "los", "y"]);

export function bonito(nombre: string): string {
  return nombre.trim().toLowerCase().split(/\s+/).map(function (p, i) {
    if (p === "cis" || /^\d+[a-z]$/.test(p)) return p.toUpperCase();
    if (i && CHICAS.has(p)) return p;
    const q = ACENTOS[p] ?? p;
    return q.charAt(0).toUpperCase() + q.slice(1);
  }).join(" ");
}

/** La Vista está en la base como «FUERA DE LOMAS», pero sí se le reparte. */
export function zonaBonita(zona: string): string {
  return /^fuera/i.test(zona.trim()) ? "Junto a Lomas" : bonito(zona);
}

// «Cañadío» y «canadio» son lo mismo al buscar.
function llano(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

/** Primero los que empiezan con lo escrito, luego los que lo traen en medio y al final los de esa zona. */
export function buscarLugares(lugares: Lugar[], texto: string): Lugar[] {
  const q = llano(texto);
  if (!q) return [];
  const puesto = function (l: Lugar): number {
    const n = llano(l.nombre);
    if (n.startsWith(q)) return 0;
    if (n.includes(" " + q)) return 1;
    if (n.includes(q)) return 2;
    return q.length > 2 && llano(zonaBonita(l.zona)).includes(q) ? 3 : 9;
  };
  return lugares.map(function (l) { return { l, p: puesto(l) }; })
    .filter(function (x) { return x.p < 9; })
    .sort(function (a, b) { return a.p - b.p || a.l.nombre.localeCompare(b.l.nombre, "es", { numeric: true }); })
    .map(function (x) { return x.l; });
}

export function ordenarLugares(filas: { id: string; nombre: string | null; zona: string | null; costo_envio: number | string | null }[]): Lugar[] {
  return filas.flatMap(function (f) {
    const envio = f.costo_envio === null || f.costo_envio === "" ? NaN : Number(f.costo_envio);
    return f.nombre?.trim() && Number.isFinite(envio) ? [{ id: f.id, nombre: bonito(f.nombre), zona: f.zona ?? "", envio }] : [];
  });
}

// Contorno de la zona de reparto con margen. Solo sirve para comparar el GPS de
// quien registra su negocio; es el mismo de supabase_solicitudes_negocio.sql.
const ZONA: [number, number][] = [
  [-98.306, 18.952], [-98.286, 18.932], [-98.268, 18.932], [-98.25, 18.982], [-98.238, 19.013],
  [-98.244, 19.025], [-98.257, 19.022], [-98.271, 19.014], [-98.293, 18.999], [-98.299, 18.984],
];
export function puntoEnZona(lat: number, lng: number): boolean {
  let dentro = false;
  for (let i = 0, j = ZONA.length - 1; i < ZONA.length; j = i++) {
    const [xi, yi] = ZONA[i]; const [xj, yj] = ZONA[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
