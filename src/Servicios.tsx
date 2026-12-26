/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback } from 'react';
import { Icono } from "./components/Icono";
import { BarraInferior, Cabecera, Fallo, Filtros, Mundo, Vacio, type Destino } from "./components/Mundo";
import SmartImg from "./components/SmartImg";
import { enlaceWhatsApp, mensajeInteres } from "./enlaceWhatsApp";
import { MessageCircle, Phone, Star, X } from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import type { AppSession, Theme } from './App';

interface Servicio {
  id:           string;
  nombre:       string;
  categoria:    string;
  descripcion:  string | null;
  telefono:     string | null;
  whatsapp:     string | null;
  calificacion: number | null;
  activo:       boolean;
  imagen_url:   string | null;
  precio_desde: number | null;
  precio_hasta: number | null;
}

interface ServiciosProps {
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
  onIrDashboard?: (d?: Destino) => void;
  onIrBazar?:     () => void;
  onIrShopping?:  () => void;
}

const CATEGORIAS_SERV = [
  'Todos','Plomería','Electricidad','Cerrajería','Jardinería',
  'Limpieza','Fumigación','Pintura','Climatización','Mudanzas',
  'Médico','Veterinaria','Educación','Legal','Contabilidad','Fotografía',
];

const EMOJI_SERV: Record<string, string> = {
  'Plomería':'🔧','Electricidad':'⚡','Cerrajería':'🔑','Jardinería':'🌿',
  'Limpieza':'🧹','Fumigación':'🪲','Pintura':'🎨','Climatización':'❄️',
  'Mudanzas':'📦','Médico':'🩺','Veterinaria':'🐾','Educación':'📚',
  'Legal':'⚖️','Contabilidad':'📊','Fotografía':'📸',
};

export default function Servicios(props: ServiciosProps) {
  const [servicios, setServicios]   = useState<Servicio[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [catActiva, setCatActiva]   = useState('Todos');
  const [search, setSearch]         = useState('');
  const [detalle, setDetalle]       = useState<Servicio | null>(null);

  const fetchServicios = useCallback(async function(){
    setLoading(true); setError('');
    try {
      let q = supabase.from('servicios').select('*').eq('activo', true).order('calificacion', {ascending:false});
      if (catActiva !== 'Todos') q = q.eq('categoria', catActiva);
      const { data, error: err } = await q;
      if (err) throw err;
      setServicios(data ?? []);
    } catch(e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [catActiva]);

  useEffect(function(){ fetchServicios(); }, [fetchServicios]);

  const filtrados = search.trim() === '' ? servicios : servicios.filter(function(s){
    return s.nombre.toLowerCase().includes(search.toLowerCase()) || s.categoria.toLowerCase().includes(search.toLowerCase());
  });

  function ir(d: Destino) {
    if (d === "shopping") { props.onIrShopping && props.onIrShopping(); }
    else if (d === "bazar") { props.onIrBazar && props.onIrBazar(); }
    else { props.onIrDashboard && props.onIrDashboard(d); }
  }

  function acciones(s: Servicio) {
    if (!s.whatsapp && !s.telefono) return null;
    return (
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {s.whatsapp && (
          <a className="mu-boton wa ce-press" style={{ flex: "1 1 120px", width: "auto" }} target="_blank" rel="noreferrer"
            href={enlaceWhatsApp(s.whatsapp, mensajeInteres("su servicio de " + s.categoria, s.nombre))} aria-label={"Escribir a " + s.nombre + " por WhatsApp"}>
            <MessageCircle size={18} aria-hidden="true" /> WhatsApp
          </a>
        )}
        {s.telefono && <a className="mu-boton ce-press" style={{ flex: "1 1 120px", width: "auto" }} href={"tel:" + s.telefono} aria-label={"Llamar a " + s.nombre}><Phone size={18} aria-hidden="true" /> Llamar</a>}
      </div>
    );
  }
  function precios(s: Servicio): string {
    const p = [s.precio_desde, s.precio_hasta].filter(function (x) { return x != null && x > 0; }).map(function (x) { return "$" + Number(x).toLocaleString("es-MX"); });
    return p.length === 2 ? p.join(" a ") : p.length === 1 ? (s.precio_desde ? "Desde " : "Hasta ") + p[0] : "";
  }
  function ficha(s: Servicio, tam: number) {
    return (
      <span style={{ position: "relative", width: tam + "px", height: tam + "px", flexShrink: 0, display: "grid", placeItems: "center", overflow: "hidden", borderRadius: "18px", background: "#FED711", color: "#14231B" }}>
        {s.imagen_url ? <SmartImg src={s.imagen_url} alt="" fallback={<Icono e={EMOJI_SERV[s.categoria] ?? "🔧"} size={tam * 0.46} />} /> : <Icono e={EMOJI_SERV[s.categoria] ?? "🔧"} size={tam * 0.46} />}
      </span>
    );
  }

  return (
    <Mundo mundo="guia">
      <Cabecera mundo="guia" titulo="Directorio Telefónico" texto="Oficios y servicios cerca de ti." onVolver={props.onVolver} tema={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />} />
      <Filtros buscar="Buscar un servicio" valor={search} onBuscar={setSearch} activa={catActiva} onElegir={setCatActiva}
        opciones={CATEGORIAS_SERV.map(function (c) { return { id: c, label: c, icono: c === "Todos" ? "📇" : EMOJI_SERV[c] ?? "🔧" }; })} />

      <div className="mu-cuerpo">
        {loading && [1, 2, 3].map(function (i) {
          return <div key={i} className="mu-tarjeta" style={{ flexDirection: "row", gap: "14px", padding: "16px", marginBottom: "12px" }}><div className="skeleton" style={{ width: "58px", height: "58px", borderRadius: "18px", flexShrink: 0 }} /><div style={{ flex: 1, display: "grid", gap: "10px", alignContent: "center" }}><div className="skeleton" style={{ height: "16px", width: "65%" }} /><div className="skeleton" style={{ height: "14px", width: "40%" }} /></div></div>;
        })}
        {!loading && error && <Fallo que="el directorio" onReintentar={fetchServicios} />}
        {!loading && !error && filtrados.length === 0 && (
          <Vacio titulo={search.trim() ? "Sin resultados" : "Aún no hay números aquí"} texto={search.trim() ? "No encontramos «" + search + "» en el directorio." : "Todavía no hay servicios registrados en esta categoría."}>
            {(search.trim() !== "" || catActiva !== "Todos") && <button type="button" className="mu-boton ce-press" onClick={function () { setSearch(""); setCatActiva("Todos"); }}>Ver todo el directorio</button>}
          </Vacio>
        )}
        <div className="ce-cascada">
          {!loading && !error && filtrados.map(function (s) {
            return (
              <article key={s.id} className="mu-tarjeta" style={{ padding: "14px", marginBottom: "12px", gap: "12px" }}>
                <button type="button" aria-label={"Ver detalles de " + s.nombre} onClick={function () { setDetalle(s); }} style={{ display: "flex", alignItems: "center", gap: "14px", width: "100%", textAlign: "left", color: "inherit" }}>
                  {ficha(s, 58)}
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: "17px", lineHeight: 1.2, fontWeight: 800 }}>{s.nombre}</span>
                    <span className="mu-nota" style={{ display: "block", marginTop: "3px" }}>{s.categoria}{precios(s) ? " · " + precios(s) : ""}</span>
                    {s.calificacion != null && <span style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "3px", fontSize: "14px", fontWeight: 750 }}><Star size={15} fill="#FED711" color="#8A6D00" strokeWidth={1.5} aria-hidden="true" />{Number(s.calificacion).toFixed(1)}</span>}
                  </span>
                </button>
                {acciones(s)}
              </article>
            );
          })}
        </div>
      </div>

      {detalle && (
        <div className="mu-velo ce-velo" onClick={function () { setDetalle(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="directorio-detalle" className="mu-hoja ce-hoja" onClick={function (e) { e.stopPropagation(); }}>
            <button type="button" aria-label="Cerrar" className="mu-cerrar" onClick={function () { setDetalle(null); }}><X size={20} /></button>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", margin: "0 50px 18px 0" }}>
              {ficha(detalle, 74)}
              <div style={{ minWidth: 0 }}><h2 id="directorio-detalle" style={{ padding: 0 }}>{detalle.nombre}</h2><p className="mu-nota" style={{ marginTop: "4px", fontSize: "15px" }}>{detalle.categoria}{detalle.calificacion != null ? " · ★ " + Number(detalle.calificacion).toFixed(1) : ""}</p></div>
            </div>
            {detalle.descripcion && <p style={{ fontSize: "16px", lineHeight: 1.55, color: "var(--text-secondary)", marginBottom: "16px" }}>{detalle.descripcion}</p>}
            {precios(detalle) && <p style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", padding: "14px 16px", marginBottom: "18px", borderRadius: "16px", background: "var(--mu-dim)", fontSize: "15px" }}>Precio estimado<span className="mu-precio">{precios(detalle)}</span></p>}
            <div className="ce-pie">{acciones(detalle) ?? <p className="mu-nota">Este servicio aún no publica su contacto.</p>}</div>
          </section>
        </div>
      )}

      <BarraInferior activo="servicios" onIr={ir} />
    </Mundo>
  );
}
