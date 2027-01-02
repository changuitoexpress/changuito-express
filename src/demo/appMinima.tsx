/* SOLO PARA PROBAR. No fusionar. Lo único que los paneles piden de App. */
import React from "react";
import { Moon, Sun } from "lucide-react";
import { createClient } from "./baseFalsa";
type Theme = "light" | "dark";
export const supabase = createClient();
export function ThemeToggle(props: { theme: Theme; onToggle: () => void }) {
  const isDark = props.theme === "dark";
  return (
    <button
      type="button"
      onClick={props.onToggle}
      aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      style={{ width: "48px", height: "44px", flexShrink: 0, display: "grid", placeItems: "center" }}
    >
    <span
      style={{
        display: "block",
        width: "44px",
        height: "26px",
        borderRadius: "13px",
        position: "relative",
        background: isDark ? "#14231B" : "#FFFFFF",
        border: isDark
          ? "1px solid rgba(246,198,47,0.6)"
          : "1px solid rgba(0,0,0,0.3)",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: "3px",
          left: isDark ? "21px" : "3px",
          width: "18px",
          height: "18px",
          borderRadius: "50%",
          background: isDark ? "#F6C62F" : "#0a0a0f",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "left 0.2s ease",
        }}
      >
        {isDark ? (
          <Moon style={{ width: "10px", height: "10px", color: "#020617" }} />
        ) : (
          <Sun style={{ width: "10px", height: "10px", color: "white" }} />
        )}
      </span>
    </span>
    </button>
  );
}
