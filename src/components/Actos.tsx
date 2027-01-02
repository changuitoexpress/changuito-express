/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import "../actos.css";
import { Check, Key, Palette, Wrench, Zap } from "lucide-react"; // Directo, no por Icono: este archivo va en la primera descarga.

// El acto de cada portada: una animación corta, distinta en cada sección, que
// pasa una vez al entrar y termina en la portada quieta. El movimiento está en
// actos.css (Restaurantes, en presentacion.css): solo transform y opacity.
// Empieza cuando ya bajaron los dibujos; si tardan o alguno falla, o si el
// celular pide menos movimiento, sale la portada de siempre.
export type Estado = "espera" | "listo" | "quieto";
export function useActo(sinActo?: boolean): [Estado, (e: Estado) => void] {
  return useState<Estado>(function () {
    return sinActo || typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "quieto" : "espera";
  });
}

const ESPERA = 1500;
// Lo que solo existe durante el acto. Va suelto dentro de la portada y espera a
// todos los dibujos que haya en ella.
export function Elenco(props: { className?: string; onEstado: (e: Estado) => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(function () {
    let vivo = true;
    function avisa(e: Estado) { if (vivo) { vivo = false; props.onEstado(e); } }
    const reloj = setTimeout(function () { avisa("quieto"); }, ESPERA);
    const dibujos = Array.from(ref.current?.parentElement?.querySelectorAll("img") ?? []);
    Promise.all(dibujos.map(function (d) {
      if (d.complete) return d.naturalWidth > 0 ? null : Promise.reject();
      return new Promise(function (ok, mal) { d.addEventListener("load", ok, { once: true }); d.addEventListener("error", mal, { once: true }); });
    })).then(function () { avisa("listo"); }, function () { avisa("quieto"); });
    return function () { vivo = false; clearTimeout(reloj); };
  }, []);
  return <span ref={ref} className={props.className} aria-hidden="true">{props.children}</span>;
}

// Los dibujos chicos de las categorías (public/arte/i).
export function Dibujito(props: { nombre: string; size: number }) {
  return (
    <picture>
      <source type="image/avif" srcSet={"/arte/i/" + props.nombre + ".avif"} />
      <img src={"/arte/i/" + props.nombre + ".webp"} width={props.size} height={props.size} alt="" decoding="async" />
    </picture>
  );
}

function n(i: number) { return { "--i": i } as React.CSSProperties; }
function recorte(puntos: string) { return "polygon(" + puntos.split(" ").map(function (p) { return p.replace(",", "% ") + "%"; }).join(",") + ")"; }

// Una pieza de un dibujo 3D: la misma imagen, recortada. Como todas las piezas
// miden igual que el dibujo completo, al terminar cada una cae en su lugar exacto.
function Pieza(props: { de: string; corte?: string; className: string; style?: React.CSSProperties }) {
  return <img className={"ac-pieza " + props.className} src={"/arte/" + props.de + ".webp"} alt="" decoding="async" style={{ clipPath: props.corte, ...props.style }} />;
}

// ── Súper: sube la cortina y la despensa pasa por la banda hasta Changuito ──
const SUPER_FRENTE = recorte("1,45 1.6,35 7,27 82,29 76.8,50 74.5,52 70,52 67.9,48 65.6,51.6 61,51.6 59,47.5 56.5,51.3 52,50.8 50.3,47 48,50.8 44,50.4 41.9,46.5 39.5,50.2 35.5,50 33.5,46 31.5,50 27.5,49.6 25.3,45.5 23,49.4 19,48.8 17.2,45 15.5,49 11,48.4 9.2,44.5 7.5,48.6 3.5,48");
const SUPER_HUACALES = recorte("1,77 2.6,74.5 4,72.4 6.5,71.6 9,71.2 12,71.5 14,71.2 16.5,71.5 19,71.8 20.5,73 22,72.3 23.5,71.9 25,73.5 25.2,76.3 26.2,77 25.5,90 21,92.3 1.2,90.5 49.6,94 49.6,80 51,78.5 51.3,77 53,75.6 55,75.4 57,74.6 60,75.3 62.5,75.6 65,75 67.5,76 70,76 72.5,75.5 74.3,77 74.6,79.6 75.2,80 75,92 72,96.5 49.6,94 1.2,90.5");
const DESPENSA = ["verduras", "queso", "pan", "carne", "super"];
function MontajeSuper() {
  return <>
    <Pieza de="super" className="ac-base" />
    <i className="ac-cortina" />
    <Pieza de="super" className="ac-frente" corte={SUPER_FRENTE} />
    <Pieza de="super" className="ac-frente" corte={SUPER_HUACALES} />
  </>;
}
function ElencoSuper() {
  return <>
    {DESPENSA.map(function (d, i) { return <span key={d} className="ac-producto" style={n(i)}><Dibujito nombre={d} size={42} /></span>; })}
    <i className="ac-laser" />
  </>;
}

// ── Mandaditos: Changuito llega y reparte; en cada entrega se prenden las luces ──
const LUCES = [
  recorte("17.2,49.6 22,50 22,59 17.3,58.7 34.2,61 39,61.3 39.1,52 34.2,51.5 34.2,61 17.3,58.7"),
  recorte("53.5,13 60,13.4 60,23.5 53.5,23 53.5,29.2 60,29.8 60,39.8 53.5,39.2 53.5,45.2 60,45.8 60,56 53.5,55 53.5,61 60,61.8 60,72 53.5,71"),
  recorte("62.7,13.6 69.4,14 69.4,24.5 62.7,23.8 62.7,30 69.4,30.6 69.4,41 62.7,40.2 62.7,46.2 69.4,46.8 69.4,57 62.7,56.2 62.7,62.2 69.4,63 69.4,73.3 62.7,72.2"),
];
// Adónde llega cada encargo, en partes del dibujo (x, y), y dónde sale su palomita.
const ENTREGAS = [
  { dibujo: "farmacia", x: 0.28, y: 0.6, px: 0.3, py: 0.06 },
  { dibujo: "mascotas", x: 0.57, y: 0.5, px: 0.54, py: -0.1 },
  { dibujo: "papeleria", x: 0.67, y: 0.3, px: 0.74, py: -0.1 },
];
function MontajeMandaditos() {
  return <>
    <Pieza de="casas" className="ac-base" />
    {LUCES.map(function (l, i) { return <i key={i} className="ac-luz" style={{ ...n(i), clipPath: l }} />; })}
    {ENTREGAS.map(function (e, i) { return <i key={e.dibujo} className="ac-palomita" style={{ ...n(i), left: e.px * 100 + "%", top: e.py * 100 + "%" }}><Check size={16} strokeWidth={4} /></i>; })}
  </>;
}
function ElencoMandaditos() {
  return <>{ENTREGAS.map(function (e, i) { return <span key={e.dibujo} className="ac-encargo" style={{ ...n(i), "--x": e.x, "--y": e.y } as React.CSSProperties}><Dibujito nombre={e.dibujo} size={40} /></span>; })}</>;
}

// ── Shopping: el avión da dos vueltas y las cajas caen y se apilan ──
const CAJAS = [
  recorte("1.2,43 14.5,35.5 15,41.5 41.4,46 41.5,88 39.5,89.8 1.5,86"),
  recorte("42,38 57,34 57,37.5 74,38.5 78,34 89.8,36 89.6,87.5 74,96.3 41.5,90 41.5,46.5 42.5,46"),
  recorte("15,5.5 32,1.8 59,5 59,17.2 56.6,19 56.6,34 42.3,38 42.3,46.2 15,41.8"),
  recorte("56.8,20 60.5,17.8 64.5,18 61.5,11 62.5,8 65,8 67,14 69.5,8.5 71.5,8.5 71.5,11 69,18 76.8,19 76.5,34.5 73.5,38.6 57,37.5"),
];
// Lo que en el dibujo tapan la caja de arriba y el regalo: cartón y cinta.
const TAPAS: [string, string][][] = [
  [["#CDAA7D", recorte("14,35.7 41.3,37.6 41.3,46 14,42.4")], ["#DDB548", recorte("14.2,42.6 27.3,36.7 40.3,37.6 26.8,44.2")]],
  [["#B58C5C", recorte("41.4,42 42.4,41 42.4,47 41.4,47")], ["#C6A070", recorte("56.5,33.9 84,35.6 75,41.3 56.5,38.9")], ["#D9B145", recorte("56.5,37.3 66.3,34.5 77.5,35.2 62.6,39.9 56.5,39.2")]],
  [["#80623F", recorte("56,15 59,15 59,33.5 56,34.2")]],
];
function Avion() {
  return (
    <svg className="ac-avion" viewBox="0 0 64 34" width="50" height="27">
      <path d="M4 5h7l9 10H8z" fill="#F6C62F" />
      <path d="M6 15c0-2 2-3 5-3h33c9 0 16 4 16 8s-7 6-16 6H20C11 26 6 20 6 15z" fill="#FFFDF2" />
      <path d="M8 20c2 3 6 6 12 6h24c9 0 16-2 16-6z" fill="#E4DCC6" />
      <path d="M49 14c4 1 7 3 9 5h-9z" fill="#0B4FA8" />
      <path d="M17 16.5h3.5M24 16.5h3.5M31 16.5h3.5M38 16.5h3.5" stroke="#0B4FA8" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 21h13L27 33h-7z" fill="#D9232A" />
    </svg>
  );
}
function MontajeShopping() {
  return <>
    <Pieza de="cajas" className="ac-base ac-sombra" />
    {CAJAS.map(function (c, i) {
      return (
        <span key={i} className={"ac-pieza ac-caja ac-caja-" + i}>
          <Pieza de="cajas" className="" corte={c} />
          {TAPAS[i]?.map(function (t) { return <i key={t[0]} className="ac-tapa" style={{ background: t[0], clipPath: t[1] }} />; })}
        </span>
      );
    })}
    {CAJAS.map(function (c, i) { return <i key={i} className={"ac-polvo ac-polvo-" + i} />; })}
  </>;
}

// ── Bazar: los vecinos arman el puesto y una moneda llega rodando ──
const PUESTO = {
  mesa: recorte("6.4,60 15,56.4 88,61.4 88.3,65 85.8,67 85.5,91 77,96.7 73,96.5 12,89.5 10,88.8 10,65 6.4,63.6"),
  tabla: recorte("7,60.2 15,56.2 88,61.2 78,67 30,63.4"),
  postes: recorte("9.8,33 12.4,33 12.4,61 9.8,61 73.9,66.5 73.9,38 76.6,37 76.6,67 85.7,88 85.7,17 88.6,17 88.6,88 85.7,88 76.6,67 9.8,61"),
  toldo: recorte("1,24 3,13 10,5.5 18,1.5 91.2,5 90,7.2 83,14 79.5,22 78.4,31 76.5,36 73,37.6 70.5,35.5 69,31 67.5,35.5 64.5,36.8 62,35.5 60.2,30.5 58.5,35 55.5,36.2 52.5,34.5 51.3,29.5 49.8,34 47,35.5 44,34 42.7,29 41,33.5 38.5,34.7 35.5,33 34.2,28.5 32.7,33 30,34.2 27,32.5 25.5,28 24,32.3 21.5,33.4 19,32 17.4,27.5 16,31.7 13.5,32.8 11,31 9.2,27 8,31 5.5,32 2.5,30.5"),
};
const MERCANCIA = [
  { corte: recorte("16,44 17.3,42 18.6,37.8 21.5,36.8 24.3,38.5 26,43.2 31.6,44 31.6,60 28,60.9 16,60"), x: 24 },
  { corte: recorte("35.3,44 36.5,39.5 39.5,37 42,36.4 45,37.3 47.3,40.5 47.9,45 46.2,50.5 46.2,61.3 42,62.2 37,61.3 37,50.5 35.7,48"), x: 42 },
  { corte: "ellipse(5% 6.7% at 54.3% 56.3%)", x: 54 },
  { corte: recorte("60.2,45 62.3,42 66,41.2 72.8,42 73.9,45 73.9,52 72.5,54.5 70.5,55.5 70.5,63.3 67.5,64.1 64.8,63.2 64.8,55.5 62.3,54 60.2,51"), x: 67 },
];
function MontajeBazar() {
  return <>
    <Pieza de="puesto" className="ac-base ac-sombra" />
    <i className="ac-poste" />
    <Pieza de="puesto" className="ac-postes" corte={PUESTO.postes} />
    <Pieza de="puesto" className="ac-mesa" corte={PUESTO.mesa} />
    <i className="ac-tabla" style={{ clipPath: PUESTO.tabla }} />
    {MERCANCIA.map(function (m, i) { return <Pieza key={i} de="puesto" className="ac-cosa" corte={m.corte} style={{ ...n(i), transformOrigin: m.x + "% 62%" }} />; })}
    <Pieza de="puesto" className="ac-toldo" corte={PUESTO.toldo} />
  </>;
}

// ── Directorio: salen las pestañas, suena el teléfono y contestan los oficios ──
const GUIA = {
  libro: recorte("1.8,3 10,1.5 72,3.8 74.5,5.8 76.8,6.5 76.6,90.5 70,93 69.5,95.3 2.5,90"),
  hueco: recorte("12,40 12.5,27 17,21 24,19.5 32,23 35,31 33.5,38 29,41 31,49 38,57.5 41,58 46,55 54,56 60.5,62 61.5,70 57,77 48,78.5 36,75 24,66 15,53"),
  auricular: recorte("13.5,41 14,34 15.1,27 17,23.5 20,21.8 24,21.4 28,22.8 31,25.5 32.4,29 31.5,32.5 29,35 25.5,36.3 23.4,36.6 23.8,42 26.5,47.5 30,53 34,58 38,61.8 42,64.5 42.3,62.5 44,59.8 47,58 50,57.4 54,58.5 57,61 58.2,64 58,68 56,71.5 54,73.6 49,74.3 44,73.8 38,71.5 31,67 25,61.5 19,54 15,47"),
};
const PESTANAS = ["11,27", "29,44.5", "47,62.5", "65,79.6"].map(function (r) { const y = r.split(","); return recorte(["72.5", "86.4"].map(function (x) { return x + "," + y[0]; }).concat(["86.4", "72.5"].map(function (x) { return x + "," + y[1]; })).join(" ")); });
const OFICIOS = [Wrench, Zap, Key, Palette];
function MontajeDirectorio() {
  return <>
    <i className="ac-onda" /><i className="ac-onda" /><i className="ac-onda" />
    <Pieza de="guia" className="ac-base ac-sombra" />
    {PESTANAS.map(function (p, i) { return <Pieza key={i} de="guia" className="ac-pestana" corte={p} style={n(i)} />; })}
    <Pieza de="guia" className="ac-libro" corte={GUIA.libro} />
    <i className="ac-hueco" style={{ clipPath: GUIA.hueco }} />
    <Pieza de="guia" className="ac-auricular" corte={GUIA.auricular} />
    {OFICIOS.map(function (Oficio, i) { return <i key={i} className="ac-oficio" style={n(i)}><Oficio size={17} strokeWidth={2.4} /></i>; })}
  </>;
}

export type Acto = "super" | "mandaditos" | "shopping" | "bazar" | "directorio";
const ACTOS: Record<Acto, { dibujo: string; montaje: () => React.JSX.Element; elenco?: () => React.JSX.Element }> = {
  super: { dibujo: "super", montaje: MontajeSuper, elenco: ElencoSuper },
  mandaditos: { dibujo: "casas", montaje: MontajeMandaditos, elenco: ElencoMandaditos },
  shopping: { dibujo: "cajas", montaje: MontajeShopping, elenco: Avion },
  bazar: { dibujo: "puesto", montaje: MontajeBazar, elenco: function () { return <i className="ac-moneda"><b>$</b></i>; } },
  directorio: { dibujo: "guia", montaje: MontajeDirectorio },
};

// El dibujo de la portada mientras dura el acto: mide y va donde iría la imagen sola.
export function Montaje(props: { acto: Acto; className?: string; style?: React.CSSProperties }) {
  const a = ACTOS[props.acto];
  return <span className={"ac-montaje " + (props.className ?? "")} aria-hidden="true" style={props.style}>{a.montaje()}</span>;
}
export function Comparsa(props: { acto: Acto; onEstado: (e: Estado) => void }) {
  return <Elenco className="ac-elenco" onEstado={props.onEstado}>{ACTOS[props.acto].elenco?.()}</Elenco>;
}
