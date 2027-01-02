/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import { usePantallaEncendida } from "./hooks/usePantallaEncendida";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  MapPin,
  MessageCircle,
  Navigation,
} from "lucide-react";
import { Arte } from "./components/Changuito";
import { Icono } from "./components/Icono";
import PasoVolante from "./components/PasoVolante";
import { ContactoPedido, ListaProductos, useContactos } from "./components/ProductosPedido";
import { EVENTO_PEDIDOS } from "./components/AvisoPedidos";
import { direccionParaMapa, notaDetalle } from "./pedidoCompleto.js";
import { faltaVolante, PEDIR_VOLANTE, registrarVolante } from "./volantes.js";
import type { Volante } from "./volantes.js";
import { EncabezadoPanel, Estado, PestanasPanel, TituloPanel, botonPrincipal, botonSecundario, pesos, tarjetaPanel, textoCobro } from "./components/Panel";
import { supabase, ThemeToggle } from "./App";
import type { AppSession, Theme } from "./App";
import PedidoChat from "./components/PedidoChat";
import WhatsAppCrm from "./components/WhatsAppCrm";
// ─── Tipos ────────────────────────────────────────────────────────────────────
interface Pedido {
  id: string;
  negocio_nombre: string | null;
  cliente_email: string | null;
  detalle: string | null;
  items_detalle?: unknown;
  direccion: string | null;
  total_pagar: number | null;
  estatus: string;
  forma_pago: string | null;
  canal: string | null;
  created_at: string;
  repartidor_id: string | null;
  pago_estado?: string | null;
}

interface Props {
  /** Cambia al tocar «Ver pedido» en el aviso de pedido nuevo. */
  verPedidos?: number;
  session: AppSession;
  theme: Theme;
  onThemeToggle: () => void;
  onVolver: () => void;
}

const ESTATUS_CONFIG: Record<
  string,
  {
    next?: string;
    nextLabel?: string;
    nextIcono?: string;
  }
> = {
  pendiente: {
    next: "en_camino",
    nextLabel: "Iniciar entrega",
    nextIcono: "🛵",
  },
  en_camino: {
    next: "entregado",
    nextLabel: "Marcar entregado",
    nextIcono: "✓",
  },
  entregado: {},
  cancelado: {},
};

// ─── Componente principal ─────────────────────────────────────────────────────
export default function RepasDashboard(props: Props) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"mis" | "disponibles" | "chat" | "whatsapp">("mis");
  const [pedidoAbierto, setPedAbi] = useState<string | null>(null);
  const [chatPedido, setChatPedido] = useState<Pedido | null>(null);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const [volantes, setVolantes] = useState<Record<string, Volante | null>>({});
  const [avisoVolante, setAvisoVolante] = useState<string | null>(null);
  const { contactos, cargarContactos } = useContactos();
  const entregandoRef = useRef<string | null>(null);
  const accessRevokedRef = useRef(false);
  const miId = props.session.user.id;
  const puedeAcceder =
    props.session.user.rol === "admin" ||
    props.session.user.rol === "repartidor" ||
    props.session.user.email === "uliseseven.7@gmail.com";
  const hasAccess = puedeAcceder && !accessRevoked;

  const fetchPedidos = useCallback(async function (sinParpadeo?: unknown) {
    if (!puedeAcceder || accessRevokedRef.current) return;
    if (sinParpadeo !== true) setLoading(true);
    try {
      void cargarContactos();
      const { data } = await supabase
        .from("pedidos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!puedeAcceder || accessRevokedRef.current) return;
      if (data) setPedidos(data);
    } catch (e) {
      console.error(e);
    } finally {
      if (puedeAcceder && !accessRevokedRef.current) setLoading(false);
    }
  }, [puedeAcceder, cargarContactos]);

  // Cuando entra o se va un pedido, la lista se actualiza sola, sin parpadear.
  useEffect(function () {
    function refrescar() { void fetchPedidos(true); }
    window.addEventListener(EVENTO_PEDIDOS, refrescar);
    return function () { window.removeEventListener(EVENTO_PEDIDOS, refrescar); };
  }, [fetchPedidos]);
  useEffect(function () {
    if (props.verPedidos) setTab("disponibles");
  }, [props.verPedidos]);

  useEffect(
    function () {
      if (puedeAcceder) {
        accessRevokedRef.current = false;
        setAccessRevoked(false);
        fetchPedidos();
      } else {
        accessRevokedRef.current = true;
        setAccessRevoked(true);
        setPedidos([]);
        setChatPedido(null);
        setLoading(false);
      }
    },
    [fetchPedidos, puedeAcceder],
  );

  useEffect(
    function () {
      const channel = supabase
        .channel("delivery-access-" + miId)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "perfiles",
            filter: "id=eq." + miId,
          },
          function (payload: any) {
            const role =
              payload.eventType === "DELETE" ? null : payload.new?.rol;
            const nextAccess =
              role === "admin" ||
              role === "repartidor" ||
              props.session.user.email === "uliseseven.7@gmail.com";
            accessRevokedRef.current = !nextAccess;
            if (!nextAccess) {
              setAccessRevoked(true);
              setPedidos([]);
              setChatPedido(null);
              setTab("mis");
              setLoading(false);
              return;
            }
            setAccessRevoked(false);
            fetchPedidos();
          },
        )
        .subscribe();

      return function () {
        void supabase.removeChannel(channel);
      };
    },
    [fetchPedidos, miId, props.session.user.email],
  );

  const misPedidos = pedidos.filter(function (p) {
    return p.repartidor_id === miId;
  });

  // Con una entrega en camino, la pantalla no se apaga: dirección siempre a la vista.
  usePantallaEncendida(hasAccess && misPedidos.some(function (p) { return p.estatus === "en_camino"; }));

  const disponibles = pedidos.filter(function (p) {
    return p.estatus === "pendiente" && !p.repartidor_id;
  });

  async function tomarPedido(pedidoId: string) {
    if (!puedeAcceder || accessRevokedRef.current || !hasAccess) return;
    // Intentar vía RPC primero (bypasa RLS — requiere supabase_setup.sql ejecutado)
    const { data: rpcData, error: rpcErr } = await supabase
      .rpc('tomar_pedido_repartidor', { p_pedido_id: pedidoId, p_repartidor_id: miId });

    if (rpcErr || !rpcData?.ok) {
      const { error: err } = await supabase
        .from("pedidos")
        .update({ repartidor_id: miId, estatus: "en_camino" })
        .eq("id", pedidoId);
      if (err) {
        alert('Error al tomar pedido: ' + err.message + '\n\nEjecuta supabase_setup.sql en Supabase para habilitar los permisos.');
        return;
      }
    }

    if (!puedeAcceder || accessRevokedRef.current || !hasAccess) return;
    await fetchPedidos();
    setTab("mis");
  }

  async function avanzarEstatus(pedido: Pedido) {
    if (!puedeAcceder || accessRevokedRef.current || !hasAccess) return;
    const cfg = ESTATUS_CONFIG[pedido.estatus];
    if (!cfg?.next) return;
    await supabase
      .from("pedidos")
      .update({ estatus: cfg.next })
      .eq("id", pedido.id);
    fetchPedidos();
  }

  function abrirChat(pedido: Pedido) {
    if (!puedeAcceder || accessRevokedRef.current || !hasAccess) return;
    setChatPedido(pedido);
    setTab("chat");
  }

  // Antes de cerrar la entrega se contesta qué pasó con el volante. Guardarlo nunca detiene la entrega.
  async function avanzarConVolante(pedido: Pedido) {
    const volante = volantes[pedido.id] ?? null;
    if (faltaVolante(pedido.estatus, volante)) {
      setAvisoVolante(pedido.id);
      return;
    }
    if (entregandoRef.current === pedido.id) return;
    entregandoRef.current = pedido.id;
    try {
      if (pedido.estatus === "en_camino" && volante) await registrarVolante(supabase, pedido.id, volante);
      await avanzarEstatus(pedido);
    } finally {
      entregandoRef.current = null;
    }
  }

  function formatFecha(iso: string): string {
    const d = new Date(iso);
    const hora = d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === new Date().toDateString()) return "Hoy, " + hora;
    return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }) + ", " + hora;
  }

  if (!hasAccess) {
    return (
      <div className="ce-columna" style={{ minHeight: "100vh", maxWidth: "480px", margin: "0 auto", background: "var(--bg-base)", color: "var(--text-primary)", fontFamily: "var(--ce-texto)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px", textAlign: "center" }}>
        <AlertCircle size={44} style={{ color: "var(--text-muted)", marginBottom: "16px" }} />
        <h1 className="ce-display" style={{ fontSize: "26px", margin: "0 0 8px" }}>Acceso restringido</h1>
        <p style={{ fontSize: "16px", lineHeight: 1.45, color: "var(--text-secondary)", margin: "0 0 22px", maxWidth: "300px" }}>
          Esta sección está disponible únicamente para repartidores autorizados.
        </p>
        <button type="button" className="ce-press" onClick={props.onVolver} style={{ ...botonSecundario, minWidth: "160px" }}>
          Volver
        </button>
      </div>
    );
  }

  if (tab === "chat" && chatPedido) {
    return (
      <PedidoChat
        key={chatPedido.id}
        session={props.session}
        theme={props.theme}
        pedido={chatPedido}
        role={props.session.user.rol === "admin" || props.session.user.email === "uliseseven.7@gmail.com" ? "admin" : "repartidor"}
        onBack={function () {
          setTab("mis");
          setChatPedido(null);
        }}
      />
    );
  }

  const porEntregar = misPedidos
    .filter(function (p) { return !!(ESTATUS_CONFIG[p.estatus] ?? ESTATUS_CONFIG["pendiente"]).next; })
    .sort(function (a, b) { return (a.estatus === "en_camino" ? 0 : 1) - (b.estatus === "en_camino" ? 0 : 1); });
  const terminados = misPedidos.filter(function (p) { return porEntregar.indexOf(p) === -1; });

  // Datos del pedido: se leen completos, sin recortar dirección ni detalle.
  function DatosPedido(pedido: Pedido) {
    const cobro = pedido.estatus === "cancelado" ? null : textoCobro(pedido);
    return (
      <>
        {pedido.direccion && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <MapPin size={22} aria-hidden="true" style={{ flexShrink: 0, marginTop: "1px", color: "var(--tinta-roja)" }} />
            <p style={{ margin: 0, fontSize: "18px", lineHeight: 1.35, fontWeight: 750, overflowWrap: "anywhere" }}>{pedido.direccion}</p>
          </div>
        )}
        <ListaProductos pedido={pedido} />
        {notaDetalle(pedido) && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", color: "var(--text-secondary)" }}>
            <Icono e="📝" size={22} style={{ marginTop: "1px" }} />
            <p style={{ margin: 0, fontSize: "16px", lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{notaDetalle(pedido)}</p>
          </div>
        )}
        {cobro && (
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "16px", background: cobro.pagado ? "#14784A" : "#F6C62F", color: cobro.pagado ? "#ffffff" : "#14231B" }}>
            <Icono e={cobro.pagado ? "✓" : pedido.forma_pago === "efectivo" ? "💵" : "💳"} size={26} />
            <div>
              <p style={{ margin: 0, fontSize: "19px", lineHeight: 1.2, fontWeight: 850 }}>{cobro.titulo}</p>
              <p style={{ margin: "2px 0 0", fontSize: "15px", lineHeight: 1.3, fontWeight: 600 }}>{cobro.nota}</p>
            </div>
          </div>
        )}
      </>
    );
  }

  function Vacio(titulo: string, texto: string, pieza: "auto" | "cajas") {
    return (
      <div style={{ textAlign: "center", padding: "28px 20px 34px" }}>
        <Arte pieza={pieza} style={{ width: "210px", margin: "0 auto 14px" }} />
        <TituloPanel style={{ margin: "0 0 6px" }}>{titulo}</TituloPanel>
        <p style={{ fontSize: "16px", lineHeight: 1.4, color: "var(--text-secondary)", margin: 0 }}>{texto}</p>
      </div>
    );
  }

  // ── PANTALLA PRINCIPAL ─────────────────────────────────────────────────────
  return (
    <div className="ce-columna" style={{ minHeight: "100vh", background: "var(--bg-base)", color: "var(--text-primary)", fontFamily: "var(--ce-texto)", maxWidth: "480px", margin: "0 auto" }}>
      <EncabezadoPanel
        etiqueta="Repartidor"
        titulo={props.session.user.nombre || props.session.user.email?.split("@")[0] || "Mis entregas"}
        onVolver={props.onVolver}
        onActualizar={fetchPedidos}
        acciones={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />}
      >
        <PestanasPanel
          activa={tab}
          onElegir={setTab}
          opciones={[
            { id: "mis", label: "Mis pedidos", icono: "📦", cuenta: porEntregar.length },
            { id: "disponibles", label: "Disponibles", icono: "🛵", cuenta: disponibles.length },
            { id: "whatsapp", label: "WhatsApp", icono: "💬" },
          ]}
        />
      </EncabezadoPanel>

      <div style={{ padding: "18px 16px calc(40px + env(safe-area-inset-bottom, 0px))" }}>
        {/* ── MIS PEDIDOS ── */}
        {tab === "mis" && (
          <div>
            {loading && [1, 2].map(function (i) {
              return <div key={i} className="skeleton" style={{ height: "210px", borderRadius: "20px", marginBottom: "14px" }} />;
            })}

            {!loading && porEntregar.length === 0 && (
              <div>
                {Vacio("No tienes entregas", disponibles.length > 0 ? "Hay pedidos esperando repartidor." : "Cuando tomes un pedido, aparece aquí.", "auto")}
                {disponibles.length > 0 && (
                  <button type="button" className="ce-press" onClick={function () { setTab("disponibles"); }} style={{ ...botonPrincipal, marginBottom: "26px" }}>
                    Ver disponibles ({disponibles.length})
                  </button>
                )}
              </div>
            )}

            {!loading && porEntregar.length > 0 && <TituloPanel>Por entregar</TituloPanel>}
            {!loading && porEntregar.map(function (pedido) {
              const cfg = ESTATUS_CONFIG[pedido.estatus] ?? ESTATUS_CONFIG["pendiente"];
              const enCamino = pedido.estatus === "en_camino";
              return (
                <article key={pedido.id} style={{ ...tarjetaPanel, border: enCamino ? "3px solid var(--color-blue)" : tarjetaPanel.border, padding: "16px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                    <Estado estatus={pedido.estatus} />
                    <span style={{ fontSize: "15px", color: "var(--text-secondary)", fontWeight: 650 }}>{formatFecha(pedido.created_at)}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: "21px", lineHeight: 1.2, fontWeight: 850, overflowWrap: "anywhere" }}>{pedido.negocio_nombre ?? "Pedido"}</h3>
                  {DatosPedido(pedido)}
                  <ContactoPedido contacto={contactos[pedido.id]} />
                  <div style={{ display: "flex", gap: "10px" }}>
                    {pedido.direccion && (
                      <a href={"https://maps.google.com/?q=" + encodeURIComponent(direccionParaMapa(pedido.direccion))} target="_blank" rel="noreferrer" className="ce-press" style={{ ...botonSecundario, flex: "1 1 auto" }}>
                        <Navigation size={20} aria-hidden="true" style={{ flexShrink: 0 }} /> Cómo llegar
                      </a>
                    )}
                    <button type="button" className="ce-press" onClick={function () { abrirChat(pedido); }} style={{ ...botonSecundario, flex: "1 1 auto" }}>
                      <MessageCircle size={20} aria-hidden="true" /> Chat
                    </button>
                  </div>
                  {enCamino && PEDIR_VOLANTE && (
                    <PasoVolante
                      valor={volantes[pedido.id] ?? null}
                      avisar={avisoVolante === pedido.id && !volantes[pedido.id]}
                      onElegir={function (valor) {
                        setVolantes(function (prev) { return { ...prev, [pedido.id]: valor }; });
                        setAvisoVolante(null);
                      }}
                    />
                  )}
                  <button type="button" className="ce-press" onClick={function () { avanzarConVolante(pedido); }} style={botonPrincipal}>
                    <Icono e={cfg.nextIcono} size={24} strokeWidth={2.4} /> {cfg.nextLabel}
                  </button>
                </article>
              );
            })}

            {!loading && terminados.length > 0 && (
              <section style={{ marginTop: "24px" }}>
                <TituloPanel>Terminados</TituloPanel>
                {terminados.map(function (pedido) {
                  const abierto = pedidoAbierto === pedido.id;
                  return (
                    <div key={pedido.id} style={{ ...tarjetaPanel, boxShadow: "none", marginBottom: "10px", overflow: "hidden" }}>
                      <button type="button" aria-expanded={abierto} onClick={function () { setPedAbi(abierto ? null : pedido.id); }} style={{ width: "100%", minHeight: "64px", padding: "12px 14px", display: "flex", alignItems: "center", gap: "10px", color: "inherit", textAlign: "left", cursor: "pointer" }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <b style={{ display: "block", fontSize: "16px", lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pedido.negocio_nombre ?? "Pedido"}</b>
                          <span className="ce-price" style={{ fontSize: "14px", color: "var(--text-secondary)" }}>{formatFecha(pedido.created_at)} · {pesos(pedido.total_pagar)}</span>
                        </span>
                        <Estado estatus={pedido.estatus} />
                        {abierto ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
                      </button>
                      {abierto && (
                        <div style={{ padding: "14px", borderTop: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: "12px" }}>
                          {DatosPedido({ ...pedido, forma_pago: null, pago_estado: null })}
                          {pedido.forma_pago && <p style={{ margin: 0, fontSize: "15px", color: "var(--text-secondary)" }}>Forma de pago: {pedido.forma_pago === "en_linea" ? "en línea" : pedido.forma_pago}</p>}
                          <button type="button" className="ce-press" onClick={function () { abrirChat(pedido); }} style={botonSecundario}>
                            <MessageCircle size={20} aria-hidden="true" /> Ver chat
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        )}

        {/* ── DISPONIBLES ── */}
        {tab === "disponibles" && (
          <div>
            {loading && disponibles.length === 0 && <div className="skeleton" style={{ height: "210px", borderRadius: "20px" }} />}
            {!loading && disponibles.length === 0 && Vacio("Todo al día", "No hay pedidos pendientes por tomar.", "cajas")}
            {disponibles.length > 0 && <TituloPanel>Esperan repartidor</TituloPanel>}
            {disponibles.map(function (pedido) {
              return (
                <article key={pedido.id} style={{ ...tarjetaPanel, padding: "16px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ margin: 0, fontSize: "20px", lineHeight: 1.2, fontWeight: 850, overflowWrap: "anywhere" }}>{pedido.negocio_nombre ?? "Pedido"}</h3>
                      <p style={{ margin: "4px 0 0", fontSize: "15px", color: "var(--text-secondary)", fontWeight: 650 }}>{formatFecha(pedido.created_at)}</p>
                    </div>
                    <p className="ce-price" style={{ margin: 0, fontSize: "24px", lineHeight: 1.1, fontWeight: 850 }}>{pesos(pedido.total_pagar)}</p>
                  </div>
                  {pedido.direccion && (
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                      <MapPin size={22} aria-hidden="true" style={{ flexShrink: 0, color: "var(--tinta-roja)" }} />
                      <p style={{ margin: 0, fontSize: "17px", lineHeight: 1.35, fontWeight: 700, overflowWrap: "anywhere" }}>{pedido.direccion}</p>
                    </div>
                  )}
                  <ListaProductos pedido={pedido} />
                  <button type="button" className="ce-press" onClick={function () { tomarPedido(pedido.id); }} style={botonPrincipal}>
                    <Icono e="🛵" size={26} /> Tomar este pedido
                  </button>
                </article>
              );
            })}
          </div>
        )}
        {tab === "whatsapp" && (
          <WhatsAppCrm
            isAdmin={props.session.user.rol === "admin" || props.session.user.email === "uliseseven.7@gmail.com"}
          />
        )}
      </div>
    </div>
  );
}
