/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Icono } from "./components/Icono";
import { Cabecera, Fallo, Filtros, Mundo, SinFoto, Vacio } from "./components/Mundo";
import SmartImg from "./components/SmartImg";
import { enlaceWhatsApp, mensajeInteres } from "./enlaceWhatsApp";
import { MapPin, MessageCircle, Plus, X } from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import type { AppSession, Theme } from './App';

interface Inmueble {
  id:             string;
  vendedor_id:    string;
  vendedor_email: string;
  titulo:         string;
  descripcion:    string | null;
  precio:         number | null;
  categoria:      string;
  fotos:          string[] | null;
  estado:         string;
  es_gratis:      boolean;
  contacto_wa:    string | null;
  cluster:        string | null;
  created_at:     string;
}

interface Props {
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
}

const TIPOS_INMUEBLE = [
  { id: 'todos',   label: 'Todos' },
  { id: 'casa',    label: 'Casas' },
  { id: 'depa',    label: 'Depas' },
  { id: 'terreno', label: 'Terrenos' },
  { id: 'local',   label: 'Locales' },
];

export default function BienesRaices(props: Props) {
  const [items, setItems]         = useState<Inmueble[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [tipo, setTipo]           = useState('todos');
  const [search, setSearch]       = useState('');
  const [modalAbierto, setModal]  = useState(false);
  const [form, setForm]           = useState({ titulo: '', descripcion: '', precio: '', contacto_wa: '', tipo_sub: 'casa', recamaras: '', banos: '', amueblado: 'no' });
  const [solicitando, setSolicitando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fotosFiles, setFotosFiles]   = useState<File[]>([]);
  const [fotosPreview, setFotosPreview] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rol         = props.session.user.rol ?? 'cliente';
  const puedePublicar = rol === 'admin' || rol === 'admin_inmuebles' || rol === 'admin_bazar' || rol === 'agente_inmuebles';

  const fetchItems = useCallback(async function() {
    setLoading(true); setError('');
    try {
      const { data, error: err } = await supabase
        .from('bazar_items')
        .select('*')
        .eq('categoria', 'inmuebles')
        .eq('estado', 'activo')
        .order('created_at', { ascending: false });
      if (err) throw err;
      setItems(data ?? []);
    } catch(e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(function() { fetchItems(); }, [fetchItems]);

  async function solicitarRolInmuebles() {
    setSolicitando(true);
    try {
      const { error } = await supabase.from('solicitudes_rol').insert({
        user_id:    props.session.user.id,
        email:      props.session.user.email ?? '',
        rol_pedido: 'agente_inmuebles',
      });
      if (error) throw error;
      alert('✅ Solicitud enviada. El administrador revisará tu solicitud y te notificará.');
    } catch(e: any) { alert('Error: ' + e.message); }
    finally { setSolicitando(false); }
  }

  async function subirFotos(archivos: File[]): Promise<string[]> {
    const urls: string[] = [];
    for (let i = 0; i < archivos.length; i++) {
      const archivo = archivos[i];
      const ext  = archivo.name.split('.').pop() ?? 'jpg';
      const ruta = 'inmuebles/' + Date.now() + '_' + i + '.' + ext;
      const { data, error } = await supabase.storage
        .from('changuito-fotos')
        .upload(ruta, archivo, { cacheControl: '3600', upsert: false });
      if (!error && data) {
        const { data: pub } = supabase.storage.from('changuito-fotos').getPublicUrl(data.path);
        urls.push(pub.publicUrl);
      }
    }
    return urls;
  }

  async function publicar() {
    if (!form.titulo.trim()) return;
    setGuardando(true);
    try {
      const precio = parseFloat(form.precio) || null;
      const extras = [
        form.recamaras ? '🛏 Recámaras: ' + form.recamaras : '',
        form.banos     ? '🚿 Baños: '     + form.banos      : '',
        form.amueblado !== 'no' ? '🛋 Amueblado: ' + (form.amueblado === 'si' ? 'Sí' : 'Parcial') : '',
      ].filter(Boolean).join(' | ');
      const descripcionFinal = [form.descripcion.trim(), extras].filter(Boolean).join('\n──────────\n');
      let fotosUrls: string[] = [];
      if (fotosFiles.length > 0) {
        fotosUrls = await subirFotos(fotosFiles);
      }
      const { error: err } = await supabase.from('bazar_items').insert({
        vendedor_id:    props.session.user.id,
        vendedor_email: props.session.user.email ?? '',
        titulo:         form.titulo.trim(),
        descripcion:    descripcionFinal || null,
        precio:         precio,
        categoria:      'inmuebles',
        fotos:          fotosUrls.length > 0 ? fotosUrls : null,
        estado:         'activo',
        es_gratis:      !precio,
        contacto_wa:    form.contacto_wa.trim() || null,
        cluster:        null,
      });
      if (err) throw err;
      setModal(false);
      setForm({ titulo: '', descripcion: '', precio: '', contacto_wa: '', tipo_sub: 'casa', recamaras: '', banos: '', amueblado: 'no' });
      setFotosFiles([]);
      setFotosPreview([]);
      fetchItems();
    } catch(e: any) { alert('Error: ' + e.message); }
    finally { setGuardando(false); }
  }

  const filtered = items.filter(function(it) {
    const matchSearch = !search || it.titulo.toLowerCase().includes(search.toLowerCase()) || (it.descripcion ?? '').toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  return (
    <Mundo mundo="casas">
      <Cabecera mundo="casas" titulo="Bienes Raíces" texto="Casas y departamentos en Lomas y La Vista." onVolver={props.onVolver} tema={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />} />
      <Filtros buscar="Buscar propiedades" valor={search} onBuscar={setSearch} activa={tipo} onElegir={setTipo} opciones={TIPOS_INMUEBLE} />

      <div className="mu-cuerpo">
        {!loading && error && <Fallo que="las propiedades" onReintentar={fetchItems} />}
        {loading && [1, 2].map(function (i) {
          return <div key={i} className="mu-tarjeta" style={{ marginBottom: "14px" }}><div className="skeleton" style={{ height: "180px", borderRadius: 0 }} /><div className="mu-info"><div className="skeleton" style={{ height: "18px", width: "70%" }} /><div className="skeleton" style={{ height: "16px", width: "45%" }} /></div></div>;
        })}
        {!loading && !error && filtered.length === 0 && (
          <Vacio titulo={search ? "Sin resultados" : "Sin propiedades"} texto={search ? "No encontramos «" + search + "». Intenta con otra búsqueda." : "Todavía no hay propiedades publicadas."}>
            {search !== "" && <button type="button" className="mu-boton ce-press" onClick={function () { setSearch(""); }}>Ver todo</button>}
          </Vacio>
        )}
        <div className="ce-cascada">
          {!loading && !error && filtered.map(function (it) {
            const foto = it.fotos && it.fotos[0] ? it.fotos[0] : null;
            return (
              <article key={it.id} className="mu-tarjeta" style={{ marginBottom: "14px" }}>
                <div className="mu-foto" style={{ height: foto ? "210px" : "150px" }}>{foto ? <SmartImg src={foto} alt={it.titulo} fallback={<SinFoto icono="🏠" />} /> : <SinFoto icono="🏠" />}</div>
                <div className="mu-info" style={{ gap: "8px", padding: "15px 16px 16px" }}>
                  <p style={{ fontSize: "18px", lineHeight: 1.25, fontWeight: 800 }}>{it.titulo}</p>
                  <p className="mu-precio" style={{ fontSize: "24px" }}>{it.precio ? "$" + it.precio.toLocaleString("es-MX") : "Gratis"}</p>
                  {it.descripcion && <p style={{ fontSize: "15px", lineHeight: 1.5, color: "var(--text-secondary)", whiteSpace: "pre-line" }}>{it.descripcion}</p>}
                  <p className="mu-nota" style={{ display: "flex", alignItems: "center", gap: "6px" }}><MapPin size={16} aria-hidden="true" />{it.cluster ?? "Lomas / La Vista"} · {new Date(it.created_at).toLocaleDateString("es-MX", { day: "2-digit", month: "short" })}</p>
                  {it.contacto_wa && <a className="mu-boton wa ce-press" style={{ marginTop: "4px" }} target="_blank" rel="noopener noreferrer" href={enlaceWhatsApp(it.contacto_wa, mensajeInteres("la propiedad «" + it.titulo + "»"))}><MessageCircle size={18} aria-hidden="true" /> Preguntar por WhatsApp</a>}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div style={{ position: "fixed", left: "50%", bottom: 0, zIndex: 100, transform: "translateX(-50%)", width: "100%", maxWidth: "480px", padding: "10px 16px calc(12px + env(safe-area-inset-bottom, 0px))", background: "var(--bg-nav)", borderTop: "1px solid var(--border-subtle)" }}>
        {puedePublicar
          ? <button type="button" className="mu-boton amarillo ce-press" onClick={function () { setModal(true); }}><Plus size={19} /> Publicar propiedad</button>
          : <button type="button" className="mu-boton amarillo ce-press" onClick={solicitarRolInmuebles} disabled={solicitando}>{solicitando ? <span className="spinner" /> : <><Plus size={19} /> Quiero publicar</>}</button>}
      </div>

      {/* Modal publicar */}
      {modalAbierto && (
        <div className="mu-velo ce-velo" onClick={function() { setModal(false); }}>
          <section role="dialog" aria-modal="true" aria-label="Publicar propiedad" className="mu-hoja ce-hoja" onClick={function (e) { e.stopPropagation(); }}>
            <button type="button" aria-label="Cerrar" className="mu-cerrar" onClick={function () { setModal(false); }}><X size={20} /></button>
            <h2 style={{ marginBottom: "18px" }}>Publicar propiedad</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {[
                { label: 'Título *', key: 'titulo', ph: 'Casa en venta, 3 recámaras...' },
                { label: 'Descripción', key: 'descripcion', ph: 'Detalles de la propiedad...' },
                { label: 'Precio ($)', key: 'precio', ph: '0 para publicar como GRATIS' },
                { label: 'WhatsApp (solo números)', key: 'contacto_wa', ph: '522221234567' },
              ].map(function(f) {
                return (
                  <div key={f.key} className="mu-campo">
                    <span>{f.label}</span>
                    <input value={(form as any)[f.key]} placeholder={f.ph}
                      onChange={function(e) { setForm(function(prev) { return { ...prev, [f.key]: e.target.value }; }); }} />
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1 }} className="mu-campo">
                  <span>Recámaras</span>
                  <input value={form.recamaras} type="number" min="0" placeholder="3"
                    onChange={function(e){ setForm(function(prev){ return { ...prev, recamaras: e.target.value }; }); }} />
                </div>
                <div style={{ flex: 1 }} className="mu-campo">
                  <span>Baños</span>
                  <input value={form.banos} type="number" min="0" placeholder="2"
                    onChange={function(e){ setForm(function(prev){ return { ...prev, banos: e.target.value }; }); }} />
                </div>
              </div>
              <div className="mu-campo">
                <span>Amueblado</span>
                <select value={form.amueblado} onChange={function(e){ setForm(function(prev){ return { ...prev, amueblado: e.target.value }; }); }}>
                  <option value="no">Sin amueblar</option>
                  <option value="si">Completamente amueblado</option>
                  <option value="parcial">Semi-amueblado</option>
                </select>
              </div>

              {/* ── Subir fotos ── */}
              <div className="mu-campo">
                <span>Fotos (máx. 5 imágenes)</span>
                <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
                  onChange={function(e) {
                    const files = Array.from(e.target.files ?? []).slice(0, 5);
                    setFotosFiles(files);
                    setFotosPreview(files.map(function(f) { return URL.createObjectURL(f); }));
                  }} />
                <button type="button"
                  onClick={function() { if (fileInputRef.current) { fileInputRef.current.click(); } }}
                  style={{ width: '100%', minHeight: '52px', padding: '11px 15px', borderRadius: '15px', border: '2px dashed var(--border-medium)', background: 'transparent', color: fotosFiles.length > 0 ? 'var(--tinta-verde)' : 'var(--text-secondary)', fontSize: '16px', fontWeight: 650, cursor: 'pointer', textAlign: 'left' }}>
                  {fotosFiles.length > 0 ? <><Icono e="✅" size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />{fotosFiles.length + ' foto(s) lista(s)'}</> : '+ Seleccionar fotos'}
                </button>
                {fotosPreview.length > 0 && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {fotosPreview.map(function(url, i) {
                      return (
                        <img key={i} src={url} alt={'foto ' + (i + 1)}
                          style={{ width: '72px', height: '72px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0, border: '2px solid var(--border-medium)' }} />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            <div className="ce-pie" style={{ marginTop: "18px" }}>
              <button type="button" className="mu-boton ce-press" onClick={publicar} disabled={guardando || !form.titulo.trim()}>{guardando ? <span className="spinner" /> : "Publicar propiedad"}</button>
            </div>
          </section>
        </div>
      )}
    </Mundo>
  );
}
