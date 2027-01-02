/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Lista de productos, teléfono e instrucciones de un pedido, para los paneles de trabajo.
import React, { useCallback, useRef, useState } from "react";
import { Phone } from "lucide-react";
import { supabase } from "../App";
import { Icono } from "./Icono";
import { botonSecundario, pesos } from "./Panel";
import { productosDe, verTelefono } from "../pedidoCompleto.js";

export interface Contacto { telefono: string; instrucciones: string | null }

/** Teléfonos de los pedidos que esta persona puede ver. Vive aparte del pedido, con su propio permiso. */
export function useContactos() {
  const [contactos, setContactos] = useState<Record<string, Contacto>>({});
  const sinTabla = useRef(false);
  const cargarContactos = useCallback(async function () {
    if (sinTabla.current) return;
    const { data, error } = await supabase
      .from("pedido_contacto")
      .select("pedido_id,telefono,instrucciones")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      // Falta aplicar supabase_pedido_completo.sql: no se vuelve a preguntar.
      if (error.code === "PGRST205" || error.code === "42P01") sinTabla.current = true;
      return;
    }
    const mapa: Record<string, Contacto> = {};
    (data ?? []).forEach(function (c: any) { mapa[c.pedido_id] = { telefono: c.telefono, instrucciones: c.instrucciones }; });
    setContactos(mapa);
  }, []);
  return { contactos, cargarContactos };
}

export function ListaProductos(props: { pedido: { items_detalle?: unknown } }) {
  const productos = productosDe(props.pedido);
  if (productos.length === 0) return null;
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {productos.map(function (p, i) {
        return (
          <li key={i} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "5px 0", fontSize: "17px", lineHeight: 1.35 }}>
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><b style={{ fontWeight: 850 }}>{p.cantidad} ×</b> {p.nombre}</span>
            {p.importe !== null && <span className="ce-price" style={{ flexShrink: 0, fontWeight: 700 }}>{p.importe > 0 ? pesos(p.importe) : "por cotizar"}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function ContactoPedido(props: { contacto?: Contacto }) {
  const c = props.contacto;
  if (!c) return null;
  return (
    <>
      {c.instrucciones && (
        <p style={{ display: "flex", alignItems: "flex-start", gap: "10px", margin: 0, fontSize: "16px", lineHeight: 1.4, overflowWrap: "anywhere" }}>
          <Icono e="📢" size={21} style={{ marginTop: "1px" }} />{c.instrucciones}
        </p>
      )}
      <a href={"tel:+52" + c.telefono} className="ce-press" style={botonSecundario}>
        <Phone size={20} aria-hidden="true" /> Llamar al cliente · {verTelefono(c.telefono)}
      </a>
    </>
  );
}
