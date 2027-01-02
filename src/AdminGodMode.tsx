/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bot, Check, ChevronDown, ChevronRight, ChevronUp, Lock, MapPin, MessageCircle, X } from 'lucide-react';
import { Icono } from './components/Icono';
import { textoVolante } from './volantes.js';
import { BARRA_ESTADO, EncabezadoPanel, Estado, PestanasPanel, TituloPanel, botonPrincipal, botonSecundario, colorEstado, pesos, tarjetaPanel } from './components/Panel';
import { supabase, ThemeToggle } from './App';
import { sumarComisiones } from './comisiones.js';
import { ContactoPedido, ListaProductos, useContactos } from './components/ProductosPedido';
import { EVENTO_PEDIDOS } from './components/AvisoPedidos';
import { notaDetalle, productosDe } from './pedidoCompleto.js';
import type { AppSession, Theme } from './App';
import AdminResumen from './admin/AdminResumen';
import { guardarCobro, leerSinComision } from './cobroComision';
import AdminCatalogo from './admin/AdminCatalogo';
import AdminNegocios, { type Borrador } from './admin/AdminNegocios';
import AdminSolicitudes, { useSolicitudesNegocio } from './admin/AdminSolicitudes';
import AdminTablas from './admin/AdminTablas';
import AdminMandaditos from './admin/AdminMandaditos';
import PedidoChat from './components/PedidoChat';
import WhatsAppCrm from './components/WhatsAppCrm';
import YarvisPanel from './admin/yarvis-ui/YarvisPanel';
import type {
  YarvisActionType,
  YarvisConfirmAction,
  YarvisHistoryEntry,
  YarvisPendingAction,
  YarvisReply,
  YarvisSendMessage,
} from './admin/yarvisTypes';

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface Pedido {
  id:               string;
  cliente_id:       string | null;
  cliente_email:    string | null;
  negocio_nombre:   string | null;
  detalle:          string | null;
  total_pagar:      number | null;
  estatus:          string;
  forma_pago:       string | null;
  direccion:        string | null;
  canal:            string | null;
  created_at:       string;
  repartidor_id:    string | null;
  repartidor_nombre?: string | null;
  pago_estado?:     string | null;
  pago_proveedor?:   string | null;
  items_detalle?:    Array<{ nombre?: string; cantidad?: number; importe?: number }> | null;
  volante?:          string | null;
}

interface Metricas {
  totalPedidos:      number;
  pedidosHoy:        number;
  ingresoTotal:      number;
  ingresoHoy:        number;
  /** null = no se pudo leer qué negocios pagan comisión. */
  comisionTotal:     number | null;
  ingresosNetos:     number | null;
  totalMerchants:    number;
  merchantsAbiertos: number;
  totalClientes:     number;
  pedidosPendientes: number;
}


function estaAbiertoAhora(m: any): boolean {
  if (m.hora_apertura && m.hora_cierre) {
    const ahora = new Date();
    const hh = ahora.getHours() * 100 + ahora.getMinutes();
    const ap = parseInt(String(m.hora_apertura).replace(':', ''), 10);
    const ci = parseInt(String(m.hora_cierre).replace(':', ''), 10);
    if (ap <= ci) return hh >= ap && hh <= ci;
    return hh >= ap || hh <= ci;
  }
  return m.is_open ?? false;
}

interface AdminProps {
  /** Cambia al tocar «Ver pedido» en el aviso de pedido nuevo. */
  verPedidos?:   number;
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
}

const ADMIN_EMAIL = 'uliseseven.7@gmail.com';

const ESTATUS = ['pendiente', 'en_camino', 'entregado', 'cancelado'];
const PESTANAS = [
  { id:'resumen',  label:'Resumen',      icono:'📊' },
  { id:'pedidos',  label:'Pedidos',      icono:'📦' },
  { id:'catalogo', label:'Mandaditos',   icono:'🛵' },
  { id:'negocios', label:'Restaurantes', icono:'🍽️' },
  { id:'otros',    label:'Otros',        icono:'🛍️' },
  { id:'clientes', label:'Gestión',      icono:'👤' },
  { id:'whatsapp', label:'WhatsApp',     icono:'💬' },
] as const;

// ─── Piezas de presentación ───────────────────────────────────────────────────
function MetricaCard(props: { emoji: string; titulo: string; valor: string | number; sub?: string }) {
  return (
    <div style={{ ...tarjetaPanel, boxShadow:'none', padding:'14px', minWidth:0 }}>
      <p style={{ display:'flex', alignItems:'center', gap:'7px', fontSize:'14px', lineHeight:1.2, fontWeight:700, color:'var(--text-secondary)', margin:'0 0 8px' }}><Icono e={props.emoji} size={18} />{props.titulo}</p>
      <p className="ce-price" style={{ fontSize:'25px', fontWeight:850, color:'var(--text-primary)', margin:0, lineHeight:1.1, overflowWrap:'anywhere' }}>{props.valor}</p>
      {props.sub && <p style={{ fontSize:'14px', color:'var(--text-secondary)', margin:'4px 0 0' }}>{props.sub}</p>}
    </div>
  );
}
const cuadricula: React.CSSProperties = { display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(130px, 1fr))', gap:'12px' };

// Renglón con cantidad y barra. El color va en la barra; el número, en tinta normal.
function Renglon(props: { nombre: string; cuenta: number; pct: number; color: string }) {
  return (
    <div style={{ marginBottom:'14px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', gap:'10px', marginBottom:'5px', fontSize:'15px' }}>
        <span style={{ fontWeight:600, color:'var(--text-secondary)' }}>{props.nombre}</span>
        <b className="ce-price" style={{ whiteSpace:'nowrap' }}>{props.cuenta} · {props.pct}%</b>
      </div>
      <div style={{ height:'8px', borderRadius:'4px', background:'var(--border-subtle)', overflow:'hidden' }}>
        <div style={{ height:'100%', width:props.pct+'%', borderRadius:'4px', background:props.color }} />
      </div>
    </div>
  );
}

// Aviso de algo que espera respuesta; al tocarlo lleva a la sección.
function Pendiente(props: { icono: string; cuenta: number; texto: string; nota: string; onIr: () => void }) {
  return (
    <button type="button" className="ce-press" onClick={props.onIr} style={{ width:'100%', minHeight:'72px', display:'flex', alignItems:'center', gap:'14px', padding:'12px 14px', marginBottom:'10px', borderRadius:'20px', background:'#F6C62F', color:'#14231B', textAlign:'left', cursor:'pointer' }}>
      <span className="ce-price" style={{ minWidth:'46px', height:'46px', padding:'0 8px', display:'grid', placeItems:'center', borderRadius:'14px', background:'#14231B', color:'#ffffff', fontSize:'22px', fontWeight:850 }}>{props.cuenta}</span>
      <span style={{ flex:1, minWidth:0 }}>
        <b style={{ display:'flex', alignItems:'center', gap:'7px', fontSize:'17px', lineHeight:1.25, fontWeight:850 }}><Icono e={props.icono} size={20} />{props.texto}</b>
        <span style={{ display:'block', marginTop:'2px', fontSize:'15px', lineHeight:1.3 }}>{props.nota}</span>
      </span>
      <ChevronRight size={22} aria-hidden="true" style={{ flexShrink:0 }} />
    </button>
  );
}
function TodoAlDia(props: { texto: string }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:'12px', padding:'14px 16px', borderRadius:'20px', background:'#14784A', color:'#ffffff', fontSize:'16px', fontWeight:750 }}>
      <Icono e="✓" size={22} strokeWidth={2.6} />{props.texto}
    </div>
  );
}

// ─── Admin God Mode ───────────────────────────────────────────────────────────
export default function AdminGodMode(props: AdminProps) {
  const [metricas, setMetricas]     = useState<Metricas | null>(null);
  const [pedidos, setPedidos]       = useState<Pedido[]>([]);
  const [loadingM, setLoadingM]     = useState(true);
  const [loadingP, setLoadingP]     = useState(true);
  const [error, setError]           = useState('');
  const [filtroEstatus, setFiltro]  = useState('todos');
  const [pedidoAbierto, setPedAbi]  = useState<string | null>(null);
  const [chatPedido, setChatPedido] = useState<Pedido | null>(null);
  const [tab, setTab]               = useState<'resumen'|'pedidos'|'catalogo'|'negocios'|'otros'|'clientes'|'whatsapp'>('resumen');
  const [merchants, setMerchants]         = useState<any[]>([]);
  const [repartidores, setRepartidores]   = useState<any[]>([]);
  const [selRep, setSelRep]               = useState<Record<string, string>>({});
  const [sinComision, setSinComision]     = useState<Set<string> | null>(null);
  const [falloComision, setFalloComision] = useState(false);
  const turnoMetricas = useRef(0);
  const [asignando, setAsignando]         = useState<string | null>(null);
  const [solicitudes, setSolicitudes]     = useState<any[]>([]);
  const [resolviendoSol, setResolviendoSol] = useState<string | null>(null);
  const [syncMsg, setSyncMsg]             = useState('');
  const [yarvisAbierto, setYarvisAbierto] = useState(false);
  const yarvisUploads = useRef(new Map<string, string>());
  const { contactos, cargarContactos } = useContactos();

  // Verificar que sea admin
  if (props.session.user.email !== ADMIN_EMAIL) {
    return (
      <div style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', fontFamily:'var(--ce-texto)', display:'grid', placeItems:'center', padding:'24px', textAlign:'center' }}>
        <div>
          <Lock size={44} style={{ color:'var(--text-muted)', margin:'0 auto 14px' }} />
          <h1 className="ce-display" style={{ fontSize:'26px', margin:'0 0 8px' }}>Acceso restringido</h1>
          <p style={{ fontSize:'16px', color:'var(--text-secondary)', margin:'0 0 22px' }}>Solo el administrador puede ver esto.</p>
          <button type="button" className="ce-press" onClick={props.onVolver} style={{ ...botonSecundario, minWidth:'160px', margin:'0 auto' }}>Volver</button>
        </div>
      </div>
    );
  }

  const fetchMetricas = useCallback(async function(sinParpadeo?: unknown) {
    if (sinParpadeo !== true) setLoadingM(true);
    try {
      const hoy = new Date(); hoy.setHours(0,0,0,0);
      const hoyISO = hoy.toISOString();
      const turno = ++turnoMetricas.current;

      const [rTodos, rHoy, rMerch, rClientes, sin] = await Promise.all([
        supabase.from('pedidos').select('id, total_pagar, subtotal, costo_envio, ganancia_admin, ganancia_negocio, negocio_id, estatus, created_at'),
        supabase.from('pedidos').select('id, total_pagar').gte('created_at', hoyISO),
        supabase.from('merchants').select('id, is_open, commission'),
        supabase.from('perfiles').select('id'),
        leerSinComision().catch(function(){ return null; }),
      ]);
      // Si ya se pidió otra lectura, esta puede traer un interruptor viejo.
      if (turno !== turnoMetricas.current) return;
      if (sin) setSinComision(sin);
      setFalloComision(!sin);

      const todos    = rTodos.data ?? [];
      const hoyData  = rHoy.data ?? [];
      const merch    = rMerch.data ?? [];

      const ingresoTotal = todos.reduce(function(a: number, p: any){ return a + (p.total_pagar ?? 0); }, 0);
      const ingresoHoy   = hoyData.reduce(function(a: number, p: any){ return a + (p.total_pagar ?? 0); }, 0);
      // Comisión real: la tasa de cada negocio sobre lo vendido, sin el envío.
      // Los que tienen la comisión apagada cuentan con tasa 0.
      const tasas: Record<string, unknown> = {};
      merch.forEach(function(m: any){ tasas[m.id] = sin?.has(String(m.id)) ? 0 : m.commission; });
      const cobrables = todos.filter(function(p: any){ return p.estatus !== 'cancelado'; });
      const reparto = sumarComisiones(cobrables, tasas);
      setMetricas({
        totalPedidos:      todos.length,
        pedidosHoy:        hoyData.length,
        ingresoTotal,
        ingresoHoy,
        comisionTotal:     sin && reparto.comision,
        ingresosNetos:     sin && reparto.negocio,
        totalMerchants:    merch.length,
        merchantsAbiertos: merch.filter(function(m: any){ return m.is_open; }).length,
        totalClientes:     (rClientes.data ?? []).length,
        pedidosPendientes: todos.filter(function(p: any){ return p.estatus === 'pendiente'; }).length,
      });
    } catch(e: any) { setError(e.message); }
    finally { setLoadingM(false); }
  }, []);

  const fetchPedidos = useCallback(async function(sinParpadeo?: unknown) {
    if (sinParpadeo !== true) setLoadingP(true);
    try {
      void cargarContactos();
      let q = supabase.from('pedidos').select('*').order('created_at', { ascending:false }).limit(100);
      if (filtroEstatus !== 'todos') q = q.eq('estatus', filtroEstatus);
      const { data, error: err } = await q;
      if (err) throw err;
      setPedidos(data ?? []);
    } catch(e: any) { setError(e.message); }
    finally { setLoadingP(false); }
  }, [filtroEstatus, cargarContactos]);

  // Cuando entra o se va un pedido, el panel se actualiza solo, sin parpadear.
  useEffect(function() {
    function refrescar() { void fetchPedidos(true); void fetchMetricas(true); }
    window.addEventListener(EVENTO_PEDIDOS, refrescar);
    return function() { window.removeEventListener(EVENTO_PEDIDOS, refrescar); };
  }, [fetchPedidos, fetchMetricas]);
  useEffect(function() {
    if (props.verPedidos) { setFiltro('pendiente'); setTab('pedidos'); }
  }, [props.verPedidos]);

  async function autoSyncHorarios(lista: any[]) {
    const desfasados = lista.filter(function(m) {
      if (!m.hora_apertura || !m.hora_cierre) return false;
      return m.is_open !== estaAbiertoAhora(m);
    });
    if (desfasados.length === 0) return;
    for (let i = 0; i < desfasados.length; i++) {
      const m = desfasados[i];
      await supabase.from('merchants').update({ is_open: estaAbiertoAhora(m) }).eq('id', m.id);
    }
    setSyncMsg('Horarios sincronizados (' + desfasados.length + ' negocios)');
    setTimeout(function() { setSyncMsg(''); }, 3000);
    const { data: fresco } = await supabase.from('merchants').select('*').order('name');
    setMerchants(fresco ?? []);
  }

  const fetchMerchants = useCallback(async function() {
    const { data } = await supabase.from('merchants').select('*').order('name');
    const lista = data ?? [];
    setMerchants(lista);
    autoSyncHorarios(lista);
  }, []);

  const fetchRepartidores = useCallback(async function() {
    const { data } = await supabase
      .from('perfiles')
      .select('id, nombre')
      .eq('rol', 'repartidor');
    setRepartidores(data ?? []);
  }, []);

  // Negocios que piden entrar a la app (supabase_solicitudes_negocio.sql).
  const solNegocio = useSolicitudesNegocio();
  const [fichaNueva, setFichaNueva] = useState<{ solicitud: string; datos: Partial<Borrador> } | null>(null);

  const fetchSolicitudes = useCallback(async function() {
    const { data } = await supabase
      .from('solicitudes_rol')
      .select('*')
      .order('created_at', { ascending: false });
    setSolicitudes(data ?? []);
  }, []);

  async function resolverSolicitud(solId: string, decision: 'aprobado' | 'rechazado') {
    setResolviendoSol(solId);
    try {
      const { data: rpcData, error: rpcErr } = await supabase
        .rpc('resolver_solicitud_rol', { p_solicitud_id: solId, p_decision: decision });
      if (rpcErr) throw rpcErr;
      if (!rpcData?.ok) {
        throw new Error(rpcData?.error ?? 'No se pudo resolver la solicitud.');
      }
      fetchSolicitudes();
    } catch(e: any) { alert('Error: ' + e.message); }
    finally { setResolviendoSol(null); }
  }

  useEffect(function(){ fetchMetricas(); fetchPedidos(); fetchMerchants(); fetchRepartidores(); fetchSolicitudes(); }, [fetchMetricas, fetchPedidos, fetchMerchants, fetchRepartidores, fetchSolicitudes]);

  async function cambiarEstatus(pedidoId: string, nuevoEstatus: string) {
    // Intentar vía RPC (bypasa RLS — requiere haber ejecutado supabase_setup.sql)
    const { data: rpcData, error: rpcErr } = await supabase
      .rpc('cambiar_estatus_pedido', { p_id: pedidoId, p_estatus: nuevoEstatus });

    if (rpcErr || !rpcData?.ok) {
      if (nuevoEstatus === 'entregado') {
        const detalle = rpcErr?.message ?? rpcData?.error ?? 'No se pudo completar la operación.';
        const siguientePaso = rpcErr
          ? 'Ejecuta supabase_admin_upgrade.sql en el SQL Editor de Supabase.'
          : 'Confirma que iniciaste sesión con la cuenta del administrador general.';
        alert('⚠️ No se pudo marcar como entregado ni acreditar cashback.\n\n' + siguientePaso + '\n\n' + detalle);
        return;
      }
      // Fallback: actualización directa
      const { error: err, data: upData } = await supabase
        .from('pedidos')
        .update({ estatus: nuevoEstatus })
        .eq('id', pedidoId)
        .select('id');
      if (err || !upData?.length) {
        alert('⚠️ No se pudo cambiar el estatus.\n\nEjecuta supabase_setup.sql en el SQL Editor de Supabase para habilitar los permisos.\n\n' + (err?.message ?? 'Sin filas afectadas.'));
        return;
      }
    }

    fetchPedidos(); fetchMetricas();
  }

  async function asignarRepartidor(pedidoId: string) {
    const repartidorId = selRep[pedidoId];
    if (!repartidorId) return;
    setAsignando(pedidoId);
    const { error: err } = await supabase
      .from('pedidos')
      .update({ repartidor_id: repartidorId, estatus: 'en_camino' })
      .eq('id', pedidoId);
    if (err) { alert('Error: ' + err.message); }
    else {
      setSelRep(function(prev) {
        const next = { ...prev };
        delete next[pedidoId];
        return next;
      });
      fetchPedidos(); fetchMetricas();
    }
    setAsignando(null);
  }

  function confirmarEntregaAdmin(pedidoId: string, negocio: string | null) {
    if (!window.confirm('¿Confirmas que el pedido de ' + (negocio ?? 'este negocio') + ' ya fue entregado? El cashback se acreditará si aplica.')) return;
    cambiarEstatus(pedidoId, 'entregado');
  }

  async function toggleMerchant(id: string, actual: boolean) {
    await supabase.from('merchants').update({ is_open: !actual }).eq('id', id);
    fetchMerchants(); fetchMetricas();
  }

  // Enciende o apaga la comisión de un negocio. Devuelve el motivo si no se guardó.
  async function cambiarCobro(id: string, cobra: boolean): Promise<string | null> {
    try { await guardarCobro(id, cobra); }
    // Pudo guardarse y perderse la respuesta: se vuelve a leer lo que quedó.
    catch(e: any) { fetchMetricas(); return e.message; }
    setSinComision(function(prev){ const s = new Set(prev); if (cobra) s.delete(id); else s.add(id); return s; });
    fetchMetricas();
    return null;
  }

  async function obtenerTokenYarvis(): Promise<string> {
    const { data, error: sessionError } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (sessionError || !token) throw new Error('Tu sesión venció. Vuelve a entrar.');
    if (data.session?.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      throw new Error('Solo el administrador general puede usar YARVIS.');
    }
    return token;
  }

  async function solicitarYarvis(
    operation: 'chat' | 'execute',
    payload: Record<string, unknown>,
  ): Promise<any> {
    const token = await obtenerTokenYarvis();
    const response = await fetch('/api/admin-yarvis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ operation, ...payload }),
    });
    const body = await response.json().catch(function () { return null; });
    if (!response.ok) throw new Error(body?.error ?? 'No se pudo completar la solicitud.');
    return body;
  }

  const enviarMensajeYarvis: YarvisSendMessage = async function (
    message: string,
    history: YarvisHistoryEntry[],
    imageName: string | null,
  ): Promise<YarvisReply> {
    const result = await solicitarYarvis('chat', { message, history, imageName });
    if (typeof result?.reply !== 'string') throw new Error('La respuesta del asistente no es válida.');
    const action = result.action;
    if (action && (
      typeof action !== 'object'
      || typeof action.summary !== 'string'
      || typeof action.confirmationToken !== 'string'
    )) {
      throw new Error('La propuesta de cambio no es válida.');
    }
    return { reply: result.reply, action: action ?? null };
  };

  const confirmarAccionYarvis: YarvisConfirmAction = async function (
    action: YarvisPendingAction,
    image: File | null,
  ): Promise<string> {
    if (!action.confirmationToken) throw new Error('La propuesta venció. Pídele a YARVIS que la prepare otra vez.');
    const tiposFoto: YarvisActionType[] = ['upload_merchant_photo', 'upload_product_photo'];
    const requiereFoto = tiposFoto.includes(action.type);
    if (requiereFoto && !image) throw new Error('Adjunta la foto antes de confirmar este cambio.');
    if (image && !requiereFoto) {
      throw new Error('Esta propuesta no incluye la foto adjunta. Cancela y solicita el cambio de foto por separado.');
    }

    let imageUrl: string | null = null;
    if (image && requiereFoto) {
      const extensions: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/heic': 'heic',
      };
      const extension = extensions[image.type];
      if (!extension) throw new Error('Usa una imagen JPG, PNG, WebP o HEIC.');
      if (image.size <= 0 || image.size > 5 * 1024 * 1024) {
        throw new Error('La imagen debe pesar menos de 5 MB.');
      }

      const merchantId = String(action.payload.merchantId ?? '');
      let folder = '';
      if (action.type === 'upload_merchant_photo') {
        const merchantTarget = String(action.payload.merchantId ?? '');
        if (!merchantTarget) throw new Error('No encontré el negocio de la propuesta.');
        folder = 'negocios/yarvis/' + merchantTarget;
      } else {
        const productId = String(action.payload.productId ?? '');
        if (!merchantId || !productId) throw new Error('No encontré el producto de la propuesta.');
        folder = 'productos/' + merchantId + '/yarvis/' + productId;
      }
      imageUrl = yarvisUploads.current.get(action.confirmationToken) ?? null;
      if (!imageUrl) {
        const safeFileId = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Date.now());
        const uploadedPath = folder + '/' + safeFileId + '.' + extension;
        const upload = await supabase.storage.from('changuito-fotos').upload(uploadedPath, image, {
          cacheControl: '3600',
          contentType: image.type,
          upsert: false,
        });
        if (upload.error) throw new Error('No se pudo subir la imagen: ' + upload.error.message);
        imageUrl = supabase.storage.from('changuito-fotos').getPublicUrl(uploadedPath).data.publicUrl;
        yarvisUploads.current.set(action.confirmationToken, imageUrl);
      }
    }

    // A lost response may occur after the database commits. Never delete a photo
    // on an unknown outcome, or a saved product could point to a deleted object.
    // Keep its URL for a safe retry instead of uploading the file twice.
    const result = await solicitarYarvis('execute', {
      confirmationToken: action.confirmationToken,
      imageUrl,
    });
    if (result?.ok !== true || typeof result.message !== 'string') {
      throw new Error('El servidor no confirmó el cambio.');
    }
    yarvisUploads.current.delete(action.confirmationToken);
    return result.message;
  };

  async function actualizarPanelDesdeYarvis() {
    const [merchantResult, courierResult] = await Promise.all([
      supabase.from('merchants').select('*').order('name'),
      supabase.from('perfiles').select('id, nombre').eq('rol', 'repartidor'),
    ]);
    if (merchantResult.error) setError('No pude actualizar los negocios: ' + merchantResult.error.message);
    else setMerchants(merchantResult.data ?? []);
    if (courierResult.error) setError('No pude actualizar los repartidores: ' + courierResult.error.message);
    else setRepartidores(courierResult.data ?? []);
    fetchPedidos();
    fetchMetricas();
  }

  function formatFecha(iso: string): string {
    const d = new Date(iso);
    const hora = d.toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
    if (d.toDateString() === new Date().toDateString()) return 'Hoy, ' + hora;
    return d.toLocaleDateString('es-MX', { day:'2-digit', month:'short' }) + ', ' + hora;
  }

  if (chatPedido) {
    return (
      <PedidoChat
        session={props.session}
        theme={props.theme}
        pedido={chatPedido}
        role="admin"
        onBack={function () { setChatPedido(null); }}
      />
    );
  }

  const solicitudesPendientes = solicitudes.filter(function(s){ return s.estado === 'pendiente'; });
  const pendientes = metricas?.pedidosPendientes ?? 0;
  const abiertos = merchants.filter(function(m){ return estaAbiertoAhora(m); }).length;
  const conCatalogo = merchants.filter(function(m){ return String(m.category ?? '').toLowerCase().trim() !== 'mandaditos'; });
  const porAtender = pedidos.filter(function(p){ return p.estatus !== 'entregado' && p.estatus !== 'cancelado'; });
  const anteriores = pedidos.filter(function(p){ return p.estatus === 'entregado' || p.estatus === 'cancelado'; });
  const etiqueta: React.CSSProperties = { fontSize:'14px', fontWeight:700, color:'var(--text-secondary)', margin:'0 0 6px' };

  function textoPago(p: Pedido): string {
    if (p.pago_estado === 'aprobado') return 'Pago recibido · ' + (p.pago_proveedor ?? 'en línea');
    if (p.forma_pago === 'efectivo') return 'Efectivo: cobrar al entregar';
    if (p.forma_pago === 'en_linea') return 'Pago en línea sin confirmar';
    if (p.forma_pago) return p.forma_pago + ' por confirmar';
    return '';
  }

  function TarjetaPedido(pedido: Pedido) {
    const abierto = pedidoAbierto === pedido.id;
    const activo = pedido.estatus !== 'entregado' && pedido.estatus !== 'cancelado';
    const pago = textoPago(pedido);
    const asignado = pedido.repartidor_id ? repartidores.find(function(r){ return r.id === pedido.repartidor_id; }) : null;
    return (
      <article key={pedido.id} style={{ ...tarjetaPanel, marginBottom:'12px', overflow:'hidden' }}>
        <button type="button" aria-expanded={abierto} onClick={function(){ setPedAbi(abierto ? null : pedido.id); }}
          style={{ width:'100%', padding:'14px 16px', display:'block', color:'inherit', textAlign:'left', cursor:'pointer' }}>
          <span style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px' }}>
            <Estado estatus={pedido.estatus} />
            <span style={{ display:'flex', alignItems:'center', gap:'8px', fontSize:'14px', fontWeight:650, color:'var(--text-secondary)' }}>
              {formatFecha(pedido.created_at)}{abierto ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
            </span>
          </span>
          <span style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:'12px', marginTop:'10px' }}>
            <b style={{ minWidth:0, fontSize:'18px', lineHeight:1.2, fontWeight:850, overflowWrap:'anywhere' }}>{pedido.negocio_nombre ?? 'Negocio'}</b>
            <b className="ce-price" style={{ fontSize:'20px', lineHeight:1.1, fontWeight:850 }}>{pesos(pedido.total_pagar)}</b>
          </span>
          <span style={{ display:'block', marginTop:'4px', fontSize:'15px', lineHeight:1.35, color:'var(--text-secondary)', overflowWrap:'anywhere' }}>
            {[pedido.cliente_email?.split('@')[0], activo ? (pedido.repartidor_id ? 'Lleva ' + (asignado?.nombre ?? 'un repartidor') : 'Sin repartidor') : ''].filter(Boolean).join(' · ')}
          </span>
        </button>

        {abierto && (
          <div style={{ padding:'16px', borderTop:'1px solid var(--border-subtle)', display:'flex', flexDirection:'column', gap:'16px' }}>
            {pedido.direccion && (
              <div style={{ display:'flex', gap:'10px' }}>
                <MapPin size={21} aria-hidden="true" style={{ flexShrink:0, color:'var(--tinta-roja)' }} />
                <p style={{ margin:0, fontSize:'16px', lineHeight:1.4, fontWeight:700, overflowWrap:'anywhere' }}>{pedido.direccion}</p>
              </div>
            )}
            <ContactoPedido contacto={contactos[pedido.id]} />
            {notaDetalle(pedido) && (
              <div>
                <p style={etiqueta}>Detalle</p>
                <p style={{ fontSize:'16px', margin:0, lineHeight:1.45, whiteSpace:'pre-wrap', overflowWrap:'anywhere' }}>{notaDetalle(pedido)}</p>
              </div>
            )}
            {productosDe(pedido).length > 0 && (
              <div>
                <p style={etiqueta}>Productos del pedido</p>
                <ListaProductos pedido={pedido} />
              </div>
            )}
            {(pago || pedido.canal) && (
              <p style={{ display:'flex', alignItems:'center', gap:'9px', margin:0, fontSize:'16px', fontWeight:650 }}>
                <Icono e={pedido.pago_estado === 'aprobado' ? '✓' : pedido.forma_pago === 'efectivo' ? '💵' : '💳'} size={21} />
                <span>{pago ? pago.charAt(0).toUpperCase() + pago.slice(1) : 'Sin forma de pago'}{pedido.canal ? ' · ' + (pedido.canal === 'webapp' ? 'App' : 'WhatsApp') : ''}</span>
              </p>
            )}

            {textoVolante(pedido.volante) && (
              <p style={{ margin:0, fontSize:'16px', fontWeight:650 }}>Publicidad: {textoVolante(pedido.volante).toLowerCase()}</p>
            )}

            {/* Asignar repartidor */}
            <div>
              <p style={etiqueta}>{pedido.repartidor_id ? 'Cambiar repartidor' : 'Asignar repartidor'}</p>
              {repartidores.length === 0 ? (
                <p style={{ fontSize:'15px', color:'var(--text-secondary)', margin:0 }}>Todavía no hay repartidores registrados.</p>
              ) : (
                <div style={{ display:'flex', gap:'10px', alignItems:'stretch' }}>
                  <select aria-label="Repartidor" value={selRep[pedido.id] ?? ''}
                    onChange={function(e) {
                      const v = e.target.value;
                      setSelRep(function(prev) { return { ...prev, [pedido.id]: v }; });
                    }}
                    style={{ flex:1, minWidth:0, minHeight:'52px', padding:'0 12px', borderRadius:'16px', border:'2px solid var(--border-medium)', background:'var(--bg-base)', color:'var(--text-primary)', fontSize:'16px', fontWeight:650, cursor:'pointer' }}>
                    <option value=''>Elige quién lo lleva</option>
                    {repartidores.map(function(r) {
                      return <option key={r.id} value={r.id}>{r.nombre ?? r.id.slice(0, 8)}</option>;
                    })}
                  </select>
                  <button type="button" className="ce-press" onClick={function() { asignarRepartidor(pedido.id); }}
                    disabled={!selRep[pedido.id] || asignando === pedido.id}
                    style={{ ...botonPrincipal, width:'auto', minWidth:'104px', minHeight:'52px', borderRadius:'16px', fontSize:'16px', ...(selRep[pedido.id] ? {} : { background:'var(--border-subtle)', color:'var(--text-muted)', cursor:'not-allowed' }) }}>
                    {asignando === pedido.id ? <span className="spinner" /> : 'Asignar'}
                  </button>
                </div>
              )}
            </div>

            {/* Cambiar estado */}
            <div>
              <p style={etiqueta}>Cambiar estado</p>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:'8px' }}>
                {ESTATUS.map(function(s){
                  const c = colorEstado(s);
                  const esActual = pedido.estatus === s;
                  return (
                    <button key={s} type="button" className="ce-press" aria-pressed={esActual} onClick={function(){ cambiarEstatus(pedido.id, s); }}
                      style={{ ...botonSecundario, minHeight:'48px', fontSize:'15px', ...(esActual ? { background:c.fondo, color:c.tinta, border:'2px solid ' + c.fondo, fontWeight:850 } : {}) }}>
                      {esActual && <Check size={18} strokeWidth={3} aria-hidden="true" />}{c.texto}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat cliente–repartidor con acceso de supervisión para admin */}
            {pedido.repartidor_id ? (
              <button type="button" className="ce-press" onClick={function () { setChatPedido(pedido); }} style={botonSecundario}>
                <MessageCircle size={20} aria-hidden="true" /> Supervisar conversación
              </button>
            ) : (
              <p style={{ fontSize:'15px', lineHeight:1.4, color:'var(--text-secondary)', margin:0 }}>El chat del pedido se abre cuando tenga repartidor.</p>
            )}
          </div>
        )}
        {activo && (
          <div style={{ padding:'0 16px 16px', display:'flex', flexWrap:'wrap', gap:'10px' }}>
            {!pedido.repartidor_id && !abierto && (
              <button type="button" className="ce-press" onClick={function(){ setPedAbi(pedido.id); }}
                style={{ ...botonPrincipal, flex:'1 1 auto', width:'auto', minHeight:'50px', borderRadius:'16px', fontSize:'16px', lineHeight:1.15 }}>
                <Icono e="🛵" size={21} /> Asignar repartidor
              </button>
            )}
            <button type="button" className="ce-press"
              aria-label={'Marcar pedido de ' + (pedido.negocio_nombre ?? 'negocio') + ' como entregado'}
              onClick={function(){ confirmarEntregaAdmin(pedido.id, pedido.negocio_nombre); }}
              style={{ ...(pedido.repartidor_id ? botonPrincipal : botonSecundario), flex:pedido.repartidor_id || abierto ? 1 : '1 0 auto', width:'auto', minHeight:'50px', borderRadius:'16px', fontSize:'16px' }}>
              <Check size={20} strokeWidth={2.6} aria-hidden="true" /> {pedido.repartidor_id || abierto ? 'Marcar entregado' : 'Entregado'}
            </button>
          </div>
        )}
      </article>
    );
  }

  return (
    <>
    <div className="ce-columna" style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', fontFamily:'var(--ce-texto)', maxWidth:'1100px', margin:'0 auto' }}>
      <EncabezadoPanel
        etiqueta="Administración"
        titulo="Panel de control"
        onVolver={props.onVolver}
        onActualizar={function(){ fetchMetricas(); fetchPedidos(); fetchMerchants(); fetchSolicitudes(); solNegocio.recargar(); }}
        acciones={
          <>
            <button type="button" className="ce-press" onClick={function () { setYarvisAbierto(true); }} aria-label="Abrir asistente YARVIS"
              style={{ minHeight:'46px', padding:'0 12px', borderRadius:'15px', background:'#F6C62F', color:'#14231B', display:'flex', alignItems:'center', gap:'6px', cursor:'pointer', fontSize:'14px', fontWeight:850 }}>
              <Bot size={19} aria-hidden="true" /><span>YARVIS</span>
            </button>
            <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
          </>
        }
      >
        <PestanasPanel deslizable activa={tab} onElegir={setTab}
          opciones={PESTANAS.map(function(o){ return { ...o, cuenta: o.id === 'pedidos' ? pendientes : o.id === 'clientes' ? solicitudesPendientes.length : o.id === 'negocios' ? solNegocio.pendientes.length : 0 }; })} />
      </EncabezadoPanel>

      <div style={{ padding:'18px 16px calc(40px + env(safe-area-inset-bottom, 0px))' }}>

        {error && (
          <div role="alert" style={{ padding:'14px 16px', borderRadius:'16px', background:'var(--color-red-dim)', marginBottom:'16px' }}>
            <p style={{ fontSize:'15px', fontWeight:650, margin:0, overflowWrap:'anywhere' }}>{error}</p>
          </div>
        )}

        {falloComision && (
          <div role="alert" style={{ padding:'14px 16px', borderRadius:'16px', background:'var(--color-red-dim)', marginBottom:'16px' }}>
            <p style={{ fontSize:'15px', fontWeight:650, margin:0 }}>No pude leer qué negocios pagan comisión. Toca el botón de actualizar, arriba.</p>
          </div>
        )}

        {tab === 'resumen' && (
          <>
            {/* Primero, lo que espera respuesta */}
            <section style={{ marginBottom:'26px' }}>
              <TituloPanel>Necesita atención</TituloPanel>
              {loadingM && !metricas && <div className="skeleton" style={{ height:'72px', borderRadius:'20px' }} />}
              {metricas && pendientes > 0 && (
                <Pendiente icono="📦" cuenta={pendientes} texto={pendientes === 1 ? 'Pedido pendiente' : 'Pedidos pendientes'} nota="Asigna repartidor o revisa su estado."
                  onIr={function(){ setFiltro('pendiente'); setTab('pedidos'); }} />
              )}
              {solicitudesPendientes.length > 0 && (
                <Pendiente icono="👤" cuenta={solicitudesPendientes.length} texto={solicitudesPendientes.length === 1 ? 'Solicitud de cuenta' : 'Solicitudes de cuenta'} nota="Alguien quiere publicar como agente."
                  onIr={function(){ setTab('clientes'); }} />
              )}
              {solNegocio.pendientes.length > 0 && (
                <Pendiente icono="🏪" cuenta={solNegocio.pendientes.length} texto={solNegocio.pendientes.length === 1 ? 'Negocio quiere entrar' : 'Negocios quieren entrar'} nota="Revisa sus datos y decide si se sube a la app."
                  onIr={function(){ setTab('negocios'); }} />
              )}
              {metricas && pendientes === 0 && solicitudesPendientes.length === 0 && solNegocio.pendientes.length === 0 && <TodoAlDia texto="Todo al día. No hay nada esperando." />}
            </section>
            <TituloPanel>Cómo va el negocio</TituloPanel>
            <AdminResumen totalClientes={metricas?.totalClientes ?? 0} negociosAbiertos={abiertos} totalNegocios={merchants.length} comision={metricas?.comisionTotal ?? null} />
            <button type="button" className="ce-press" onClick={function(){ setTab('whatsapp'); }} style={{ ...tarjetaPanel, width:'100%', display:'flex', alignItems:'center', gap:'14px', marginTop:'16px', padding:'16px', color:'var(--text-primary)', cursor:'pointer', textAlign:'left' }}>
              <span style={{ width:'46px', height:'46px', flexShrink:0, display:'grid', placeItems:'center', borderRadius:'14px', color:'#ffffff', background:'#14784A' }}><MessageCircle size={22} /></span>
              <span style={{ flex:1, minWidth:0 }}><strong style={{ display:'block', fontSize:'17px', marginBottom:'2px' }}>Abrir WhatsApp</strong><span style={{ fontSize:'15px', lineHeight:1.35, color:'var(--text-secondary)' }}>Conversaciones de negocios y repartidores</span></span>
              <ChevronRight size={22} aria-hidden="true" style={{ flexShrink:0 }} />
            </button>
          </>
        )}
        {tab === 'whatsapp' && <WhatsAppCrm isAdmin={true} />}
        {tab === 'catalogo' && <AdminMandaditos merchants={merchants} onCambio={fetchMerchants} cobro={{ sin: sinComision, cambiar: cambiarCobro }} />}
        {tab === 'otros' && <AdminTablas />}

        {/* ── TAB PEDIDOS ── */}
        {tab === 'pedidos' && (
          <div>
            {/* Filtros de estado */}
            <div role="group" aria-label="Filtrar pedidos" style={{ display:'flex', gap:'8px', margin:'0 -16px 18px', padding:'0 16px', overflowX:'auto' }}>
              {['todos'].concat(ESTATUS).map(function(e){
                const activo = filtroEstatus === e;
                const c = e === 'todos' ? { texto:'Todos', fondo:'var(--text-primary)', tinta:'var(--bg-base)' } : colorEstado(e);
                return (
                  <button key={e} type="button" className="ce-press" aria-pressed={activo} onClick={function(){ setFiltro(e); }}
                    style={{ flexShrink:0, minHeight:'46px', padding:'0 17px', borderRadius:'999px', border:'2px solid ' + (activo ? c.fondo : 'var(--border-medium)'), background:activo ? c.fondo : 'var(--bg-card)', color:activo ? c.tinta : 'var(--text-primary)', fontSize:'15px', fontWeight:activo ? 850 : 650, cursor:'pointer', whiteSpace:'nowrap' }}>
                    {c.texto}
                  </button>
                );
              })}
            </div>

            {loadingP && [1,2,3].map(function(i){ return <div key={i} className="skeleton" style={{ height:'150px', borderRadius:'20px', marginBottom:'12px' }} />; })}

            {!loadingP && (filtroEstatus === 'todos' || filtroEstatus === 'pendiente' || filtroEstatus === 'en_camino') && (
              <section style={{ marginBottom:'26px' }}>
                <TituloPanel>Por atender{porAtender.length > 0 ? ' (' + porAtender.length + ')' : ''}</TituloPanel>
                {porAtender.length === 0 && <TodoAlDia texto="Nada por atender aquí." />}
                {porAtender.map(TarjetaPedido)}
              </section>
            )}
            {!loadingP && (anteriores.length > 0 || filtroEstatus === 'entregado' || filtroEstatus === 'cancelado') && (
              <section style={{ marginBottom:'26px' }}>
                <TituloPanel>Anteriores</TituloPanel>
                {anteriores.length === 0 && <p style={{ fontSize:'16px', color:'var(--text-secondary)', margin:0 }}>No hay pedidos con este estado.</p>}
                {anteriores.map(TarjetaPedido)}
              </section>
            )}

            {/* Números del día, al final */}
            {!loadingM && metricas && (
              <section>
                <TituloPanel>En números</TituloPanel>
                <div style={cuadricula}>
                  <MetricaCard emoji="📦" titulo="Pedidos hoy"  valor={metricas.pedidosHoy} sub={'Total: ' + metricas.totalPedidos} />
                  <MetricaCard emoji="💰" titulo="Ingresos hoy" valor={pesos(metricas.ingresoHoy)} sub={'Total: ' + pesos(metricas.ingresoTotal)} />
                </div>
              </section>
            )}
          </div>
        )}

        {/* ── TAB NEGOCIOS ── */}
        {tab === 'negocios' && (
          <div>
            <AdminSolicitudes solicitudes={solNegocio.lista} merchants={merchants} onCambio={function(){ solNegocio.recargar(); fetchMerchants(); }}
              onCrearFicha={function(s, datos){ setFichaNueva({ solicitud: s.id, datos }); }} />
            {syncMsg && <div role="status" style={{ marginBottom:'14px' }}><TodoAlDia texto={syncMsg} /></div>}
            <div style={{ ...cuadricula, marginBottom:'16px' }}>
              <MetricaCard emoji="🏪" titulo="Total negocios" valor={merchants.length} />
              <MetricaCard emoji="⏱" titulo="Abiertos ahora" valor={abiertos} />
              <MetricaCard emoji="🐒" titulo="Sin comisión" valor={sinComision ? sinComision.size : '…'} sub="Con Mandaditos" />
            </div>
            <p style={{ fontSize:'15px', lineHeight:1.45, color:'var(--text-secondary)', margin:'0 0 16px' }}>
              Edita los datos de cada negocio y el nombre, precio, fotos y disponibilidad de sus productos.
            </p>
            <AdminNegocios
              merchants={conCatalogo}
              onCambio={function(){ fetchMerchants(); fetchMetricas(); }}
              abiertoAhora={estaAbiertoAhora}
              onToggle={toggleMerchant}
              cobro={{ sin: sinComision, cambiar: cambiarCobro }}
              nuevo={fichaNueva?.datos}
              onNuevoListo={async function(id){
                const de = fichaNueva; setFichaNueva(null);
                if (!id || !de) return;
                await supabase.rpc('resolver_solicitud_negocio', { p_id: de.solicitud, p_decision: 'aprobada', p_merchant: id });
                solNegocio.recargar();
              }}
            />
            <TituloPanel style={{ margin:'30px 0 12px' }}>Productos</TituloPanel>
            <AdminCatalogo merchants={conCatalogo} />
          </div>
        )}

        {/* ── TAB GESTIÓN ── */}
        {tab === 'clientes' && (
          <div>
            {/* Primero, las solicitudes que esperan respuesta */}
            <section style={{ marginBottom:'26px' }}>
              <TituloPanel>Solicitudes{solicitudesPendientes.length > 0 ? ' (' + solicitudesPendientes.length + ')' : ''}</TituloPanel>
              {solicitudesPendientes.length === 0 && <TodoAlDia texto="Sin solicitudes pendientes." />}
              {solicitudesPendientes.map(function(sol){
                const ocupado = resolviendoSol === sol.id;
                return (
                  <div key={sol.id} style={{ ...tarjetaPanel, padding:'16px', marginBottom:'12px' }}>
                    <p style={{ fontSize:'17px', fontWeight:800, margin:'0 0 4px', overflowWrap:'anywhere' }}>{sol.email}</p>
                    <p style={{ display:'flex', alignItems:'center', gap:'8px', fontSize:'15px', color:'var(--text-secondary)', margin:'0 0 14px' }}>
                      <Icono e={sol.rol_pedido === 'agente_inmuebles' ? '🏠' : '🚗'} size={20} />
                      {sol.rol_pedido === 'agente_inmuebles' ? 'Agente de inmuebles' : 'Agente de autos'} · {new Date(sol.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'short' })}
                    </p>
                    <div style={{ display:'flex', gap:'10px' }}>
                      <button type="button" className="ce-press" onClick={function(){ resolverSolicitud(sol.id, 'rechazado'); }} disabled={ocupado} style={{ ...botonSecundario, flex:1 }}>
                        <X size={20} aria-hidden="true" /> Rechazar
                      </button>
                      <button type="button" className="ce-press" onClick={function(){ resolverSolicitud(sol.id, 'aprobado'); }} disabled={ocupado} style={{ ...botonPrincipal, flex:1, width:'auto', minHeight:'52px', borderRadius:'16px', fontSize:'16px' }}>
                        {ocupado ? <span className="spinner" /> : <><Check size={20} aria-hidden="true" /> Aprobar</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {loadingM && <div className="skeleton" style={{ height:'170px', borderRadius:'20px' }} />}
            {!loadingM && metricas && (
              <div>
                <TituloPanel>Ingresos</TituloPanel>
                <div style={{ padding:'20px', borderRadius:'22px', background:'#F6C62F', color:'#14231B', marginBottom:'12px' }}>
                  <p style={{ fontSize:'15px', fontWeight:750, margin:'0 0 4px' }}>Ingresos totales</p>
                  <p className="ce-price" style={{ fontSize:'36px', lineHeight:1.1, fontWeight:850, margin:'0 0 6px' }}>{pesos(metricas.ingresoTotal)}</p>
                  <p style={{ fontSize:'16px', fontWeight:650, margin:'0 0 12px' }}>Hoy: {pesos(metricas.ingresoHoy)}</p>
                  {metricas.comisionTotal !== null && <p style={{ fontSize:'15px', lineHeight:1.5, margin:0 }}>Comisión de Changuito: <b>{pesos(metricas.comisionTotal)}</b><br />Para los negocios: <b>{pesos(metricas.ingresosNetos)}</b></p>}
                </div>
                <div style={{ ...cuadricula, marginBottom:'26px' }}>
                  <MetricaCard emoji="📦" titulo="Pedidos"    valor={metricas.totalPedidos}      sub={'Hoy: ' + metricas.pedidosHoy} />
                  <MetricaCard emoji="⏱" titulo="Pendientes" valor={metricas.pedidosPendientes} sub="Por atender" />
                  <MetricaCard emoji="🏪" titulo="Negocios"   valor={metricas.totalMerchants}    sub={metricas.merchantsAbiertos + ' abiertos'} />
                  <MetricaCard emoji="👤" titulo="Clientes"   valor={metricas.totalClientes}     sub="Registrados" />
                </div>

                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap:'14px', marginBottom:'20px' }}>
                  <div style={{ ...tarjetaPanel, padding:'16px 16px 4px' }}>
                    <h3 style={{ fontSize:'17px', fontWeight:850, margin:'0 0 14px' }}>Pedidos por estado</h3>
                    {ESTATUS.map(function(s){
                      const c = colorEstado(s);
                      const count = pedidos.filter(function(p){ return p.estatus === s; }).length;
                      return <Renglon key={s} nombre={c.texto} cuenta={count} color={BARRA_ESTADO[s]} pct={metricas.totalPedidos > 0 ? Math.round(count / metricas.totalPedidos * 100) : 0} />;
                    })}
                  </div>
                  <div style={{ ...tarjetaPanel, padding:'16px 16px 4px' }}>
                    <h3 style={{ fontSize:'17px', fontWeight:850, margin:'0 0 14px' }}>Formas de pago</h3>
                    {[
                      { label:'Efectivo (cobra el repartidor)', key:'efectivo', color:'var(--color-green)' },
                      { label:'Transferencia u otra',           key:'transferencia', color:'var(--color-blue)' },
                    ].map(function(tp) {
                      const count = pedidos.filter(function(p){
                        return tp.key === 'efectivo' ? p.forma_pago === 'efectivo' : (p.forma_pago !== null && p.forma_pago !== 'efectivo');
                      }).length;
                      return <Renglon key={tp.key} nombre={tp.label} cuenta={count} color={tp.color} pct={pedidos.length > 0 ? Math.round(count / pedidos.length * 100) : 0} />;
                    })}
                  </div>
                </div>

                <p style={{ fontSize:'15px', lineHeight:1.5, color:'var(--text-secondary)', margin:0, overflowWrap:'anywhere' }}>Cuenta de administración: <b style={{ color:'var(--text-primary)' }}>{props.session.user.email}</b></p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
    {yarvisAbierto && (
      <YarvisPanel
        theme={props.theme}
        onClose={function () { setYarvisAbierto(false); }}
        onSendMessage={enviarMensajeYarvis}
        onConfirmAction={confirmarAccionYarvis}
        onRefresh={actualizarPanelDesdeYarvis}
      />
    )}
    </>
  );
}
