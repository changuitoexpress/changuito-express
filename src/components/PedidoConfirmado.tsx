/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useRef, useState } from "react";
import { Arte, Changuito, Escena } from "./Changuito";
import { Icono } from "./Icono";

// Cierre del pedido: el logotipo oficial avanza en grande. Solo presentación; se
// muestra cuando la caja ya terminó su trabajo.
export default function PedidoConfirmado(props: { onCerrar: () => void; whatsappUrl?: string }) {
  const botonRef = useRef<HTMLButtonElement>(null);
  const enlaceRef = useRef<HTMLAnchorElement>(null);
  // La app pudo quedarse abierta varias horas: se vuelve a mirar el reloj.
  useState(function () { (window as { ceHora?: () => void }).ceHora?.(); });
  useEffect(function () {
    (enlaceRef.current ?? botonRef.current)?.focus({ preventScroll: true });
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") props.onCerrar(); }
    document.addEventListener("keydown", onKey);
    return function () { document.removeEventListener("keydown", onKey); };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="pedido-confirmado-titulo" className="ce-velo" style={{ position: "fixed", inset: 0, zIndex: 1200, background: "var(--ce-cielo-hora)" }}>
      <Escena cielo style={{ height: "100%", maxWidth: "480px", margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "calc(56px + env(safe-area-inset-top, 0px)) 24px 0", textAlign: "center" }}>
        <div className="ce-cascada">
          <h2 id="pedido-confirmado-titulo" className="ce-display" style={{ fontSize: "clamp(44px, 14vw, 58px)", lineHeight: 0.95, margin: "0 0 16px" }}>¡Pedido registrado!</h2>
          <p style={{ fontSize: "16px", lineHeight: 1.5, maxWidth: "300px", margin: "0 auto 24px" }}>{props.whatsappUrl ? "Ya lo tenemos. Mándanos también el mensaje de WhatsApp con el detalle; si no se abrió solo, toca el botón." : "Te abrimos WhatsApp con el detalle. Envía ese mensaje para que lo preparemos."}</p>
          {props.whatsappUrl && (
            <a ref={enlaceRef} href={props.whatsappUrl} target="_blank" rel="noreferrer" className="ce-press" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", minHeight: "58px", padding: "0 24px", margin: "0 auto 12px", maxWidth: "300px", borderRadius: "18px", background: "var(--boton-verde)", color: "#ffffff", fontSize: "18px", fontWeight: 850, textDecoration: "none" }}><Icono e="💬" size={22} /> Mandar por WhatsApp</a>
          )}
          <button ref={botonRef} type="button" className="ce-press" onClick={props.onCerrar} style={{ minHeight: "54px", padding: "0 32px", borderRadius: "18px", background: "var(--ce-sol)", color: "#14231B", fontFamily: "var(--ce-display)", fontWeight: 850, letterSpacing: "-.03em", fontSize: "21px" }}>Seguir comprando</button>
        </div>
        <div style={{ alignSelf: "stretch", display: "flex", alignItems: "flex-end", justifyContent: "center", marginBottom: "4px" }}>
          <Changuito size={236} sinFin alt="Changuito Express" style={{ width: "min(236px, 58vw)", height: "min(236px, 58vw)", marginRight: "-14px" }} />
          <Arte pieza="clienta" style={{ width: "min(150px, 36vw)", marginBottom: "8px" }} />
        </div>
      </Escena>
    </div>
  );
}
