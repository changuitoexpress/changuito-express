/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Casilla del volante de publicidad, arriba de «Marcar entregado» en el panel del repartidor.
import React from "react";
import { Icono } from "./Icono";
import { botonSecundario } from "./Panel";
import type { Volante } from "../volantes.js";

interface Props {
  valor: Volante | null;
  avisar: boolean;
  onElegir: (valor: Volante | null) => void;
}

export default function PasoVolante(props: Props) {
  const entregado = props.valor === "entregado";
  const sinVolantes = props.valor === "sin_volantes";
  return (
    <div role="group" aria-label="Volante de publicidad" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <button type="button" role="checkbox" aria-checked={entregado} className="ce-press"
        onClick={function () { props.onElegir(entregado ? null : "entregado"); }}
        style={{ ...botonSecundario, width: "100%", minHeight: "60px", justifyContent: "flex-start", gap: "12px", padding: "8px 14px", fontSize: "18px", fontWeight: 800, textAlign: "left", border: "2px solid " + (entregado ? "#14784A" : props.avisar ? "var(--color-red)" : "var(--border-medium)") }}>
        <span aria-hidden="true" style={{ width: "30px", height: "30px", flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "9px", border: "3px solid " + (entregado ? "#14784A" : "var(--text-secondary)"), background: entregado ? "#14784A" : "transparent", color: "#ffffff" }}>
          {entregado && <Icono e="✓" size={20} strokeWidth={3} />}
        </span>
        Volante entregado
      </button>
      <button type="button" aria-pressed={sinVolantes} className="ce-press"
        onClick={function () { props.onElegir(sinVolantes ? null : "sin_volantes"); }}
        style={{ ...botonSecundario, width: "100%", minHeight: "48px", ...(sinVolantes ? { background: "#F6C62F", color: "#14231B", border: "2px solid #F6C62F", fontWeight: 850 } : {}) }}>
        No traigo volantes
      </button>
      {props.avisar && (
        <p role="alert" style={{ margin: 0, fontSize: "16px", lineHeight: 1.35, fontWeight: 700, color: "var(--tinta-roja)" }}>
          Palomea el volante, o toca «No traigo volantes», para cerrar la entrega.
        </p>
      )}
    </div>
  );
}
