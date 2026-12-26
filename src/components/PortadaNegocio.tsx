/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState } from "react";
import { ArrowDown, ArrowLeft } from "lucide-react";
import "../negocio.css";
import { LOGO_SRC, LOGO_SRCSET } from "../brandAssets";
import LogoMarca from "./LogoMarca";
import { tamanoNombre, type MerchantBrand, type Motivo } from "../merchantBrand";

// Portada de la página de cada negocio. La estructura es una; color, letra,
// logo y ambiente son de cada negocio (merchantBrand.ts y negocio.css).

function Rodaja(props: { c: string; p: string; clase: string }) {
  return (
    <svg className={"mo-rod " + props.clase} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="49" fill={props.c} /><circle cx="50" cy="50" r="42" fill="#FFF8DC" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(function (g) { return <path key={g} d="M50 46 L36 15 Q50 6 64 15 Z" fill={props.p} transform={"rotate(" + g + " 50 50)"} />; })}
    </svg>
  );
}

const BANDERAS = ["#3FA535", "#F2F7EC", "#D7263D", "#F7C935", "#3FA535", "#F2F7EC", "#D7263D", "#F7C935"];
const BANDERA = "M2 0H78V48L71 62 64 48 57 62 50 48 43 62 36 48 29 62 22 48 15 62 8 48 2 58ZM40 9 52 22 40 35 28 22ZM40 16 34 22 40 28 46 22ZM14 12 20 18 14 24 8 18ZM66 12 72 18 66 24 60 18ZM14 32a4 4 0 1 0 .1 0ZM66 32a4 4 0 1 0 .1 0ZM30 40a3 3 0 1 0 .1 0ZM50 40a3 3 0 1 0 .1 0Z";
const OLA = "M0 30Q50 0 100 30T200 30T300 30T400 30T500 30T600 30T700 30T800 30V80H0Z";

function Adorno(props: { motivo: Motivo }) {
  switch (props.motivo) {
    case "poster": return <i className="mo-rayos" />;
    case "nocturno": return <><i className="mo-lumbre" />{[8, 24, 41, 58, 74, 90].map(function (x, i) { return <i key={x} className="mo-chispa" style={{ left: x + "%", animationDelay: -i * 0.9 + "s", animationDuration: 4 + (i % 3) + "s" }} />; })}</>;
    case "fruta": return <><Rodaja clase="r1" c="#F28A16" p="#FBAA3C" /><Rodaja clase="r2" c="#4DAA1E" p="#A9D76B" /><Rodaja clase="r3" c="#F4B81C" p="#FFD84F" /></>;
    case "papel": return <div className="mo-papel">{BANDERAS.map(function (c, i) { return <svg key={i} viewBox="0 0 80 66" style={{ animationDelay: -i * 0.4 + "s" }}><path fill={c} fillRule="evenodd" d={BANDERA} /></svg>; })}</div>;
    case "costa": return <div className="mo-olas">{[1, 2, 3].map(function (n) { return <svg key={n} viewBox="0 0 800 80" preserveAspectRatio="none"><path d={OLA} /></svg>; })}</div>;
    case "burbujas": return <>{[3, 12, 21, 79, 88, 96].map(function (x, i) { return <i key={x} className="mo-burbuja" style={{ left: x + "%", width: 12 + ((i * 7) % 26), animationDelay: -i * 1.3 + "s", animationDuration: 7 + (i % 4) + "s" }} />; })}</>;
    default: return null; // los demás se dibujan con fondos en CSS
  }
}

function Cubierto(props: { t: "tenedor" | "cuchillo" }) {
  return (
    <svg className="mo-cubierto" viewBox="0 0 40 260" aria-hidden="true" fill="currentColor">
      {props.t === "tenedor"
        ? <path d="M5 6a2.6 2.6 0 0 1 5.2 0v52h2.6V6a2.6 2.6 0 0 1 5.2 0v52h4V6a2.6 2.6 0 0 1 5.2 0v52h2.6V6A2.6 2.6 0 0 1 35 6v62c0 14-6 20-10 24l2.4 158c0 9-14.8 9-14.8 0L15 92C11 88 5 82 5 68Z" />
        : <path d="M12 6c0-4 5-4 8 0 9 14 13 48 12 118 0 5-3 8-7 8l2.4 118c0 9-14.8 9-14.8 0Z" />}
    </svg>
  );
}

function Arco() {
  return (
    <svg className="mo-arco" viewBox="0 0 300 330" aria-hidden="true" fill="none" stroke="currentColor">
      <path strokeWidth="3" d="M12 330V168C-2 120 34 78 86 66 122 57 140 36 150 6 160 36 178 57 214 66 266 78 302 120 288 168V330" />
      <path strokeWidth="1.2" d="M24 330V166C12 124 44 88 92 77 124 69 142 52 150 30 158 52 176 69 208 77 256 88 288 124 276 166V330" />
    </svg>
  );
}

function Arte(props: { brand: MerchantBrand; nombre: string; foto: string | null }) {
  const [fallo, setFallo] = useState(0);
  const m = props.brand.motivo;
  const opciones = [props.brand.logo, props.foto].filter(Boolean) as string[];
  const src = opciones[fallo];
  const inicial = (props.nombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/g, "").charAt(0) || "C").toUpperCase();
  const logo = src
    ? <img src={src} alt={"Logo de " + props.nombre} decoding="async" fetchPriority="high" onError={function () { setFallo(fallo + 1); }} />
    : <span aria-hidden="true">{inicial}</span>;
  return (
    <div className="pn-arte">
      {m === "mantel" && <Cubierto t="tenedor" />}
      <figure>
        {m === "oro" && <Arco />}
        {m === "burbujas" ? <><div className="bu-mandos" aria-hidden="true"><i /><i /><b /><i /></div><div className="bu-puerta">{logo}<span aria-hidden="true" /></div></> : logo}
      </figure>
      {m === "mantel" && <Cubierto t="cuchillo" />}
      {m === "kiosko" && <div className="pn-barra" aria-hidden="true">{["rosa", "matcha", "latte", "galleta"].map(function (f) { return <img key={f} src={"/negocios/mila-" + f + ".webp"} alt="" width="96" height="96" />; })}</div>}
    </div>
  );
}

export default function PortadaNegocio(props: {
  brand: MerchantBrand;
  nombre: string;
  lema: string;
  datos: string;
  foto: string | null;
  abierto: boolean;
  detalle: string;
  tema: React.ReactNode;
  onVolver: () => void;
  onVerMenu: () => void;
}) {
  const b = props.brand;
  const vars = {
    "--pn-fondo": b.hero, "--pn-tinta": b.heroInk, "--pn-titulo": b.titulo, "--pn-dato": b.dato, "--pn-boton": b.boton, "--pn-boton-tinta": b.botonInk,
    "--pn-letra": b.display ?? "inherit", "--pn-peso": b.displayWeight, "--pn-caja": b.displayCase,
    ...(b.ambiente && !b.hecha ? { "--pn-base": b.base, "--pn-dibujo": b.ambiente.fondo, "--pn-a": b.accent, "--pn-b": b.accent2, "--h1": tamanoNombre(b, props.nombre, 54, "100vw - 44px") } : {}),
  } as React.CSSProperties;
  const barra = (
      <div className="pn-top">
        <button type="button" className="pn-volver ce-press" aria-label="Volver" onClick={props.onVolver}><ArrowLeft size={22} /></button>
        <div role="status" className={"pn-letrero" + (props.abierto ? " es-abierto" : "")}>
          <b>{props.abierto ? "Abierto ahora" : "Cerrado"}</b>{props.detalle && <span>{props.detalle}</span>}
        </div>
        {props.tema}
      </div>
  );
  return (
    <header className={"pn pn-" + (b.ambiente && !b.hecha ? "marca" : b.motivo)} style={vars}>
      {b.ambiente && !b.hecha ? (
        <>
          <div className="pn-escena">
            {b.motivo === "brasas" && <div className="pn-adorno" aria-hidden="true"><Adorno motivo="nocturno" /></div>}
            {barra}
            <div className="pn-arte"><LogoMarca brand={b} foto={props.foto} ancho="min(74vw, 330px)" alto="min(50vw, 210px, 27vh)" alt={"Logo de " + props.nombre} pronto /></div>
          </div>
          <i className="ma-cenefa" aria-hidden="true" style={{ height: b.ambiente.altoCenefa, background: b.ambiente.cenefa }} />
        </>
      ) : (
        <>
          <div className="pn-adorno" aria-hidden="true"><Adorno motivo={b.motivo} /></div>
          {barra}
          <Arte brand={b} nombre={props.nombre} foto={props.foto} />
        </>
      )}
      <div className="pn-txt">
        <h1>{props.nombre}</h1>
        {props.lema && <p className="pn-lema">{props.lema}</p>}
        <p className="pn-datos"><img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes="30px" width={30} height={30} alt="" style={{ display: "inline-block", width: "30px", height: "30px", objectFit: "contain", verticalAlign: "-9px", marginRight: "6px" }} />{props.datos}</p>
        <button type="button" className="pn-cta ce-press" onClick={props.onVerMenu}>Ver menú <ArrowDown size={20} aria-hidden="true" /></button>
      </div>
      <i className="pn-orilla" aria-hidden="true" />
    </header>
  );
}
