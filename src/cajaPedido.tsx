/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Lo que comparten las dos cajas de la app (la general y la de cada negocio):
// teléfono, fraccionamiento, guardar la dirección y registrar el pedido completo.
import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { supabase } from "./App";
import { Icono } from "./components/Icono";
import { resumenSalsas, salsasPorUnidad } from "./productOptions";
import { esItemBloqueado } from "./priceGuard";
import { ENVIO_SIN_ZONA, armarPedidos, guardarPedidos, intentoDe, limpiarTelefono, mensajeWhatsApp, textoDireccion, verTelefono } from "./pedidoCompleto.js";
import type { CartItem } from "./Dashboard";

// Así queda anotada la dirección de quien no encontró su fraccionamiento, para no preguntarle cada vez.
const FUERA_DE_LISTA = "Fuera de la lista";

export interface Zona { id: string; nombre: string; costo_envio: number }
export interface DireccionGuardada {
  id: string;
  alias: string;
  calle: string;
  numero_casa: string;
  referencias: string | null;
  preferencias_entrega: string | null;
  es_principal: boolean;
  fraccionamiento_id?: string | null;
  fraccionamiento_nombre?: string | null;
}

function camposDeZona(zona: Zona | null, fueraDeLista: boolean) {
  return {
    fraccionamiento_id: zona?.id ?? null,
    fraccionamiento_nombre: zona?.nombre ?? (fueraDeLista ? FUERA_DE_LISTA : null),
    costo_envio_calculado: zona?.costo_envio ?? null,
  };
}

/** Teléfono del cliente y fraccionamiento de la dirección elegida. */
export function useEntrega(activo: boolean, direccion: DireccionGuardada | null, zonaInicial?: string | null) {
  const [telefono, setTelefono] = useState("");
  const [nombre, setNombre] = useState("");
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [zona, setZona] = useState<Zona | null>(null);
  const [fueraDeLista, setFueraDeLista] = useState(false);
  const telefonoGuardado = useRef("");
  const usuario = useRef<string | null>(null);

  useEffect(function () {
    if (!activo) return;
    let vigente = true;
    async function cargar() {
      try {
        const { data } = await supabase.auth.getSession();
        usuario.current = data.session?.user?.id ?? null;
        if (usuario.current) {
          const perfil = await supabase.from("perfiles").select("nombre,telefono").eq("id", usuario.current).maybeSingle();
          if (!vigente) return;
          const guardado = limpiarTelefono(perfil.data?.telefono);
          telefonoGuardado.current = guardado;
          setNombre(perfil.data?.nombre ?? "");
          if (guardado) setTelefono(function (prev) { return prev || verTelefono(guardado); });
        }
      } catch { /* sin perfil: el cliente escribe su número */ }
    }
    void cargar();
    void supabase.from("fraccionamientos").select("id,nombre,costo_envio").order("nombre", { ascending: true }).then(function (r: any) {
      if (vigente && r.data) setZonas(r.data as Zona[]);
    });
    return function () { vigente = false; };
  }, [activo]);

  // Cada dirección guardada trae su propio fraccionamiento, y con él su tarifa de envío.
  const direccionId = direccion?.id ?? null;
  useEffect(function () {
    if (!activo || zonas.length === 0) return;
    const buscada = direccion ? direccion.fraccionamiento_id : zonaInicial;
    setZona(zonas.find(function (z) { return z.id === buscada; }) ?? null);
    setFueraDeLista(direccion?.fraccionamiento_nombre === FUERA_DE_LISTA);
  }, [activo, zonas, direccionId]);

  function elegirZona(z: Zona | null) { setZona(z); setFueraDeLista(false); }

  /** Lo que falta para poder entregar; vacío si está completo. */
  function falta(): string {
    if (!zona && !fueraDeLista) return "Elige tu fraccionamiento. Si no aparece, toca «No está en la lista».";
    if (!limpiarTelefono(telefono)) return "Escribe tu celular a 10 dígitos para que el repartidor te encuentre.";
    return "";
  }

  /** Recuerda el celular y el fraccionamiento para el siguiente pedido. Nunca detiene el pedido. */
  async function recordar(dir: DireccionGuardada | null) {
    try {
      const limpio = limpiarTelefono(telefono);
      if (usuario.current && limpio && limpio !== telefonoGuardado.current) {
        await supabase.from("perfiles").update({ telefono: limpio }).eq("id", usuario.current);
        telefonoGuardado.current = limpio;
      }
      const datosZona = camposDeZona(zona, fueraDeLista);
      if (dir && ((dir.fraccionamiento_id ?? null) !== datosZona.fraccionamiento_id || (dir.fraccionamiento_nombre ?? null) !== datosZona.fraccionamiento_nombre)) {
        await supabase.from("direcciones_cliente").update(datosZona).eq("id", dir.id);
      }
    } catch { /* solo es comodidad */ }
  }

  return {
    telefono, setTelefono, nombre, zonas, zona, elegirZona, fueraDeLista, setFueraDeLista, falta, recordar,
    tarifa: Number(zona?.costo_envio ?? ENVIO_SIN_ZONA),
  };
}
export type Entrega = ReturnType<typeof useEntrega>;

export async function guardarDireccion(clienteId: string, entrega: Entrega, datos: {
  alias: string; calle: string; numero: string; referencias: string; instrucciones: string; principal: boolean;
}): Promise<DireccionGuardada> {
  const { data, error } = await supabase
    .from("direcciones_cliente")
    .insert({
      cliente_id: clienteId,
      alias: datos.alias.trim() || "Casa",
      calle: datos.calle.trim(),
      numero_casa: datos.numero.trim(),
      referencias: datos.referencias.trim() || null,
      preferencias_entrega: datos.instrucciones.trim() || null,
      es_principal: datos.principal,
      ...camposDeZona(entrega.zona, entrega.fueraDeLista),
    })
    .select()
    .single();
  if (error) {
    console.error("[Changuito] Error guardando la dirección:", error);
    throw new Error("No pudimos guardar tu dirección. Revisa tu conexión e intenta de nuevo.");
  }
  return data as DireccionGuardada;
}

function leerTexto(clave: string): string {
  try { return localStorage.getItem(clave) ?? ""; } catch { return ""; }
}
function escribirTexto(clave: string, valor: string) {
  try { if (valor) localStorage.setItem(clave, valor); else localStorage.removeItem(clave); } catch { /* sin memoria: vale para esta vez */ }
}

/** Guarda el pedido completo y devuelve el enlace de WhatsApp con el resumen. */
export async function registrarPedido(datos: {
  carrito: CartItem[];
  clienteId: string;
  clienteEmail: string;
  clienteNombre: string;
  direccion: DireccionGuardada;
  entrega: Entrega;
  formaPago: string;
  nombrePago: string;
  envioGratis: boolean;
}): Promise<string> {
  const zona = datos.entrega.zona;
  const telefono = limpiarTelefono(datos.entrega.telefono);
  const carrito = datos.carrito.filter(function (i) { return !esItemBloqueado(i); });
  // Las referencias y las instrucciones viajan con el teléfono: solo las ve quien entrega.
  const direccion = textoDireccion({ ...datos.direccion, referencias: null }, zona?.nombre);
  const conReferencias = textoDireccion(datos.direccion, zona?.nombre);
  const referencias = (datos.direccion.referencias ?? "").trim();
  const instrucciones = [referencias && "Referencias: " + referencias, (datos.direccion.preferencias_entrega ?? "").trim()].filter(Boolean).join(" · ");
  // Si se cortó la señal justo al guardar, el reintento lleva la misma clave y la base
  // contesta con el pedido que ya entró, en vez de crear otro.
  const claveGuardada = "changuito.intento:" + datos.clienteId;
  const firma = JSON.stringify([carrito.map(function (i) { return [i.negocio_id, i.id, i.nombre, i.cantidad, i.precio, i.salsas ?? []]; }), telefono, datos.formaPago, conReferencias, instrucciones]);
  const intento = intentoDe(leerTexto(claveGuardada), firma, datos.envioGratis, Date.now());
  escribirTexto(claveGuardada, JSON.stringify(intento));
  const pedidos = armarPedidos({
    carrito,
    fraccionamiento: zona ? { nombre: zona.nombre, costo_envio: datos.entrega.tarifa } : null,
    envioGratis: intento.envioGratis,
    salsas: function (i) { return salsasPorUnidad(i.id) > 0 ? resumenSalsas(i.salsas) || "por confirmar" : ""; },
  });
  try {
    await guardarPedidos(supabase, {
      pedidos,
      clienteId: datos.clienteId,
      clienteEmail: datos.clienteEmail,
      telefono,
      formaPago: datos.formaPago,
      direccion,
      direccionSinSql: conReferencias,
      instrucciones,
      clave: intento.clave,
      fraccionamientoId: zona?.id ?? null,
      envioGratis: intento.envioGratis,
    });
    escribirTexto(claveGuardada, "");
  } catch (err: any) {
    // Un rechazo claro de la base no guardó nada: el siguiente intento empieza limpio.
    if (err?.rechazado) escribirTexto(claveGuardada, "");
    throw err;
  }
  // Prueba: sin número de destino y con letrero.
  return "https://wa.me/?text=" + encodeURIComponent("*PRUEBA, NO ES UN PEDIDO*\n" + mensajeWhatsApp({
    pedidos,
    clienteNombre: datos.clienteNombre,
    telefono,
    direccion: conReferencias,
    fraccionamiento: zona?.nombre ?? null,
    instrucciones: datos.direccion.preferencias_entrega,
    pago: datos.nombrePago,
    envioGratis: intento.envioGratis,
  }));
}

// ─── Campos ───────────────────────────────────────────────────────────────────
const rotulo: React.CSSProperties = { display: "block", fontSize: "15px", fontWeight: 750, color: "var(--text-secondary)", margin: "0 0 6px" };
const caja: React.CSSProperties = { width: "100%", boxSizing: "border-box", minHeight: "52px", padding: "12px 15px", borderRadius: "15px", border: "1px solid var(--border-medium)", background: "var(--bg-card)", color: "var(--text-primary)", fontSize: "16px", outline: "none" };
function sinAcentos(t: string) { return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

/** Fraccionamiento (con su tarifa) y celular. `acento` es el color de la caja que lo usa. */
export function CamposEntrega(props: { entrega: Entrega; acento: string; fondo: string }) {
  const e = props.entrega;
  const [buscar, setBuscar] = useState("");
  const termino = sinAcentos(buscar.trim());
  const encontradas = termino ? e.zonas.filter(function (z) { return sinAcentos(z.nombre).includes(termino); }) : [];
  const elegido = e.zona ? e.zona.nombre : e.fueraDeLista ? "No está en la lista" : "";
  return (
    <div style={{ marginBottom: "16px" }}>
      <label htmlFor="ce-fraccionamiento" style={rotulo}><Icono e="🏘" size={15} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Fraccionamiento, clúster o plaza</label>
      {elegido ? (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", minHeight: "56px", padding: "4px 4px 4px 15px", borderRadius: "15px", border: "2px solid " + props.acento, background: props.fondo }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: "block", fontSize: "16px", lineHeight: 1.25, fontWeight: 800, color: "var(--text-primary)" }}>{elegido}</b>
            <span style={{ fontSize: "14px", color: "var(--text-secondary)" }}>Envío ${e.tarifa}{e.fueraDeLista ? ", te lo confirmamos por WhatsApp" : ""}</span>
          </span>
          <button type="button" aria-label="Cambiar fraccionamiento" onClick={function () { e.elegirZona(null); setBuscar(""); }}
            style={{ width: "48px", height: "48px", flexShrink: 0, display: "grid", placeItems: "center", background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <input id="ce-fraccionamiento" value={buscar} onChange={function (ev) { setBuscar(ev.target.value); }} placeholder="Escribe el nombre" autoComplete="off" style={caja} />
          {termino !== "" && (
            <div style={{ maxHeight: "190px", overflowY: "auto", marginTop: "6px", borderRadius: "15px", border: "1px solid var(--border-subtle)", background: "var(--bg-card)" }}>
              {encontradas.map(function (z) {
                return (
                  <button key={z.id} type="button" onClick={function () { e.elegirZona(z); setBuscar(""); }}
                    style={{ width: "100%", minHeight: "48px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", padding: "10px 15px", border: "none", borderBottom: "1px solid var(--border-subtle)", background: "none", color: "var(--text-primary)", fontSize: "15px", fontWeight: 700, textAlign: "left", cursor: "pointer" }}>
                    <span>{z.nombre}</span><span style={{ fontWeight: 800 }}>${z.costo_envio}</span>
                  </button>
                );
              })}
              {encontradas.length === 0 && <p style={{ margin: 0, padding: "12px 15px", fontSize: "15px", color: "var(--text-secondary)" }}>No lo encontramos con ese nombre.</p>}
            </div>
          )}
          <button type="button" onClick={function () { e.setFueraDeLista(true); setBuscar(""); }}
            style={{ minHeight: "44px", padding: "0 2px", background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: "15px", fontWeight: 700, textDecoration: "underline" }}>
            No está en la lista
          </button>
        </>
      )}
      <label htmlFor="ce-celular" style={{ ...rotulo, marginTop: "12px" }}><Icono e="📱" size={15} style={{ marginRight: "6px", verticalAlign: "-2px" }} />Tu celular (10 dígitos)</label>
      <input id="ce-celular" type="tel" inputMode="tel" autoComplete="tel-national" value={e.telefono} maxLength={20} placeholder="222 123 4567"
        onChange={function (ev) { e.setTelefono(ev.target.value.replace(/[^\d\s()+-]/g, "")); }}
        onBlur={function () { const listo = verTelefono(e.telefono); if (listo) e.setTelefono(listo); }}
        style={caja} />
      <p style={{ margin: "6px 2px 0", fontSize: "14px", lineHeight: 1.35, color: "var(--text-secondary)" }}>Solo lo ven Changuito y el repartidor que lleva tu pedido.</p>
    </div>
  );
}
