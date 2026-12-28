/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft, ShoppingBag, Users, Store, TrendingUp, Clock,
  CheckCircle, XCircle, RefreshCw, WifiOff, Phone, MessageCircle, Bot,
  ChevronDown, ChevronUp, LogOut, Star, Package
} from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import { sumarComisiones } from './comisiones.js';
import type { AppSession, Theme } from './App';
import AdminResumen from './admin/AdminResumen';
import AdminCatalogo from './admin/AdminCatalogo';
import AdminNegocios from './admin/AdminNegocios';
import AdminTablas from './admin/AdminTablas';
import AdminMandaditos from './admin/AdminMandaditos';
import PedidoChat from './components/PedidoChat';
import WhatsAppCrm from './components/WhatsAppCrm';
import { avisarEstatusWhatsApp } from './whatsappCrmApi';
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
}

interface Metricas {
  totalPedidos:      number;
  pedidosHoy:        number;
  ingresoTotal:      number;
  ingresoHoy:        number;
  comisionTotal:     number;
  ingresosNetos:     number;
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
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
}

const ADMIN_EMAIL = 'uliseseven.7@gmail.com';

const ESTATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pendiente:   { label: 'En proceso',  color: '#facc15', bg: 'rgba(250,204,21,0.15)'  },
  en_camino:   { label: 'En camino',   color: '#3b82f6', bg: 'rgba(59,130,246,0.15)'  },
  entregado:   { label: 'Entregado',   color: '#22c55e', bg: 'rgba(34,197,94,0.15)'   },
  cancelado:   { label: 'Cancelado',   color: '#ef4444', bg: 'rgba(239,68,68,0.15)'   },
};

// ─── Tarjeta de métrica ───────────────────────────────────────────────────────
function MetricaCard(props: { emoji: string; titulo: string; valor: string | number; sub?: string; color?: string }) {
  return (
    <div style={{ flex:1, minWidth:'140px', padding:'16px', borderRadius:'18px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', boxShadow:'var(--shadow-card)' }}>
      <p style={{ fontSize:'22px', margin:'0 0 8px 0' }}>{props.emoji}</p>
      <p style={{ fontSize:'11px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', margin:'0 0 4px 0' }}>{props.titulo}</p>
      <p style={{ fontSize:'24px', fontWeight:900, color: props.color ?? 'var(--tinta-amarilla)', margin:'0 0 2px 0', lineHeight:1 }}>{props.valor}</p>
      {props.sub && <p style={{ fontSize:'11px', color:'var(--text-muted)', margin:0 }}>{props.sub}</p>}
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
  const [asignando, setAsignando]         = useState<string | null>(null);
  const [solicitudes, setSolicitudes]     = useState<any[]>([]);
  const [resolviendoSol, setResolviendoSol] = useState<string | null>(null);
  const [syncMsg, setSyncMsg]             = useState('');
  const [yarvisAbierto, setYarvisAbierto] = useState(false);
  const yarvisUploads = useRef(new Map<string, string>());
  const isDark = props.theme === 'dark';

  // Verificar que sea admin
  if (props.session.user.email !== ADMIN_EMAIL) {
    return (
      <div style={{ minHeight:'100vh', background:'var(--bg-base)', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px' }}>
        <div style={{ textAlign:'center' }}>
          <p style={{ fontSize:'48px', marginBottom:'16px' }}>🔒</p>
          <p style={{ fontSize:'16px', fontWeight:800, color:'var(--text-primary)', marginBottom:'8px' }}>Acceso restringido</p>
          <p style={{ fontSize:'13px', color:'var(--text-muted)', marginBottom:'20px' }}>Solo el administrador puede ver esto.</p>
          <button onClick={props.onVolver} style={{ padding:'12px 24px', borderRadius:'14px', background:'var(--color-yellow)', color:'#020617', fontWeight:800, fontSize:'13px', border:'none', cursor:'pointer' }}>
            Volver
          </button>
        </div>
      </div>
    );
  }

  const fetchMetricas = useCallback(async function() {
    setLoadingM(true);
    try {
      const hoy = new Date(); hoy.setHours(0,0,0,0);
      const hoyISO = hoy.toISOString();

      const [rTodos, rHoy, rMerch, rClientes] = await Promise.all([
        supabase.from('pedidos').select('id, total_pagar, subtotal, costo_envio, ganancia_admin, negocio_id, estatus, created_at'),
        supabase.from('pedidos').select('id, total_pagar').gte('created_at', hoyISO),
        supabase.from('merchants').select('id, is_open, commission'),
        supabase.from('perfiles').select('id'),
      ]);

      const todos    = rTodos.data ?? [];
      const hoyData  = rHoy.data ?? [];
      const merch    = rMerch.data ?? [];

      const ingresoTotal = todos.reduce(function(a: number, p: any){ return a + (p.total_pagar ?? 0); }, 0);
      const ingresoHoy   = hoyData.reduce(function(a: number, p: any){ return a + (p.total_pagar ?? 0); }, 0);
      // Comisión real: la tasa de cada negocio sobre lo vendido, sin el envío.
      const tasas: Record<string, unknown> = {};
      merch.forEach(function(m: any){ tasas[m.id] = m.commission; });
      const cobrables = todos.filter(function(p: any){ return p.estatus !== 'cancelado'; });
      const reparto = sumarComisiones(cobrables, tasas);
      setMetricas({
        totalPedidos:      todos.length,
        pedidosHoy:        hoyData.length,
        ingresoTotal,
        ingresoHoy,
        comisionTotal:     reparto.comision,
        ingresosNetos:     reparto.negocio,
        totalMerchants:    merch.length,
        merchantsAbiertos: merch.filter(function(m: any){ return m.is_open; }).length,
        totalClientes:     (rClientes.data ?? []).length,
        pedidosPendientes: todos.filter(function(p: any){ return p.estatus === 'pendiente'; }).length,
      });
    } catch(e: any) { setError(e.message); }
    finally { setLoadingM(false); }
  }, []);

  const fetchPedidos = useCallback(async function() {
    setLoadingP(true);
    try {
      let q = supabase.from('pedidos').select('*').order('created_at', { ascending:false }).limit(100);
      if (filtroEstatus !== 'todos') q = q.eq('estatus', filtroEstatus);
      const { data, error: err } = await q;
      if (err) throw err;
      setPedidos(data ?? []);
    } catch(e: any) { setError(e.message); }
    finally { setLoadingP(false); }
  }, [filtroEstatus]);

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
    setSyncMsg('⟳ Horarios sincronizados (' + desfasados.length + ' negocios)');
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

    if (pedidos.find(function(p){ return p.id === pedidoId; })?.canal === 'whatsapp') avisarEstatusWhatsApp(pedidoId);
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
      if (pedidos.find(function(p){ return p.id === pedidoId; })?.canal === 'whatsapp') avisarEstatusWhatsApp(pedidoId);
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
    return d.toLocaleDateString('es-MX', { day:'2-digit', month:'short' }) + ' ' + d.toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
  }

  const tabStyle = function(t: string): React.CSSProperties {
    const active = tab === t;
    return { flex:'1 0 auto', padding:'10px 14px', whiteSpace:'nowrap', border:'none', borderRadius:'12px', cursor:'pointer', fontSize:'12px', fontWeight:active?900:600, background:active?'var(--color-yellow)':'transparent', color:active?'#020617':'var(--text-muted)' };
  };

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

  return (
    <>
    <div style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', fontFamily:'system-ui,sans-serif', maxWidth:'1100px', margin:'0 auto' }}>

      {/* Header */}
      <div style={{ position:'sticky', top:0, zIndex:50, background:'var(--bg-nav)', backdropFilter:'blur(20px)', borderBottom:'1px solid var(--border-subtle)', padding:'14px 16px 12px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:'10px', marginBottom:'12px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
            <button onClick={props.onVolver} style={{ width:'36px', height:'36px', borderRadius:'12px', background:isDark?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.06)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
              <ArrowLeft style={{ width:'18px', height:'18px', color:'var(--text-primary)' }} />
            </button>
            <div>
              <p style={{ fontSize:'10px', color:'var(--tinta-amarilla)', fontWeight:900, textTransform:'uppercase', letterSpacing:'0.15em', margin:0 }}>⚡ GOD MODE</p>
              <h1 style={{ fontSize:'18px', fontWeight:900, color:'var(--text-primary)', margin:0 }}>Panel de Control</h1>
            </div>
          </div>
          <div style={{ display:'flex', gap:'8px', alignItems:'center' }}>
            <button type="button" onClick={function () { setYarvisAbierto(true); }} aria-label="Abrir asistente YARVIS"
              style={{ height:'36px', padding:'0 11px', borderRadius:'12px', background:'var(--color-yellow-dim)', color:'var(--tinta-amarilla)', border:'1px solid rgba(250,204,21,.24)', display:'flex', alignItems:'center', justifyContent:'center', gap:'6px', cursor:'pointer', fontSize:'11px', fontWeight:850 }}>
              <Bot style={{ width:'16px', height:'16px' }} />
              <span>YARVIS</span>
            </button>
            <button onClick={function(){ fetchMetricas(); fetchPedidos(); fetchMerchants(); fetchSolicitudes(); }} style={{ width:'36px', height:'36px', borderRadius:'12px', background:isDark?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.06)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
              <RefreshCw style={{ width:'16px', height:'16px', color:'var(--text-muted)' }} />
            </button>
            <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', overflowX:'auto', scrollbarWidth:'none', background:isDark?'rgba(0,0,0,0.4)':'rgba(0,0,0,0.05)', borderRadius:'14px', padding:'3px', gap:'3px' }}>
          <button style={tabStyle('resumen')}  onClick={function(){ setTab('resumen');  }}>📈 Resumen</button>
          <button style={tabStyle('pedidos')}  onClick={function(){ setTab('pedidos');  }}>📦 Pedidos</button>
          <button style={tabStyle('catalogo')} onClick={function(){ setTab('catalogo'); }}>🛵 Mandaditos</button>
          <button style={tabStyle('negocios')} onClick={function(){ setTab('negocios'); }}>🍽️ Restaurantes</button>
          <button style={tabStyle('otros')}    onClick={function(){ setTab('otros');    }}>🛍️ Otros</button>
          <button style={tabStyle('clientes')} onClick={function(){ setTab('clientes'); }}>👥 Gestión</button>
          <button style={tabStyle('whatsapp')} onClick={function(){ setTab('whatsapp'); }}>WhatsApp</button>
        </div>
      </div>

      <div style={{ padding:'16px', paddingBottom:'40px' }}>

        {error && (
          <div style={{ padding:'12px 14px', borderRadius:'12px', background:'var(--color-red-dim)', border:'1px solid rgba(239,68,68,0.3)', marginBottom:'16px' }}>
            <p style={{ fontSize:'12px', color:'var(--tinta-roja)', margin:0 }}>{error}</p>
          </div>
        )}

        {tab === 'resumen' && (
          <>
            <AdminResumen totalClientes={metricas?.totalClientes ?? 0} negociosAbiertos={merchants.filter(function(m){ return estaAbiertoAhora(m); }).length} totalNegocios={merchants.length} />
            <button type="button" onClick={function(){ setTab('whatsapp'); }} style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', gap:'14px', marginTop:'16px', padding:'16px', borderRadius:'16px', border:'1px solid var(--border-subtle)', background:'var(--bg-card)', color:'var(--text-primary)', boxShadow:'var(--shadow-card)', cursor:'pointer', textAlign:'left' }}>
              <span style={{ display:'flex', alignItems:'center', gap:'12px' }}>
                <span style={{ width:'38px', height:'38px', display:'grid', placeItems:'center', borderRadius:'12px', color:'var(--tinta-verde)', background:'rgba(34,197,94,.12)' }}><MessageCircle style={{ width:'18px', height:'18px' }} /></span>
                <span><strong style={{ display:'block', fontSize:'13px', marginBottom:'3px' }}>Abrir WhatsApp CRM</strong><span style={{ fontSize:'11px', color:'var(--text-muted)' }}>Conversaciones de negocios y coordinación de repartidores</span></span>
              </span>
              <ArrowLeft style={{ width:'16px', height:'16px', transform:'rotate(180deg)', color:'var(--text-muted)' }} />
            </button>
          </>
        )}
        {tab === 'whatsapp' && <WhatsAppCrm isAdmin={true} />}
        {tab === 'catalogo' && <AdminMandaditos merchants={merchants} onCambio={fetchMerchants} />}
        {tab === 'otros' && <AdminTablas />}

        {/* ── TAB PEDIDOS ── */}
        {tab === 'pedidos' && (
          <div>
            {/* Métricas rápidas */}
            {!loadingM && metricas && (
              <div style={{ display:'flex', gap:'10px', marginBottom:'16px', overflowX:'auto', paddingBottom:'4px', scrollbarWidth:'none' }}>
                <MetricaCard emoji="📦" titulo="Pedidos hoy"    valor={metricas.pedidosHoy}    sub={'Total: ' + metricas.totalPedidos} />
                <MetricaCard emoji="💰" titulo="Ingresos hoy"   valor={'$' + metricas.ingresoHoy.toFixed(0)} sub={'Total: $' + metricas.ingresoTotal.toFixed(0)} />
                <MetricaCard emoji="⏳" titulo="Pendientes"     valor={metricas.pedidosPendientes} color="var(--color-red)" />
              </div>
            )}

            {/* Filtros de estatus */}
            <div style={{ display:'flex', gap:'8px', marginBottom:'16px', overflowX:'auto', scrollbarWidth:'none' }}>
              {['todos','pendiente','en_camino','entregado','cancelado'].map(function(e){
                const activo = filtroEstatus === e;
                const cfg    = ESTATUS_CONFIG[e];
                return (
                  <button key={e} onClick={function(){ setFiltro(e); }}
                    style={{ padding:'6px 14px', borderRadius:'20px', border:activo?'none':'1px solid var(--border-subtle)', background:activo?(cfg?.bg ?? 'var(--color-yellow-dim)'):'transparent', color:activo?(cfg?.color ?? 'var(--tinta-amarilla)'):'var(--text-muted)', fontSize:'11px', fontWeight:activo?800:500, cursor:'pointer', whiteSpace:'nowrap' }}>
                    {e === 'todos' ? 'Todos' : (cfg?.label ?? e)}
                  </button>
                );
              })}
            </div>

            {/* Lista pedidos */}
            {loadingP && [1,2,3].map(function(i){
              return <div key={i} style={{ borderRadius:'16px', padding:'14px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'10px', display:'flex', gap:'10px' }}>
                <div className="skeleton" style={{ width:'40px', height:'40px', borderRadius:'10px', flexShrink:0 }} />
                <div style={{ flex:1, display:'flex', flexDirection:'column', gap:'6px', justifyContent:'center' }}>
                  <div className="skeleton" style={{ height:'12px', width:'60%' }} />
                  <div className="skeleton" style={{ height:'10px', width:'40%' }} />
                </div>
              </div>;
            })}

            {!loadingP && pedidos.length === 0 && (
              <div style={{ textAlign:'center', padding:'48px 24px' }}>
                <p style={{ fontSize:'36px', marginBottom:'12px' }}>📭</p>
                <p style={{ color:'var(--text-muted)', fontSize:'14px' }}>Sin pedidos {filtroEstatus !== 'todos' ? 'con estatus "' + filtroEstatus + '"' : ''}</p>
              </div>
            )}

            {!loadingP && pedidos.map(function(pedido){
              const cfg    = ESTATUS_CONFIG[pedido.estatus] ?? ESTATUS_CONFIG['pendiente'];
              const abierto = pedidoAbierto === pedido.id;
              return (
                <div key={pedido.id} style={{ borderRadius:'16px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'10px', overflow:'hidden', boxShadow:'var(--shadow-card)' }}>
                  {/* Cabecera */}
                  <div onClick={function(){ setPedAbi(abierto ? null : pedido.id); }}
                    style={{ padding:'14px 16px', display:'flex', alignItems:'center', gap:'12px', cursor:'pointer' }}>
                    <div style={{ width:'40px', height:'40px', borderRadius:'12px', background:cfg.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <ShoppingBag style={{ width:'18px', height:'18px', color:cfg.color }} />
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 2px 0', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                        {pedido.negocio_nombre ?? 'Negocio'}
                      </p>
                      <p style={{ fontSize:'11px', color:'var(--text-muted)', margin:0 }}>
                        {pedido.cliente_email?.split('@')[0]} · {formatFecha(pedido.created_at)}
                      </p>
                    </div>
                    <div style={{ textAlign:'right', flexShrink:0 }}>
                      <p style={{ fontSize:'14px', fontWeight:900, color:'var(--tinta-amarilla)', margin:'0 0 3px 0' }}>${(pedido.total_pagar ?? 0).toFixed(0)}</p>
                      <span style={{ fontSize:'9px', fontWeight:800, padding:'2px 8px', borderRadius:'8px', background:cfg.bg, color:cfg.color, textTransform:'uppercase' }}>{cfg.label}</span>
                    </div>
                    {pedido.estatus !== 'entregado' && pedido.estatus !== 'cancelado' && (
                      <button
                        type="button"
                        aria-label={'Marcar pedido de ' + (pedido.negocio_nombre ?? 'negocio') + ' como entregado'}
                        title="Marcar entregado como administrador"
                        onClick={function(e){ e.stopPropagation(); confirmarEntregaAdmin(pedido.id, pedido.negocio_nombre); }}
                        style={{ width:'34px', height:'34px', borderRadius:'11px', border:'1px solid rgba(34,197,94,.32)', background:'rgba(34,197,94,.13)', color:'var(--tinta-verde)', display:'grid', placeItems:'center', cursor:'pointer', flexShrink:0 }}
                      >
                        <CheckCircle style={{ width:'17px', height:'17px' }} />
                      </button>
                    )}
                    {abierto ? <ChevronUp style={{ width:'14px', height:'14px', color:'var(--text-muted)', flexShrink:0 }} /> : <ChevronDown style={{ width:'14px', height:'14px', color:'var(--text-muted)', flexShrink:0 }} />}
                  </div>

                  {/* Detalle expandido */}
                  {abierto && (
                    <div style={{ padding:'0 16px 16px', borderTop:'1px solid var(--border-subtle)' }}>
                      <div style={{ paddingTop:'12px', display:'flex', flexDirection:'column', gap:'8px' }}>
                        {pedido.detalle && (
                          <div>
                            <p style={{ fontSize:'10px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 4px 0' }}>Detalle</p>
                            <p style={{ fontSize:'12px', color:'var(--text-secondary)', margin:0, lineHeight:1.5 }}>{pedido.detalle}</p>
                          </div>
                        )}
                        {Array.isArray(pedido.items_detalle) && pedido.items_detalle.length > 0 && (
                          <div>
                            <p style={{ fontSize:'10px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 4px 0' }}>Productos del pedido</p>
                            <div style={{ display:'flex', flexDirection:'column', gap:'3px' }}>
                              {pedido.items_detalle.map(function(item, index){
                                return (
                                  <p key={index} style={{ fontSize:'12px', color:'var(--text-secondary)', margin:0 }}>
                                    {Math.max(1, Number(item.cantidad) || 1)} × {item.nombre ?? 'Producto'}
                                    {typeof item.importe === 'number' ? ' · $' + item.importe.toFixed(2) : ''}
                                  </p>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {pedido.direccion && (
                          <div>
                            <p style={{ fontSize:'10px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 4px 0' }}>📍 Dirección</p>
                            <p style={{ fontSize:'12px', color:'var(--text-secondary)', margin:0 }}>{pedido.direccion}</p>
                          </div>
                        )}
                        <div style={{ display:'flex', gap:'6px', flexWrap:'wrap' }}>
                          {pedido.forma_pago && (
                            <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', background:'var(--color-blue-dim)', color:'var(--tinta-azul)', fontWeight:700 }}>
                              💳 {pedido.forma_pago}
                            </span>
                          )}
                          {pedido.canal && (
                            <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', background:'var(--border-subtle)', color:'var(--text-muted)', fontWeight:600 }}>
                              {pedido.canal === 'webapp' ? '📱 App' : '💬 WhatsApp'}
                            </span>
                          )}
                          {pedido.pago_estado === 'aprobado' ? (
                            <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', background:'var(--color-green-dim)', color:'var(--tinta-verde)', fontWeight:700 }}>
                              ✓ Pago recibido · {pedido.pago_proveedor ?? 'en línea'}
                            </span>
                          ) : pedido.forma_pago === 'efectivo' ? (
                            <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', background:'rgba(34,197,94,0.12)', color:'var(--tinta-verde)', fontWeight:700 }}>
                              💵 Cobrar al entregar
                            </span>
                          ) : pedido.forma_pago ? (
                            <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'8px', background:'var(--color-yellow-dim)', color:'var(--tinta-amarilla)', fontWeight:700 }}>
                              🔄 Pendiente transferencia
                            </span>
                          ) : null}
                        </div>
                        {/* Botones de estatus */}
                        <div>
                          <p style={{ fontSize:'10px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 8px 0' }}>Cambiar estatus</p>
                          <div style={{ display:'flex', gap:'6px', flexWrap:'wrap' }}>
                            {['pendiente','en_camino','entregado','cancelado'].map(function(s){
                              const c = ESTATUS_CONFIG[s];
                              const activo = pedido.estatus === s;
                              return (
                                <button key={s} onClick={function(){ cambiarEstatus(pedido.id, s); }}
                                  style={{ padding:'6px 12px', borderRadius:'10px', border:activo?'none':'1px solid var(--border-subtle)', background:activo?c.bg:'transparent', color:activo?c.color:'var(--text-muted)', fontSize:'11px', fontWeight:activo?800:600, cursor:'pointer' }}>
                                  {activo ? '✓ ' + c.label : s === 'entregado' ? 'Marcar como entregado' : c.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {/* Asignar repartidor */}
                        <div style={{ paddingTop:'4px' }}>
                          <p style={{ fontSize:'10px', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', margin:'0 0 8px 0' }}>
                            🛵 Asignar repartidor
                          </p>
                          {pedido.repartidor_id && (
                            <p style={{ fontSize:'11px', color:'var(--tinta-verde)', fontWeight:700, margin:'0 0 8px 0' }}>
                              ✓ Ya asignado · ID {pedido.repartidor_id.slice(0, 8)}…
                            </p>
                          )}
                          {repartidores.length === 0 ? (
                            <p style={{ fontSize:'11px', color:'var(--text-muted)', margin:0 }}>
                              No hay repartidores registrados (rol=repartidor en perfiles)
                            </p>
                          ) : (
                            <div style={{ display:'flex', gap:'8px', alignItems:'center' }}>
                              <select
                                value={selRep[pedido.id] ?? ''}
                                onChange={function(e) {
                                  const v = e.target.value;
                                  setSelRep(function(prev) { return { ...prev, [pedido.id]: v }; });
                                }}
                                style={{
                                  flex:1, padding:'9px 12px', borderRadius:'12px',
                                  border:'1px solid var(--border-medium)',
                                  background:'var(--bg-base)', color:'var(--text-primary)',
                                  fontSize:'12px', fontWeight:600, cursor:'pointer',
                                }}
                              >
                                <option value=''>— Seleccionar —</option>
                                {repartidores.map(function(r) {
                                  return (
                                    <option key={r.id} value={r.id}>
                                      {r.nombre ?? r.id.slice(0, 8)}
                                    </option>
                                  );
                                })}
                              </select>
                              <button
                                onClick={function() { asignarRepartidor(pedido.id); }}
                                disabled={!selRep[pedido.id] || asignando === pedido.id}
                                style={{
                                  padding:'9px 16px', borderRadius:'12px', border:'none', cursor: !selRep[pedido.id] || asignando === pedido.id ? 'not-allowed' : 'pointer',
                                  background: !selRep[pedido.id] ? 'var(--border-subtle)' : 'var(--color-yellow)',
                                  color: !selRep[pedido.id] ? 'var(--text-muted)' : '#020617',
                                  fontSize:'12px', fontWeight:900, whiteSpace:'nowrap',
                                  display:'flex', alignItems:'center', gap:'5px',
                                }}
                              >
                                {asignando === pedido.id
                                  ? <span className="spinner" style={{ width:'12px', height:'12px', borderWidth:'2px' }} />
                                  : '🛵 Asignar'}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Chat cliente–repartidor con acceso de supervisión para admin */}
                        <div style={{ padding:'10px 12px', borderRadius:'12px', background:'var(--border-subtle)' }}>
                          <p style={{ fontSize:'11px', fontWeight:700, color:'var(--text-muted)', margin:'0 0 2px 0' }}>
                            💬 Chat del pedido
                          </p>
                          <p style={{ fontSize:'11px', color:'var(--text-muted)', margin:0 }}>
                            Cliente y repartidor pueden enviarse mensajes y fotos.
                          </p>
                          {pedido.repartidor_id && (
                            <button type="button" onClick={function () { setChatPedido(pedido); }}
                              style={{ marginTop:'8px', padding:'7px 11px', border:'none', borderRadius:'9px', background:'var(--color-yellow)', color:'#020617', fontSize:'11px', fontWeight:800, cursor:'pointer' }}>
                              Supervisar conversación
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── TAB NEGOCIOS ── */}
        {tab === 'negocios' && (
          <div>
            {syncMsg && (
              <div style={{ padding:'8px 12px', borderRadius:'10px', background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.3)', marginBottom:'12px' }}>
                <p style={{ fontSize:'12px', fontWeight:700, color:'var(--tinta-verde)', margin:0 }}>{syncMsg}</p>
              </div>
            )}
            <div style={{ display:'flex', gap:'10px', marginBottom:'16px' }}>
              <MetricaCard emoji="🏪" titulo="Total negocios"  valor={merchants.length} />
              <MetricaCard emoji="✅" titulo="Abiertos ahora"  valor={merchants.filter(function(m){ return estaAbiertoAhora(m); }).length} color="var(--color-green)" />
            </div>
            <p style={{ fontSize:'12px', color:'var(--text-muted)', margin:'0 0 12px' }}>
              Negocios con catálogo de productos. Desde aquí puedes editar sus datos y administrar nombre, precio, fotos y disponibilidad de cada producto.
            </p>
            <AdminNegocios
              merchants={merchants.filter(function(m){ return String(m.category ?? '').toLowerCase().trim() !== 'mandaditos'; })}
              onCambio={function(){ fetchMerchants(); fetchMetricas(); }}
              abiertoAhora={estaAbiertoAhora}
              onToggle={toggleMerchant}
            />
            <div style={{ marginTop:'22px' }}>
              <AdminCatalogo merchants={merchants.filter(function(m){ return String(m.category ?? '').toLowerCase().trim() !== 'mandaditos'; })} />
            </div>
          </div>
        )}

        {/* ── TAB MÉTRICAS ── */}
        {tab === 'clientes' && (
          <div>
            {loadingM && <div style={{ textAlign:'center', padding:'48px' }}><span className="spinner" style={{ borderTopColor:'var(--color-yellow)', borderColor:'var(--border-subtle)', width:'28px', height:'28px' }} /></div>}
            {!loadingM && metricas && (
              <div>
                {/* Grid métricas */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px', marginBottom:'20px' }}>
                  <div style={{ gridColumn:'1/-1', padding:'20px', borderRadius:'18px', background:'linear-gradient(135deg,#facc15,#f59e0b)', position:'relative', overflow:'hidden' }}>
                    <div style={{ position:'absolute', right:'-10px', top:'-10px', width:'80px', height:'80px', borderRadius:'50%', background:'rgba(255,255,255,0.15)' }} />
                    <p style={{ fontSize:'11px', fontWeight:900, color:'rgba(2,6,23,0.5)', textTransform:'uppercase', letterSpacing:'0.15em', margin:'0 0 4px 0' }}>Ingresos totales</p>
                    <p style={{ fontSize:'32px', fontWeight:900, color:'#020617', margin:'0 0 4px 0' }}>${metricas.ingresoTotal.toLocaleString('es-MX')}</p>
                    <p style={{ fontSize:'13px', color:'rgba(2,6,23,0.6)', margin:'0 0 6px 0' }}>Hoy: ${metricas.ingresoHoy.toLocaleString('es-MX')}</p>
                    <div style={{ display:'flex', gap:'12px', flexWrap:'wrap' }}>
                      <span style={{ fontSize:'10px', fontWeight:800, color:'rgba(2,6,23,0.55)' }}>Comisión Changuito: ${metricas.comisionTotal.toLocaleString('es-MX')}</span>
                      <span style={{ fontSize:'10px', fontWeight:800, color:'rgba(2,6,23,0.55)' }}>Neto negocios: ${metricas.ingresosNetos.toLocaleString('es-MX')}</span>
                    </div>
                  </div>

                  {[
                    { emoji:'📦', titulo:'Total pedidos',    valor:metricas.totalPedidos,      sub:'Hoy: '+metricas.pedidosHoy,             color:undefined },
                    { emoji:'⏳', titulo:'Pendientes',       valor:metricas.pedidosPendientes, sub:'Requieren atención',                     color:'var(--tinta-roja)' },
                    { emoji:'🏪', titulo:'Negocios',         valor:metricas.totalMerchants,    sub:metricas.merchantsAbiertos+' abiertos',   color:undefined },
                    { emoji:'👥', titulo:'Clientes',         valor:metricas.totalClientes,     sub:'Registrados en app',                     color:'var(--tinta-verde)' },
                  ].map(function(m, i){
                    return <MetricaCard key={i} emoji={m.emoji} titulo={m.titulo} valor={m.valor} sub={m.sub} color={m.color} />;
                  })}
                </div>

                {/* Estatus de pedidos */}
                <div style={{ padding:'16px', borderRadius:'18px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'16px' }}>
                  <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 14px 0' }}>📊 Distribución de pedidos</p>
                  {['pendiente','en_camino','entregado','cancelado'].map(function(s){
                    const cfg = ESTATUS_CONFIG[s];
                    const count = pedidos.filter(function(p){ return p.estatus === s; }).length;
                    const pct   = metricas.totalPedidos > 0 ? Math.round(count/metricas.totalPedidos*100) : 0;
                    return (
                      <div key={s} style={{ marginBottom:'10px' }}>
                        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'4px' }}>
                          <span style={{ fontSize:'12px', fontWeight:600, color:'var(--text-secondary)' }}>{cfg.label}</span>
                          <span style={{ fontSize:'12px', fontWeight:800, color:cfg.color }}>{count} ({pct}%)</span>
                        </div>
                        <div style={{ height:'6px', borderRadius:'3px', background:'var(--border-subtle)', overflow:'hidden' }}>
                          <div style={{ height:'100%', width:pct+'%', borderRadius:'3px', background:cfg.color, transition:'width 0.5s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Estado de pagos */}
                <div style={{ padding:'16px', borderRadius:'18px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'16px' }}>
                  <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 12px 0' }}>💳 Estado de pagos (todos)</p>
                  {[
                    { label:'💵 Efectivo (cobrar al repartidor)', key:'efectivo', color:'var(--tinta-verde)' },
                    { label:'🔄 Transferencia pendiente',         key:'transferencia', color:'var(--tinta-amarilla)' },
                  ].map(function(tp) {
                    const count = pedidos.filter(function(p){
                      return tp.key === 'efectivo' ? p.forma_pago === 'efectivo' : (p.forma_pago !== null && p.forma_pago !== 'efectivo');
                    }).length;
                    const pct = pedidos.length > 0 ? Math.round(count / pedidos.length * 100) : 0;
                    return (
                      <div key={tp.key} style={{ marginBottom:'10px' }}>
                        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'4px' }}>
                          <span style={{ fontSize:'11px', color:'var(--text-secondary)', fontWeight:600 }}>{tp.label}</span>
                          <span style={{ fontSize:'11px', fontWeight:800, color:tp.color }}>{count} ({pct}%)</span>
                        </div>
                        <div style={{ height:'5px', borderRadius:'3px', background:'var(--border-subtle)', overflow:'hidden' }}>
                          <div style={{ height:'100%', width:pct+'%', borderRadius:'3px', background:tp.color, transition:'width 0.5s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Solicitudes de rol pendientes */}
                {solicitudes.filter(function(s){ return s.estado === 'pendiente'; }).length > 0 && (
                  <div style={{ marginBottom:'16px' }}>
                    <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 12px 0' }}>
                      📋 Solicitudes de rol <span style={{ fontSize:'11px', padding:'2px 8px', borderRadius:'8px', background:'rgba(250,204,21,0.15)', color:'var(--tinta-amarilla)', fontWeight:700 }}>{solicitudes.filter(function(s){ return s.estado === 'pendiente'; }).length}</span>
                    </p>
                    {solicitudes.filter(function(s){ return s.estado === 'pendiente'; }).map(function(sol){
                      return (
                        <div key={sol.id} style={{ padding:'12px 14px', borderRadius:'14px', background:'var(--bg-card)', border:'1px solid rgba(250,204,21,0.3)', marginBottom:'8px' }}>
                          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:'8px' }}>
                            <div>
                              <p style={{ fontSize:'12px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 2px 0' }}>{sol.email}</p>
                              <p style={{ fontSize:'11px', color:'var(--tinta-amarilla)', fontWeight:700, margin:0 }}>
                                {sol.rol_pedido === 'agente_inmuebles' ? '🏠 Agente Inmuebles' : '🚗 Agente Autos'}
                              </p>
                            </div>
                            <span style={{ fontSize:'10px', color:'var(--text-muted)', fontWeight:600 }}>
                              {new Date(sol.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'short' })}
                            </span>
                          </div>
                          <div style={{ display:'flex', gap:'8px' }}>
                            <button onClick={function(){ resolverSolicitud(sol.id, 'aprobado'); }}
                              disabled={resolviendoSol === sol.id}
                              style={{ flex:1, padding:'8px', borderRadius:'10px', border:'none', background:'rgba(34,197,94,0.15)', color:'var(--tinta-verde)', fontSize:'12px', fontWeight:800, cursor:resolviendoSol === sol.id ? 'not-allowed':'pointer' }}>
                              {resolviendoSol === sol.id ? '...' : '✅ Aprobar'}
                            </button>
                            <button onClick={function(){ resolverSolicitud(sol.id, 'rechazado'); }}
                              disabled={resolviendoSol === sol.id}
                              style={{ flex:1, padding:'8px', borderRadius:'10px', border:'none', background:'rgba(239,68,68,0.12)', color:'var(--tinta-roja)', fontSize:'12px', fontWeight:800, cursor:resolviendoSol === sol.id ? 'not-allowed':'pointer' }}>
                              {resolviendoSol === sol.id ? '...' : '❌ Rechazar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {solicitudes.filter(function(s){ return s.estado === 'pendiente'; }).length === 0 && (
                  <div style={{ padding:'10px 14px', borderRadius:'12px', background:'rgba(34,197,94,0.06)', border:'1px solid rgba(34,197,94,0.15)', marginBottom:'16px' }}>
                    <p style={{ fontSize:'12px', color:'var(--tinta-verde)', fontWeight:700, margin:0 }}>✅ Sin solicitudes pendientes</p>
                  </div>
                )}

                {/* Info del admin */}
                <div style={{ padding:'14px 16px', borderRadius:'16px', background:'var(--color-yellow-dim)', border:'1px solid rgba(250,204,21,0.3)' }}>
                  <p style={{ fontSize:'12px', fontWeight:700, color:'var(--tinta-amarilla)', margin:'0 0 4px 0' }}>⚡ Administrador</p>
                  <p style={{ fontSize:'13px', color:'var(--text-primary)', margin:'0 0 2px 0' }}>{props.session.user.email}</p>
                  <p style={{ fontSize:'11px', color:'var(--text-muted)', margin:0 }}>Changuito Express · God Mode</p>
                </div>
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
