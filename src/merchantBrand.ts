/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Identidad de marca por negocio, SOLO para el espacio de cada negocio
// (VistaNegocio). El resto de la app conserva la identidad de Changuito.
//
// Los colores son los mismos que cada negocio ya usa en la web QR
// (changuito-qr-ensayo), con las variantes que dan contraste de 4.5:1 en los
// botones, indexados por el id del negocio en la tabla merchants.
// Los demás negocios están en marcas.ts, con los colores tomados de su logo; aquí
// se calcula lo que falta (tintas legibles, página clara, color de botones).
// Un negocio nuevo, sin entrada, usa los colores de Changuito con el ambiente de
// su giro. Nada de esto requiere cambios en la base de datos.

import { MARCAS } from "./marcas";
import { ambienteDe, type Ambiente } from "./ambientes";

export type Motivo = "changuito" | "poster" | "mazorca" | "nocturno" | "fruta" | "papel" | "costa" | "queso" | "kiosko" | "oro" | "mantel" | "burbujas"
  | "estrellas" | "sarape" | "vapor" | "talavera" | "picado" | "olas" | "betun" | "feria" | "ajedrez" | "cuadros" | "mesa" | "pizza" | "brasas" | "helado" | "laceria" | "mercado"
  | "luces" | "hojas" | "granos" | "cruz" | "greca" | "huellas" | "espigas" | "rayas" | "mar" | "vaca" | "waffle" | "deco" | "cuaderno" | "petalos" | "jabon";
/** Cómo se presenta el logo: fundido con el fondo, en círculo, en placa blanca… */
export type Marco = "propio" | "fundido" | "luz" | "difuso" | "tinta" | "circulo" | "placa" | "cartel" | "icono";
export type Giro = "alitas" | "antojo" | "barbacoa" | "bebida" | "belleza" | "burger" | "cafe" | "carne" | "cemitas" | "cochinita" | "crepas" | "desayuno" | "elote" | "farmacia" | "fresas" | "fruta" | "helado" | "lacteo" | "lavanderia" | "libanesa" | "mar" | "mascota" | "pan" | "papel" | "pizza" | "pollo" | "postre" | "pozole" | "sano" | "super" | "sushi" | "tacos" | "tienda" | "torta" | "vino";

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
  /** Marco y proporción del logo, giro del negocio y fondo del texto. */
  marco: Marco;
  razon: number;
  giro: Giro | null;
  base: string;
  /** Ancho medio de la letra, para que el nombre siempre quepa. */
  ancho: number;
  /** Dibujo de fondo y cenefa ya pintados. */
  ambiente: Ambiente | null;
  /** Fondo detrás del logo en la tarjeta y la hoja, si no es el de la portada. */
  vitrina: string;
  /** true si su portada tiene escena propia, hecha a mano en negocio.css. */
  hecha: boolean;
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
  marco: "propio",
  razon: 1,
  giro: null,
  base: "#07792C",
  ancho: 0.54,
  ambiente: ambienteDe("estrellas", "#FED711", "#F90109", "#07792C", "#07792C", false),
  vitrina: "#07792C",
  hecha: true,
  custom: false,
};

// Ambiente de la tarjeta para los negocios con portada hecha a mano.
const EN_TARJETA: Partial<Record<Motivo, string>> = { mantel: "mesa", burbujas: "jabon", kiosko: "vapor", poster: "feria", oro: "laceria", mazorca: "granos", nocturno: "brasas", fruta: "hojas", papel: "picado", costa: "mar", queso: "ajedrez" };

function brand(b: Partial<MerchantBrand> & Pick<MerchantBrand, "hero" | "heroInk" | "primary" | "primaryInk" | "accent" | "accent2" | "titulo" | "boton" | "botonInk" | "dato" | "motivo" | "logo">): MerchantBrand {
  const fondo = b.vitrina ?? b.hero;
  return { ...BRAND_DEFAULT, base: b.hero, vitrina: fondo, ...b, ambiente: ambienteDe(EN_TARJETA[b.motivo] ?? "", b.accent, b.accent2 === b.hero ? b.dato : b.accent2, fondo, b.hero, contraste(fondo, "#FFFFFF") < 2.2), custom: true };
}

const BRANDS: Record<string, MerchantBrand> = {
  // Los Cubiertos de la 43: mantel a cuadros, plato y cubiertos.
  "6dcae3e8-ae42-42c3-a72f-141d26fba7bf": brand({
    hero: "#0B5E61", heroInk: "#FFF8E7", primary: "#0B5E61", primaryInk: "#FFFFFF", accent: "#E8507E", accent2: "#F5C531",
    paper: "#FBF9F6", card: "#FFFEFC", ink: "#2A2430", ink2: "#5E5563", line: "#DED7E0",
    titulo: "#FFFAF0", dato: "#F4D66F", boton: "#F5C531", botonInk: "#2A2430",
    motivo: "mantel", logo: "/negocios/los-cubiertos.webp", marco: "circulo", razon: 1.0,
    display: "'Bricolage Grotesque', system-ui, sans-serif", displayWeight: 800, archivo: "bricolage-grotesque",
  }),
  // Tintorería Yumikos: lavadora con burbujas.
  "dd0f3a4e-b075-45cc-b125-76acc1376c04": brand({
    hero: "#7D245F", heroInk: "#FFFFFF", primary: "#C2368F", primaryInk: "#FFFFFF", accent: "#F27BC4", accent2: "#7D245F",
    paper: "#FDF4F9", card: "#FFFFFF", ink: "#3A1530", ink2: "#6E4562", line: "#ECCADD",
    titulo: "#FFFFFF", dato: "#FFD3EC", boton: "#F27BC4", botonInk: "#3A1530",
    motivo: "burbujas", logo: "/negocios/yumikos.webp", marco: "circulo", razon: 1.0,
    display: "'M PLUS Rounded 1c', system-ui, sans-serif", displayWeight: 800, archivo: "mplus-rounded",
  }),
  // Mila Café: kiosko con toldo.
  "f7a3c4da-04d8-4e1c-a5e7-217db9dc8c5e": brand({
    hero: "#1F4A33", heroInk: "#F7F1E1", primary: "#1F4A33", primaryInk: "#F7F1E1", accent: "#A8642B", accent2: "#F3E39A",
    paper: "#F7F1E1", card: "#FFFCF1", ink: "#13281D", ink2: "#4C5E50", line: "#E3DAC0",
    titulo: "#F7F1E1", dato: "#F3E39A", boton: "#F3E39A", botonInk: "#13281D",
    motivo: "kiosko", logo: "/negocios/mila-logo.webp", marco: "tinta", razon: 1.63, vitrina: "#F7F1E1",
    display: "'Fraunces', Georgia, serif", displayWeight: 600, archivo: "fraunces",
  }),
  // Cemitas La Atómica: cartel de feria con rayos.
  "c96a6044-09d2-4620-bbbf-2f4312feb6bc": brand({
    hero: "#D7261E", heroInk: "#FFF4E4", primary: "#C81F18", primaryInk: "#FFF4E4", accent: "#FFC93C", accent2: "#F28C1A",
    paper: "#FFF4E4", card: "#FFFDF8", ink: "#1E0E08", ink2: "#5B3A2C", line: "#F1D9BC",
    titulo: "#FFC93C", dato: "#FFF4E4", boton: "#FFC93C", botonInk: "#8E130D",
    motivo: "poster", logo: "/negocios/la-atomica.webp", marco: "cartel", razon: 1.69,
    display: "'Anton', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", archivo: "anton",
  }),
  // Tacos Trípoli: arco y lacería dorada.
  "9571b0b1-eb01-4b4f-9c53-f742cdb82f3f": brand({
    hero: "#000000", heroInk: "#F6EEDD", primary: "#C9962E", primaryInk: "#0E0B08", accent: "#7E1B16", accent2: "#E8611A",
    paper: "#F6EEDD", card: "#FFF9EC", ink: "#1A120B", ink2: "#5C4A36", line: "#E6D5B3",
    titulo: "#E0B04A", dato: "#E0B04A", boton: "#C9962E", botonInk: "#0E0B08",
    motivo: "oro", logo: "/negocios/tripoli.webp", marco: "fundido", razon: 1.02,
    display: "'Marcellus', Georgia, serif", displayWeight: 400, archivo: "marcellus",
  }),
  // Los Hijos del Maíz: loma naranja y granos de elote.
  "dd733576-3733-42fb-b34e-672b956a445a": brand({
    hero: "#FFDF00", heroInk: "#2A1B05", primary: "#13B5A8", primaryInk: "#06302C", accent: "#F2701C", accent2: "#E2362B",
    paper: "#FFF6C9", card: "#FFFDF2", ink: "#2A1B05", ink2: "#5E4A1A", line: "#F2DE86",
    titulo: "#13B5A8", dato: "#2A1B05", boton: "#2A1B05", botonInk: "#FFD21F",
    motivo: "mazorca", logo: "/negocios/los-hijos-del-maiz.webp", marco: "fundido", razon: 1.0,
    display: "'Lobster', cursive", displayWeight: 400, archivo: "lobster",
  }),
  // Chuchos Special: noche y brasas.
  "eaaf558f-2197-4d9a-ac9c-d686a5f788e7": brand({
    hero: "#000000", heroInk: "#F5EFEA", primary: "#D41F16", primaryInk: "#FFFFFF", accent: "#FF7A1A", accent2: "#FFFFFF",
    titulo: "#FFFFFF", dato: "#FFC48F", boton: "#D41F16", botonInk: "#FFFFFF",
    motivo: "nocturno", logo: "/negocios/chuchos-special.webp", marco: "luz", razon: 1.04, noche: true,
    display: "'Bebas Neue', Impact, sans-serif", displayWeight: 400, displayCase: "uppercase", archivo: "bebas-neue",
  }),
  // Gaspachos Morelianos: crema con rodajas de fruta.
  "fb21243f-f3bd-410d-b5f9-a15209817d50": brand({
    hero: "#FBF5E6", heroInk: "#1F2A10", primary: "#2F7A0C", primaryInk: "#FFFFF4", accent: "#F28A16", accent2: "#FFD23F",
    paper: "#FBF5E6", card: "#FFFCF2", ink: "#1F2A10", ink2: "#566246", line: "#E7DFC4",
    titulo: "#2F7A0C", dato: "#9A4B00", boton: "#2F7A0C", botonInk: "#FFFFF4",
    motivo: "fruta", logo: "/negocios/los-gaspachos.webp", marco: "tinta", razon: 1.03,
    display: "'Baloo 2', system-ui, sans-serif", displayWeight: 800, archivo: "baloo-2",
  }),
  // Esquitos: noche de feria y papel picado.
  "31a77a56-6125-4048-ae57-f0addc899cc8": brand({
    hero: "#0F1E3D", heroInk: "#F2F7EC", primary: "#3FA535", primaryInk: "#0A1430", accent: "#D7263D", accent2: "#0F1E3D",
    paper: "#F2F7EC", card: "#FFFFFA", ink: "#0F1E3D", ink2: "#45557A", line: "#D3E2C6",
    titulo: "#F2F7EC", dato: "#7DD36F", boton: "#3FA535", botonInk: "#0A1430",
    motivo: "papel", logo: "/negocios/esquitos.webp", marco: "circulo", razon: 1.0,
    display: "'Fredoka', system-ui, sans-serif", displayWeight: 700, archivo: "fredoka",
  }),
  // Delicias Cabo San Lucas: sol, claraboya y olas.
  "9c71b611-f71d-4f05-a64c-7ac1c912ba11": brand({
    hero: "#0D2B45", heroInk: "#F7EFE1", primary: "#0A7B7E", primaryInk: "#F7FFFE", accent: "#F06D55", accent2: "#11A3A6",
    paper: "#F7EFE1", card: "#FFFBF3", ink: "#0D2B45", ink2: "#45607A", line: "#E8DAC0",
    titulo: "#F7EFE1", dato: "#5FD3D0", boton: "#F06D55", botonInk: "#1B0B06",
    motivo: "costa", logo: "/negocios/cabo-san-lucas.webp", marco: "circulo", razon: 1.0,
    display: "'Yanone Kaffeesatz', system-ui, sans-serif", displayWeight: 700, archivo: "yanone-kaffeesatz",
  }),
  // Philly Steak Puebla: negro con queso que escurre.
  "fd9b6ab2-3228-473a-9bcc-fd3aed80ffb8": brand({
    hero: "#000000", heroInk: "#FFF6E0", primary: "#F5B70A", primaryInk: "#1B1712", accent: "#C8261E", accent2: "#3A2A1C",
    paper: "#F6EEDC", card: "#FFFAEE", ink: "#1B1712", ink2: "#5A4E3E", line: "#E5D6B6",
    titulo: "#F5B70A", dato: "#F5B70A", boton: "#F5B70A", botonInk: "#16130F",
    motivo: "queso", logo: "/negocios/philly-steak.webp", marco: "luz", razon: 1.0,
    display: "'Alfa Slab One', Georgia, serif", displayWeight: 400, archivo: "alfa-slab-one",
  }),
};

// ─── Letras ───────────────────────────────────────────────────────────────────
// familia, archivo en /fonts/negocios, peso, ancho medio y si va en mayúsculas.
const LETRAS = {
  lilita: ["'Lilita One', 'Arial Rounded MT Bold', sans-serif", null, 400, 0.54, false],
  abril: ["'Abril Fatface', Georgia, serif", "abril-fatface", 400, 0.56, false],
  alfa: ["'Alfa Slab One', Georgia, serif", "alfa-slab-one", 400, 0.68, false],
  archivo: ["'Archivo Black', system-ui, sans-serif", "archivo-black", 400, 0.66, false],
  baloo: ["'Baloo 2', system-ui, sans-serif", "baloo-2", 800, 0.56, false],
  bebas: ["'Bebas Neue', Impact, sans-serif", "bebas-neue", 400, 0.42, true],
  blackops: ["'Black Ops One', Impact, sans-serif", "black-ops-one", 400, 0.66, false],
  bricolage: ["'Bricolage Grotesque', system-ui, sans-serif", "bricolage-grotesque", 800, 0.56, false],
  cinzel: ["'Cinzel', Georgia, serif", "cinzel", 700, 0.74, false],
  fraunces: ["'Fraunces', Georgia, serif", "fraunces", 600, 0.56, false],
  fredoka: ["'Fredoka', system-ui, sans-serif", "fredoka", 700, 0.57, false],
  josefin: ["'Josefin Sans', system-ui, sans-serif", "josefin-sans", 700, 0.57, false],
  kaushan: ["'Kaushan Script', cursive", "kaushan-script", 400, 0.5, false],
  lobster: ["'Lobster', cursive", "lobster", 400, 0.46, false],
  marcellus: ["'Marcellus', Georgia, serif", "marcellus", 400, 0.56, false],
  marker: ["'Caveat Brush', cursive", "caveat-brush", 400, 0.48, false],
  montserrat: ["'Montserrat', system-ui, sans-serif", "montserrat", 800, 0.66, false],
  nunito: ["'Nunito', system-ui, sans-serif", "nunito", 900, 0.6, false],
  oswald: ["'Oswald', Impact, sans-serif", "oswald", 600, 0.5, true],
  pacifico: ["'Pacifico', cursive", "pacifico", 400, 0.54, false],
  playfair: ["'Playfair Display', Georgia, serif", "playfair-display", 700, 0.56, false],
  righteous: ["'Righteous', system-ui, sans-serif", "righteous", 400, 0.6, false],
  rounded: ["'M PLUS Rounded 1c', system-ui, sans-serif", "mplus-rounded", 800, 0.6, false],
  rye: ["'Rye', Georgia, serif", "rye", 400, 0.68, false],
  titan: ["'Titan One', 'Arial Rounded MT Bold', sans-serif", "titan-one", 400, 0.64, false],
} as const;
export type Letra = keyof typeof LETRAS;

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

/** Mezcla dos colores: n = 0 da a, n = 1 da b. */
function mezcla(a: string, b: string, n: number): string {
  const x = hexToRgb(a) ?? [0, 0, 0];
  const y = hexToRgb(b) ?? [0, 0, 0];
  return "#" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * n).toString(16).padStart(2, "0"); }).join("");
}
function primero(candidatos: string[], sirve: (c: string) => boolean, respaldo: string): string {
  return candidatos.find(sirve) ?? respaldo;
}
function tintaSobre(fondo: string): string {
  return contraste("#FFFFFF", fondo) >= 4.5 ? "#FFFFFF" : "#14110E";
}

// ─── Identidad a partir de los colores del logo ───────────────────────────────
function armar(d: { hero: string; base: string; titulo: string; boton: string; a: string; b: string; letra: Letra; motivo: Motivo; giro: Giro; marco: Marco; logo: string | null; razon: number; custom: boolean }): MerchantBrand {
  const letra = LETRAS[d.letra];
  const oscuro = contraste(d.base, "#FFFFFF") > 17; // logos sobre negro: página de noche
  const colores = [d.boton, d.base, d.hero, d.a, d.titulo, d.b];
  // El color de los botones se ve sobre la página y admite texto legible.
  const pagina = oscuro ? "#101014" : "#FFFFFF";
  const primary = primero(colores, function (c) { return contraste(c, pagina) >= 3 && (oscuro || contraste(c, "#101014") >= 1.5); }, oscuro ? "#FFFFFF" : mezcla(contraste(d.base, "#FFFFFF") < 3 ? d.boton : d.base, "#FFFFFF", 0.18));
  const claro = contraste(d.hero, "#FFFFFF") < 2.2;
  const tono = primero([d.a, d.base, d.hero, d.b], function (c) { return contraste(c, "#FFFFFF") > 1.25 && contraste(c, "#000000") > 1.6; }, primary);
  return {
    ...BRAND_DEFAULT,
    hero: d.hero, base: d.base, heroInk: tintaSobre(d.base), titulo: d.titulo,
    primary, primaryInk: tintaSobre(primary), accent: d.a, accent2: d.b,
    dato: primero([d.a, d.b, d.titulo], function (c) { return contraste(c, d.base) >= 4.5; }, tintaSobre(d.base)),
    boton: d.boton, botonInk: tintaSobre(d.boton),
    paper: mezcla("#FFFFFF", tono, 0.09), card: mezcla("#FFFFFF", tono, 0.02), ink: mezcla("#120E0C", tono, 0.1), ink2: mezcla("#3E3835", tono, 0.12), line: mezcla("#FFFFFF", tono, 0.24),
    motivo: d.motivo, giro: d.giro, marco: d.marco, logo: d.logo, razon: d.razon, noche: d.custom && oscuro,
    display: letra[0], archivo: letra[1], displayWeight: letra[2], ancho: letra[3], displayCase: letra[4] ? "uppercase" : "none",
    vitrina: d.hero, hecha: false,
    ambiente: ambienteDe(d.motivo, d.a, d.b, d.hero, d.base, claro, d.marco === "fundido"),
    custom: d.custom,
  };
}

// Negocio nuevo o sin identidad: colores de Changuito y ambiente de su giro.
const GIROS: [RegExp, Giro, Motivo][] = [
  [/pizz/, "pizza", "pizza"], [/mascota|veterinari|pet ?shop/, "mascota", "huellas"], [/farmacia|botica/, "farmacia", "cruz"], [/lavander|tintorer/, "lavanderia", "jabon"],
  [/asiatic|sushi|ramen|chin[ao]/, "sushi", "olas"], [/marisco|pescad/, "mar", "mar"], [/hamburgues|burger|cheesesteak/, "burger", "ajedrez"], [/alita|boneless|wings/, "alitas", "estrellas"],
  [/pollo|flauta/, "pollo", "brasas"], [/cafe/, "cafe", "vapor"], [/crepa|waffle|marquesita/, "crepas", "waffle"], [/panader/, "pan", "espigas"], [/pastel|postre|reposter/, "postre", "betun"],
  [/helad|nieve|paleta/, "helado", "helado"], [/barbacoa|birria/, "barbacoa", "sarape"], [/pozol/, "pozole", "greca"], [/cochinita/, "cochinita", "picado"], [/cemita|torta/, "cemitas", "talavera"],
  [/elote|esquite/, "elote", "granos"], [/memela|tortill|antojit/, "antojo", "greca"], [/taco|taqueria|carnitas/, "tacos", "sarape"], [/carnicer|carnes/, "carne", "cuadros"], [/papeler/, "papel", "cuaderno"],
  [/vino|licor/, "vino", "luces"], [/fruta|verdura/, "fruta", "hojas"], [/tienda|tiendita|super|abarrote|conveniencia/, "tienda", "mercado"],
];
const PALETAS: [string, string, string, string, string][] = [
  ["#07792C", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF"], ["#D9000D", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF"],
  ["#FED711", "#14231B", "#07792C", "#D9000D", "#07792C"], ["#015AB4", "#FFFFFF", "#FED711", "#FED711", "#FFFFFF"],
];
const armadas: Record<string, MerchantBrand> = {};

export interface NegocioConMarca { id: string; name?: string | null; category?: string | null; image_url?: string | null }

/** Identidad de un negocio. Nunca regresa null y no consulta la red. */
export function getMerchantBrand(m: NegocioConMarca): MerchantBrand {
  if (BRANDS[m.id]) return BRANDS[m.id];
  const foto = m.image_url && !m.image_url.includes("via.placeholder.com") ? m.image_url : "";
  const clave = m.id + foto;
  if (armadas[clave]) return armadas[clave];
  const fila = MARCAS[m.id];
  if (fila) {
    const [slug, razon, archivo, marco, motivo, giro, hero, base, titulo, boton, a, b, letra] = fila;
    // La copia ligera solo vale mientras el negocio conserve ese logo.
    const vigente = slug !== "" && (foto === "" || foto.endsWith(archivo));
    return (armadas[clave] = armar({
      hero, base: base || hero, titulo, boton, a, b, letra, motivo, giro, custom: true,
      marco: vigente ? marco : foto ? "circulo" : "icono", logo: vigente ? "/negocios/" + slug + ".webp" : null, razon: vigente ? razon : 1,
    }));
  }
  const texto = ((m.category ?? "") + " " + (m.name ?? "")).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const giro = GIROS.find(function (g) { return g[0].test(texto); });
  if (!giro) return BRAND_DEFAULT;
  const p = PALETAS[GIROS.indexOf(giro) % PALETAS.length];
  return (armadas[clave] = armar({ hero: p[0], base: p[0], titulo: p[1], boton: p[2], a: p[3], b: p[4], letra: "lilita", motivo: giro[2], giro: giro[1], custom: false, marco: foto ? "circulo" : "icono", logo: null, razon: 1 }));
}

/** Tamaño del nombre para que la palabra más larga quepa en el ancho libre. */
export function tamanoNombre(b: MerchantBrand, nombre: string, maximo: number, libre: string): string {
  const larga = nombre.split(/\s+/).reduce(function (n, p) { return Math.max(n, p.length); }, 1);
  return "min(" + maximo + "px, calc((" + libre + ") / " + (larga * b.ancho).toFixed(2) + "))";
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

/** Color de marca legible como TEXTO (precios, enlaces) sobre el fondo dado. */
export function tintaDeMarca(b: MerchantBrand, fondo: string, respaldo: string): string {
  if (!b.custom) return respaldo;
  const candidatos = [b.primary, b.hero, b.accent, b.accent2, b.heroInk];
  for (const c of candidatos) {
    if (contraste(c, fondo) >= 4.5) return c;
  }
  return respaldo;
}
