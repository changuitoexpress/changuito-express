import React from "react";
import { LOGO_SRC, LOGO_SRCSET } from "../brandAssets";

// Pantalla de carga de marca: el Changuito oficial en su moto.
export default function ChanguitoLoader(props: { label?: string; fullScreen?: boolean }) {
  const fullScreen = props.fullScreen !== false;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={props.label ?? "Cargando Changuito Express"}
      style={{
        minHeight: fullScreen ? "100dvh" : "220px",
        background: fullScreen ? "var(--bg-base)" : "transparent",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "18px",
      }}
    >
      <style>{`
        .chl-logo { width: 170px; height: 170px; object-fit: contain; animation: chl-in .45s cubic-bezier(.2,.8,.2,1) both, chl-bob 1.6s ease-in-out .45s infinite; filter: drop-shadow(0 10px 18px rgba(0,0,0,.14)); }
        .chl-bar { width: 120px; height: 4px; border-radius: 4px; background: linear-gradient(90deg,var(--color-green) 0 25%,var(--color-yellow) 25% 50%,var(--color-red) 50% 75%,var(--color-blue) 75%); background-size: 200% 100%; animation: chl-bar 1.2s linear infinite; }
        @keyframes chl-in { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: none; } }
        @keyframes chl-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @keyframes chl-bar { to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { .chl-logo, .chl-bar { animation: none; } }
      `}</style>
      <img className="chl-logo" src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes="170px" width={170} height={170} alt="" aria-hidden="true" decoding="async" />
      <div className="chl-bar" aria-hidden="true" />
      <div style={{ textAlign: "center", lineHeight: 1.15 }}>
        <div style={{ fontSize: "12px", fontWeight: 900, letterSpacing: ".18em", color: "var(--text-primary)" }}>CHANGUITO EXPRESS</div>
        <div style={{ marginTop: "5px", fontSize: "11px", color: "var(--text-muted)" }}>{props.label ?? "Preparando tu mandado…"}</div>
      </div>
    </div>
  );
}
