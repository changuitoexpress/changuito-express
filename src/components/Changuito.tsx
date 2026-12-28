/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { LOGO_SRC, LOGO_SRCSET } from "../brandAssets";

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

// Fondo de la portada: sol, lomas y camino. El contenido va encima.
export function Escena(props: { children: React.ReactNode; className?: string; sinFin?: boolean; style?: React.CSSProperties }) {
  return (
    <div className={"ce-escena " + (props.className ?? "")} style={props.style}>
      <span className="ce-sol" aria-hidden="true" />
      <span className="ce-lomas" aria-hidden="true" />
      <span className={"ce-via" + (props.sinFin ? " ce-sin-fin" : "")} aria-hidden="true" />
      {props.children}
    </div>
  );
}

// Portada de una sección (Súper, Mandaditos).
export function Portada(props: { etiqueta: string; titulo: string; texto: string; como?: "h1" | "h2" }) {
  const Titulo = props.como ?? "h2";
  return (
    <Escena style={{ padding: "14px 20px 58px", minHeight: "232px", borderRadius: "0 0 32px 32px" }}>
      <div style={{ position: "relative", zIndex: 1, width: "56%" }}>
        <p style={{ margin: 0, fontSize: "14px", fontWeight: 800, color: "var(--ce-etiqueta, #FFF6E1)" }}>{props.etiqueta}</p>
        <Titulo className="ce-display" style={{ margin: "6px 0 8px", fontSize: "clamp(34px, 10.6vw, 44px)", lineHeight: 0.95, overflowWrap: "normal" }}>{props.titulo}</Titulo>
        <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.45, color: "var(--ce-crema)", opacity: 0.94 }}>{props.texto}</p>
      </div>
      <Changuito size={186} style={{ position: "absolute", right: "-8px", bottom: "4px" }} />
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
