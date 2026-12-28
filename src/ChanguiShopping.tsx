/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback } from 'react';
import { Icono } from "./components/Icono";
import { BarraInferior, Cabecera, Fallo, Filtros, Mundo, SinFoto, Vacio, type Destino } from "./components/Mundo";
import SmartImg from "./components/SmartImg";
import { ChevronLeft, ChevronRight, MessageCircle, Package, Truck, X } from 'lucide-react';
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
  onIrDashboard?: (d?: Destino) => void;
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

// Muestra el recuadro de la sección (sin fotos), imagen simple (1 foto) o carrusel (varias).
export function ProductImageCarousel(props: { urls: string[]; alt: string; vacio?: React.ReactNode; fondoVacio?: string }) {
  const [index, setIndex] = useState(0);
  const urls = props.urls;
  const actual = Math.min(index, Math.max(urls.length - 1, 0));
  if (urls.length === 0) {
    return (
      <div data-testid="product-image-empty" className="mu-carton" style={{ position:'relative', width:'100%', height:'230px', borderRadius:'18px', marginBottom:'16px', overflow:'hidden', ...(props.vacio ? { height:'190px', display:'grid', placeItems:'center', background: props.fondoVacio } : {}) }}>{props.vacio ?? <SinFoto icono="📦" />}</div>
    );
  }
  const btn = { position:'absolute' as const, top:'50%', transform:'translateY(-50%)', width:'44px', height:'44px', borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.58)', color:'white', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' };
  return (
    <div style={{ position:'relative', height:'250px', borderRadius:'18px', background:'#F5F5F5', marginBottom:'16px', overflow:'hidden' }}>
      <img src={urls[actual]} alt={props.alt + ' - foto ' + (actual + 1)} style={{ width:'100%', height:'100%', objectFit:'contain' }} />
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
          <span aria-live="polite" style={{ position:'absolute', top:'10px', right:'10px', padding:'4px 8px', borderRadius:'999px', background:'rgba(0,0,0,0.58)', color:'white', fontSize:'14px', fontWeight:800 }}>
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
  const [fallo, setFallo]           = useState(false);
  const [catActiva, setCatActiva]   = useState('todos');
  const [search, setSearch]         = useState('');
  const [detalle, setDetalle]       = useState<Producto | null>(null);
  const fotosDetalle = parseImageUrls(detalle?.fotos?.join(','));

  function abrirDetalle(producto: Producto) {
    setDetalle(producto);
  }

  function cerrarDetalle() {
    setDetalle(null);
  }

  const fetchProductos = useCallback(async function() {
    setLoading(true); setFallo(false);
    try {
      let q = supabase.from('changuishopping').select('*').eq('activo', true).order('es_destacado', { ascending:false }).order('nombre');
      if (catActiva !== 'todos') q = q.eq('categoria', catActiva);
      const { data, error } = await q;
      if (error) throw error;
      setProductos(data ?? []);
    } catch(e) { console.error(e); setFallo(true); }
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
    const msg = '🛍️ *ChanguiShopping*\nHola, Changuito. Vengo de la app Changuito Express y quiero ordenar:\n*' + p.nombre + '*\nPrecio: $' + p.precio.toLocaleString('es-MX') + '\nEntrega: ' + p.tiempo_entrega;
    window.open('https://wa.me/522223339999?text=' + encodeURIComponent(msg), '_blank');
  }

  function ir(d: Destino) {
    if (d === "bazar") { props.onIrBazar && props.onIrBazar(); }
    else if (d === "servicios") { props.onIrServicios && props.onIrServicios(); }
    else { props.onIrDashboard && props.onIrDashboard(d); }
  }

  return (
    <Mundo mundo="carton">
      <Cabecera mundo="carton" titulo="Changui Shopping" texto="Red Dragon · Envíos directos desde China." onVolver={props.onVolver} tema={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />} />
      <Filtros buscar="Buscar productos" valor={search} onBuscar={setSearch} activa={catActiva} onElegir={setCatActiva}
        opciones={CATEGORIAS.map(function (c) { return { id: c.id, label: c.label, icono: c.emoji }; })} />

      <div className="mu-cuerpo">
        {loading && (
          <div className="mu-rejilla" aria-busy="true" aria-label="Cargando">
            {[1, 2, 3, 4].map(function (i) {
              return <div key={i} className="mu-tarjeta"><div className="skeleton" style={{ height: "148px", borderRadius: 0 }} /><div className="mu-info"><div className="skeleton" style={{ height: "15px", width: "85%" }} /><div className="skeleton" style={{ height: "20px", width: "45%" }} /></div></div>;
            })}
          </div>
        )}
        {!loading && fallo && <Fallo que="los productos" onReintentar={fetchProductos} />}
        {!loading && !fallo && destacados.length > 0 && (
          <section style={{ marginBottom: "26px" }}>
            <h2 style={{ marginBottom: "12px" }}>Más vendidos</h2>
            <div className="mu-rejilla ce-cascada">{destacados.map(function (p) { return <TarjetaProducto key={p.id} producto={p} onClick={function () { abrirDetalle(p); }} descuento={descuento(p)} />; })}</div>
          </section>
        )}
        {!loading && !fallo && normales.length > 0 && (
          <section>
            <h2 style={{ marginBottom: "12px" }}>Todos los productos</h2>
            <div className="mu-rejilla ce-cascada">{normales.map(function (p) { return <TarjetaProducto key={p.id} producto={p} onClick={function () { abrirDetalle(p); }} descuento={descuento(p)} />; })}</div>
          </section>
        )}
        {!loading && !fallo && filtrados.length === 0 && (
          <Vacio titulo={search.trim() ? "Sin resultados" : "Caja vacía por ahora"} texto={search.trim() ? "No encontramos «" + search + "»." : "Todavía no hay productos en esta categoría."}>
            {(search.trim() !== "" || catActiva !== "todos") && <button type="button" className="mu-boton ce-press" onClick={function () { setSearch(""); setCatActiva("todos"); }}>Ver todos los productos</button>}
          </Vacio>
        )}
      </div>

      {detalle && (
        <div className="mu-velo ce-velo" onClick={cerrarDetalle}>
          <section role="dialog" aria-modal="true" aria-labelledby="shopping-detalle" className="mu-hoja ce-hoja" onClick={function (e) { e.stopPropagation(); }}>
            <button type="button" aria-label="Cerrar" className="mu-cerrar" onClick={cerrarDetalle}><X size={20} /></button>
            <ProductImageCarousel key={detalle.id} urls={fotosDetalle} alt={detalle.nombre} />
            {detalle.subcategoria && <p className="mu-nota">{detalle.subcategoria}</p>}
            <h2 id="shopping-detalle" style={{ margin: "4px 0 10px", paddingRight: 0 }}>{detalle.nombre}</h2>
            {detalle.descripcion && <p style={{ fontSize: "16px", lineHeight: 1.55, color: "var(--text-secondary)", marginBottom: "14px" }}>{detalle.descripcion}</p>}
            <p style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", marginBottom: "10px", fontSize: "15px", fontWeight: 650, color: "var(--text-secondary)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "7px" }}><Truck size={18} aria-hidden="true" />{detalle.tiempo_entrega}</span>
              <span style={{ display: "flex", alignItems: "center", gap: "7px" }}><Package size={18} aria-hidden="true" />{detalle.stock} en existencia</span>
            </p>
            <p className="mu-nota" style={{ marginBottom: "18px" }}>Proveedor: {detalle.proveedor}. Pago contra entrega disponible.</p>
            <div className="ce-pie">
              <p style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "4px 10px", marginBottom: "12px" }}>
                <span className="mu-precio" style={{ fontSize: "28px" }}>${detalle.precio.toLocaleString("es-MX")}</span>
                {detalle.precio_original && detalle.precio_original > detalle.precio && <s style={{ fontSize: "17px", color: "var(--text-muted)" }}>${detalle.precio_original.toLocaleString("es-MX")}</s>}
                {descuento(detalle) && <span style={{ padding: "3px 9px", borderRadius: "8px", background: "#D9000D", color: "#ffffff", fontSize: "14px", fontWeight: 800 }}>-{descuento(detalle)}%</span>}
              </p>
              <button type="button" className="mu-boton wa ce-press" style={{ minHeight: "56px", fontSize: "17px" }} onClick={function () { abrirWhatsApp(detalle); }}><MessageCircle size={20} aria-hidden="true" /> Ordenar por WhatsApp</button>
            </div>
          </section>
        </div>
      )}

      <BarraInferior activo="shopping" onIr={ir} />
    </Mundo>
  );
}

function TarjetaProducto(props: { producto: Producto; onClick: () => void; descuento: number | null }) {
  const p = props.producto;
  const icono = CATEGORIAS.find(function (c) { return c.id === p.categoria; })?.emoji ?? "📦";
  const foto = parseImageUrls(p.fotos?.join(","))[0];
  return (
    <button type="button" onClick={props.onClick} className="mu-tarjeta ce-card-press">
      <span className="mu-foto">
        {foto ? <SmartImg src={foto} alt={p.nombre} fallback={<SinFoto icono={icono} />} /> : <SinFoto icono={icono} />}
        {props.descuento && <span className="mu-sello">-{props.descuento}%</span>}
      </span>
      <span className="mu-info">
        <span className="mu-nombre">{p.nombre}</span>
        <span className="mu-nota">{p.tiempo_entrega}</span>
        <span style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "2px 7px", marginTop: "auto" }}>
          <span className="mu-precio">${p.precio.toLocaleString("es-MX")}</span>
          {p.precio_original && p.precio_original > p.precio && <s className="mu-nota">${p.precio_original.toLocaleString("es-MX")}</s>}
        </span>
      </span>
    </button>
  );
}
