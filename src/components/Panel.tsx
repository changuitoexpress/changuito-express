/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Piezas de los paneles de trabajo (repartidor y administración), con el mismo
// aspecto que el panel del negocio. Solo presentación.
import React from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Icono } from "./Icono";

// Colores llenos y letra de alto contraste: se distinguen a pleno sol, en claro y oscuro.
const ESTADOS: Record<string, { texto: string; fondo: string; tinta: string }> = {
  pendiente: { texto: "Pendiente", fondo: "#F6C62F", tinta: "#14231B" },
  en_camino: { texto: "En camino", fondo: "#0B4FA8", tinta: "#ffffff" },
  entregado: { texto: "Entregado", fondo: "#14784A", tinta: "#ffffff" },
  cancelado: { texto: "Cancelado", fondo: "#B81D23", tinta: "#ffffff" },
};
export function colorEstado(estatus: string) {
  return ESTADOS[estatus] ?? ESTADOS.pendiente;
}
// Barras de las gráficas: siguen el tema para verse también en oscuro.
export const BARRA_ESTADO: Record<string, string> = { pendiente: "var(--color-yellow)", en_camino: "var(--color-blue)", entregado: "var(--color-green)", cancelado: "var(--color-red)" };
export function Estado(props: { estatus: string; texto?: string }) {
  const c = colorEstado(props.estatus);
  return <span style={{ flexShrink: 0, display: "inline-block", padding: "4px 11px", borderRadius: "999px", background: c.fondo, color: c.tinta, fontSize: "14px", lineHeight: 1.35, fontWeight: 800, whiteSpace: "nowrap" }}>{props.texto ?? c.texto}</span>;
}

export const tarjetaPanel: React.CSSProperties = { borderRadius: "20px", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-soft)" };
export const botonPrincipal: React.CSSProperties = { width: "100%", minHeight: "60px", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", padding: "8px 16px", borderRadius: "18px", border: "none", background: "var(--boton-verde)", color: "#ffffff", fontSize: "19px", fontWeight: 850, cursor: "pointer" };
export const botonSecundario: React.CSSProperties = { minHeight: "52px", display: "flex", alignItems: "center", justifyContent: "center", gap: "7px", padding: "6px 8px", borderRadius: "16px", border: "2px solid var(--border-medium)", background: "var(--bg-card)", color: "var(--text-primary)", fontSize: "16px", fontWeight: 750, textDecoration: "none", cursor: "pointer" };

// Encabezado verde fijo con pestañas, igual que en el panel del negocio.
export function EncabezadoPanel(props: { etiqueta: string; titulo: string; onVolver: () => void; onActualizar: () => void; acciones?: React.ReactNode; children?: React.ReactNode }) {
  const cuadro: React.CSSProperties = { width: "46px", height: "46px", flexShrink: 0, borderRadius: "15px", background: "transparent", border: "2px solid rgba(255,255,255,.4)", display: "grid", placeItems: "center", color: "#ffffff", cursor: "pointer" };
  return (
    <header style={{ position: "sticky", top: 0, zIndex: 50, background: "var(--ce-hondo)", color: "#ffffff", padding: "calc(12px + env(safe-area-inset-top, 0px)) 16px 12px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: "1 1 150px", minWidth: 0 }}>
          <button type="button" onClick={props.onVolver} aria-label="Volver" className="ce-press" style={cuadro}><ArrowLeft size={22} /></button>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: "14px", fontWeight: 650, margin: 0 }}>{props.etiqueta}</p>
            <h1 className="ce-display" style={{ fontSize: "19px", margin: "2px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{props.titulo}</h1>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 }}>
          <button type="button" onClick={props.onActualizar} aria-label="Actualizar" className="ce-press" style={cuadro}><RefreshCw size={20} /></button>
          {props.acciones}
        </div>
      </div>
      {props.children}
    </header>
  );
}

export function PestanasPanel<T extends string>(props: { activa: T; onElegir: (id: T) => void; opciones: { id: T; label: string; icono: string; cuenta?: number }[]; deslizable?: boolean }) {
  return (
    <div role="group" aria-label="Secciones del panel" style={{ display: "flex", overflowX: props.deslizable ? "auto" : undefined, background: "rgba(0,0,0,.22)", borderRadius: "18px", padding: "4px", gap: "4px" }}>
      {props.opciones.map(function (o) {
        const activo = props.activa === o.id;
        return (
          <button key={o.id} type="button" className="ce-press" aria-pressed={activo} onClick={function (e) { props.onElegir(o.id); if (props.deslizable) e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); }}
            style={{ position: "relative", flex: props.deslizable ? "1 0 auto" : 1, minWidth: props.deslizable ? "84px" : 0, minHeight: "54px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", padding: "6px 8px", border: "none", borderRadius: "14px", cursor: "pointer", fontSize: "14px", lineHeight: 1.1, fontWeight: activo ? 800 : 650, whiteSpace: "nowrap", background: activo ? "#F6C62F" : "transparent", color: activo ? "#14231B" : "#ffffff" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icono e={o.icono} size={19} />
              {!!o.cuenta && <b style={{ minWidth: "22px", padding: "1px 6px", borderRadius: "999px", background: activo ? "#14231B" : "#ffffff", color: activo ? "#ffffff" : "#14231B", fontSize: "14px", lineHeight: 1.3, fontWeight: 850 }}>{o.cuenta}</b>}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function TituloPanel(props: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <h2 className="ce-display" style={{ fontSize: "22px", color: "var(--text-primary)", margin: "0 0 12px", ...props.style }}>{props.children}</h2>;
}

// Dinero con centavos solo cuando los hay: $285, $120.50.
export function pesos(n: number | null | undefined): string {
  const v = Number(n) || 0;
  return "$" + v.toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
}

// Lo que hay que saber del cobro, tal como está guardado en el pedido.
export function textoCobro(p: { forma_pago: string | null; pago_estado?: string | null; total_pagar: number | null }): { titulo: string; nota: string; pagado: boolean } | null {
  if (p.pago_estado === "aprobado") return { titulo: "Ya está pagado", nota: "Pagó en línea " + pesos(p.total_pagar) + ". No cobres nada.", pagado: true };
  if (!p.forma_pago) return null;
  if (p.forma_pago === "efectivo") return { titulo: "Cobra " + pesos(p.total_pagar), nota: "En efectivo, al entregar.", pagado: false };
  if (p.forma_pago === "en_linea") return { titulo: "Pago en línea sin confirmar", nota: "Total: " + pesos(p.total_pagar) + ".", pagado: false };
  return { titulo: "Paga por " + p.forma_pago, nota: "Total: " + pesos(p.total_pagar) + ". Aún sin confirmar.", pagado: false };
}
