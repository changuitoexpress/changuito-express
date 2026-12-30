import React, { useEffect, useState } from "react";
import { LOGO_SIZES, LOGO_SRC, LOGO_SRCSET } from "../brandAssets";
import { Changuito } from "./Changuito";

// Pantalla de carga de marca: el logotipo oficial en movimiento. A pantalla
// completa continúa la apertura de index.html (mismas clases) sin repetir la
// entrada: --ce-t adelanta la animación hasta donde ya iba.
export default function ChanguitoLoader(props: { label?: string; fullScreen?: boolean }) {
  const [avance] = useState(function () { return -Math.round(performance.now()) + "ms"; });
  const completa = props.fullScreen !== false;
  // Mientras se ve la autopista, la barra del celular lleva el azul del cielo.
  useEffect(function () {
    const barra = document.querySelector('meta[name="theme-color"]');
    if (!barra || !completa) return;
    const antes = barra.getAttribute("content") ?? "";
    const cielo = (window as { ceCielo?: string }).ceCielo ?? "#0B4FA8"; // el de la hora, puesto en index.html
    barra.setAttribute("content", cielo);
    return function () { if (barra.getAttribute("content") === cielo) barra.setAttribute("content", antes); };
  }, [completa]);
  const etiqueta = props.label ?? "Cargando Changuito Express";
  if (!completa) {
    return (
      <div role="status" aria-live="polite" aria-label={etiqueta} style={{ minHeight: "220px", display: "grid", placeItems: "center" }}>
        <Changuito size={170} sinFin />
      </div>
    );
  }
  return (
    <div className="ce-arranque" role="status" aria-live="polite" aria-label={etiqueta} style={{ "--ce-t": avance } as React.CSSProperties}>
      <b className="ce-estrellas" aria-hidden="true" />
      <b className="ce-volcanes" aria-hidden="true" />
      <b className="ce-autopista" aria-hidden="true" />
      <i aria-hidden="true" />
      <div className="ce-moto">
        <img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes={LOGO_SIZES} width={236} height={236} alt="" aria-hidden="true" decoding="async" />
      </div>
      {props.label && <p style={{ position: "absolute", left: 0, right: 0, top: "calc(var(--suelo) + 104px)", color: "#ffffff", fontSize: "15px", fontWeight: 700, textAlign: "center", padding: "0 24px" }}>{props.label}</p>}
    </div>
  );
}
