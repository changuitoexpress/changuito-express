/* SOLO PARA PROBAR. No fusionar. Los dos paneles de verdad, con la base de mentira. */
import "../index.css";
import "../presentacion.css";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import AdminGodMode from "../AdminGodMode";
import DashboardNegocio from "../DashboardNegocio";
import { simularPedido, sesion, verComo, rolActual } from "./baseFalsa";

const boton: React.CSSProperties = { minHeight: "44px", padding: "0 12px", borderRadius: "12px", border: "none", fontSize: "15px", fontWeight: 800, cursor: "pointer" };

function Demo() {
  const [rol, setRol] = useState(rolActual());
  const [theme, setTheme] = useState<"light" | "dark">(function () { return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; });
  document.documentElement.setAttribute("data-theme", theme);
  const s = sesion();
  const comun = { session: { ...s, user: { ...s.user, rol } } as any, theme, onThemeToggle: function () { setTheme(theme === "dark" ? "light" : "dark"); }, onVolver: function () {} };
  function ver(r: string) { verComo(r); setRol(r); window.scrollTo(0, 0); }
  return (
    <>
      {rol === "admin" ? <AdminGodMode key={rol} {...comun} /> : <DashboardNegocio key={rol} {...comun} />}
      <div style={{ height: "120px", background: "var(--bg-base)" }} />
      <div style={{ position: "fixed", zIndex: 80, left: 0, right: 0, bottom: 0, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "6px", padding: "8px 8px 12px", background: "#7A1FA2", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        <span style={{ flex: "1 0 100%", textAlign: "center", fontSize: "14px" }}>Copia de prueba, todo es inventado. Ver como:</span>
        {[["admin", "Gallo"], ["tacos", "Tacos"], ["cafe", "Café"]].map(function (o) {
          const activo = rol === o[0];
          return <button key={o[0]} type="button" aria-pressed={activo} onClick={function () { ver(o[0]); }} style={{ ...boton, background: activo ? "#F6C62F" : "#ffffff", color: "#14231B" }}>{o[1]}</button>;
        })}
        <button type="button" onClick={simularPedido} style={{ ...boton, background: "#14784A", color: "#fff" }}>+ Pedido a Tacos</button>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
