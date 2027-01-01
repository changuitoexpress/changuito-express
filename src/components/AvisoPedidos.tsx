/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Aviso de pedido nuevo para el administrador y los repartidores, en cualquier pantalla.
// Suena, vibra y muestra una franja hasta que alguien lo atiende. Funciona con la app
// abierta (también en segundo plano, si el teléfono no la duerme); con la app cerrada no.
import React, { useEffect, useRef, useState } from "react";
import { BellRing, X } from "lucide-react";
import { supabase } from "../App";
import { CADA_MS, MAX_SONIDOS, REPETIR_CADA_MS, agregarAtendidos, pedidosPorAvisar, recienLlegados, textoAviso } from "../avisosPedidos.js";
import type { PedidoAviso } from "../avisosPedidos.js";

/** Los paneles escuchan este evento para refrescar su lista sin que nadie toque nada. */
export const EVENTO_PEDIDOS = "changuito:pedidos";

interface Props {
  userId: string;
  enPanel: boolean;
  onVer: () => void;
}

type VentanaConAudio = Window & { webkitAudioContext?: typeof AudioContext };
let audio: AudioContext | null = null;

// Los teléfonos solo dejan sonar después de un toque: se prepara con el primero.
function prepararAudio() {
  try {
    const Contexto = window.AudioContext ?? (window as VentanaConAudio).webkitAudioContext;
    if (!Contexto) return;
    if (!audio) audio = new Contexto();
    if (audio.state !== "running") void audio.resume();
  } catch { /* sin sonido */ }
}

function sonar() {
  try { navigator.vibrate?.([300, 120, 300]); } catch { /* sin vibración */ }
  if (!audio || audio.state !== "running") return;
  const inicio = audio.currentTime;
  [880, 1175, 880, 1175].forEach(function (frecuencia, i) {
    if (!audio) return;
    const tono = audio.createOscillator();
    const volumen = audio.createGain();
    const t = inicio + i * 0.22;
    tono.type = "triangle";
    tono.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.0001, t);
    volumen.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    tono.connect(volumen).connect(audio.destination);
    tono.start(t);
    tono.stop(t + 0.21);
  });
}

function permiso(): string {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

// En Android los avisos del sistema salen por el service worker; en computadora, directo.
async function avisarEnElTelefono(titulo: string, nota: string) {
  if (permiso() !== "granted" || document.visibilityState === "visible") return;
  const opciones = { body: nota, icon: "/brand/changuito-256.webp", tag: "changuito-pedido", renotify: true } as NotificationOptions;
  try {
    const registro = await navigator.serviceWorker?.getRegistration();
    if (registro) await registro.showNotification(titulo, opciones);
    else new Notification(titulo, opciones);
  } catch { /* la franja y el sonido siguen funcionando */ }
}

function leer(clave: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(clave) ?? "[]");
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : [];
  } catch { return []; }
}

export default function AvisoPedidos(props: Props) {
  const clave = "changuito.pedidos-atendidos:" + props.userId;
  const [porAvisar, setPorAvisar] = useState<PedidoAviso[]>([]);
  const [estadoPermiso, setEstadoPermiso] = useState(permiso);
  const [invitar, setInvitar] = useState(function () {
    try { return localStorage.getItem("changuito.avisos-despues") !== "1"; } catch { return true; }
  });
  const [suena, setSuena] = useState(function () { return audio?.state === "running"; });
  const anteriores = useRef<string[]>([]);
  const pendientes = useRef("");
  const atendidos = useRef<string[]>(leer(clave));
  const sonidos = useRef(0);

  useEffect(function () {
    // `click` y `touchend` son los toques que iPhone y Android aceptan para dar permiso de sonar.
    function alTocar() {
      prepararAudio();
      window.setTimeout(function () { setSuena(audio?.state === "running"); }, 200);
    }
    document.addEventListener("click", alTocar);
    document.addEventListener("touchend", alTocar);
    return function () {
      document.removeEventListener("click", alTocar);
      document.removeEventListener("touchend", alTocar);
    };
  }, []);

  useEffect(function () {
    let vigente = true;
    let espera: number | null = null;
    async function revisar(refrescarPaneles?: boolean) {
      const { data, error } = await supabase
        .from("pedidos")
        .select("id,negocio_nombre,total_pagar,estatus,repartidor_id,created_at")
        .eq("estatus", "pendiente")
        .order("created_at", { ascending: false })
        .limit(30);
      if (!vigente || error) return;
      const lista = pedidosPorAvisar(data as PedidoAviso[], atendidos.current, Date.now());
      const nuevos = recienLlegados(lista, anteriores.current);
      // Cuenta también los ya atendidos: así se nota cuando otro repartidor toma uno.
      const todos = (data as PedidoAviso[]).map(function (p) { return p.id; }).join();
      const cambio = refrescarPaneles === true || todos !== pendientes.current;
      pendientes.current = todos;
      anteriores.current = lista.map(function (p) { return p.id; });
      setPorAvisar(lista);
      if (nuevos.length > 0) {
        sonidos.current = 1;
        sonar();
        const t = textoAviso(nuevos);
        void avisarEnElTelefono(t.titulo, t.nota);
      }
      if (cambio) window.dispatchEvent(new Event(EVENTO_PEDIDOS));
    }
    function revisarPronto() {
      if (espera !== null) window.clearTimeout(espera);
      espera = window.setTimeout(function () { espera = null; void revisar(true); }, 400);
    }
    function alVolver() { if (document.visibilityState === "visible") void revisar(); }
    void revisar();
    const reloj = window.setInterval(function () { void revisar(); }, CADA_MS);
    document.addEventListener("visibilitychange", alVolver);
    const canal = supabase
      .channel("avisos-pedidos-" + props.userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, revisarPronto)
      .subscribe();
    return function () {
      vigente = false;
      if (espera !== null) window.clearTimeout(espera);
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
      void supabase.removeChannel(canal);
    };
  }, [props.userId]);

  // Sigue sonando mientras nadie lo atienda.
  const hay = porAvisar.length > 0;
  useEffect(function () {
    if (!hay) return;
    const reloj = window.setInterval(function () {
      if (sonidos.current >= MAX_SONIDOS) return;
      sonidos.current += 1;
      sonar();
    }, REPETIR_CADA_MS);
    return function () { window.clearInterval(reloj); };
  }, [hay]);

  function atender() {
    atendidos.current = agregarAtendidos(atendidos.current, porAvisar.map(function (p) { return p.id; }));
    try { localStorage.setItem(clave, JSON.stringify(atendidos.current)); } catch { /* vale para esta vez */ }
    anteriores.current = [];
    setPorAvisar([]);
  }

  async function activar() {
    prepararAudio();
    try { await Notification.requestPermission(); } catch { /* el navegador no deja */ }
    setEstadoPermiso(permiso());
    sonar();
  }
  function despues() {
    setInvitar(false);
    try { localStorage.setItem("changuito.avisos-despues", "1"); } catch { /* vuelve a salir */ }
  }

  // La invitación va abajo: se deja espacio para que no tape el último botón del panel.
  const invitando = !hay && props.enPanel && invitar && estadoPermiso === "default";
  useEffect(function () {
    if (!invitando) return;
    document.body.style.paddingBottom = "96px";
    return function () { document.body.style.paddingBottom = ""; };
  }, [invitando]);

  const franja: React.CSSProperties = { position: "fixed", zIndex: 10003, left: "50%", transform: "translateX(-50%)", width: "min(460px, calc(100% - 24px))", boxSizing: "border-box", borderRadius: "22px", boxShadow: "var(--shadow-float)", fontFamily: "var(--ce-texto)" };
  if (hay) {
    const t = textoAviso(porAvisar);
    return (
      <div role="alert" style={{ ...franja, top: "calc(env(safe-area-inset-top, 0px) + 12px)", padding: "14px", background: "#F6C62F", color: "#14231B" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
          <BellRing size={30} strokeWidth={2.2} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: "20px", lineHeight: 1.15, fontWeight: 850 }}>{t.titulo}</p>
            <p style={{ margin: "2px 0 0", fontSize: "16px", lineHeight: 1.3, fontWeight: 650, overflowWrap: "anywhere" }}>{t.nota}</p>
            {!suena && <p style={{ margin: "2px 0 0", fontSize: "14px", lineHeight: 1.3 }}>Toca la pantalla una vez para que también suene.</p>}
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button type="button" className="ce-press" onClick={function () { atender(); props.onVer(); }} style={{ flex: 2, minHeight: "52px", borderRadius: "16px", border: "none", background: "#14784A", color: "#ffffff", fontSize: "17px", fontWeight: 850, cursor: "pointer" }}>Ver pedido{porAvisar.length > 1 ? "s" : ""}</button>
          <button type="button" className="ce-press" onClick={atender} style={{ flex: 1, minHeight: "52px", borderRadius: "16px", border: "2px solid #14231B", background: "transparent", color: "#14231B", fontSize: "16px", fontWeight: 750, cursor: "pointer" }}>Enterado</button>
        </div>
      </div>
    );
  }
  if (invitando) {
    return (
      <div role="status" style={{ ...franja, bottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)", display: "flex", alignItems: "center", gap: "8px", padding: "10px 6px 10px 16px", background: "#14231B", color: "#ffffff" }}>
        <p style={{ flex: 1, margin: 0, fontSize: "15px", lineHeight: 1.3, fontWeight: 650 }}>¿Te aviso en este teléfono cuando entre un pedido?</p>
        <button type="button" className="ce-press" onClick={function () { void activar(); }} style={{ minHeight: "48px", padding: "0 16px", borderRadius: "14px", border: "none", background: "#F6C62F", color: "#14231B", fontSize: "16px", fontWeight: 850, cursor: "pointer" }}>Activar</button>
        <button type="button" aria-label="Ahora no" onClick={despues} style={{ width: "44px", height: "48px", display: "grid", placeItems: "center", border: "none", background: "none", color: "#ffffff", cursor: "pointer" }}><X size={20} aria-hidden="true" /></button>
      </div>
    );
  }
  return null;
}
