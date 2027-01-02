/* SOLO PARA PROBAR. No fusionar. */
import React from "react";
import { rolActual, simularPedido, verComo } from "./baseFalsa";

const boton: React.CSSProperties = { minHeight: "44px", padding: "0 12px", borderRadius: "12px", border: "none", fontSize: "15px", fontWeight: 800, cursor: "pointer" };

export default function BarraDemo() {
  const rol = rolActual();
  return (
    <>
      <div style={{ height: "110px" }} />
      <div style={{ position: "fixed", zIndex: 80, left: 0, right: 0, bottom: 0, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "6px", padding: "8px 8px calc(8px + env(safe-area-inset-bottom, 0px))", background: "#7A1FA2", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        <span style={{ flex: "1 0 100%", textAlign: "center", fontSize: "13px" }}>Copia de prueba, todo es inventado. Ver como:</span>
        {[["admin", "Gallo"], ["tacos", "Tacos"], ["cafe", "Café"]].map(function (o) {
          const activo = rol === o[0];
          return <button key={o[0]} type="button" aria-pressed={activo} onClick={function () { verComo(o[0]); window.location.reload(); }} style={{ ...boton, background: activo ? "#F6C62F" : "#ffffff", color: "#14231B" }}>{o[1]}</button>;
        })}
        <button type="button" onClick={simularPedido} style={{ ...boton, background: "#14784A", color: "#fff" }}>+ Pedido a Tacos</button>
      </div>
    </>
  );
}
