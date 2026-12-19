/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Identidad de marca por negocio, SOLO para el espacio de cada negocio
// (VistaNegocio). El resto de la app conserva la identidad de Changuito.
//
// Los colores son los mismos que cada negocio ya usa en la web QR
// (changuito-qr-ensayo), indexados por el id del negocio en la tabla merchants.
// Un negocio sin entrada usa BRAND_DEFAULT, que reproduce el aspecto actual de
// la app (acento amarillo de Changuito), así que nada cambia para él.
//
// Para dar identidad a otro negocio basta con agregar su id y sus colores aquí;
// no requiere cambios en la base de datos.

export interface MerchantBrand {
  /** Fondo de la portada (encabezado). */
  hero: string;
  /** Texto sobre la portada. */
  heroInk: string;
  /** Color principal: botones, categoría activa, barra del carrito. */
  primary: string;
  /** Texto sobre el color principal. */
  primaryInk: string;
  /** Acentos secundarios (detalles y franja de marca). */
  accent: string;
  accent2: string;
  /** Fondo suave de la página en modo claro. */
  paper: string | null;
  /** Tipografía de títulos y fuente de Google Fonts a cargar (opcional). */
  display: string | null;
  displayWeight: number;
  displayCase: "none" | "uppercase";
  fontQuery: string | null;
  /** true cuando el negocio tiene identidad propia. */
  custom: boolean;
}

export const BRAND_DEFAULT: MerchantBrand = {
  hero: "",
  heroInk: "#ffffff",
  primary: "var(--color-yellow)",
  primaryInk: "#020617",
  accent: "var(--color-green)",
  accent2: "var(--color-red)",
  paper: null,
  display: null,
  displayWeight: 900,
  displayCase: "none",
  fontQuery: null,
  custom: false,
};

function brand(b: Partial<MerchantBrand> & Pick<MerchantBrand, "hero" | "heroInk" | "primary" | "primaryInk" | "accent" | "accent2">): MerchantBrand {
  return { ...BRAND_DEFAULT, ...b, custom: true };
}

const BRANDS: Record<string, MerchantBrand> = {
  // Los Cubiertos de la 43 — Sonata: verde azulado con rosa y sol.
  "6dcae3e8-ae42-42c3-a72f-141d26fba7bf": brand({
    hero: "#0B5E61", heroInk: "#FFF8E7", primary: "#0B5E61", primaryInk: "#FFFFFF",
    accent: "#E8507E", accent2: "#F5C531", paper: "#FBF9F6",
    display: "'Fraunces', Georgia, serif", displayWeight: 700, fontQuery: "Fraunces:wght@700",
  }),
  // Mila Café: verde bosque y crema.
  "f7a3c4da-04d8-4e1c-a5e7-217db9dc8c5e": brand({
    hero: "#1F4A33", heroInk: "#F7F1E1", primary: "#1F4A33", primaryInk: "#F7F1E1",
    accent: "#A8642B", accent2: "#F3E39A", paper: "#F7F1E1",
    display: "'Fraunces', Georgia, serif", displayWeight: 600, fontQuery: "Fraunces:wght@600",
  }),
  // Cemitas La Atómica: rojo y amarillo.
  "c96a6044-09d2-4620-bbbf-2f4312feb6bc": brand({
    hero: "#D7261E", heroInk: "#FFF4E4", primary: "#D7261E", primaryInk: "#FFF4E4",
    accent: "#FFC93C", accent2: "#F28C1A", paper: "#FFF4E4",
    display: "'Anton', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", fontQuery: "Anton",
  }),
  // Tacos Trípoli: negro y dorado.
  "9571b0b1-eb01-4b4f-9c53-f742cdb82f3f": brand({
    hero: "#0E0B08", heroInk: "#F6EEDD", primary: "#C9962E", primaryInk: "#0E0B08",
    accent: "#7E1B16", accent2: "#E8611A", paper: "#F6EEDD",
    display: "'Marcellus', Georgia, serif", displayWeight: 400, fontQuery: "Marcellus",
  }),
  // Los Hijos del Maíz: amarillo elote y turquesa.
  "dd733576-3733-42fb-b34e-672b956a445a": brand({
    hero: "#FFD21F", heroInk: "#2A1B05", primary: "#13B5A8", primaryInk: "#06302C",
    accent: "#F2701C", accent2: "#E2362B", paper: "#FFF6C9",
    display: "'Lobster', cursive", displayWeight: 400, fontQuery: "Lobster",
  }),
  // Chuchos Special: nocturno, negro y rojo.
  "eaaf558f-2197-4d9a-ac9c-d686a5f788e7": brand({
    hero: "#0A0909", heroInk: "#F5EFEA", primary: "#E3241B", primaryInk: "#FFF7F2",
    accent: "#FF7A1A", accent2: "#FFFFFF", paper: null,
    display: "'Bebas Neue', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", fontQuery: "Bebas+Neue",
  }),
  // Gaspachos Morelianos: verde fruta y naranja.
  "fb21243f-f3bd-410d-b5f9-a15209817d50": brand({
    hero: "#4DAA1E", heroInk: "#FFFFF4", primary: "#4DAA1E", primaryInk: "#FFFFF4",
    accent: "#F28A16", accent2: "#FFD23F", paper: "#FBF5E6",
    display: "'Baloo 2', sans-serif", displayWeight: 800, fontQuery: "Baloo+2:wght@800",
  }),
  // Esquitos: azul marino y verde.
  "31a77a56-6125-4048-ae57-f0addc899cc8": brand({
    hero: "#0F1E3D", heroInk: "#F2F7EC", primary: "#3FA535", primaryInk: "#FFFFFA",
    accent: "#D7263D", accent2: "#F2F7EC", paper: "#F2F7EC",
    display: "'Fredoka', sans-serif", displayWeight: 700, fontQuery: "Fredoka:wght@700",
  }),
  // Delicias Cabo San Lucas: marino y turquesa.
  "9c71b611-f71d-4f05-a64c-7ac1c912ba11": brand({
    hero: "#0D2B45", heroInk: "#F7EFE1", primary: "#11A3A6", primaryInk: "#F7FFFE",
    accent: "#F06D55", accent2: "#F7EFE1", paper: "#F7EFE1",
    display: "'Yanone Kaffeesatz', sans-serif", displayWeight: 700, fontQuery: "Yanone+Kaffeesatz:wght@700",
  }),
  // Philly Steak Puebla: negro y amarillo mostaza.
  "fd9b6ab2-3228-473a-9bcc-fd3aed80ffb8": brand({
    hero: "#16130F", heroInk: "#FFF6E0", primary: "#F5B70A", primaryInk: "#1B1712",
    accent: "#C8261E", accent2: "#F5B70A", paper: "#F6EEDC",
    display: "'Alfa Slab One', Georgia, serif", displayWeight: 400, fontQuery: "Alfa+Slab+One",
  }),
};

export function getMerchantBrand(merchantId: string | null | undefined): MerchantBrand {
  return (merchantId && BRANDS[merchantId]) || BRAND_DEFAULT;
}

// Carga una sola vez la tipografía del negocio. Si falla, se usa la de respaldo.
const fuentesCargadas = new Set<string>();
export function cargarFuenteMarca(b: MerchantBrand): void {
  if (!b.fontQuery || fuentesCargadas.has(b.fontQuery) || typeof document === "undefined") return;
  fuentesCargadas.add(b.fontQuery);
  try {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=" + b.fontQuery + "&display=swap";
    document.head.appendChild(link);
  } catch (_) {
    /* la tipografía de respaldo es suficiente */
  }
}

// Contraste (WCAG) para elegir un color de texto legible sobre el fondo actual.
function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const c = rgb.map(function (v) {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contraste(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return 0;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Color de marca legible como TEXTO (precios, enlaces) sobre el fondo dado. */
export function tintaDeMarca(b: MerchantBrand, fondo: string, respaldo: string): string {
  if (!b.custom) return respaldo;
  const candidatos = [b.primary, b.hero, b.accent, b.accent2, b.heroInk];
  for (const c of candidatos) {
    if (contraste(c, fondo) >= 4.5) return c;
  }
  return respaldo;
}
