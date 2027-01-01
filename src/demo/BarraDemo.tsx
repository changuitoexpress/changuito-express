/* SOLO PARA PROBAR. No fusionar. */
import React, { useState } from "react";
import { empezarDeNuevo, rolActual, simularPedido, verComo } from "./baseFalsa";

export default function BarraDemo() {
  const rol = rolActual();
  const [abierta, setAbierta] = useState(false);
  const b: React.CSSProperties = { minHeight: "44px", padding: "0 12px", borderRadius: "12px", border: "1px solid #ffffff66", background: "transparent", color: "#fff", fontSize: "15px", fontWeight: 750, cursor: "pointer" };
  const nombres: Record<string, string> = { cliente: "Cliente", repartidor: "Repartidor", admin: "Tú (admin)" };
  return (
    <div style={{ position: "fixed", zIndex: 20000, left: abierta ? "10px" : 0, bottom: "calc(38vh + env(safe-area-inset-bottom, 0px))", maxWidth: "calc(100% - 20px)", padding: abierta ? "4px" : 0, borderRadius: abierta ? "16px" : "0 12px 12px 0", background: "#7A1FA2", color: "#fff", fontFamily: "system-ui, sans-serif", boxShadow: "0 8px 24px #0006" }}>
      <button type="button" onClick={function () { setAbierta(!abierta); }} style={abierta ? { ...b, border: "none" } : { ...b, border: "none", writingMode: "vertical-rl", padding: "12px 0", width: "26px", fontSize: "13px", lineHeight: "26px" }}>PRUEBA · {nombres[rol]} {abierta ? "▾" : "▸"}</button>
      {abierta && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "4px 6px 8px", maxWidth: "320px" }}>
          {Object.keys(nombres).map(function (r) { return <button key={r} type="button" onClick={function () { verComo(r); }} style={{ ...b, background: r === rol ? "#ffffff33" : "transparent" }}>Ver como {nombres[r]}</button>; })}
          <button type="button" onClick={function () { setTimeout(simularPedido, 4000); setAbierta(false); }} style={{ ...b, background: "#F6C62F", color: "#14231B" }}>Que entre un pedido en 4 s</button>
          <button type="button" onClick={empezarDeNuevo} style={b}>Borrar y empezar</button>
          <p style={{ margin: 0, width: "100%", fontSize: "14px", lineHeight: 1.35 }}>Todo es inventado y se queda en este teléfono. Nada llega a la app real.</p>
        </div>
      )}
    </div>
  );
}
