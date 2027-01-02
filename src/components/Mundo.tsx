/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React from "react";
import { ArrowLeft, RefreshCw, Search, TriangleAlert, X } from "lucide-react";
import "../mundos.css";
import { Icono } from "./Icono";
import { IconoCategoria } from "./IconoCategoria";
import { Arte, Changuito, type PiezaArte } from "./Changuito";
import { Comparsa, Montaje, useActo, type Acto } from "./Actos";

// Piezas comunes de las secciones de Changuito (Shopping, Bazar, Directorio,
// Autos y Bienes Raíces). Cada sección pone su color y su ambiente (mundos.css).
export type NombreMundo = "carton" | "toldo" | "guia" | "camino" | "casas";

const PIEZA: Record<NombreMundo, PiezaArte> = { carton: "cajas", toldo: "puesto", guia: "guia", camino: "auto", casas: "casas" };
// Las que entran con su propia animación (Actos.tsx); las demás, con la de siempre.
const ACTO: Partial<Record<NombreMundo, Acto>> = { carton: "shopping", toldo: "bazar", guia: "directorio" };

export function Mundo(props: { mundo: NombreMundo; children: React.ReactNode }) {
  return <div className={"mu mu-" + props.mundo + " ce-pantalla ce-columna"}>{props.children}</div>;
}

export function Cabecera(props: { mundo: NombreMundo; titulo: string; texto: string; onVolver: () => void; tema: React.ReactNode; accion?: React.ReactNode; pieza?: PiezaArte }) {
  const acto = props.pieza ? undefined : ACTO[props.mundo];
  const [estado, setEstado] = useActo();
  const enActo = acto && estado !== "quieto";
  return (
    <header className={"mu-cab" + (enActo ? " ac ac-" + acto + " ac-" + estado : "")}>
      <div className="mu-barra">
        <button type="button" className="mu-volver ce-press" aria-label="Volver" onClick={props.onVolver}><ArrowLeft size={22} /></button>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>{props.accion}{props.tema}</div>
      </div>
      <h1>{props.titulo}</h1>
      <p>{props.texto}</p>
      {enActo ? <Montaje acto={acto} className="mu-dibujo" /> : <Arte pieza={props.pieza ?? PIEZA[props.mundo]} className="mu-dibujo" />}
      {enActo && <Comparsa acto={acto} onEstado={setEstado} />}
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
export const DESTINOS: { id: Destino; label: string; nombre: string; icono: string }[] = [
  { id: "restaurantes", label: "Restaurantes", nombre: "Restaurantes", icono: "🍽️" },
  { id: "mandaditos", label: "Mandaditos", nombre: "Mandaditos", icono: "🛵" },
  { id: "tiendita", label: "Súper", nombre: "Changui Súper", icono: "🛒" },
  { id: "shopping", label: "Shopping", nombre: "ChanguiShopping", icono: "🛍️" },
  { id: "bazar", label: "Bazar", nombre: "Bazar Vecinal", icono: "🏘" },
]; // El Directorio se abre desde el menú de la esquina.
export function BarraInferior(props: { activo: Destino; onIr: (d: Destino) => void }) {
  return (
    <nav className="ce-barra" aria-label="Secciones">
      {DESTINOS.map(function (d) {
        return (
          <button type="button" key={d.id} className={d.id === "tiendita" ? "ce-centro" : undefined} aria-current={props.activo === d.id ? "page" : undefined} onClick={function () { if (props.activo !== d.id) props.onIr(d.id); }}>
            <i aria-hidden="true">{d.id === "tiendita" ? <span><IconoCategoria nombre="Supermercados" emoji={d.icono} size={46} /></span> : <Icono e={d.icono} size={23} />}</i><span>{d.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
