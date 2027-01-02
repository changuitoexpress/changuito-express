/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import { enlaceWhatsApp, MENSAJE_ACCESO_NEGOCIO } from "./enlaceWhatsApp";
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft, RefreshCw, WifiOff, Plus, Trash2, Edit3,
  Check, X, Package, ToggleLeft, ToggleRight, Star, Clock,
  ChevronDown, ChevronUp, Camera
} from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import { repartoPedido, sumarComisiones, porcentajeTexto } from './comisiones.js';
import { leerCobro } from './cobroComision';
import type { AppSession, Theme } from './App';
import { Icono } from './components/Icono';

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface Merchant {
  id:            string;
  name:          string;
  category:      string;
  rating:        number | null;
  delivery_time: string | null;
  image_url:     string | null;
  is_open:       boolean;
  phone_number:  string | null;
  description:   string | null;
  commission?:   number | null;
}

interface Producto {
  id:           string;
  merchant_id:  string;
  name:         string;
  description:  string | null;
  price:        number;
  image_url:    string | null;
  category:     string | null;
  is_available: boolean;
}

interface Props {
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function DashboardNegocio(props: Props) {
  const [merchant, setMerchant]       = useState<Merchant | null>(null);
  const [productos, setProductos]     = useState<Producto[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [tab, setTab]                 = useState<'pedidos'|'info'|'menu'|'stats'>('pedidos');
  const [editandoInfo, setEditInfo]   = useState(false);
  const [modalProducto, setModalProd] = useState<Partial<Producto> | null>(null);
  const [guardando, setGuardando]     = useState(false);
  const [catAbierta, setCatAbierta]   = useState<string | null>(null);
  // Si este negocio paga comisión. null = todavía no se sabe: no se enseña.
  const [cobra, setCobra]             = useState<boolean | null>(null);
  const hasAccessRef = useRef(false);
  const accessRequestRef = useRef(0);
  const isDark = props.theme === 'dark';

  // Campos editables del negocio
  const [editName, setEditName]       = useState('');
  const [editDesc, setEditDesc]       = useState('');
  const [editPhone, setEditPhone]     = useState('');
  const [editTime, setEditTime]       = useState('');
  const [editImg, setEditImg]         = useState('');

  const userId = props.session.user.id;

  // Cargar negocio del usuario actual
  const fetchMerchant = useCallback(async function() {
    const requestId = ++accessRequestRef.current;
    const isCurrentRequest = function() {
      return requestId === accessRequestRef.current;
    };
    setLoading(true); setError('');
    try {
      // Buscar en merchant_admins primero
      const { data: adminRow } = await supabase
        .from('merchant_admins')
        .select('merchant_id')
        .eq('user_id', userId)
        .single();

      let merchantId = adminRow?.merchant_id;

      // Fallback: buscar por owner_id directo
      if (!merchantId) {
        const { data: ownerRow } = await supabase
          .from('merchants')
          .select('id')
          .eq('owner_id', userId)
          .single();
        merchantId = ownerRow?.id;
      }

      if (!isCurrentRequest()) return;
      if (!merchantId) {
        hasAccessRef.current = false;
        setMerchant(null);
        setProductos([]);
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      hasAccessRef.current = true;
      const [{ data: m, error: err }, pagaComision] = await Promise.all([
        supabase.from('merchants').select('*').eq('id', merchantId).single(),
        leerCobro(merchantId),
      ]);

      if (!isCurrentRequest()) return;
      if (err) throw err;
      setMerchant(m);
      setCobra(pagaComision);
      setEditName(m.name ?? '');
      setEditDesc(m.description ?? '');
      setEditPhone(m.phone_number ?? '');
      setEditTime(m.delivery_time ?? '');
      setEditImg(m.image_url ?? '');

      // Cargar productos
      const { data: prods } = await supabase
        .from('products')
        .select('*')
        .eq('merchant_id', merchantId)
        .order('category').order('name');

      if (!isCurrentRequest()) return;
      setProductos(prods ?? []);
    } catch(e: any) {
      if (isCurrentRequest()) {
        hasAccessRef.current = false;
        setMerchant(null);
        setProductos([]);
        setError(e.message ?? 'Error al cargar tu negocio.');
      }
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [userId]);

  useEffect(function(){ fetchMerchant(); }, [fetchMerchant]);

  useEffect(function() {
    function revalidateAccess() {
      // Hide previously loaded data while the membership check is in flight.
      hasAccessRef.current = false;
      accessRequestRef.current += 1;
      setMerchant(null);
      setProductos([]);
      setModalProd(null);
      setEditInfo(false);
      setAccessDenied(false);
      setLoading(true);
      fetchMerchant();
    }

    const channel = supabase
      .channel('business-access-' + userId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'merchant_admins',
        filter: 'user_id=eq.' + userId,
      }, revalidateAccess)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'merchants',
        filter: 'owner_id=eq.' + userId,
      }, revalidateAccess)
      .subscribe();

    return function() {
      void supabase.removeChannel(channel);
    };
  }, [fetchMerchant, userId]);

  // El panel se queda abierto todo el día: cada minuto, y al volver a la pantalla,
  // revisa si cambió el interruptor de la comisión.
  const merchantId = merchant?.id;
  useEffect(function() {
    if (!merchantId) return;
    let vivo = true;
    async function revisar() {
      if (document.hidden) return;
      const paga = await leerCobro(merchantId!).catch(function(){ return null; });
      if (vivo && paga !== null) setCobra(paga);
    }
    const intervalo = window.setInterval(revisar, 60000);
    document.addEventListener('visibilitychange', revisar);
    return function() {
      vivo = false;
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [merchantId]);

  // Guardar info del negocio
  async function guardarInfo() {
    if (!hasAccessRef.current || !merchant) return;
    setGuardando(true);
    try {
      const { error: err } = await supabase.from('merchants').update({
        name:          editName.trim(),
        description:   editDesc.trim(),
        phone_number:  editPhone.trim(),
        delivery_time: editTime.trim(),
        image_url:     editImg.trim() || null,
      }).eq('id', merchant.id);
      if (err) throw err;
      setMerchant(function(prev) {
        if (!prev) return prev;
        return { ...prev, name:editName, description:editDesc, phone_number:editPhone, delivery_time:editTime, image_url:editImg||null };
      });
      setEditInfo(false);
    } catch(e: any) { setError(e.message); }
    finally { setGuardando(false); }
  }

  // Toggle abierto/cerrado
  async function toggleAbierto() {
    if (!hasAccessRef.current || !merchant) return;
    const nuevo = !merchant.is_open;
    await supabase.from('merchants').update({ is_open: nuevo }).eq('id', merchant.id);
    setMerchant(function(prev){ return prev ? { ...prev, is_open: nuevo } : prev; });
  }

  // Toggle disponibilidad producto
  async function toggleProducto(prod: Producto) {
    if (!hasAccessRef.current) return;
    const nuevo = !prod.is_available;
    await supabase.from('products').update({ is_available: nuevo }).eq('id', prod.id);
    setProductos(function(prev){ return prev.map(function(p){ return p.id===prod.id ? {...p, is_available:nuevo} : p; }); });
  }

  // Guardar producto (nuevo o edición)
  async function guardarProducto() {
    if (!hasAccessRef.current || !merchant || !modalProducto) return;
    if (!modalProducto.name?.trim()) { setError('El nombre es obligatorio.'); return; }
    if (!modalProducto.price || modalProducto.price <= 0) { setError('El precio debe ser mayor a 0.'); return; }
    setGuardando(true); setError('');
    try {
      if (modalProducto.id) {
        // Editar existente
        const { error: err } = await supabase.from('products').update({
          name:         modalProducto.name?.trim(),
          description:  modalProducto.description?.trim() || null,
          price:        modalProducto.price,
          category:     modalProducto.category?.trim() || 'General',
          image_url:    modalProducto.image_url?.trim() || null,
          is_available: modalProducto.is_available ?? true,
        }).eq('id', modalProducto.id);
        if (err) throw err;
        setProductos(function(prev){ return prev.map(function(p){ return p.id===modalProducto.id ? {...p, ...modalProducto} as Producto : p; }); });
      } else {
        // Nuevo producto
        const { data, error: err } = await supabase.from('products').insert({
          merchant_id:  merchant.id,
          name:         modalProducto.name?.trim(),
          description:  modalProducto.description?.trim() || null,
          price:        modalProducto.price,
          category:     modalProducto.category?.trim() || 'General',
          image_url:    modalProducto.image_url?.trim() || null,
          is_available: true,
        }).select().single();
        if (err) throw err;
        setProductos(function(prev){ return [...prev, data as Producto]; });
      }
      setModalProd(null);
    } catch(e: any) { setError(e.message); }
    finally { setGuardando(false); }
  }

  // Eliminar producto
  async function eliminarProducto(id: string) {
    if (!hasAccessRef.current) return;
    if (!window.confirm('¿Eliminar este producto?')) return;
    if (!hasAccessRef.current) return;
    await supabase.from('products').delete().eq('id', id);
    setProductos(function(prev){ return prev.filter(function(p){ return p.id !== id; }); });
  }

  // Agrupar por categoría
  const categorias = Array.from(new Set(productos.map(function(p){ return p.category ?? 'General'; })));

  const inputStyle: React.CSSProperties = {
    width:'100%', boxSizing:'border-box', padding:'11px 14px', borderRadius:'12px',
    border:'1px solid var(--border-subtle)', background:isDark?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.04)',
    color:'var(--text-primary)', fontSize:'16px', outline:'none'
  };
  const labelStyle: React.CSSProperties = {
    fontSize:'14px', fontWeight:700, color:'var(--text-muted)', margin:'0 0 4px 0', display:'block'
  };

  // ── Loading ──
  if (loading) {
    return (
      <div style={{ minHeight:'100vh', background:'var(--bg-base)', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'16px' }}>
          <span className="spinner" style={{ borderColor:'var(--border-subtle)', borderTopColor:'var(--color-yellow)', width:'28px', height:'28px' }} />
          <p style={{ fontSize:'14px', color:'var(--text-muted)' }}>Cargando tu negocio...</p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'24px', textAlign:'center' }}>
        <WifiOff style={{ width:'40px', height:'40px', color:'var(--text-muted)', marginBottom:'16px' }} />
        <p style={{ fontSize:'15px', fontWeight:800, margin:'0 0 8px 0' }}>Acceso restringido</p>
        <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:'0 0 20px 0', maxWidth:'300px' }}>Tu cuenta no está vinculada a ningún negocio.</p>
        <a href={enlaceWhatsApp("522223339999", MENSAJE_ACCESO_NEGOCIO)}
          style={{ padding:'12px 24px', borderRadius:'14px', background:'var(--boton-verde)', color:'white', fontWeight:800, fontSize:'14px', textDecoration:'none' }}>
          <Icono e="💬" size={18} style={{ marginRight:'8px', verticalAlign:'-4px' }} />Contactar a Changuito
        </a>
        <button onClick={props.onVolver} style={{ padding:'10px 20px', borderRadius:'12px', background:'var(--border-subtle)', border:'none', color:'var(--text-muted)', fontSize:'14px', cursor:'pointer' }}>
          Volver
        </button>
      </div>
    );
  }

  // ── Error sin negocio ──
  if (error && !merchant) {
    return (
      <div style={{ minHeight:'100vh', background:'var(--bg-base)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'24px', textAlign:'center' }}>
        <WifiOff style={{ width:'40px', height:'40px', color:'var(--text-muted)', marginBottom:'16px' }} />
        <p style={{ fontSize:'15px', fontWeight:800, color:'var(--text-primary)', marginBottom:'8px' }}>Sin acceso</p>
        <p style={{ fontSize:'14px', color:'var(--text-muted)', marginBottom:'20px', maxWidth:'300px' }}>{error}</p>
        <a href={enlaceWhatsApp("522223339999", MENSAJE_ACCESO_NEGOCIO)}
          style={{ padding:'12px 24px', borderRadius:'14px', background:'var(--boton-verde)', color:'white', fontWeight:800, fontSize:'14px', textDecoration:'none' }}>
          <Icono e="💬" size={18} style={{ marginRight:'8px', verticalAlign:'-4px' }} />Contactar a Changuito
        </a>
        <button onClick={props.onVolver} style={{ marginTop:'12px', padding:'10px 20px', borderRadius:'12px', background:'var(--border-subtle)', border:'none', color:'var(--text-muted)', fontSize:'14px', cursor:'pointer' }}>
          Volver
        </button>
      </div>
    );
  }

  return (
    <div className="ce-columna" style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', fontFamily:'var(--ce-texto)', maxWidth:'480px', margin:'0 auto' }}>

      {/* Header */}
      <div style={{ position:'sticky', top:0, zIndex:50, background:'var(--ce-hondo)', color:'#ffffff', padding:'calc(12px + env(safe-area-inset-top, 0px)) 16px 12px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', marginBottom:'12px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'12px', minWidth:0 }}>
            <button onClick={props.onVolver} aria-label="Volver" className="ce-press" style={{ width:'46px', height:'46px', flexShrink:0, borderRadius:'15px', background:'transparent', border:'2px solid rgba(255,255,255,.4)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
              <ArrowLeft style={{ width:'22px', height:'22px', color:'#ffffff' }} />
            </button>
            <div style={{ minWidth:0 }}>
              <p style={{ fontSize:'14px', color:'#ffffff', fontWeight:650, margin:0 }}>Mi negocio</p>
              <h1 className="ce-display" style={{ fontSize:'17px', color:'#ffffff', margin:'2px 0 0', overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical' }}>{merchant?.name}</h1>
            </div>
          </div>
          <div style={{ display:'flex', gap:'8px', alignItems:'center', flexShrink:0 }}>
            {/* Toggle abierto/cerrado */}
            <button onClick={toggleAbierto}
              className="ce-press" style={{ display:'flex', alignItems:'center', gap:'6px', minHeight:'44px', padding:'0 12px', borderRadius:'999px', border:'none', background:'#ffffff', color:merchant?.is_open?'#14784A':'#B81D23', fontSize:'14px', fontWeight:800, cursor:'pointer' }}>
              {merchant?.is_open
                ? <><ToggleRight style={{ width:'18px', height:'18px' }} /> Abierto</>
                : <><ToggleLeft style={{ width:'18px', height:'18px' }} /> Cerrado</>
              }
            </button>
            <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', background:'rgba(0,0,0,.22)', borderRadius:'18px', padding:'4px', gap:'4px' }}>
          {([
            { key:'pedidos', label:'Pedidos', icono:'📦' },
            { key:'info',  label:'Info', icono:'🏪' },
            { key:'menu',  label:'Menú', icono:'🍽️' },
            { key:'stats', label:'Ventas', icono:'📊' },
          ] as const).map(function(t){
            const activo = tab === t.key;
            return (
              <button key={t.key} className="ce-press" aria-pressed={activo} onClick={function(){ setTab(t.key); }}
                style={{ flex:1, minHeight:'52px', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'3px', padding:'6px 2px', border:'none', borderRadius:'14px', cursor:'pointer', fontSize:'14px', lineHeight:1.1, fontWeight:activo?800:650, background:activo?'#F6C62F':'transparent', color:activo?'#14231B':'#ffffff' }}>
                <Icono e={t.icono} size={18} />{t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ padding:'16px', paddingBottom:'40px' }}>

        {error && (
          <div style={{ padding:'10px 14px', borderRadius:'12px', background:'var(--color-red-dim)', border:'1px solid rgba(239,68,68,0.3)', marginBottom:'14px' }}>
            <p style={{ fontSize:'14px', color:'var(--tinta-roja)', margin:0 }}>{error}</p>
          </div>
        )}

        {/* ── TAB INFO ── */}
        {tab === 'info' && merchant && (
          <div>
            {/* Banner del negocio */}
            <div style={{ height:'160px', borderRadius:'18px', overflow:'hidden', background:'linear-gradient(135deg,#0B4FA8,#1E6FC8)', marginBottom:'16px', position:'relative' }}>
              {merchant.image_url
                ? <img src={merchant.image_url} alt={merchant.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                : <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', color:'#ffffff', opacity:0.4 }}><Icono e="🏪" size={64} strokeWidth={1.6} /></div>
              }
            </div>

            {/* Stats rápidos */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px', marginBottom:'20px' }}>
              {[
                { label:'Calificación', value:'★ ' + (merchant.rating ?? 4.5).toFixed(1), color:'var(--tinta-amarilla)' },
                { label:'Entrega', value:merchant.delivery_time ?? '—', color:'var(--text-primary)' },
                { label:'Productos', value:String(productos.length), color:'var(--tinta-verde)' },
              ].map(function(s){
                return (
                  <div key={s.label} style={{ padding:'12px', borderRadius:'14px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', textAlign:'center' }}>
                    <p style={{ fontSize:'16px', fontWeight:900, color:s.color, margin:'0 0 3px 0' }}>{s.value}</p>
                    <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:0, fontWeight:600 }}>{s.label}</p>
                  </div>
                );
              })}
            </div>

            {/* Formulario info */}
            <div style={{ background:'var(--bg-card)', borderRadius:'18px', border:'1px solid var(--border-subtle)', padding:'16px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' }}>
                <p style={{ fontSize:'14px', fontWeight:800, color:'var(--text-primary)', margin:0 }}>Información del negocio</p>
                {!editandoInfo
                  ? <button onClick={function(){ setEditInfo(true); }} style={{ display:'flex', alignItems:'center', gap:'5px', padding:'7px 12px', borderRadius:'10px', background:'var(--color-yellow-dim)', border:'1px solid rgba(250,204,21,0.3)', color:'var(--tinta-amarilla)', fontSize:'14px', fontWeight:700, cursor:'pointer' }}>
                      <Edit3 style={{ width:'12px', height:'12px' }} /> Editar
                    </button>
                  : <div style={{ display:'flex', gap:'8px' }}>
                      <button onClick={function(){ setEditInfo(false); }} style={{ padding:'7px 12px', borderRadius:'10px', background:'var(--border-subtle)', border:'none', color:'var(--text-muted)', fontSize:'14px', cursor:'pointer' }}>Cancelar</button>
                      <button onClick={guardarInfo} disabled={guardando} style={{ display:'flex', alignItems:'center', gap:'5px', padding:'7px 12px', borderRadius:'10px', background:'var(--boton-verde)', border:'none', color:'white', fontSize:'14px', fontWeight:700, cursor:'pointer' }}>
                        {guardando ? <span className="spinner" style={{ width:'12px', height:'12px', borderWidth:'1.5px' }} /> : <Check style={{ width:'12px', height:'12px' }} />}
                        Guardar
                      </button>
                    </div>
                }
              </div>

              <div style={{ display:'flex', flexDirection:'column', gap:'12px' }}>
                {[
                  { label:'Nombre del negocio', val:editName, set:setEditName, ph:'Nombre', disabled:!editandoInfo },
                  { label:'Descripción', val:editDesc, set:setEditDesc, ph:'Breve descripción de tu negocio', disabled:!editandoInfo },
                  { label:'Teléfono / WhatsApp', val:editPhone, set:setEditPhone, ph:'52XXXXXXXXXX', disabled:!editandoInfo },
                  { label:'Tiempo de entrega', val:editTime, set:setEditTime, ph:'20-30 min', disabled:!editandoInfo },
                  { label:'URL de imagen / logo', val:editImg, set:setEditImg, ph:'https://...', disabled:!editandoInfo },
                ].map(function(f){
                  return (
                    <div key={f.label}>
                      <label style={labelStyle}>{f.label}</label>
                      <input value={f.val} onChange={function(e){ f.set(e.target.value); }} placeholder={f.ph} disabled={f.disabled}
                        style={{ ...inputStyle, opacity:f.disabled?0.6:1, cursor:f.disabled?'not-allowed':'text' }} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB MENÚ ── */}
        {tab === 'menu' && (
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' }}>
              <p style={{ fontSize:'14px', fontWeight:800, color:'var(--text-primary)', margin:0 }}>{productos.length} productos</p>
              <button onClick={function(){ setModalProd({ is_available:true }); }}
                style={{ display:'flex', alignItems:'center', gap:'6px', padding:'9px 14px', borderRadius:'12px', background:'var(--boton-verde)', border:'none', color:'white', fontSize:'14px', fontWeight:800, cursor:'pointer', boxShadow:'0 4px 12px rgba(34,197,94,0.3)' }}>
                <Plus style={{ width:'14px', height:'14px' }} /> Nuevo producto
              </button>
            </div>

            {categorias.length === 0 && (
              <div style={{ textAlign:'center', padding:'48px 24px' }}>
                <Package style={{ width:'36px', height:'36px', color:'var(--text-muted)', margin:'0 auto 12px' }} />
                <p style={{ fontSize:'14px', fontWeight:700, color:'var(--text-primary)', margin:'0 0 8px 0' }}>Sin productos aún</p>
                <p style={{ fontSize:'14px', color:'var(--text-muted)' }}>Agrega tu primer producto con el botón de arriba</p>
              </div>
            )}

            {categorias.map(function(cat){
              const prods = productos.filter(function(p){ return (p.category ?? 'General') === cat; });
              const abierta = catAbierta === cat;
              return (
                <div key={cat} style={{ marginBottom:'10px' }}>
                  <button onClick={function(){ setCatAbierta(abierta ? null : cat); }}
                    style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'13px 16px', borderRadius:'16px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', cursor:'pointer' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                      <span style={{ fontSize:'14px', fontWeight:800, color:'var(--text-primary)' }}>{cat}</span>
                      <span style={{ fontSize:'14px', color:'var(--text-muted)' }}>({prods.length})</span>
                    </div>
                    {abierta ? <ChevronUp style={{ width:'15px', height:'15px', color:'var(--text-muted)' }} /> : <ChevronDown style={{ width:'15px', height:'15px', color:'var(--text-muted)' }} />}
                  </button>

                  {abierta && (
                    <div style={{ marginTop:'6px', display:'flex', flexDirection:'column', gap:'8px' }}>
                      {prods.map(function(prod){
                        return (
                          <div key={prod.id} style={{ display:'flex', alignItems:'center', gap:'12px', padding:'12px 14px', borderRadius:'14px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', opacity:prod.is_available?1:0.5 }}>
                            <div style={{ width:'44px', height:'44px', borderRadius:'12px', background:isDark?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.04)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'20px', flexShrink:0, overflow:'hidden' }}>
                              {prod.image_url ? <img src={prod.image_url} alt={prod.name} style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : <span style={{ color:'var(--tinta-verde)', display:'grid' }}><Icono e="🍽️" size={20} /></span>}
                            </div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontSize:'14px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 2px 0', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{prod.name}</p>
                              <p style={{ fontSize:'14px', fontWeight:900, color:'var(--tinta-amarilla)', margin:0 }}>${prod.price.toFixed(2)}</p>
                            </div>
                            <div style={{ display:'flex', gap:'6px', flexShrink:0 }}>
                              {/* Toggle disponible */}
                              <button onClick={function(){ toggleProducto(prod); }}
                                style={{ width:'32px', height:'32px', borderRadius:'10px', background:prod.is_available?'var(--color-green-dim)':'var(--color-red-dim)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                                {prod.is_available
                                  ? <ToggleRight style={{ width:'15px', height:'15px', color:'var(--tinta-verde)' }} />
                                  : <ToggleLeft style={{ width:'15px', height:'15px', color:'var(--tinta-roja)' }} />
                                }
                              </button>
                              {/* Editar */}
                              <button onClick={function(){ setModalProd({ ...prod }); }}
                                style={{ width:'32px', height:'32px', borderRadius:'10px', background:'var(--color-yellow-dim)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                                <Edit3 style={{ width:'14px', height:'14px', color:'var(--tinta-amarilla)' }} />
                              </button>
                              {/* Eliminar */}
                              <button onClick={function(){ eliminarProducto(prod.id); }}
                                style={{ width:'32px', height:'32px', borderRadius:'10px', background:'var(--color-red-dim)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                                <Trash2 style={{ width:'14px', height:'14px', color:'var(--tinta-roja)' }} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── TAB PEDIDOS (en vivo) ── */}
        {tab === 'pedidos' && merchant && (
          <PedidosTab merchantId={merchant.id} cobra={cobra === true} commission={merchant.commission ?? null} isDark={isDark} />
        )}

        {/* ── TAB VENTAS ── */}
        {tab === 'stats' && (
          <StatsTab merchantId={merchant?.id ?? ''} merchantName={merchant?.name ?? ''} cobra={cobra === true} commission={merchant?.commission ?? null} isDark={isDark} />
        )}
      </div>

      {/* Modal producto */}
      {modalProducto !== null && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', zIndex:400, display:'flex', alignItems:'flex-end' }} onClick={function(){ setModalProd(null); }}>
          <div style={{ width:'100%', maxWidth:'480px', margin:'0 auto', background:'var(--bg-card)', borderRadius:'28px 28px 0 0', padding:'24px 20px 40px', maxHeight:'90vh', overflowY:'auto' }}
            onClick={function(e){ e.stopPropagation(); }}>
            <div style={{ width:'40px', height:'4px', borderRadius:'2px', background:'var(--border-medium)', margin:'0 auto 20px' }} />
            <h2 style={{ fontSize:'18px', fontWeight:900, color:'var(--text-primary)', margin:'0 0 20px 0' }}>
              {modalProducto.id ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <div style={{ display:'flex', flexDirection:'column', gap:'12px' }}>
              {[
                { label:'Nombre *', val:modalProducto.name ?? '', key:'name', ph:'Nombre del producto' },
                { label:'Descripción', val:modalProducto.description ?? '', key:'description', ph:'Descripción breve' },
                { label:'Categoría', val:modalProducto.category ?? '', key:'category', ph:'Comidas, Bebidas, Extras...' },
                { label:'URL de imagen', val:modalProducto.image_url ?? '', key:'image_url', ph:'https://...' },
              ].map(function(f){
                return (
                  <div key={f.key}>
                    <label style={labelStyle}>{f.label}</label>
                    <input value={f.val} placeholder={f.ph}
                      onChange={function(e){ setModalProd(function(prev){ return prev ? { ...prev, [f.key]: e.target.value } : prev; }); }}
                      style={inputStyle} />
                  </div>
                );
              })}
              <div>
                <label style={labelStyle}>Precio *</label>
                <input type="number" value={modalProducto.price ?? ''} placeholder="0.00" min="0" step="0.01"
                  onChange={function(e){ setModalProd(function(prev){ return prev ? { ...prev, price: parseFloat(e.target.value) || 0 } : prev; }); }}
                  style={inputStyle} />
              </div>
              <label style={{ display:'flex', alignItems:'center', gap:'8px', cursor:'pointer', fontSize:'14px', fontWeight:600, color:'var(--text-primary)' }}>
                <input type="checkbox" checked={modalProducto.is_available ?? true}
                  onChange={function(e){ setModalProd(function(prev){ return prev ? { ...prev, is_available: e.target.checked } : prev; }); }} />
                Disponible para ordenar
              </label>
            </div>
            {error && <p style={{ fontSize:'14px', color:'var(--tinta-roja)', margin:'12px 0 0 0' }}>{error}</p>}
            <button onClick={guardarProducto} disabled={guardando}
              style={{ width:'100%', marginTop:'20px', background:guardando?'rgba(34,197,94,0.5)':'var(--boton-verde)', color:'white', fontWeight:900, fontSize:'14px', padding:'15px', borderRadius:'14px', border:'none', cursor:guardando?'not-allowed':'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px' }}>
              {guardando ? <span className="spinner" style={{ width:'16px', height:'16px', borderWidth:'2px' }} /> : <Check style={{ width:'16px', height:'16px' }} />}
              {modalProducto.id ? 'Guardar cambios' : 'Agregar producto'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab Estadísticas ─────────────────────────────────────────────────────────
function StatsTab(props: { merchantId: string; merchantName: string; cobra: boolean; commission: number | null; isDark: boolean }) {
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(function() {
    if (!props.merchantId && !props.merchantName) return;
    const nombre = props.merchantName;
    let q = supabase.from('pedidos')
      .select('id, total_pagar, subtotal, costo_envio, ganancia_admin, ganancia_negocio, negocio_id, estatus, created_at, negocio_nombre');
    // Por id del negocio: buscar por nombre mezclaba negocios con nombres parecidos.
    if (props.merchantId) {
      q = q.eq('negocio_id', props.merchantId);
    } else {
      q = q.ilike('negocio_nombre', '%' + nombre + '%');
    }
    q.order('created_at', { ascending: false })
      .limit(50)
      .then(function(r) {
        setPedidos(r.data ?? []);
        setLoading(false);
      });
  }, [props.merchantId, props.merchantName]);

  const entregados = pedidos.filter(function(p){ return p.estatus === 'entregado'; });
  const tasas: Record<string, unknown> = {};
  if (props.merchantId) tasas[props.merchantId] = props.commission;
  const reparto = sumarComisiones(entregados, tasas);
  const totalVentas = reparto.base;
  const pedidosHoy = pedidos.filter(function(p){
    return new Date(p.created_at).toDateString() === new Date().toDateString();
  }).length;

  if (loading) return <div style={{ textAlign:'center', padding:'40px' }}><span className="spinner" style={{ borderTopColor:'var(--color-yellow)', borderColor:'var(--border-subtle)', width:'24px', height:'24px' }} /></div>;

  return (
    <div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px', marginBottom:'20px' }}>
        {[
          { emoji:'💰', label:'Ventas (sin envío)',  value:'$' + totalVentas.toLocaleString('es-MX'), color:'var(--tinta-amarilla)' },
          // Un negocio sin comisión no ve esta parte: todo lo que vende es suyo.
          ...(props.cobra ? [
            { emoji:'🐒', label:'Comisión Changuito ' + porcentajeTexto(props.commission), value:'$' + reparto.comision.toLocaleString('es-MX'), color:'var(--tinta-roja)' },
            { emoji:'🏪', label:'Te queda',  value:'$' + reparto.negocio.toLocaleString('es-MX'), color:'var(--tinta-verde)' },
          ] : []),
          { emoji:'📦', label:'Pedidos hoy',      value:String(pedidosHoy), color:'var(--tinta-verde)' },
          { emoji:'📝', label:'Total pedidos',    value:String(pedidos.length), color:'var(--text-primary)' },
          { emoji:'⏱', label:'Pendientes',       value:String(pedidos.filter(function(p){ return p.estatus==='pendiente'; }).length), color:'var(--tinta-roja)' },
        ].map(function(s){
          return (
            <div key={s.label} style={{ padding:'16px', borderRadius:'16px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', textAlign:'center' }}>
              <p style={{ color:s.color, margin:'0 0 8px 0' }}><Icono e={s.emoji} size={24} /></p>
              <p style={{ fontSize:'20px', fontWeight:900, color:s.color, margin:'0 0 4px 0' }}>{s.value}</p>
              <p style={{ fontSize:'14px', color:'var(--text-secondary)', margin:0, fontWeight:650, lineHeight:1.3 }}>{s.label}</p>
            </div>
          );
        })}
      </div>

      <h2 className="ce-display" style={{ fontSize:'22px', color:'var(--text-primary)', margin:'0 0 12px 0' }}>Últimos pedidos</h2>
      {pedidos.length === 0 && (
        <div style={{ textAlign:'center', padding:'32px', color:'var(--text-muted)', fontSize:'14px' }}>Sin pedidos aún</div>
      )}
      {pedidos.slice(0, 10).map(function(p) {
        const fecha = new Date(p.created_at);
        const label = fecha.toLocaleDateString('es-MX', { day:'2-digit', month:'short' }) + ' ' + fecha.toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
        const colorEstatus: Record<string, string> = { pendiente:'var(--tinta-amarilla)', en_camino:'var(--tinta-azul)', entregado:'var(--tinta-verde)', cancelado:'var(--tinta-roja)' };
        const nombreEstatus: Record<string, string> = { pendiente:'Pendiente', confirmado:'Confirmado', preparando:'Preparando', en_camino:'En camino', entregado:'Entregado', cancelado:'Cancelado' };
        return (
          <div key={p.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px', borderRadius:'14px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'8px' }}>
            <div style={{ minWidth:0 }}>
              <p style={{ fontSize:'15px', fontWeight:750, color:'var(--text-primary)', margin:'0 0 2px 0', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'200px' }}>{p.negocio_nombre ?? 'Pedido'}</p>
              <p style={{ fontSize:'14px', color:'var(--text-secondary)', margin:0 }}>{label}</p>
            </div>
            <div style={{ textAlign:'right', flexShrink:0 }}>
              <p className="ce-price" style={{ fontSize:'17px', fontWeight:900, color:'var(--text-primary)', margin:'0 0 3px 0' }}>${(p.total_pagar ?? 0).toFixed(0)}</p>
              <span style={{ fontSize:'14px', fontWeight:750, color:colorEstatus[p.estatus] ?? 'var(--text-secondary)' }}>{nombreEstatus[p.estatus] ?? p.estatus}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Tab Pedidos (en vivo) ────────────────────────────────────────────────────
// El negocio ve aquí lo que le llega, sin depender de WhatsApp. Se actualiza
// solo: escucha cambios en tiempo real y además revisa cada 15 segundos.
const ESTATUS_NEGOCIO: Record<string, { texto: string; color: string; fondo: string }> = {
  pendiente:  { texto:'Nuevo',      color:'var(--tinta-roja)',     fondo:'var(--color-red-dim)' },
  preparando: { texto:'Preparando', color:'var(--tinta-amarilla)', fondo:'rgba(250,204,21,0.16)' },
  en_camino:  { texto:'En camino',  color:'var(--tinta-azul)',     fondo:'rgba(59,130,246,0.14)' },
  entregado:  { texto:'Entregado',  color:'var(--tinta-verde)',    fondo:'var(--color-green-dim)' },
  cancelado:  { texto:'Cancelado',  color:'var(--text-muted)',     fondo:'rgba(127,127,127,0.12)' },
};
const ESTATUS_ACTIVOS = ['pendiente', 'preparando', 'en_camino'];

function dinero(n: number): string {
  return '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function PedidosTab(props: { merchantId: string; cobra: boolean; commission: number | null; isDark: boolean }) {
  const [pedidos, setPedidos]   = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [nuevos, setNuevos]     = useState<string[]>([]);
  const conocidosRef = useRef<Set<string> | null>(null);

  const cargar = useCallback(async function() {
    const { data, error: err } = await supabase
      .from('pedidos')
      .select('id, created_at, estatus, subtotal, total_pagar, costo_envio, ganancia_admin, ganancia_negocio, items_detalle, forma_pago, pago_estado')
      .eq('negocio_id', props.merchantId)
      .order('created_at', { ascending: false })
      .limit(40);
    if (err) {
      setError('No pudimos revisar tus pedidos. Lo intentamos de nuevo en unos segundos.');
      setLoading(false);
      return;
    }
    const filas = data ?? [];
    setError('');
    setPedidos(filas);
    setLoading(false);

    // Avisar de pedidos que llegaron mientras la pantalla estaba abierta.
    const previos = conocidosRef.current;
    const ids = new Set<string>(filas.map(function(p: any){ return String(p.id); }));
    if (previos) {
      const llegaron = filas.filter(function(p: any){
        return !previos.has(String(p.id)) && ESTATUS_ACTIVOS.indexOf(p.estatus) !== -1;
      }).map(function(p: any){ return String(p.id); });
      if (llegaron.length > 0) {
        setNuevos(function(prev){ return prev.concat(llegaron); });
        try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
      }
    }
    conocidosRef.current = ids;
  }, [props.merchantId]);

  useEffect(function() {
    conocidosRef.current = null;
    setLoading(true);
    void cargar();
    const intervalo = window.setInterval(function(){ void cargar(); }, 15000);
    const canal = supabase
      .channel('negocio-pedidos-' + props.merchantId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'pedidos',
        filter: 'negocio_id=eq.' + props.merchantId,
      }, function(){ void cargar(); })
      .subscribe();
    return function() {
      window.clearInterval(intervalo);
      void supabase.removeChannel(canal);
    };
  }, [cargar, props.merchantId]);

  if (loading) {
    return <div style={{ textAlign:'center', padding:'40px' }}><span className="spinner" style={{ borderTopColor:'var(--color-yellow)', borderColor:'var(--border-subtle)', width:'24px', height:'24px' }} /></div>;
  }

  const hoy = new Date().toDateString();
  const activos   = pedidos.filter(function(p){ return ESTATUS_ACTIVOS.indexOf(p.estatus) !== -1; });
  const deHoy     = pedidos.filter(function(p){ return new Date(p.created_at).toDateString() === hoy && p.estatus !== 'cancelado'; });
  const anteriores = pedidos.filter(function(p){ return ESTATUS_ACTIVOS.indexOf(p.estatus) === -1; }).slice(0, 10);
  const tasas: Record<string, unknown> = {};
  tasas[props.merchantId] = props.commission;
  const resumenHoy = sumarComisiones(deHoy.map(function(p){ return { ...p, negocio_id: props.merchantId }; }), tasas);

  function Tarjeta(p: any) {
    const est = ESTATUS_NEGOCIO[p.estatus] ?? { texto: String(p.estatus ?? ''), color:'var(--text-muted)', fondo:'rgba(127,127,127,0.12)' };
    const r = repartoPedido(p, props.commission);
    const fecha = new Date(p.created_at);
    const esHoy = fecha.toDateString() === hoy;
    const cuando = (esHoy ? 'Hoy ' : fecha.toLocaleDateString('es-MX', { day:'2-digit', month:'short' }) + ' ') +
      fecha.toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
    const items = Array.isArray(p.items_detalle) ? p.items_detalle : [];
    const esNuevo = nuevos.indexOf(String(p.id)) !== -1;
    return (
      <div key={p.id} style={{ padding:'14px 16px', borderRadius:'16px', background:'var(--bg-card)', border: esNuevo ? '2px solid var(--color-red)' : '1px solid var(--border-subtle)', marginBottom:'10px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:'8px', marginBottom:'8px' }}>
          <p style={{ fontSize:'14px', fontWeight:800, color:'var(--text-primary)', margin:0 }}>{cuando}</p>
          <span style={{ fontSize:'14px', fontWeight:800, padding:'3px 10px', borderRadius:'10px', background:est.fondo, color:est.color }}>{est.texto}</span>
        </div>
        {items.length > 0 ? (
          <div style={{ marginBottom:'8px' }}>
            {items.map(function(item: any, i: number){
              return (
                <p key={i} style={{ fontSize:'14px', color:'var(--text-primary)', margin:'0 0 2px 0' }}>
                  {Math.max(1, Number(item?.cantidad) || 1)} × {String(item?.nombre ?? 'Producto')}
                </p>
              );
            })}
          </div>
        ) : (
          <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:'0 0 8px 0' }}>Este pedido no trae la lista de productos.</p>
        )}
        <div style={{ display:'grid', gridTemplateColumns:'1fr auto', rowGap:'2px', fontSize:'14px' }}>
          <span style={{ color:'var(--text-muted)' }}>Vendiste</span>
          <span style={{ color:'var(--text-primary)', fontWeight:700, textAlign:'right' }}>{dinero(r.base)}</span>
          {/* Con comisión, salvo los pedidos que se guardaron cuando no pagaba */}
          {props.cobra && (r.comision > 0 || r.base === 0) && <>
            <span style={{ color:'var(--text-muted)' }}>Comisión Changuito ({porcentajeTexto(props.commission)})</span>
            <span style={{ color:'var(--tinta-roja)', fontWeight:700, textAlign:'right' }}>−{dinero(r.comision)}</span>
            <span style={{ color:'var(--text-primary)', fontWeight:800 }}>Te queda</span>
            <span style={{ color:'var(--tinta-verde)', fontWeight:900, textAlign:'right' }}>{dinero(r.negocio)}</span>
          </>}
        </div>
        {p.forma_pago && (
          <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:'8px 0 0 0' }}>
            Pago: {String(p.forma_pago)}{p.pago_estado === 'approved' ? ' · pagado en línea' : ''}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      {nuevos.length > 0 && (
        <button
          onClick={function(){ setNuevos([]); }}
          style={{ width:'100%', padding:'14px', borderRadius:'16px', border:'none', background:'var(--boton-rojo)', color:'#fff', fontSize:'16px', fontWeight:900, marginBottom:'14px', cursor:'pointer' }}>
          <Icono e="📦" size={20} style={{ marginRight:'8px', verticalAlign:'-4px' }} />{nuevos.length === 1 ? '¡Te llegó un pedido nuevo!' : '¡Te llegaron ' + nuevos.length + ' pedidos nuevos!'} Toca para marcar como visto
        </button>
      )}

      <div style={{ padding:'16px', borderRadius:'18px', background:'var(--bg-card)', border:'1px solid var(--border-subtle)', marginBottom:'18px' }}>
        <p style={{ fontSize:'14px', fontWeight:800, color:'var(--text-muted)', margin:'0 0 8px 0' }}>Hoy</p>
        <div style={{ display:'grid', gridTemplateColumns:props.cobra ? '1fr 1fr 1fr' : '1fr 1fr', gap:'8px', textAlign:'center' }}>
          <div>
            <p style={{ fontSize:'20px', fontWeight:900, color:'var(--text-primary)', margin:0 }}>{deHoy.length}</p>
            <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:0 }}>pedidos</p>
          </div>
          <div>
            <p style={{ fontSize:'20px', fontWeight:900, color:'var(--tinta-amarilla)', margin:0 }}>{dinero(resumenHoy.base)}</p>
            <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:0 }}>vendiste</p>
          </div>
          {props.cobra && (
            <div>
              <p style={{ fontSize:'20px', fontWeight:900, color:'var(--tinta-verde)', margin:0 }}>{dinero(resumenHoy.negocio)}</p>
              <p style={{ fontSize:'14px', color:'var(--text-muted)', margin:0 }}>te queda</p>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div style={{ padding:'10px 14px', borderRadius:'12px', background:'var(--color-red-dim)', marginBottom:'14px' }}>
          <p style={{ fontSize:'14px', color:'var(--tinta-roja)', margin:0 }}>{error}</p>
        </div>
      )}

      <p style={{ fontSize:'16px', fontWeight:900, color:'var(--text-primary)', margin:'0 0 10px 0' }}>Por atender ({activos.length})</p>
      {activos.length === 0 && (
        <div style={{ textAlign:'center', padding:'24px', color:'var(--text-muted)', fontSize:'14px', borderRadius:'16px', border:'1px dashed var(--border-subtle)', marginBottom:'18px' }}>
          Sin pedidos por atender. Cuando llegue uno, aparece aquí solo.
        </div>
      )}
      {activos.map(Tarjeta)}

      {anteriores.length > 0 && (
        <>
          <p style={{ fontSize:'16px', fontWeight:900, color:'var(--text-primary)', margin:'18px 0 10px 0' }}>Anteriores</p>
          {anteriores.map(Tarjeta)}
        </>
      )}
    </div>
  );
}
