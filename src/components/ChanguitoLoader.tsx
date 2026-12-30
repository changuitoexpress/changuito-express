import React, { useState } from "react";
import { LOGO_SIZES, LOGO_SRC, LOGO_SRCSET } from "../brandAssets";
import { Changuito } from "./Changuito";

// Pantalla de carga de marca: el logotipo oficial en movimiento. A pantalla
// completa continúa la apertura de index.html (mismas clases) sin repetir la
// entrada: --ce-t adelanta la animación hasta donde ya iba.
export default function ChanguitoLoader(props: { label?: string; fullScreen?: boolean }) {
  const [avance] = useState(function () { return -Math.round(performance.now()) + "ms"; });
  const etiqueta = props.label ?? "Cargando Changuito Express";
  if (props.fullScreen === false) {
    return (
      <div role="status" aria-live="polite" aria-label={etiqueta} style={{ minHeight: "220px", display: "grid", placeItems: "center" }}>
        <Changuito size={170} sinFin />
      </div>
    );
  }
  return (
    <div className="ce-arranque" role="status" aria-live="polite" aria-label={etiqueta} style={{ "--ce-t": avance } as React.CSSProperties}>
      <i aria-hidden="true" />
      <div className="ce-moto">
        <img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes={LOGO_SIZES} width={260} height={260} alt="" aria-hidden="true" decoding="async" />
      </div>
      {props.label && <p style={{ position: "absolute", top: "calc(50% + 176px)", color: "#ffffff", fontSize: "15px", fontWeight: 700, textAlign: "center", padding: "0 24px" }}>{props.label}</p>}
    </div>
  );
}
