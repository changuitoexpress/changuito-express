/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { LOGO_SRC, LOGO_SRCSET } from "../brandAssets";
import { Comparsa, Dibujito, Elenco, Montaje, useActo, type Acto, type Estado } from "./Actos";

// El logotipo oficial, siempre como imagen completa. Nunca se dibuja en código:
// solo avanza, se inclina y se mece junto con su sombra.
export function Changuito(props: { size: number; sinFin?: boolean; quieto?: boolean; alt?: string; className?: string; style?: React.CSSProperties }) {
  const clase = "ce-chango" + (props.className ? " " + props.className : "") + (props.sinFin ? " ce-sin-fin" : "") + (props.quieto ? " ce-quieto" : "");
  return (
    <span className={clase} style={{ width: props.size + "px", height: props.size + "px", ...props.style }}>
      <img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes={props.size + "px"} width={props.size} height={props.size} alt={props.alt ?? ""} decoding="async" />
    </span>
  );
}

// Piezas 3D propias de la marca (las mismas de la página web), en public/arte.
export type PiezaArte = "super" | "cajas" | "puesto" | "guia" | "auto" | "casas" | "monedero" | "maqueta" | "chef" | "clienta" | "restaurante";
const MEDIDAS_ARTE: Record<PiezaArte, number> = { super: 349, cajas: 340, puesto: 368, guia: 528, auto: 233, casas: 318, monedero: 374, maqueta: 487, chef: 762, clienta: 762, restaurante: 427 };
export function Arte(props: { pieza: PiezaArte; className?: string; style?: React.CSSProperties }) {
  return <img className={"ce-arte" + (props.className ? " " + props.className : "")} src={"/arte/" + props.pieza + ".webp"} width={480} height={MEDIDAS_ARTE[props.pieza]} alt="" aria-hidden="true" decoding="async" style={props.style} />;
}

// Fondo de la portada. Con `cielo`, la entrada de Lomas en 3D (mañana, día,
// tarde o noche según la hora de Puebla); sin él, el color de la sección. El contenido va encima.
export function Escena(props: { children: React.ReactNode; className?: string; cielo?: boolean; sinFin?: boolean; style?: React.CSSProperties }) {
  return (
    <div className={"ce-escena " + (props.cielo ? "ce-cielo " : "") + (props.className ?? "")} style={props.style}>
      <span className={props.cielo ? "ce-ciudad" : "ce-sol"} aria-hidden="true" />
      {!props.cielo && <span className="ce-lomas" aria-hidden="true" />}
      <span className={"ce-via" + (props.sinFin ? " ce-sin-fin" : "")} aria-hidden="true" />
      {props.children}
    </div>
  );
}

// Acto de Restaurantes: el local se abre y los antojos salen del techo, uno por
// uno, y le caen a Changuito, que ya los espera estacionado. Dura unos siete
// segundos. El movimiento está en presentacion.css (.ce-festin).
const ANTOJOS = ["pizza", "hamburguesa", "taco", "ramen"];
function Antojos(props: { onEstado: (e: Estado) => void }) {
  return (
    <Elenco className="ce-antojos" onEstado={props.onEstado}>
      <i className="ce-humo" /><i className="ce-humo" /><i className="ce-humo" />
      {ANTOJOS.map(function (a, i) { return <span key={a} className="ce-antojo" style={{ "--i": i } as React.CSSProperties}><Dibujito nombre={a} size={46} /></span>; })}
    </Elenco>
  );
}

// Portada de una sección (Súper, Restaurantes, Mandaditos). Cada una tiene su acto;
// `sinActo` la deja con la entrada corta de siempre.
const ACTO: Partial<Record<PiezaArte, Acto>> = { super: "super", casas: "mandaditos" };
export function Portada(props: { etiqueta: string; titulo: string; texto: string; pieza: PiezaArte; como?: "h1" | "h2"; sinActo?: boolean }) {
  const Titulo = props.como ?? "h2";
  const esRestaurantes = props.pieza === "restaurante";
  const acto = ACTO[props.pieza];
  const [estado, setEstado] = useActo(props.sinActo);
  const enActo = estado !== "quieto";
  const lugar: React.CSSProperties = { position: "absolute", zIndex: -1, right: "-14px", bottom: "24px", width: esRestaurantes ? "min(50%, 200px)" : "min(56%, 226px)" };
  return (
    <Escena className={esRestaurantes ? "ce-festin ce-festin-" + estado : acto && enActo ? "ac ac-" + acto + " ac-" + estado : undefined} style={{ padding: "14px 20px 58px", minHeight: "262px", borderRadius: "0 0 32px 32px" }}>
      <div style={{ position: "relative", zIndex: 1, width: "56%" }}>
        <p style={{ margin: 0, fontSize: "14px", fontWeight: 800, color: "var(--ce-etiqueta, #FFF6E1)" }}>{props.etiqueta}</p>
        <Titulo className="ce-display" style={{ margin: "6px 0 8px", fontSize: "clamp(34px, 10.6vw, 44px)", lineHeight: 0.95, overflowWrap: "normal" }}>{props.titulo}</Titulo>
        <p style={{ margin: 0, maxWidth: "max(44vw - 12px, min(100vw, 480px) - 240px)", fontSize: "14px", lineHeight: 1.45, textWrap: "balance", color: "var(--ce-crema)", opacity: 0.94 }}>{props.texto}</p>
      </div>
      {acto && enActo ? <Montaje acto={acto} style={lugar} /> : <Arte pieza={props.pieza} style={lugar} />}
      {esRestaurantes && enActo && <Antojos onEstado={setEstado} />}
      {acto && enActo && <Comparsa acto={acto} onEstado={setEstado} />}
      <Changuito size={98} style={{ position: "absolute", right: "44%", bottom: "2px" }} />
    </Escena>
  );
}

// Cascada al entrar en pantalla: una sola vez y sin dejar nada oculto si el
// navegador no avisa.
export function useAparicion<T extends HTMLElement>(): [React.RefObject<T>, string] {
  const ref = useRef<T>(null);
  const [visto, setVisto] = useState(typeof IntersectionObserver === "undefined");
  useEffect(function () {
    const nodo = ref.current;
    if (!nodo || visto) return;
    const observador = new IntersectionObserver(function (entradas) {
      if (entradas.some(function (e) { return e.isIntersecting; })) { setVisto(true); observador.disconnect(); }
    }, { rootMargin: "0px 0px 60px 0px" });
    observador.observe(nodo);
    return function () { observador.disconnect(); };
  }, [visto]);
  return [ref, visto ? "ce-cascada ce-de-lado" : "ce-espera"];
}
