/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useState } from "react";
import { getOrderTrackingStage, ORDER_TRACKING_STEPS } from "../orderTracking.js";
import { Arte } from "./Changuito";
import { Icono } from "./Icono";
import { LOGO_SRC, LOGO_SRCSET } from "../brandAssets";

const FRASES = ["Recibimos tu pedido.", "Ya lo están preparando.", "Va en camino a tu puerta.", "¡Listo, ya llegó!"];

// La moto oficial avanza por la calle según el estado real del pedido. Solo lee
// el estado: nunca lo cambia ni inventa una ubicación. Al abrir sale de la
// parada anterior; si el estado cambia con la pantalla abierta, avanza sola.
export default function CalleDelPedido(props: { estatus: string }) {
  const paso = getOrderTrackingStage(props.estatus);
  const [parada, setParada] = useState(Math.max(0, paso - 1));
  // Los pedidos que ya estaban entregados no repiten el recorrido en la lista.
  const [seguia] = useState(paso < 3);
  useEffect(function () {
    if (paso < 0) return;
    const t = setTimeout(function () { setParada(paso); }, 250);
    return function () { clearTimeout(t); };
  }, [paso]);
  if (paso < 0 || !seguia) return null;

  return (
    <div role="group" aria-label={"Seguimiento del pedido: " + ORDER_TRACKING_STEPS[paso]} style={{ marginTop: "14px", borderRadius: "18px", overflow: "hidden", background: "var(--bg-base)", border: "1px solid var(--border-subtle)" }}>
      <div className="ce-escena ce-cielo ce-calle" aria-hidden="true">
        <span className="ce-lomas" />
        <Arte pieza="casas" className="ce-calle-casa" />
        <span className={"ce-via" + (paso === 2 ? " ce-en-marcha" : "")} />
        <span className="ce-calle-tramo" style={{ transform: "translateX(" + (parada / 3) * 100 + "%)" }}>
          <img className={paso === 2 ? "ce-en-marcha" : undefined} src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes="100px" width={100} height={100} alt="" decoding="async" />
        </span>
      </div>
      <ol style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "4px", margin: 0, padding: "10px 4px 0", listStyle: "none" }}>
        {ORDER_TRACKING_STEPS.map(function (etapa, i) {
          const hecho = i < paso || paso === 3;
          const activo = i === paso;
          return (
            <li key={etapa} aria-current={activo ? "step" : undefined} style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "24px", height: "24px", display: "grid", placeItems: "center", borderRadius: "50%", fontSize: "14px", lineHeight: 1, fontWeight: 850, background: hecho ? "var(--boton-verde)" : activo ? "#F6C62F" : "var(--border-subtle)", color: hecho ? "#ffffff" : activo ? "#14231B" : "var(--text-secondary)" }}>
                {hecho ? <Icono e="✓" size={15} strokeWidth={3} /> : i + 1}
              </span>
              <span className={activo ? undefined : "ce-etapa"} style={{ textAlign: "center", letterSpacing: "-.025em", fontSize: "14px", lineHeight: 1.15, whiteSpace: "nowrap", fontWeight: activo ? 850 : 600, color: activo || hecho ? "var(--text-primary)" : "var(--text-secondary)" }}>{etapa}</span>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" aria-atomic="true" style={{ margin: 0, padding: "10px 12px 12px", textAlign: "center", fontSize: "16px", lineHeight: 1.3, fontWeight: 800, color: "var(--text-primary)" }}>
        {FRASES[paso]}{paso < 3 && <span style={{ display: "block", marginTop: "2px", fontSize: "14px", fontWeight: 500, color: "var(--text-secondary)" }}>Se actualiza solo.</span>}
      </p>
    </div>
  );
}
