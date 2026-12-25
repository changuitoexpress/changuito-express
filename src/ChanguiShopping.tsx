/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback } from 'react';
import { Icono } from "./components/Icono";
import { ArrowLeft, Search, X, ShoppingBag, Star, Clock, Package, WifiOff, RefreshCw, ChevronLeft, ChevronRight, Truck } from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import type { AppSession, Theme } from './App';

interface Producto {
  id:              string;
  nombre:          string;
  descripcion:     string | null;
  precio:          number;
  precio_original: number | null;
  categoria:       string;
  subcategoria:    string | null;
  fotos:           string[] | null;
  stock:           number;
  tiempo_entrega:  string;
  es_destacado:    boolean;
  proveedor:       string;
}

interface Props {
  session:        AppSession;
  theme:          Theme;
  onThemeToggle:  () => void;
  onVolver:       () => void;
  onIrDashboard?: () => void;
  onIrBazar?:     () => void;
  onIrServicios?: () => void;
}

const CATEGORIAS = [
  { id:'todos',       label:'Todo',       emoji:'🛍️' },
  { id:'tecnologia',  label:'Tech',       emoji:'📱' },
  { id:'ropa',        label:'Moda',       emoji:'👗' },
  { id:'hogar',       label:'Hogar',      emoji:'🏠' },
  { id:'belleza',     label:'Belleza',    emoji:'💄' },
  { id:'mascotas',    label:'Mascotas',   emoji:'🐾' },
];

// Convierte image_url (null, vacío, 'null' o varias URLs separadas por coma) en una lista de URLs.
export function parseImageUrls(value: string | null | undefined): string[] {
  if (!value) return [];
  const text = value.trim();
  if (text === '' || text.toLowerCase() === 'null') return [];
  return text.split(',').map(function(u){ return u.trim(); }).filter(function(u){ return u !== '' && u.toLowerCase() !== 'null'; });
}

// Muestra recuadro 🐒 (sin fotos), imagen simple (1 foto) o carrusel (varias).
export function ProductImageCarousel(props: { urls: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
  const urls = props.urls;
  const actual = Math.min(index, Math.max(urls.length - 1, 0));
  if (urls.length === 0) {
    return (
      <div data-testid="product-image-empty" style={{ width:'100%', aspectRatio:'1 / 1', maxHeight:'260px', borderRadius:'18px', background:'#F5F5F5', marginBottom:'16px', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'64px', color:'var(--color-green)' }}><Icono e="🐒" size={64} strokeWidth={1.6} /></div>
    );
  }
  const btn = { position:'absolute' as const, top:'50%', transform:'translateY(-50%)', width:'38px', height:'38px', borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.58)', color:'white', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' };
  return (
    <div style={{ position:'relative', height:'200px', borderRadius:'18px', background:'#F5F5F5', marginBottom:'16px', overflow:'hidden' }}>
      <img src={urls[actual]} alt={props.alt + ' - foto ' + (actual + 1)} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
      {urls.length > 1 && (
        <>
          <button type="button" aria-label="Foto anterior" onClick={function(){ setIndex((actual - 1 + urls.length) % urls.length); }} style={{ ...btn, left:'10px' }}>
            <ChevronLeft style={{ width:'20px', height:'20px' }} />
          </button>
          <button type="button" aria-label="Foto siguiente" onClick={function(){ setIndex((actual + 1) % urls.length); }} style={{ ...btn, right:'10px' }}>
            <ChevronRight style={{ width:'20px', height:'20px' }} />
          </button>
          <div aria-label="Indicadores de fotos" style={{ position:'absolute', left:0, right:0, bottom:'10px', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px' }}>
            {urls.map(function(_, i){ return (
              <button key={i} type="button" aria-label={'Mostrar foto ' + (i + 1)} aria-pressed={actual === i} onClick={function(){ setIndex(i); }}
                style={{ width:actual === i ? '18px' : '8px', height:'8px', padding:0, border:0, borderRadius:'999px', background:actual === i ? '#fff' : 'rgba(255,255,255,0.65)', cursor:'pointer' }} />
            ); })}
          </div>
          <span aria-live="polite" style={{ position:'absolute', top:'10px', right:'10px', padding:'4px 8px', borderRadius:'999px', background:'rgba(0,0,0,0.58)', color:'white', fontSize:'11px', fontWeight:800 }}>
            {actual + 1} / {urls.length}
          </span>
        </>
      )}
    </div>
  );
}

export default function ChanguiShopping(props: Props) {
  const [productos, setProductos]   = useState<Producto[]>([]);
  const [loading, setLoading]       = useState(true);
  const [catActiva, setCatActiva]   = useState('todos');
  const [search, setSearch]         = useState('');
  const [detalle, setDetalle]       = useState<Producto | null>(null);
  const isDark = props.theme === 'dark';
  const fotosDetalle = parseImageUrls(detalle?.fotos?.join(','));

  function abrirDetalle(producto: Producto) {
    setDetalle(producto);
  }

  function cerrarDetalle() {
    setDetalle(null);
  }

  const fetchProductos = useCallback(async function() {
    setLoading(true);
    try {
      let q = supabase.from('changuishopping').select('*').eq('activo', true).order('es_destacado', { ascending:false }).order('nombre');
      if (catActiva !== 'todos') q = q.eq('categoria', catActiva);
      const { data } = await q;
      setProductos(data ?? []);
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }, [catActiva]);

  useEffect(function(){ fetchProductos(); }, [fetchProductos]);

  const filtrados = search.trim() === '' ? productos : productos.filter(function(p){
    return p.nombre.toLowerCase().includes(search.toLowerCase()) || (p.subcategoria ?? '').toLowerCase().includes(search.toLowerCase());
  });

  const destacados = filtrados.filter(function(p){ return p.es_destacado; });
  const normales   = filtrados.filter(function(p){ return !p.es_destacado; });

  function descuento(p: Producto): number | null {
    if (!p.precio_original || p.precio_original <= p.precio) return null;
    return Math.round((1 - p.precio / p.precio_original) * 100);
  }

  function abrirWhatsApp(p: Producto) {
    const msg = '🛍️ *ChanguiShopping*\nQuiero ordenar:\n*' + p.nombre + '*\nPrecio: $' + p.precio.toLocaleString('es-MX') + '\nEntrega: ' + p.tiempo_entrega;
    window.open('https://wa.me/522223339999?text=' + encodeURIComponent(msg), '_blank');
  }

  const card = isDark ? '#16161e' : '#ffffff';

  return (
    <div className="ce-pantalla" style={{ minHeight:'100vh', background:'var(--bg-base)', color:'var(--text-primary)', fontFamily:'system-ui,sans-serif', maxWidth:'480px', margin:'0 auto' }}>

      {/* Header */}
      <div style={{ position:'sticky', top:0, zIndex:50, background:'var(--bg-nav)', backdropFilter:'blur(20px)', borderBottom:'1px solid var(--border-subtle)', padding:'14px 16px 12px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
            <button onClick={props.onVolver} style={{ width:'36px', height:'36px', borderRadius:'12px', background:isDark?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.06)', border:'none', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
              <ArrowLeft style={{ width:'18px', height:'18px', color:'var(--text-primary)' }} />
            </button>
            <div>
              <p style={{ fontSize:'10px', color:'var(--color-red)', fontWeight:900, textTransform:'uppercase', letterSpacing:'0.15em', margin:0 }}><Icono e="🐉" size={11} style={{ marginRight: '6px', verticalAlign: '-2px' }} />Red Dragon · Envíos desde China</p>
              <h1 style={{ fontSize:'18px', fontWeight:900, color:'var(--text-primary)', margin:0 }}>ChanguiShopping <Icono e="🛍" size={18} style={{ verticalAlign: '-3px', color: 'var(--color-green)' }} /></h1>
            </div>
          </div>
          <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
        </div>
        <div style={{ position:'relative', marginBottom:'10px' }}>
          <Search style={{ position:'absolute', left:'13px', top:'50%', transform:'translateY(-50%)', width:'15px', height:'15px', color:'var(--text-muted)', pointerEvents:'none' }} />
          <input type="text" placeholder="Buscar productos..." value={search}
            onChange={function(e){ setSearch(e.target.value); }}
            style={{ width:'100%', boxSizing:'border-box', background:isDark?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.04)', border:'1px solid var(--border-subtle)', borderRadius:'14px', padding:'10px 10px 10px 36px', color:'var(--text-primary)', fontSize:'13px', outline:'none' }} />
          {search && <button onClick={function(){ setSearch(''); }} style={{ position:'absolute', right:'10px', top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer' }}>
            <X style={{ width:'14px', height:'14px', color:'var(--text-muted)' }} />
          </button>}
        </div>
        <div style={{ display:'flex', gap:'8px', overflowX:'auto', scrollbarWidth:'none', paddingBottom:'2px' }}>
          {CATEGORIAS.map(function(cat){
            const activa = catActiva === cat.id;
            return (
              <button key={cat.id} onClick={function(){ setCatActiva(cat.id); }}
                style={{ display:'flex', alignItems:'center', gap:'5px', padding:'6px 14px', borderRadius:'20px', border:activa?'none':'1px solid var(--border-subtle)', background:activa?'var(--color-green)':'transparent', color:activa?'white':'var(--text-muted)', fontSize:'12px', fontWeight:activa?800:500, cursor:'pointer', whiteSpace:'nowrap' }}>
                <Icono e={cat.emoji} size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />{cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ padding:'16px', paddingBottom:'100px' }}>

        {/* Banner */}
        <div style={{ borderRadius:'18px', background:'linear-gradient(135deg,#7f1d1d,#dc2626)', padding:'18px 20px', marginBottom:'20px', position:'relative', overflow:'hidden' }}>
          <div style={{ position:'absolute', right:'-10px', top:'-10px', width:'80px', height:'80px', borderRadius:'50%', background:'rgba(255,255,255,0.1)' }} />
          <p style={{ fontSize:'10px', fontWeight:900, color:'rgba(255,255,255,0.6)', textTransform:'uppercase', letterSpacing:'0.2em', margin:'0 0 4px 0' }}><Icono e="🐉" size={11} style={{ marginRight: '6px', verticalAlign: '-2px' }} />Proveedor directo</p>
          <h2 style={{ fontSize:'18px', fontWeight:900, color:'white', margin:'0 0 4px 0' }}>Precios de fábrica</h2>
          <p style={{ fontSize:'12px', color:'rgba(255,255,255,0.7)', margin:0 }}>Sin intermediarios · Envío directo desde China</p>
        </div>

        {loading && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
            {[1,2,3,4].map(function(i){
              return <div key={i} style={{ borderRadius:'16px', overflow:'hidden', background:card, border:'1px solid var(--border-subtle)' }}>
                <div className="skeleton" style={{ height:'160px' }} />
                <div style={{ padding:'10px', display:'flex', flexDirection:'column', gap:'6px' }}>
                  <div className="skeleton" style={{ height:'12px', width:'80%' }} />
                  <div className="skeleton" style={{ height:'14px', width:'40%' }} />
                </div>
              </div>;
            })}
          </div>
        )}

        {/* Destacados */}
        {!loading && destacados.length > 0 && (
          <div style={{ marginBottom:'20px' }}>
            <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 12px 0' }}><Icono e="⭐" size={14} style={{ color: 'var(--color-yellow)', marginRight: '6px', verticalAlign: '-2px' }} />Más vendidos</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
              {destacados.map(function(p){ return <TarjetaProducto key={p.id} producto={p} card={card} onClick={function(){ abrirDetalle(p); }} descuento={descuento(p)} />; })}
            </div>
          </div>
        )}

        {/* Todos */}
        {!loading && normales.length > 0 && (
          <div>
            <p style={{ fontSize:'13px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 12px 0' }}>Todos los productos</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
              {normales.map(function(p){ return <TarjetaProducto key={p.id} producto={p} card={card} onClick={function(){ abrirDetalle(p); }} descuento={descuento(p)} />; })}
            </div>
          </div>
        )}

        {!loading && filtrados.length === 0 && (
          <div style={{ textAlign:'center', padding:'60px 24px' }}>
            <p style={{ marginBottom:'12px', color:'var(--text-muted)' }}><Icono e="🔍" size={40} strokeWidth={1.8} /></p>
            <p style={{ color:'var(--text-muted)' }}>Sin productos en esta categoría</p>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div style={{ position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:'480px', zIndex:90, background:'var(--bg-nav)', backdropFilter:'blur(20px)', borderTop:'1px solid var(--border-subtle)', padding:'8px 8px calc(8px + env(safe-area-inset-bottom, 0px))', display:'flex', justifyContent:'space-around' }}>
        {([
          { key:'inicio',    label:'Inicio',     emoji:'🍽️', onClick: function(){ props.onIrDashboard && props.onIrDashboard(); } },
          { key:'tiendita',  label:'Tiendita',   emoji:'🛒', onClick: function(){ props.onIrDashboard && props.onIrDashboard(); } },
          { key:'shopping',  label:'Shopping',   emoji:'🛍️', onClick: function(){} },
          { key:'bazar',     label:'Bazar',      emoji:'🏠', onClick: function(){ props.onIrBazar     && props.onIrBazar();     } },
          { key:'directorio',label:'Directorio', emoji:'📞', onClick: function(){ props.onIrServicios && props.onIrServicios(); } },
        ] as const).map(function(it){
          const activo = it.key === 'shopping';
          return (
            <button key={it.key} onClick={it.onClick}
              style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:'2px', padding:'6px 2px', background:'transparent', border:'none', cursor:'pointer', color: activo ? 'var(--color-green)' : 'var(--text-muted)' }}>
              <Icono e={it.key === 'bazar' ? '🏘' : it.key === 'directorio' ? '📇' : it.emoji} size={22} />
              <span style={{ fontSize:'9px', fontWeight:800, letterSpacing:'0.04em' }}>{it.label}</span>
            </button>
          );
        })}
      </div>

      {/* Modal detalle producto */}
      {detalle && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', zIndex:400, display:'flex', alignItems:'flex-end' }} onClick={cerrarDetalle}>
          <div style={{ width:'100%', maxWidth:'480px', margin:'0 auto', background:'var(--bg-card)', borderRadius:'28px 28px 0 0', padding:'24px 20px 40px', maxHeight:'85vh', overflowY:'auto' }}
            onClick={function(e){ e.stopPropagation(); }}>
            <div style={{ width:'40px', height:'4px', borderRadius:'2px', background:'var(--border-medium)', margin:'0 auto 20px' }} />

            <ProductImageCarousel key={detalle.id} urls={fotosDetalle} alt={detalle.nombre} />

            {detalle.subcategoria && <span style={{ fontSize:'11px', padding:'4px 10px', borderRadius:'20px', background:'var(--color-red-dim)', color:'var(--color-red)', fontWeight:700 }}>{detalle.subcategoria}</span>}
            <h2 style={{ fontSize:'20px', fontWeight:900, color:'var(--text-primary)', margin:'10px 0 8px 0' }}>{detalle.nombre}</h2>
            {detalle.descripcion && <p style={{ fontSize:'13px', color:'var(--text-muted)', lineHeight:1.6, margin:'0 0 16px 0' }}>{detalle.descripcion}</p>}

            <div style={{ display:'flex', alignItems:'baseline', gap:'10px', marginBottom:'8px' }}>
              <span style={{ fontSize:'28px', fontWeight:900, color:'var(--color-yellow)' }}>${detalle.precio.toLocaleString('es-MX')}</span>
              {detalle.precio_original && <span style={{ fontSize:'16px', color:'var(--text-muted)', textDecoration:'line-through' }}>${detalle.precio_original.toLocaleString('es-MX')}</span>}
              {descuento(detalle) && <span style={{ fontSize:'12px', padding:'3px 8px', borderRadius:'8px', background:'var(--color-green-dim)', color:'var(--color-green)', fontWeight:800 }}>-{descuento(detalle)}%</span>}
            </div>

            <div style={{ display:'flex', gap:'8px', marginBottom:'20px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:'5px', padding:'8px 12px', borderRadius:'10px', background:'var(--bg-base)', border:'1px solid var(--border-subtle)' }}>
                <Truck style={{ width:'14px', height:'14px', color:'var(--text-muted)' }} />
                <span style={{ fontSize:'12px', color:'var(--text-muted)', fontWeight:600 }}>{detalle.tiempo_entrega}</span>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:'5px', padding:'8px 12px', borderRadius:'10px', background:'var(--bg-base)', border:'1px solid var(--border-subtle)' }}>
                <Package style={{ width:'14px', height:'14px', color:'var(--text-muted)' }} />
                <span style={{ fontSize:'12px', color:'var(--text-muted)', fontWeight:600 }}>Stock: {detalle.stock}</span>
              </div>
            </div>

            <button onClick={function(){ abrirWhatsApp(detalle); }}
              style={{ width:'100%', background:'#25D366', color:'white', fontWeight:900, fontSize:'14px', padding:'16px', borderRadius:'16px', border:'none', cursor:'pointer', boxShadow:'0 8px 24px rgba(37,211,102,0.35)' }}>
              <Icono e="💬" size={16} style={{ marginRight: '6px', verticalAlign: '-2px' }} />Ordenar por WhatsApp
            </button>
            <p style={{ textAlign:'center', fontSize:'11px', color:'var(--text-muted)', marginTop:'10px' }}>
              <Icono e="🐉" size={12} style={{ marginRight: '6px', verticalAlign: '-2px' }} />Proveedor: {detalle.proveedor} · Pago contra entrega disponible
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function TarjetaProducto(props: { producto: Producto; card: string; onClick: () => void; descuento: number | null }) {
  const p = props.producto;
  return (
    <div onClick={props.onClick} style={{ borderRadius:'16px', overflow:'hidden', background:props.card, border:'1px solid var(--border-subtle)', cursor:'pointer', boxShadow:'var(--shadow-card)' }}>
      <div style={{ height:'150px', background:'linear-gradient(135deg,#7f1d1d,#dc2626)', position:'relative', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'40px', overflow:'hidden' }}>
        {p.fotos && p.fotos.length > 0
          ? <img src={p.fotos[0]} alt={p.nombre} style={{ width:'100%', height:'100%', objectFit:'cover' }} />
          : <span style={{ color: 'rgba(255,255,255,.85)' }}><Icono e="🛍" size={40} strokeWidth={1.8} /></span>
        }
        {props.descuento && (
          <div style={{ position:'absolute', top:'8px', left:'8px', padding:'3px 8px', borderRadius:'8px', background:'#ef4444', color:'white', fontSize:'10px', fontWeight:900 }}>
            -{props.descuento}%
          </div>
        )}
        {p.es_destacado && (
          <div style={{ position:'absolute', top:'8px', right:'8px', padding:'3px 8px', borderRadius:'8px', background:'var(--color-yellow)', color:'#020617', fontSize:'10px', fontWeight:900 }}>
            <Icono e="⭐" size={12} />
          </div>
        )}
      </div>
      <div style={{ padding:'10px 12px 12px' }}>
        <p style={{ fontSize:'12px', fontWeight:800, color:'var(--text-primary)', margin:'0 0 2px 0', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.nombre}</p>
        <p style={{ fontSize:'10px', color:'var(--text-muted)', margin:'0 0 6px 0' }}>⏱ {p.tiempo_entrega}</p>
        <div style={{ display:'flex', alignItems:'baseline', gap:'5px' }}>
          <span style={{ fontSize:'15px', fontWeight:900, color:'var(--color-yellow)' }}>${p.precio.toLocaleString('es-MX')}</span>
          {p.precio_original && <span style={{ fontSize:'11px', color:'var(--text-muted)', textDecoration:'line-through' }}>${p.precio_original.toLocaleString('es-MX')}</span>}
        </div>
      </div>
    </div>
  );
}
