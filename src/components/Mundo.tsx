/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React from "react";
import { ArrowLeft, RefreshCw, Search, TriangleAlert, X } from "lucide-react";
import "../mundos.css";
import { Icono } from "./Icono";
import { Changuito } from "./Changuito";

// Piezas comunes de las secciones de Changuito (Shopping, Bazar, Directorio,
// Autos y Bienes Raíces). Cada sección pone su color y su ambiente (mundos.css).
export type NombreMundo = "carton" | "toldo" | "guia" | "camino" | "casas" | "cartera";

function Caja(props: { x: number; y: number; l: number }) {
  const l = props.l;
  return (
    <g transform={"translate(" + props.x + " " + props.y + ")"}>
      <rect width={l} height={l * 0.8} rx="4" fill="#D3A263" />
      <rect width={l} height={l * 0.2} rx="4" fill="#E4BD84" />
      <rect x={l * 0.41} width={l * 0.18} height={l * 0.42} fill="#FFF6E1" />
      <path d={"M" + l * 0.72 + " " + l * 0.68 + "v-" + l * 0.17 + "m-" + l * 0.055 + " " + l * 0.06 + "l" + l * 0.055 + " -" + l * 0.06 + " " + l * 0.055 + " " + l * 0.06} stroke="#7A4E17" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Dibujo(props: { mundo: NombreMundo }) {
  switch (props.mundo) {
    case "carton": return <svg className="mu-dibujo" viewBox="0 0 180 150" aria-hidden="true"><Caja x={4} y={82} l={82} /><Caja x={90} y={70} l={86} /><Caja x={46} y={14} l={74} /></svg>;
    case "toldo": return (
      <svg className="mu-dibujo" viewBox="0 0 180 130" aria-hidden="true" fill="none">
        <path d="M0 8Q90 46 180 8" stroke="#FFF6E1" strokeWidth="2.5" />
        {[[14, 13, "#FED711"], [48, 22, "#fff"], [83, 27, "#F90109"], [118, 24, "#FED711"], [152, 16, "#fff"]].map(function (b) { return <path key={String(b[0])} d={"M" + b[0] + " " + b[1] + "h24l-12 24Z"} fill={String(b[2])} />; })}
        <rect x="20" y="86" width="46" height="44" rx="4" fill="#FED711" /><path d="M31 86v-9a12 12 0 0 1 24 0v9" stroke="#14231B" strokeWidth="4" />
        <path d="M84 130V92h18l-6-22h30l-6 22h18v38Z" fill="#FFF6E1" /><path d="M96 70h30l6 24H90Z" fill="#F90109" />
        <circle cx="158" cy="113" r="17" fill="#039D36" /><path d="M149 113h18M158 104v18" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
    case "guia": return (
      <svg className="mu-dibujo" viewBox="0 0 170 150" aria-hidden="true">
        <g transform="rotate(5 85 75)">
          {["#039D36", "#F90109", "#FFF6E1", "#14231B"].map(function (c, i) { return <rect key={c} x="126" y={22 + i * 27} width="30" height="22" rx="5" fill={c} />; })}
          <rect x="20" y="8" width="118" height="132" rx="10" fill="#FFF6E1" /><rect x="14" y="6" width="116" height="132" rx="10" fill="#FED711" /><rect x="14" y="6" width="15" height="132" rx="7" fill="#E0B800" />
          <path d="M60 42c3-3 8-3 10 1l6 11c2 3 1 6-2 8l-5 4c4 9 11 16 20 20l4-5c2-3 5-4 8-2l11 6c4 2 4 7 1 10l-6 6c-4 4-10 5-16 3-19-6-34-21-40-40-2-6-1-12 3-16Z" fill="#14231B" />
        </g>
      </svg>
    );
    case "camino": return (
      <svg className="mu-dibujo" viewBox="0 0 180 84" aria-hidden="true">
        <path d="M8 62V46c0-6 4-10 10-11l22-4 20-20c4-4 8-6 14-6h36c6 0 11 2 15 7l17 21 20 4c7 2 10 6 10 13v12c0 4-3 7-7 7H15c-4 0-7-3-7-7Z" fill="#FED711" />
        <path d="M54 33 68 18c3-3 5-4 9-4h14v19Zm45-19h11c4 0 7 1 9 4l12 15H99Z" fill="#14231B" /><path d="M8 48h12M160 46h12" stroke="#FFF6E1" strokeWidth="6" strokeLinecap="round" />
        {[46, 134].map(function (x) { return <g key={x}><circle cx={x} cy="66" r="17" fill="#14231B" /><circle cx={x} cy="66" r="7.5" fill="#FFF6E1" /></g>; })}
      </svg>
    );
    case "cartera": return (
      <svg className="mu-dibujo" viewBox="0 0 180 130" aria-hidden="true">
        <g transform="rotate(-6 70 40)"><circle cx="62" cy="34" r="27" fill="#FFF6E1" /><circle cx="62" cy="34" r="20" fill="#F90109" /></g><circle cx="116" cy="29" r="27" fill="#015AB4" /><circle cx="116" cy="29" r="19" fill="#FFF6E1" />
        <rect x="14" y="44" width="152" height="84" rx="16" fill="#07792C" /><rect x="14" y="44" width="152" height="20" rx="10" fill="#055E22" /><path d="M126 76h40v28h-40a14 14 0 0 1 0-28Z" fill="#039D36" /><circle cx="130" cy="90" r="6" fill="#FED711" />
      </svg>
    );
    default: return (
      <svg className="mu-dibujo" viewBox="0 0 180 130" aria-hidden="true">
        <path d="M6 130V62l38-30 38 30v68Z" fill="#FFF6E1" /><path d="M0 66 44 28l44 38-6 7L44 41 6 73Z" fill="#F90109" /><rect x="34" y="92" width="22" height="38" rx="3" fill="#015AB4" /><rect x="18" y="68" width="16" height="16" rx="2" fill="#FED711" /><rect x="54" y="68" width="16" height="16" rx="2" fill="#FED711" />
        <rect x="100" y="10" width="68" height="120" rx="5" fill="#FED711" />{[24, 50, 76].map(function (y) { return <g key={y} fill="#14231B"><rect x="112" y={y} width="16" height="15" rx="2" /><rect x="140" y={y} width="16" height="15" rx="2" /></g>; })}<rect x="123" y="102" width="22" height="28" rx="3" fill="#14231B" />
      </svg>
    );
  }
}

export function Mundo(props: { mundo: NombreMundo; children: React.ReactNode }) {
  return <div className={"mu mu-" + props.mundo + " ce-pantalla"}>{props.children}</div>;
}

export function Cabecera(props: { mundo: NombreMundo; titulo: string; texto: string; onVolver: () => void; tema: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <header className="mu-cab">
      <div className="mu-barra">
        <button type="button" className="mu-volver ce-press" aria-label="Volver" onClick={props.onVolver}><ArrowLeft size={22} /></button>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>{props.accion}{props.tema}</div>
      </div>
      <h1>{props.titulo}</h1>
      <p>{props.texto}</p>
      <Dibujo mundo={props.mundo} />
      <i className="mu-borde" aria-hidden="true" />
    </header>
  );
}

export function Filtros(props: { buscar: string; valor: string; onBuscar: (v: string) => void; opciones: { id: string; label: string; icono?: string }[]; activa: string; onElegir: (id: string) => void }) {
  return (
    <div className="mu-filtros">
      <div className="mu-busca">
        <Search size={19} aria-hidden="true" />
        <input type="search" aria-label={props.buscar} placeholder={props.buscar} value={props.valor} onChange={function (e) { props.onBuscar(e.target.value); }} />
        {props.valor && <button type="button" aria-label="Borrar búsqueda" onClick={function () { props.onBuscar(""); }}><X size={18} /></button>}
      </div>
      <div className="mu-fichas" role="group" aria-label="Categorías">
        {props.opciones.map(function (o) {
          return <button type="button" key={o.id} className="ce-press" aria-pressed={props.activa === o.id} onClick={function () { props.onElegir(o.id); }}>{o.icono && <Icono e={o.icono} size={17} />}{o.label}</button>;
        })}
      </div>
    </div>
  );
}

export function SinFoto(props: { icono: string }) {
  return <span className="mu-sinfoto" aria-hidden="true"><Icono e={props.icono} size={34} strokeWidth={1.8} /></span>;
}

export function Vacio(props: { titulo: string; texto: string; children?: React.ReactNode }) {
  return <div className="mu-hueco"><div><Changuito size={168} /></div><h2>{props.titulo}</h2><p>{props.texto}</p>{props.children}</div>;
}

export function Fallo(props: { que: string; onReintentar: () => void }) {
  return (
    <div className="mu-hueco" role="alert">
      <div><span style={{ width: "76px", height: "76px", borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--color-red-dim)", color: "var(--tinta-roja)" }}><TriangleAlert size={36} /></span></div>
      <h2>No pudimos cargar {props.que}</h2><p>Revisa tu conexión y vuelve a intentarlo.</p>
      <button type="button" className="mu-boton ce-press" onClick={props.onReintentar}><RefreshCw size={18} /> Reintentar</button>
    </div>
  );
}

export function Aviso(props: { children: React.ReactNode }) {
  return <p role="alert" style={{ display: "flex", alignItems: "flex-start", gap: "8px", margin: "14px 0 0", padding: "12px 14px", borderRadius: "14px", background: "var(--color-red-dim)", fontSize: "15px", fontWeight: 650, lineHeight: 1.4, color: "var(--text-primary)" }}><TriangleAlert size={19} style={{ flexShrink: 0, marginTop: "1px", color: "var(--tinta-roja)" }} /><span>{props.children}</span></p>;
}

export type Destino = "tiendita" | "restaurantes" | "mandaditos" | "shopping" | "bazar" | "servicios";
const DESTINOS: { id: Destino; label: string; icono: string }[] = [
  { id: "tiendita", label: "Súper", icono: "🛒" },
  { id: "restaurantes", label: "Restaurantes", icono: "🍽️" },
  { id: "mandaditos", label: "Mandaditos", icono: "🛵" },
  { id: "shopping", label: "Shopping", icono: "🛍️" },
  { id: "bazar", label: "Bazar", icono: "🏘" },
  { id: "servicios", label: "Directorio", icono: "📇" },
];
export function BarraInferior(props: { activo: Destino; onIr: (d: Destino) => void }) {
  return (
    <nav className="ce-barra" aria-label="Secciones">
      {DESTINOS.map(function (d) {
        return (
          <button type="button" key={d.id} aria-current={props.activo === d.id ? "page" : undefined} onClick={function () { if (props.activo !== d.id) props.onIr(d.id); }}>
            <i aria-hidden="true"><Icono e={d.icono} size={22} /></i><span>{d.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
