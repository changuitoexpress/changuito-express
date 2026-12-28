/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Ambientes por tipo de negocio: un dibujo de fondo y una cenefa, pintados con
// los colores de cada negocio. Son adornos de su giro; nunca imitan su logo.
// a y b son los acentos del negocio, h el fondo del logo y s el fondo del texto.

type Mosaico = readonly [ancho: number, alto: number, dibujo: string];
type Pinta = (a: string, b: string, h: string, s: string) => { fondo: Mosaico; cenefa: Mosaico };

function f(d: string, c: string, mas?: string) { return "<path d='" + d + "' fill='" + c + "' " + (mas ?? "") + "/>"; }
function t(d: string, c: string, g: number, mas?: string) { return "<path d='" + d + "' fill='none' stroke='" + c + "' stroke-width='" + g + "' stroke-linecap='round' stroke-linejoin='round' " + (mas ?? "") + "/>"; }
function o(x: number, y: number, r: number, c: string) { return "<circle cx='" + x + "' cy='" + y + "' r='" + r + "' fill='" + c + "'/>"; }
function r(x: number, y: number, w: number, z: number, c: string) { return "<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + z + "' fill='" + c + "'/>"; }
/** Coloca un dibujo: posición, giro y escala. */
function en(x: number, y: number, g: number, e: number, d: string) { return "<g transform='translate(" + x + " " + y + ") rotate(" + g + ") scale(" + e + ")'>" + d + "</g>"; }
function estrella(x: number, y: number, R: number, c: string, n = 5, k = 0.42) {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const q = i % 2 ? R * k : R;
    const g = (Math.PI * i) / n - Math.PI / 2;
    d += (i ? "L" : "M") + (x + q * Math.cos(g)).toFixed(1) + " " + (y + q * Math.sin(g)).toFixed(1);
  }
  return f(d + "Z", c);
}
function huella(c: string) { return f("M0 2c5 0 10 5 10 10 0 4-4 5-10 5s-10-1-10-5C-10 7-5 2 0 2Z", c) + o(-11, 0, 3.4, c) + o(-4.4, -6, 3.8, c) + o(4.4, -6, 3.8, c) + o(11, 0, 3.4, c); }
function hoja(c: string, v: string) { return f("M0-16C11-8 11 7 0 16-11 7-11-8 0-16Z", c) + t("M0-11V21M0-3 5-7M0-3-5-7M0 6 6 1M0 6-6 1", v, 1.3); }
function espiga(c: string) { return t("M0-14V26", c, 1.8) + [-12, -4, 4, 12].map(function (y) { return f("M0 " + (y + 6) + "c1-7 5-10 10-11 0 7-4 11-10 11ZM0 " + (y + 6) + "c-1-7-5-10-10-11 0 7 4 11 10 11Z", c); }).join("") + f("M0-12c-4-4-4-9 0-13 4 4 4 9 0 13Z", c); }
function grano(c: string, v: string) { return f("M0-9C7-9 9-3 9 1 9 7 5 10 0 10S-9 7-9 1C-9-3-7-9 0-9Z", c) + f("M0 3c3 0 4 3 4 7h-8c0-4 1-7 4-7Z", v); }
function cafe(c: string, v: string) { return "<ellipse rx='7.5' ry='11' fill='" + c + "'/>" + t("M1-10C-4-4 5 3-1 10", v, 1.8); }
const ESCURRE = "M0 0H72V9C67 9 66 13 66 17S64 23 60 23 54 21 54 16 52 8 47 8 41 13 41 20 39 28 34 28 27 25 27 18 25 9 20 9 14 12 14 15 12 20 8 20 3 17 3 14 2 9 0 9Z";
const ONDAS = "M0 12Q11-4 22 12T44 12V24H0Z";
function escamas(c: string, v: string) { return [22, 15.5, 9].map(function (q, i) { return o(0, 0, q, i % 2 ? v : c); }).join("") + o(0, 0, 3, v); }
function confites(a: string, b: string) { return [[10, 12, 20, a], [40, 8, 75, b], [66, 22, -30, a], [24, 36, -60, b], [52, 44, 15, a], [8, 60, 50, b], [36, 66, -15, a], [70, 62, 80, b]].map(function (q) { return en(q[0] as number, q[1] as number, q[2] as number, 1, "<rect x='-6' y='-2' width='12' height='4' rx='2' fill='" + q[3] + "'/>"); }).join(""); }

const AMBIENTES: Record<string, Pinta> = {
  estrellas: function (a, b) { return {
    fondo: [96, 96, estrella(24, 26, 13, a) + estrella(72, 70, 13, a) + estrella(74, 20, 5, b) + estrella(22, 74, 5, b)],
    cenefa: [44, 26, r(0, 0, 44, 26, b) + r(0, 0, 44, 2.5, a) + r(0, 23.5, 44, 2.5, a) + estrella(22, 13.6, 8.4, a)],
  }; },
  sarape: function (a, b, h) { return {
    fondo: [40, 92, r(0, 6, 40, 12, a) + r(0, 22, 40, 3, b) + r(0, 30, 40, 5, a) + f("M0 58 10 48 20 58 30 48 40 58 30 68 20 58 10 68Z", b) + r(0, 76, 40, 3, a) + r(0, 83, 40, 6, b)],
    cenefa: [24, 34, r(0, 0, 24, 34, a) + r(0, 5, 24, 3, b) + r(0, 10, 24, 14, h) + f("M0 17 6 11 12 17 18 11 24 17 18 23 12 17 6 23Z", b) + r(0, 26, 24, 3, b)],
  }; },
  vapor: function (a, b) { return {
    fondo: [104, 96, en(22, 24, 28, 1, cafe(a, "#0004")) + en(74, 16, -40, 0.8, cafe(b, "#0004")) + en(54, 60, 74, 1, cafe(a, "#0004")) + en(92, 78, 12, 0.9, cafe(a, "#0004")) + en(14, 80, -22, 0.75, cafe(b, "#0004"))],
    cenefa: [30, 20, r(0, 0, 30, 8, a) + o(15, 7, 12, a) + o(15, 7, 5, b)],
  }; },
  talavera: function (a, b) { return {
    fondo: [72, 72, t("M36 0 72 36 36 72 0 36Z", a, 2) + [0, 90, 180, 270].map(function (g) { return en(36, 36, g, 1, f("M0-4C9-10 9-20 0-27-9-20-9-10 0-4Z", a)); }).join("") + o(36, 36, 5, b) + [[0, 0], [72, 0], [0, 72], [72, 72]].map(function (q) { return o(q[0], q[1], 13, b) + o(q[0], q[1], 6, a); }).join("")],
    cenefa: [32, 32, r(0, 0, 32, 32, "#FFFDF6") + [45, 135, 225, 315].map(function (g) { return en(16, 16, g, 1, f("M0-2C6-6 6-13 0-19-6-13-6-6 0-2Z", "#1B4FA0")); }).join("") + o(16, 16, 4, "#F0A81C") + f("M0 10A10 10 0 0 0 10 0H0ZM22 0A10 10 0 0 0 32 10V0ZM0 22A10 10 0 0 1 10 32H0ZM32 22A10 10 0 0 0 22 32H32Z", "#1B4FA0") + r(0, 0, 32, 1.5, "#1B4FA0") + r(0, 30.5, 32, 1.5, "#1B4FA0")],
  }; },
  picado: function (a, b) { return {
    fondo: [60, 60, o(12, 14, 4, a) + o(42, 44, 4, a) + estrella(42, 14, 7, b, 8, 0.5) + estrella(12, 44, 7, b, 8, 0.5)],
    cenefa: [88, 34, r(0, 0, 88, 2, "#fff9") + [[0, a], [44, b]].map(function (q) { return "<g transform='translate(" + q[0] + " 0)'>" + f("M2 1H42V24L37 32 32 24 27 32 22 24 17 32 12 24 7 32 2 24ZM22 5 29 12 22 19 15 12ZM8 7 11 10 8 13 5 10ZM36 7 39 10 36 13 33 10ZM8 17a2 2 0 1 0 .1 0ZM36 17a2 2 0 1 0 .1 0Z", q[1] as string, "fill-rule='evenodd'") + "</g>"; }).join("")],
  }; },
  olas: function (a, b, h) { return {
    fondo: [44, 22, [[0, 0], [44, 0], [22, 11], [0, 22], [44, 22]].map(function (q) { return en(q[0], q[1] + 11, 0, 1, o(0, 0, 21.5, h) + [20, 14, 8].map(function (R) { return "<circle r='" + R + "' fill='none' stroke='" + a + "' stroke-width='1.8'/>"; }).join("")); }).join("")],
    cenefa: [44, 26, [[0, 22], [44, 22]].map(function (q) { return en(q[0], q[1], 0, 1, escamas(a, b)); }).join("") + en(22, 26, 0, 1, escamas(a, b)) + r(0, 24, 44, 2, a)],
  }; },
  betun: function (a, b) { return { fondo: [78, 74, confites(a, b)], cenefa: [72, 30, f(ESCURRE, a) + o(12, 5, 1.8, b) + o(33, 14, 1.8, b) + o(46, 4, 1.8, b) + o(60, 12, 1.8, b)] }; },
  feria: function (a, b) { return {
    fondo: [0, 0, a],
    cenefa: [56, 28, r(0, 0, 56, 3, a) + f("M2 3H26L14 26Z", a) + f("M30 3H54L42 26Z", b)],
  }; },
  ajedrez: function (a, b) { return {
    fondo: [40, 40, f("M0 0H20V20H0ZM20 20H40V40H20Z", a)],
    cenefa: [24, 24, r(0, 0, 24, 24, b) + f("M0 0H12V12H0ZM12 12H24V24H12Z", a)],
  }; },
  cuadros: function (a, b) { return {
    fondo: [36, 36, r(0, 0, 18, 36, a) + "<g opacity='.7'>" + r(0, 0, 36, 18, a) + "</g>"],
    cenefa: [24, 24, r(0, 0, 24, 24, b) + "<g opacity='.55'>" + r(0, 0, 12, 24, a) + r(0, 0, 24, 12, a) + "</g>" + r(0, 0, 12, 12, a)],
  }; },
  mesa: function (a, b) { return {
    fondo: [120, 104, "<g fill='none' stroke='" + a + "' stroke-width='2.5'><circle cx='36' cy='38' r='25'/><circle cx='36' cy='38' r='16'/><circle cx='98' cy='88' r='12'/></g>" + o(98, 88, 6, a) + t("M84 14V26a5 5 0 0 0 10 0V14M89 14V60", b, 3) + t("M106 60V14C113 20 113 34 106 40", b, 3)],
    cenefa: [26, 20, r(0, 0, 26, 7, a) + o(13, 6, 12.6, a) + o(13, 9, 3, b) + o(5, 5, 1.6, b) + o(21, 5, 1.6, b)],
  }; },
  pizza: function (a, b) { return {
    fondo: [116, 108, o(28, 30, 17, a) + o(22, 25, 2.4, "#0003") + o(34, 33, 2.4, "#0003") + o(27, 38, 2, "#0003") + o(88, 80, 17, a) + o(83, 76, 2.4, "#0003") + o(94, 82, 2.4, "#0003") + en(82, 26, 50, 0.8, hoja(b, "#0003")) + en(28, 84, -35, 0.8, hoja(b, "#0003")) + "<circle cx='58' cy='56' r='7' fill='none' stroke='" + b + "' stroke-width='5'/>"],
    cenefa: [40, 28, f("M0 0H40V28H0Z", "#FFFDF6") + f("M10 0 20 14 10 28 0 14ZM30 0 40 14 30 28 20 14Z", a) + r(0, 0, 40, 2, b) + r(0, 26, 40, 2, b)],
  }; },
  brasas: function (a, b) { return {
    fondo: [0, 0, b],
    cenefa: [26, 26, r(0, 0, 26, 26, "#1A0B05") + f("M0 26V18Q7 8 13 18T26 18V26Z", b) + f("M0 26V22Q7 15 13 22T26 22V26Z", a) + r(3, 0, 5, 26, "#3A3532") + r(16, 0, 5, 26, "#3A3532") + r(0, 4, 26, 4, "#4B4541")],
  }; },
  helado: function (a, b) { return {
    fondo: [104, 104, en(28, 28, -14, 1, o(0, -6, 12, a) + f("M-11-2H11L0 24Z", b)) + en(80, 76, 12, 1, o(0, -6, 12, b) + f("M-11-2H11L0 24Z", a)) + o(80, 22, 4, a) + o(24, 82, 4, b)],
    cenefa: [48, 28, r(0, 0, 48, 28, b) + t("M-12 28 24-8M0 40 48-8M24 40 60 4M-12 0 24 36M0-12 48 36M24-12 60 24", "#0002", 1.6) + f("M0 0H48V8Q42 8 41 13T34 18 28 12 22 9 17 14 11 22 6 15 0 8Z", a)],
  }; },
  laceria: function (a, b) { return {
    fondo: [84, 84, t("M22 22h40v40H22zM42 13.7 70.3 42 42 70.3 13.7 42zM42 0v13.7M42 70.3V84M0 42h13.7M70.3 42H84M0 0l22 22M84 0 62 22M0 84l22-22M84 84 62 62", a, 2)],
    cenefa: [34, 28, r(0, 0, 34, 28, b) + r(0, 0, 34, 2, a) + r(0, 26, 34, 2, a) + estrella(17, 14, 10, a, 8, 0.72) + estrella(17, 14, 4.6, b, 8, 0.72) + o(0, 14, 2, a) + o(34, 14, 2, a)],
  }; },
  mercado: function (a, b) { return {
    fondo: [48, 48, f("M0 0H12L48 36V48H36L0 12ZM0 36 12 48H0ZM36 0H48V12Z", a)],
    cenefa: [52, 32, r(0, 0, 26, 19, a) + r(26, 0, 26, 19, b) + o(13, 18, 13, a) + o(39, 18, 13, b) + r(0, 0, 52, 4, "#0002")],
  }; },
  luces: function (a, b) { return {
    fondo: [132, 120, o(26, 34, 18, a) + o(96, 22, 9, b) + o(70, 78, 25, a) + o(118, 92, 12, a) + o(14, 98, 8, b)],
    cenefa: [52, 30, t("M0 5Q26 17 52 5", "#fff8", 1.6) + o(13, 18, 5.4, a) + o(39, 18, 5.4, b) + r(11, 9, 4, 5, "#4B4541") + r(37, 9, 4, 5, "#4B4541") + o(11.4, 16, 1.4, "#fffc") + o(37.4, 16, 1.4, "#fffc")],
  }; },
  hojas: function (a, b) { return {
    fondo: [104, 104, en(26, 28, 34, 1.1, hoja(a, "#0002")) + en(78, 20, -52, 0.8, hoja(b, "#0002")) + en(70, 74, 18, 1.1, hoja(a, "#0002")) + en(20, 82, -70, 0.8, hoja(b, "#0002"))],
    cenefa: [44, 28, t("M0 14Q11 9 22 14T44 14", a, 2) + en(8, 8, 58, 0.62, hoja(a, "#0002")) + en(18, 21, 118, 0.62, hoja(b, "#0002")) + en(31, 8, 58, 0.62, hoja(b, "#0002")) + en(40, 21, 118, 0.62, hoja(a, "#0002"))],
  }; },
  granos: function (a, b) { return {
    fondo: [44, 48, en(11, 12, 0, 1, grano(a, "#fff9")) + en(33, 36, 0, 1, grano(a, "#fff9")) + en(33, 11, 0, 0.5, grano(b, "#fff9")) + en(11, 36, 0, 0.5, grano(b, "#fff9"))],
    cenefa: [28, 32, r(0, 0, 28, 32, b) + "<g fill='" + a + "'><rect x='1' y='-10' width='26' height='24' rx='9'/><rect x='-13' y='16' width='26' height='24' rx='9'/><rect x='15' y='16' width='26' height='24' rx='9'/></g>"],
  }; },
  cruz: function (a, b) { return {
    fondo: [96, 96, f("M20 10H32V20H42V32H32V42H20V32H10V20H20Z", a) + en(72, 24, 40, 1, "<rect x='-15' y='-6.5' width='30' height='13' rx='6.5' fill='" + b + "'/><path d='M0-6.5H8.5a6.5 6.5 0 0 1 0 13H0Z' fill='" + a + "'/>") + en(24, 74, -30, 1, "<rect x='-15' y='-6.5' width='30' height='13' rx='6.5' fill='" + a + "'/>") + f("M66 60H76V68H84V78H76V86H66V78H58V68H66Z", b)],
    cenefa: [64, 24, r(0, 0, 64, 24, a) + t("M0 12H18L22 5 28 19 33 8 36 12H64", b, 2.6)],
  }; },
  greca: function (a, b, h) { return {
    fondo: [48, 48, t("M4 44V4H44V34H16V18H30", a, 4.5, "style='stroke-linecap:square;stroke-linejoin:miter'")],
    cenefa: [40, 30, r(0, 0, 40, 30, a) + r(0, 3, 40, 2, b) + r(0, 25, 40, 2, b) + f("M2 23V19H8V15H14V11H20V7H38V19H26V13H32V16H29V16H35V10H23V23Z", h === a ? "#fff" : h)],
  }; },
  huellas: function (a, b) { return {
    fondo: [104, 100, en(26, 28, -18, 1.15, huella(a)) + en(76, 74, 16, 1.15, huella(a)) + en(78, 20, 24, 0.7, huella(b)) + en(24, 80, -30, 0.7, huella(b))],
    cenefa: [60, 28, r(0, 0, 60, 28, a) + en(15, 13, 0, 0.82, huella(b)) + "<g fill='" + b + "'>" + "<rect x='37' y='11.5' width='16' height='5' rx='2'/><circle cx='37' cy='11' r='3.6'/><circle cx='37' cy='17' r='3.6'/><circle cx='53' cy='11' r='3.6'/><circle cx='53' cy='17' r='3.6'/></g>"],
  }; },
  espigas: function (a, b) { return {
    fondo: [96, 104, en(24, 34, 20, 1, espiga(a)) + en(72, 78, -18, 1, espiga(a)) + o(72, 22, 3, b) + o(22, 86, 3, b)],
    cenefa: [38, 24, t("M0 12H38", a, 2) + [4, 23].map(function (x) { return f("M" + x + " 12c2-8 8-10 14-10-1 7-6 10-14 10Zm0 0c2 8 8 10 14 10-1-7-6-10-14-10Z", a); }).join("")],
  }; },
  rayas: function (a) { return {
    fondo: [44, 44, r(0, 0, 22, 44, a)],
    cenefa: [44, 22, r(0, 0, 44, 6, a) + o(11, 6, 11, a) + o(33, 6, 11, a)],
  }; },
  mar: function (a, b) { return {
    fondo: [120, 88, t("M6 18Q16 8 26 18T46 18M64 62Q74 52 84 62T104 62", a, 3.4) + en(84, 22, 0, 1, f("M-16 0C-8-10 8-10 14 0 8 10-8 10-16 0ZM10 0 24-9V9Z", b)) + en(28, 62, 0, -1, f("M-16 0C-8-10 8-10 14 0 8 10-8 10-16 0ZM10 0 24-9V9Z", a)) + o(56, 40, 3, a) + o(62, 32, 2, a)],
    cenefa: [44, 26, f(ONDAS, b) + "<g transform='translate(0 7)'>" + f(ONDAS, a) + "</g>"],
  }; },
  vaca: function (a, b) { return {
    fondo: [140, 120, f("M12 20C22 4 48 8 50 24S34 38 36 50 10 54 6 42 4 32 12 20ZM86 60C104 50 124 62 122 80S96 104 84 96 70 70 86 60Z", b) + f("M92 8C104 4 114 14 108 24S86 30 82 20 84 10 92 8ZM30 78C42 74 50 86 42 96S20 98 18 90 22 80 30 78Z", a)],
    cenefa: [72, 30, f(ESCURRE, "#FFFFFF") + o(8, 26, 2.4, "#FFFFFF")],
  }; },
  waffle: function (a, b) { return {
    fondo: [44, 44, t("M0 0 44 44M44 0 0 44", a, 5)],
    cenefa: [72, 30, r(0, 0, 72, 30, "#B9752B") + t("M-6 36 36-6M12 42 60-6M36 42 84-6M-6-6 42 42M12-12 60 36M36-12 84 36", "#8A5217", 3) + f(ESCURRE, a) + o(20, 4, 1.8, b) + o(60, 6, 1.8, b)],
  }; },
  deco: function (a, b) { return {
    fondo: [60, 60, [8, 16, 24].map(function (R) { return "<circle cx='30' cy='60' r='" + R + "' fill='none' stroke='" + a + "' stroke-width='1.6'/><circle cx='0' cy='30' r='" + R + "' fill='none' stroke='" + a + "' stroke-width='1.6'/><circle cx='60' cy='30' r='" + R + "' fill='none' stroke='" + a + "' stroke-width='1.6'/>"; }).join("")],
    cenefa: [40, 24, r(0, 0, 40, 1.5, b) + r(0, 22.5, 40, 1.5, b) + t("M20 21V5M20 21 11 7M20 21 29 7M20 21 5 13M20 21 35 13", a, 1.6) + o(0, 12, 1.8, a) + o(40, 12, 1.8, a)],
  }; },
  cuaderno: function (a, b) { return {
    fondo: [28, 28, r(0, 0, 28, 1.8, a) + r(0, 0, 1.8, 28, a)],
    cenefa: [26, 28, r(0, 0, 26, 14, "#FFFFFF") + r(0, 17, 26, 1.6, "#fff6") + o(13, 14, 4.6, b) + t("M13 14V4", b, 3) + r(0, 0, 26, 2, "#0002")],
  }; },
  petalos: function (a, b) { return {
    fondo: [96, 96, [0, 72, 144, 216, 288].map(function (g) { return en(28, 28, g, 1, f("M0-3C7-7 7-16 0-20-7-16-7-7 0-3Z", a)) + en(74, 72, g + 20, 0.7, f("M0-3C7-7 7-16 0-20-7-16-7-7 0-3Z", a)); }).join("") + o(28, 28, 4, b) + o(74, 72, 3, b)],
    cenefa: [40, 26, [0, 20, 40].map(function (x) { return en(x, 3, 180, 1, f("M0 0C9-5 9-16 0-21-9-16-9-5 0 0Z", a)); }).join("") + [10, 30].map(function (x) { return en(x, 2, 180, 0.7, f("M0 0C9-5 9-16 0-21-9-16-9-5 0 0Z", b)); }).join("") + r(0, 0, 40, 4, a)],
  }; },
  jabon: function (a, b) { return {
    fondo: [112, 104, [[26, 28, 18], [82, 20, 9], [74, 68, 24], [22, 82, 11], [108, 92, 7]].map(function (q) { return "<circle cx='" + q[0] + "' cy='" + q[1] + "' r='" + q[2] + "' fill='none' stroke='" + a + "' stroke-width='3'/>" + o(q[0] - q[2] * 0.35, q[1] - q[2] * 0.35, q[2] * 0.2, a); }).join("")],
    cenefa: [54, 22, o(10, 3, 14, b) + o(32, 0, 17, b) + o(50, 3, 12, b) + o(-4, 3, 12, b) + r(0, 0, 54, 4, b) + o(24, 17, 2.4, a)],
  }; },
};

function url(m: Mosaico, opacidad: number) {
  return "url(\"data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='" + m[0] + "' height='" + m[1] + "' viewBox='0 0 " + m[0] + " " + m[1] + "'><g opacity='" + opacidad + "'>" + m[2] + "</g></svg>").replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/") + "\")";
}
function alfa(hex: string, n: number) { return hex + Math.round(n * 255).toString(16).padStart(2, "0"); }

export interface Ambiente { fondo: string; cenefa: string; altoCenefa: number }
const hechos: Record<string, Ambiente> = {};

/** Fondo y cenefa listos para CSS, con el centro despejado para el logo. */
export function ambienteDe(motivo: string, a: string, b: string, h: string, s: string, claro: boolean, funde = false): Ambiente | null {
  const pinta = AMBIENTES[motivo];
  if (!pinta) return null;
  const clave = [motivo, a, b, h, s, funde].join();
  if (hechos[clave]) return hechos[clave];
  const p = pinta(a, b, h, s);
  const op = claro ? 0.4 : 0.26;
  let dibujo = "";
  if (motivo === "feria") dibujo = "repeating-conic-gradient(from 0deg at 50% 50%, " + alfa(a, op * 0.7) + " 0 9deg, transparent 9deg 18deg)";
  else if (motivo === "brasas") dibujo = "radial-gradient(70% 60% at 50% 112%, " + alfa(a, 0.85) + ", " + alfa(b, 0.6) + " 45%, transparent)";
  else dibujo = url(p.fondo, motivo === "olas" || motivo === "sarape" || motivo === "cuadros" ? op * 0.8 : op) + " 50% 50%/" + p.fondo[0] + "px " + p.fondo[1] + "px";
  const claroAlCentro = motivo === "brasas" ? "" : "radial-gradient(closest-side, " + h + (funde ? " 84%, " : " 58%, ") + alfa(h, 0) + "), ";
  return (hechos[clave] = { fondo: claroAlCentro + dibujo, cenefa: url(p.cenefa, 1) + " 50% 0/" + p.cenefa[0] + "px " + p.cenefa[1] + "px repeat-x", altoCenefa: p.cenefa[1] });
}
