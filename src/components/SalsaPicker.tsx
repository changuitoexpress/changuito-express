/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useState } from "react";
import { Icono } from "./Icono";
import { X } from "lucide-react";
import { SALSAS_WINGS_ARMY } from "../productOptions";

interface Props {
  productName: string;
  /** Cuántas salsas hay que elegir (1 para alitas, 2 para el combo). */
  cantidad: number;
  accent?: string;
  accentInk?: string;
  onConfirm: (salsas: string[]) => void;
  onClose: () => void;
}

// Selector de salsa sin costo. Si el producto lleva varias salsas, cada toque
// agrega una (se puede repetir) y «Deshacer» quita la última.
export default function SalsaPicker(props: Props) {
  const [elegidas, setElegidas] = useState<string[]>([]);
  const accent = props.accent ?? "var(--boton-verde)";
  const accentInk = props.accentInk ?? "#ffffff";
  const completo = elegidas.length >= props.cantidad;

  useEffect(function () {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") props.onClose(); }
    document.addEventListener("keydown", onKey);
    return function () { document.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(function () {
    if (props.cantidad === 1 && elegidas.length === 1) props.onConfirm(elegidas);
  }, [elegidas]);

  return (
    <div
      className="ce-velo"
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 600, display: "flex", alignItems: "flex-end" }}
      onClick={props.onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="salsa-picker-title"
        className="ce-hoja"
        style={{ width: "100%", maxWidth: "480px", margin: "0 auto", background: "var(--bg-card)", borderRadius: "28px 28px 0 0", padding: "22px 20px calc(24px + env(safe-area-inset-bottom, 0px))", position: "relative", maxHeight: "92dvh", overflowY: "auto" }}
        onClick={function (e) { e.stopPropagation(); }}
      >
        <button type="button" aria-label="Cerrar selector de salsa" onClick={props.onClose}
          style={{ position: "absolute", top: "14px", right: "14px", width: "48px", height: "48px", borderRadius: "50%", background: "var(--bg-base)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <X style={{ width: "20px", height: "20px", color: "var(--text-primary)" }} />
        </button>
        <p style={{ margin: "0 0 4px", fontSize: "14px", fontWeight: 700, paddingRight: "56px", color: "var(--text-secondary)" }}>{props.productName}</p>
        <h2 id="salsa-picker-title" className="ce-display" style={{ margin: "0 0 6px", paddingRight: "56px", fontSize: "28px", color: "var(--text-primary)" }}>
          {props.cantidad > 1 ? "Elige tus " + props.cantidad + " salsas" : "Elige tu salsa"}
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: "14px", color: "var(--text-secondary)" }}>
          Incluida sin costo.{props.cantidad > 1 ? " Puedes repetir la misma. Llevas " + elegidas.length + " de " + props.cantidad + "." : ""}
        </p>
        <div className="ce-cascada" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {SALSAS_WINGS_ARMY.map(function (salsa) {
            const veces = elegidas.filter(function (s) { return s === salsa; }).length;
            return (
              <button
                type="button"
                key={salsa}
                className="ce-press"
                disabled={completo}
                onClick={function () { setElegidas(function (prev) { return prev.length >= props.cantidad ? prev : [...prev, salsa]; }); }}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderRadius: "16px", border: veces > 0 ? "2px solid " + accent : "1px solid var(--border-subtle)", background: "var(--bg-base)", color: "var(--text-primary)", fontSize: "15px", fontWeight: 750, cursor: completo ? "default" : "pointer", opacity: completo && veces === 0 ? 0.5 : 1 }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}><Icono e="🌶" size={18} style={{ color: "var(--tinta-roja)" }} />{salsa}</span>
                <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--text-muted)" }}>{veces > 0 ? (props.cantidad > 1 ? "×" + veces : <Icono e="✓" size={16} style={{ color: accent }} />) : "$0"}</span>
              </button>
            );
          })}
        </div>
        {props.cantidad > 1 && (
          <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
            <button type="button" disabled={elegidas.length === 0} onClick={function () { setElegidas(function (prev) { return prev.slice(0, -1); }); }}
              style={{ flex: 1, minHeight: "54px", padding: "14px", borderRadius: "16px", fontSize: "16px", border: "1px solid var(--border-subtle)", background: "transparent", color: "var(--text-primary)", fontWeight: 800, cursor: "pointer", opacity: elegidas.length === 0 ? 0.5 : 1 }}>
              Deshacer
            </button>
            <button type="button" disabled={!completo} onClick={function () { props.onConfirm(elegidas); }}
              style={{ flex: 2, minHeight: "54px", padding: "14px", borderRadius: "16px", fontSize: "16px", border: "none", background: accent, color: accentInk, fontWeight: 900, cursor: completo ? "pointer" : "not-allowed", opacity: completo ? 1 : 0.5 }}>
              Agregar al carrito
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
