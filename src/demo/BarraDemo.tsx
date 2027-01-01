/* SOLO PARA PROBAR. No fusionar. */
import React from "react";

// Quita y pone la portada para que la animación vuelva a empezar.
function otraVez() {
  window.scrollTo({ top: 0 });
  const p = document.querySelector<HTMLElement>(".ce-festin");
  if (!p) return;
  p.style.display = "none";
  void p.offsetHeight;
  p.style.display = "";
}

export default function BarraDemo() {
  return (
    <div style={{ position: "fixed", zIndex: 80, left: "12px", bottom: "calc(104px + env(safe-area-inset-bottom, 0px))", display: "grid", gap: "4px", padding: "8px", borderRadius: "16px", background: "#7A1FA2", color: "#fff", fontFamily: "system-ui, sans-serif", boxShadow: "0 8px 24px #0006" }}>
      <button type="button" onClick={otraVez} style={{ minHeight: "48px", padding: "0 18px", borderRadius: "12px", border: "none", background: "#F6C62F", color: "#14231B", fontSize: "17px", fontWeight: 800, cursor: "pointer" }}>Ver otra vez</button>
      <span style={{ fontSize: "13px", textAlign: "center" }}>Copia de prueba</span>
    </div>
  );
}
