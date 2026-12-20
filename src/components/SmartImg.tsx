/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState } from "react";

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
  return (
    <div className={estado === "cargando" ? "ce-shimmer" : undefined} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", ...props.style }}>
      {estado === "error" ? (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>{props.fallback ?? null}</div>
      ) : (
        <img
          src={props.src}
          alt={props.alt}
          loading={props.eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={function () { setEstado("lista"); }}
          onError={function () { setEstado("error"); }}
          style={{ width: "100%", height: "100%", objectFit: props.fit ?? "cover", opacity: estado === "lista" ? 1 : 0, transition: "opacity 320ms ease", ...props.imgStyle }}
        />
      )}
    </div>
  );
}
