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

// Animación propia de Restaurantes: el local se abre y los antojos salen del
// techo, uno por uno, y le caen a Changuito, que ya los espera estacionado. Dura
// unos siete segundos y termina en la portada quieta. El movimiento está en
// presentacion.css (.ce-festin): solo transform y opacity.
// Empieza cuando ya bajaron los dibujos; si tardan, sale la portada quieta.
const ANTOJOS = ["pizza", "hamburguesa", "taco", "ramen"];
const ESPERA_ANTOJOS = 1500;
type Festin = "espera" | "listo" | "quieto";
function Antojos(props: { onEstado: (e: Festin) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(function () {
    let vivo = true;
    function avisa(e: Festin) { if (vivo) { vivo = false; props.onEstado(e); } }
    const reloj = setTimeout(function () { avisa("quieto"); }, ESPERA_ANTOJOS);
    const dibujos = Array.from(ref.current?.parentElement?.querySelectorAll("img") ?? []);
    Promise.all(dibujos.map(function (d) {
      return d.complete ? null : new Promise(function (ok, mal) { d.addEventListener("load", ok, { once: true }); d.addEventListener("error", mal, { once: true }); });
    })).then(function () { avisa("listo"); }, function () { avisa("quieto"); });
    return function () { vivo = false; clearTimeout(reloj); };
  }, []);
  return (
    <span ref={ref} className="ce-antojos" aria-hidden="true">
      <i className="ce-humo" /><i className="ce-humo" /><i className="ce-humo" />
      {ANTOJOS.map(function (a, i) {
        return (
          <picture key={a} className="ce-antojo" style={{ "--i": i } as React.CSSProperties}>
            <source type="image/avif" srcSet={"/arte/i/" + a + ".avif"} />
            <img src={"/arte/i/" + a + ".webp"} width={46} height={46} alt="" decoding="async" />
          </picture>
        );
      })}
    </span>
  );
}

// Portada de una sección (Súper, Restaurantes, Mandaditos).
export function Portada(props: { etiqueta: string; titulo: string; texto: string; pieza: PiezaArte; como?: "h1" | "h2" }) {
  const Titulo = props.como ?? "h2";
  const esRestaurantes = props.pieza === "restaurante";
  const [festin, setFestin] = useState<Festin>(function () {
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "quieto" : "espera";
  });
  return (
    <Escena className={esRestaurantes ? "ce-festin ce-festin-" + festin : undefined} style={{ padding: "14px 20px 58px", minHeight: "262px", borderRadius: "0 0 32px 32px" }}>
      <div style={{ position: "relative", zIndex: 1, width: "56%" }}>
        <p style={{ margin: 0, fontSize: "14px", fontWeight: 800, color: "var(--ce-etiqueta, #FFF6E1)" }}>{props.etiqueta}</p>
        <Titulo className="ce-display" style={{ margin: "6px 0 8px", fontSize: "clamp(34px, 10.6vw, 44px)", lineHeight: 0.95, overflowWrap: "normal" }}>{props.titulo}</Titulo>
        <p style={{ margin: 0, maxWidth: "max(44vw - 12px, min(100vw, 480px) - 240px)", fontSize: "14px", lineHeight: 1.45, textWrap: "balance", color: "var(--ce-crema)", opacity: 0.94 }}>{props.texto}</p>
      </div>
      <Arte pieza={props.pieza} style={{ position: "absolute", zIndex: -1, right: "-14px", bottom: "24px", width: props.pieza === "restaurante" ? "min(50%, 200px)" : "min(56%, 226px)" }} />
      {esRestaurantes && festin !== "quieto" && <Antojos onEstado={setFestin} />}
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
