/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { fotoLigera } from "../fotosLigeras";

// Un solo vigilante para todas las fotos: cada una se pide cuando está por verse.
// La carga diferida del navegador se adelanta miles de píxeles y gasta datos.
const avisos = new WeakMap<Element, () => void>();
let vigilante: IntersectionObserver | null = null;
function alAcercarse(el: Element, ver: () => void): () => void {
  if (!("IntersectionObserver" in window)) { ver(); return function () {}; }
  if (!vigilante) vigilante = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      vigilante!.unobserve(e.target);
      avisos.get(e.target)?.();
    });
  }, { rootMargin: "120px" });
  avisos.set(el, ver);
  vigilante.observe(el);
  return function () { vigilante!.unobserve(el); };
}

// Imagen con marcador de carga: muestra un brillo suave mientras llega la foto
// y la revela con un fundido; si falla, deja el respaldo en lugar de un hueco.
export default function SmartImg(props: {
  src: string;
  alt: string;
  fit?: "cover" | "contain";
  fallback?: React.ReactNode;
  eager?: boolean;
  imgStyle?: React.CSSProperties;
  style?: React.CSSProperties;
}) {
  const [estado, setEstado] = useState<"cargando" | "lista" | "error">("cargando");
  const [cerca, setCerca] = useState(!!props.eager);
  const [original, setOriginal] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(function () {
    if (cerca || !caja.current) return;
    return alAcercarse(caja.current, function () { setCerca(true); });
  }, [cerca]);
  const ligera = fotoLigera(props.src);
  return (
    <div ref={caja} className={estado === "cargando" ? "ce-shimmer" : undefined} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", ...props.style }}>
      {estado === "error" ? (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>{props.fallback ?? null}</div>
      ) : cerca && (
        <img
          src={original ? props.src : ligera}
          alt={props.alt}
          decoding="async"
          onLoad={function () { setEstado("lista"); }}
          onError={function () { if (!original && ligera !== props.src) setOriginal(true); else setEstado("error"); }}
          style={{ width: "100%", height: "100%", objectFit: props.fit ?? "cover", opacity: estado === "lista" ? 1 : 0, transition: "opacity 320ms ease", ...props.imgStyle }}
        />
      )}
    </div>
  );
}
