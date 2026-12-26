/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Identidad de marca por negocio, SOLO para el espacio de cada negocio
// (VistaNegocio). El resto de la app conserva la identidad de Changuito.
//
// Los colores son los mismos que cada negocio ya usa en la web QR
// (changuito-qr-ensayo), con las variantes que dan contraste de 4.5:1 en los
// botones, indexados por el id del negocio en la tabla merchants.
// Un negocio sin entrada usa BRAND_DEFAULT, que reproduce el aspecto actual de
// la app (acento amarillo de Changuito), así que nada cambia para él.
//
// Para dar identidad a otro negocio basta con agregar su id y sus colores aquí;
// no requiere cambios en la base de datos.

export type Motivo = "changuito" | "poster" | "mazorca" | "nocturno" | "fruta" | "papel" | "costa" | "queso" | "kiosko" | "oro" | "mantel" | "burbujas";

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
  /** Página en modo claro: fondo, tarjetas, texto, texto suave y líneas. */
  paper: string | null;
  card: string | null;
  ink: string | null;
  ink2: string | null;
  line: string | null;
  /** Portada: color del nombre, del dato breve y del botón. */
  titulo: string;
  dato: string;
  boton: string;
  botonInk: string;
  /** Ambiente de la portada (ver components/PortadaNegocio y negocio.css). */
  motivo: Motivo;
  /** Copia ligera del logo oficial, servida desde la app. */
  logo: string | null;
  /** Negocio nocturno: su página es oscura también en modo claro. */
  noche: boolean;
  /** Tipografía de títulos y su archivo en /fonts/negocios (opcional). */
  display: string | null;
  displayWeight: number;
  displayCase: "none" | "uppercase";
  archivo: string | null;
  /** true cuando el negocio tiene identidad propia. */
  custom: boolean;
}

export const BRAND_DEFAULT: MerchantBrand = {
  hero: "#07792C",
  heroInk: "#FFF6E1",
  primary: "#07792C",
  primaryInk: "#ffffff",
  accent: "#FED711",
  accent2: "#F90109",
  paper: null,
  card: null,
  ink: null,
  ink2: null,
  line: null,
  titulo: "#FFF6E1",
  dato: "#FFFFFF",
  boton: "#FED711",
  botonInk: "#14231B",
  motivo: "changuito",
  logo: null,
  noche: false,
  display: "'Lilita One', 'Arial Rounded MT Bold', sans-serif",
  displayWeight: 400,
  displayCase: "none",
  archivo: null,
  custom: false,
};

function brand(b: Partial<MerchantBrand> & Pick<MerchantBrand, "hero" | "heroInk" | "primary" | "primaryInk" | "accent" | "accent2" | "titulo" | "boton" | "botonInk" | "dato" | "motivo" | "logo">): MerchantBrand {
  return { ...BRAND_DEFAULT, ...b, custom: true };
}

const BRANDS: Record<string, MerchantBrand> = {
  // Los Cubiertos de la 43: mantel a cuadros, plato y cubiertos.
  "6dcae3e8-ae42-42c3-a72f-141d26fba7bf": brand({
    hero: "#0B5E61", heroInk: "#FFF8E7", primary: "#0B5E61", primaryInk: "#FFFFFF", accent: "#E8507E", accent2: "#F5C531",
    paper: "#FBF9F6", card: "#FFFEFC", ink: "#2A2430", ink2: "#5E5563", line: "#DED7E0",
    titulo: "#FFFAF0", dato: "#F4D66F", boton: "#F5C531", botonInk: "#2A2430",
    motivo: "mantel", logo: "/negocios/los-cubiertos.webp",
    display: "'Bricolage Grotesque', system-ui, sans-serif", displayWeight: 800, archivo: "bricolage-grotesque",
  }),
  // Tintorería Yumikos: lavadora con burbujas.
  "dd0f3a4e-b075-45cc-b125-76acc1376c04": brand({
    hero: "#7D245F", heroInk: "#FFFFFF", primary: "#C2368F", primaryInk: "#FFFFFF", accent: "#F27BC4", accent2: "#7D245F",
    paper: "#FDF4F9", card: "#FFFFFF", ink: "#3A1530", ink2: "#6E4562", line: "#ECCADD",
    titulo: "#FFFFFF", dato: "#FFD3EC", boton: "#F27BC4", botonInk: "#3A1530",
    motivo: "burbujas", logo: "/negocios/yumikos.webp",
    display: "'M PLUS Rounded 1c', system-ui, sans-serif", displayWeight: 800, archivo: "mplus-rounded",
  }),
  // Mila Café: kiosko con toldo.
  "f7a3c4da-04d8-4e1c-a5e7-217db9dc8c5e": brand({
    hero: "#1F4A33", heroInk: "#F7F1E1", primary: "#1F4A33", primaryInk: "#F7F1E1", accent: "#A8642B", accent2: "#F3E39A",
    paper: "#F7F1E1", card: "#FFFCF1", ink: "#13281D", ink2: "#4C5E50", line: "#E3DAC0",
    titulo: "#F7F1E1", dato: "#F3E39A", boton: "#F3E39A", botonInk: "#13281D",
    motivo: "kiosko", logo: "/negocios/mila-logo.webp",
    display: "'Fraunces', Georgia, serif", displayWeight: 600, archivo: "fraunces",
  }),
  // Cemitas La Atómica: cartel de feria con rayos.
  "c96a6044-09d2-4620-bbbf-2f4312feb6bc": brand({
    hero: "#D7261E", heroInk: "#FFF4E4", primary: "#C81F18", primaryInk: "#FFF4E4", accent: "#FFC93C", accent2: "#F28C1A",
    paper: "#FFF4E4", card: "#FFFDF8", ink: "#1E0E08", ink2: "#5B3A2C", line: "#F1D9BC",
    titulo: "#FFC93C", dato: "#FFF4E4", boton: "#FFC93C", botonInk: "#8E130D",
    motivo: "poster", logo: "/negocios/la-atomica.webp",
    display: "'Anton', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", archivo: "anton",
  }),
  // Tacos Trípoli: arco y lacería dorada.
  "9571b0b1-eb01-4b4f-9c53-f742cdb82f3f": brand({
    hero: "#000000", heroInk: "#F6EEDD", primary: "#C9962E", primaryInk: "#0E0B08", accent: "#7E1B16", accent2: "#E8611A",
    paper: "#F6EEDD", card: "#FFF9EC", ink: "#1A120B", ink2: "#5C4A36", line: "#E6D5B3",
    titulo: "#E0B04A", dato: "#E0B04A", boton: "#C9962E", botonInk: "#0E0B08",
    motivo: "oro", logo: "/negocios/tripoli.webp",
    display: "'Marcellus', Georgia, serif", displayWeight: 400, archivo: "marcellus",
  }),
  // Los Hijos del Maíz: loma naranja y granos de elote.
  "dd733576-3733-42fb-b34e-672b956a445a": brand({
    hero: "#FFDF00", heroInk: "#2A1B05", primary: "#13B5A8", primaryInk: "#06302C", accent: "#F2701C", accent2: "#E2362B",
    paper: "#FFF6C9", card: "#FFFDF2", ink: "#2A1B05", ink2: "#5E4A1A", line: "#F2DE86",
    titulo: "#13B5A8", dato: "#2A1B05", boton: "#2A1B05", botonInk: "#FFD21F",
    motivo: "mazorca", logo: "/negocios/los-hijos-del-maiz.webp",
    display: "'Lobster', cursive", displayWeight: 400, archivo: "lobster",
  }),
  // Chuchos Special: noche y brasas.
  "eaaf558f-2197-4d9a-ac9c-d686a5f788e7": brand({
    hero: "#000000", heroInk: "#F5EFEA", primary: "#D41F16", primaryInk: "#FFFFFF", accent: "#FF7A1A", accent2: "#FFFFFF",
    titulo: "#FFFFFF", dato: "#FFC48F", boton: "#D41F16", botonInk: "#FFFFFF",
    motivo: "nocturno", logo: "/negocios/chuchos-special.webp", noche: true,
    display: "'Bebas Neue', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", archivo: "bebas-neue",
  }),
  // Gaspachos Morelianos: crema con rodajas de fruta.
  "fb21243f-f3bd-410d-b5f9-a15209817d50": brand({
    hero: "#FBF5E6", heroInk: "#1F2A10", primary: "#2F7A0C", primaryInk: "#FFFFF4", accent: "#F28A16", accent2: "#FFD23F",
    paper: "#FBF5E6", card: "#FFFCF2", ink: "#1F2A10", ink2: "#566246", line: "#E7DFC4",
    titulo: "#2F7A0C", dato: "#9A4B00", boton: "#2F7A0C", botonInk: "#FFFFF4",
    motivo: "fruta", logo: "/negocios/los-gaspachos.webp",
    display: "'Baloo 2', system-ui, sans-serif", displayWeight: 800, archivo: "baloo-2",
  }),
  // Esquitos: noche de feria y papel picado.
  "31a77a56-6125-4048-ae57-f0addc899cc8": brand({
    hero: "#0F1E3D", heroInk: "#F2F7EC", primary: "#3FA535", primaryInk: "#0A1430", accent: "#D7263D", accent2: "#0F1E3D",
    paper: "#F2F7EC", card: "#FFFFFA", ink: "#0F1E3D", ink2: "#45557A", line: "#D3E2C6",
    titulo: "#F2F7EC", dato: "#7DD36F", boton: "#3FA535", botonInk: "#0A1430",
    motivo: "papel", logo: "/negocios/esquitos.webp",
    display: "'Fredoka', system-ui, sans-serif", displayWeight: 700, archivo: "fredoka",
  }),
  // Delicias Cabo San Lucas: sol, claraboya y olas.
  "9c71b611-f71d-4f05-a64c-7ac1c912ba11": brand({
    hero: "#0D2B45", heroInk: "#F7EFE1", primary: "#0A7B7E", primaryInk: "#F7FFFE", accent: "#F06D55", accent2: "#11A3A6",
    paper: "#F7EFE1", card: "#FFFBF3", ink: "#0D2B45", ink2: "#45607A", line: "#E8DAC0",
    titulo: "#F7EFE1", dato: "#5FD3D0", boton: "#F06D55", botonInk: "#1B0B06",
    motivo: "costa", logo: "/negocios/cabo-san-lucas.webp",
    display: "'Yanone Kaffeesatz', system-ui, sans-serif", displayWeight: 700, archivo: "yanone-kaffeesatz",
  }),
  // Philly Steak Puebla: negro con queso que escurre.
  "fd9b6ab2-3228-473a-9bcc-fd3aed80ffb8": brand({
    hero: "#000000", heroInk: "#FFF6E0", primary: "#F5B70A", primaryInk: "#1B1712", accent: "#C8261E", accent2: "#3A2A1C",
    paper: "#F6EEDC", card: "#FFFAEE", ink: "#1B1712", ink2: "#5A4E3E", line: "#E5D6B6",
    titulo: "#F5B70A", dato: "#F5B70A", boton: "#F5B70A", botonInk: "#16130F",
    motivo: "queso", logo: "/negocios/philly-steak.webp",
    display: "'Alfa Slab One', Georgia, serif", displayWeight: 400, archivo: "alfa-slab-one",
  }),
};

export function getMerchantBrand(merchantId: string | null | undefined): MerchantBrand {
  return (merchantId && BRANDS[merchantId]) || BRAND_DEFAULT;
}

// Carga una sola vez la letra del negocio abierto, desde la propia app. Si
// falla, se usa la de respaldo.
const fuentesCargadas = new Set<string>();
export function cargarFuenteMarca(b: MerchantBrand): void {
  if (!b.archivo || !b.display || fuentesCargadas.has(b.archivo) || typeof FontFace === "undefined") return;
  fuentesCargadas.add(b.archivo);
  const familia = b.display.split(",")[0].replace(/'/g, "");
  try {
    const letra = new FontFace(familia, "url(/fonts/negocios/" + b.archivo + ".woff2) format('woff2')", { weight: String(b.displayWeight), display: "swap" });
    document.fonts.add(letra);
    letra.load().catch(function () { /* la letra de respaldo es suficiente */ });
  } catch (_) {
    /* la letra de respaldo es suficiente */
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
