/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback } from 'react';
import { Aviso, BarraInferior, Cabecera, Fallo, Filtros, Mundo, SinFoto, Vacio, type Destino } from "./components/Mundo";
import SmartImg from "./components/SmartImg";
import { SelectorFotos, type Foto } from "./components/SelectorFotos";
import { enlaceWhatsApp, mensajeInteres } from "./enlaceWhatsApp";
import { MessageCircle, Plus, X } from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import type { AppSession, Theme } from './App';

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface BazarItem {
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

interface BazarProps {
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
  onIrDashboard?: (d?: Destino) => void;
  onIrServicios?: () => void;
  onIrShopping?:  () => void;
  /** Llega desde un anuncio: abre directo el formulario para publicar. */
  publicar?:      boolean;
}

// ─── Categorías ───────────────────────────────────────────────────────────────
const CATEGORIAS = [
  { id:'todos',       label:'Todos' },
  { id:'inmuebles',   label:'Inmuebles' },
  { id:'autos',       label:'Autos' },
  { id:'ropa',        label:'Ropa' },
  { id:'tecnologia',  label:'Tecnología' },
  { id:'libros',      label:'Libros' },
  { id:'general',     label:'General' },
];

const EMOJI_CAT: Record<string, string> = {
  inmuebles:'🏠', autos:'🚗', ropa:'👗', tecnologia:'📱', libros:'📚', general:'📦',
};

// ─── Componente principal ─────────────────────────────────────────────────────
export default function BazarVecinal(props: BazarProps) {
  const [items, setItems]               = useState<BazarItem[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [catActiva, setCatActiva]       = useState('todos');
  const [search, setSearch]             = useState('');
  const [modalPublicar, setModalPublicar] = useState(props.publicar === true);
  const [detalleItem, setDetalleItem]   = useState<BazarItem | null>(null);

  const miId        = props.session.user.id;
  const miEmail     = props.session.user.email ?? '';
  const rolUsuario  = props.session.user.rol ?? 'cliente';
  const puedePublicar = (function() {
    if (rolUsuario === 'admin') return true;
    if (catActiva === 'inmuebles') return rolUsuario === 'admin_inmuebles';
    if (catActiva === 'autos')     return rolUsuario === 'admin_autos';
    return ['admin_bazar', 'admin_inmuebles', 'admin_autos'].includes(rolUsuario);
  })();

  const fetchItems = useCallback(async function() {
    setLoading(true); setError('');
    try {
      let q = supabase.from('bazar_items').select('*').eq('estado','activo').order('created_at',{ascending:false});
      if (catActiva !== 'todos') q = q.eq('categoria', catActiva);
      const { data, error: err } = await q;
      if (err) throw err;
      setItems(data ?? []);
    } catch(e: any) { setError(e.message); }
    finally { setLoading(false); }
  }, [catActiva]);

  useEffect(function(){ fetchItems(); }, [fetchItems]);

  const filtrados = search.trim() === '' ? items : items.filter(function(i){
    return i.titulo.toLowerCase().includes(search.toLowerCase());
  });

  function ir(d: Destino) {
    if (d === "shopping") { props.onIrShopping && props.onIrShopping(); }
    else if (d === "servicios") { props.onIrServicios && props.onIrServicios(); }
    else { props.onIrDashboard && props.onIrDashboard(d); }
  }

  function precioDe(item: BazarItem): string {
    return item.es_gratis ? "¡Gratis!" : item.precio != null && item.precio > 0 ? "$" + item.precio.toLocaleString("es-MX") : "A negociar";
  }
  function contacto(item: BazarItem, corto: boolean) {
    if (!item.contacto_wa) return null;
    return (
      <a className="mu-boton wa ce-press" href={enlaceWhatsApp(item.contacto_wa, mensajeInteres("«" + item.titulo + "» del Bazar Vecinal"))} target="_blank" rel="noreferrer"
        aria-label={"Preguntar por " + item.titulo + " en WhatsApp"} style={{ marginTop: "auto" }}>
        <MessageCircle size={18} aria-hidden="true" />{corto ? "Preguntar" : "Preguntar por WhatsApp"}
      </a>
    );
  }

  return (
    <Mundo mundo="toldo">
      <Cabecera mundo="toldo" titulo="Bazar Vecinal" texto="Compra y vende entre vecinos de Lomas." onVolver={props.onVolver}
        tema={<ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />}
        accion={(puedePublicar || props.publicar) && <button type="button" className="mu-boton amarillo ce-press" style={{ width: "auto" }} onClick={function () { setModalPublicar(true); }}><Plus size={18} /> Publicar</button>} />
      <Filtros buscar="Buscar en el bazar" valor={search} onBuscar={setSearch} activa={catActiva} onElegir={setCatActiva}
        opciones={CATEGORIAS.map(function (c) { return { id: c.id, label: c.label, icono: EMOJI_CAT[c.id] ?? "🏘" }; })} />

      <div className="mu-cuerpo">
        {loading && (
          <div className="mu-rejilla" aria-busy="true" aria-label="Cargando">
            {[1, 2, 3, 4].map(function (i) {
              return <div key={i} className="mu-tarjeta"><div className="skeleton" style={{ height: "148px", borderRadius: 0 }} /><div className="mu-info"><div className="skeleton" style={{ height: "15px", width: "85%" }} /><div className="skeleton" style={{ height: "20px", width: "45%" }} /></div></div>;
            })}
          </div>
        )}
        {!loading && error && <Fallo que="el bazar" onReintentar={fetchItems} />}
        {!loading && !error && filtrados.length === 0 && (
          search.trim() !== ""
            ? <Vacio titulo="Sin resultados" texto={"No encontramos «" + search + "» en el bazar."}><button type="button" className="mu-boton ce-press" onClick={function () { setSearch(""); }}>Ver todo</button></Vacio>
            : <Vacio titulo="Este puesto está libre" texto="Todavía no hay publicaciones aquí. Sé el primero en vender algo."><button type="button" className="mu-boton amarillo ce-press" onClick={function () { setModalPublicar(true); }}><Plus size={18} /> Publicar algo</button></Vacio>
        )}
        {!loading && !error && filtrados.length > 0 && (
          <div className="mu-rejilla ce-cascada">
            {filtrados.map(function (item) {
              const foto = item.fotos && item.fotos.length > 0 ? item.fotos[0] : null;
              return (
                <article key={item.id} className="mu-tarjeta">
                  <button type="button" className="mu-foto" aria-label={"Ver detalles de " + item.titulo} onClick={function () { setDetalleItem(item); }}>
                    {foto ? <SmartImg src={foto} alt={item.titulo} fallback={<SinFoto icono={EMOJI_CAT[item.categoria] ?? "📦"} />} /> : <SinFoto icono={EMOJI_CAT[item.categoria] ?? "📦"} />}
                    {item.es_gratis && <span className="mu-sello verde">Gratis</span>}
                    {item.vendedor_id === miId && <span className="mu-sello amarillo der">Tu anuncio</span>}
                  </button>
                  <div className="mu-info">
                    <p className="mu-nombre">{item.titulo}</p>
                    <p className="mu-precio" style={{ marginBottom: "6px" }}>{precioDe(item)}</p>
                    {contacto(item, true)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {detalleItem && (
        <div role="presentation" className="mu-velo ce-velo" onClick={function () { setDetalleItem(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="bazar-detalle-titulo" className="mu-hoja ce-hoja" onClick={function (e) { e.stopPropagation(); }}>
            <button type="button" aria-label="Cerrar detalles" className="mu-cerrar" onClick={function () { setDetalleItem(null); }}><X size={20} /></button>
            <div className="mu-foto" style={{ height: "240px", marginBottom: "16px", borderRadius: "20px" }}>
              {detalleItem.fotos && detalleItem.fotos.length > 0
                ? <img src={detalleItem.fotos[0]} alt={detalleItem.titulo} style={{ objectFit: "contain", background: "#F5F5F5" }} />
                : <SinFoto icono={EMOJI_CAT[detalleItem.categoria] ?? "📦"} />}
            </div>
            <p className="mu-nota">{CATEGORIAS.find(function (c) { return c.id === detalleItem.categoria; })?.label ?? detalleItem.categoria}</p>
            <h2 id="bazar-detalle-titulo" style={{ margin: "4px 0 10px", paddingRight: 0 }}>{detalleItem.titulo}</h2>
            {detalleItem.descripcion && <p style={{ fontSize: "16px", lineHeight: 1.55, color: "var(--text-secondary)", margin: "0 0 18px", whiteSpace: "pre-wrap" }}>{detalleItem.descripcion}</p>}
            <div className="ce-pie">
              <p className="mu-precio" style={{ fontSize: "28px", marginBottom: detalleItem.contacto_wa ? "12px" : 0 }}>{precioDe(detalleItem)}</p>
              {contacto(detalleItem, false)}
            </div>
          </section>
        </div>
      )}

      {modalPublicar && (
        <ModalPublicar
          vendedorId={miId}
          vendedorEmail={miEmail}
          onClose={function(){ setModalPublicar(false); }}
          onPublicado={function(){ setModalPublicar(false); fetchItems(); }}
        />
      )}

      <BarraInferior activo="bazar" onIr={ir} />
    </Mundo>
  );
}

// ─── Modal Publicar ───────────────────────────────────────────────────────────
function ModalPublicar(props: {
  vendedorId: string; vendedorEmail: string;
  onClose: () => void; onPublicado: () => void;
}) {
  const [titulo, setTitulo]           = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio]           = useState('');
  const [categoria, setCategoria]     = useState('general');
  const [esGratis, setEsGratis]       = useState(false);
  const [contactoWa, setContactoWa]   = useState('');
  const [fotos, setFotos]             = useState<Foto[]>([]);
  const [enviando, setEnviando]       = useState(false);
  const [error, setError]             = useState('');

  async function publicar() {
    if (!titulo) { setError('El título es obligatorio.'); return; }
    // WhatsApp necesita la clave de México delante de los 10 números.
    const tel = contactoWa.replace(/\D/g, '');
    if (tel && tel.length !== 10 && !(tel.length === 12 && tel.startsWith('52'))) { setError('El WhatsApp debe tener 10 números.'); return; }
    setEnviando(true); setError('');
    try {
      const urls: string[] = [];
      for (const foto of fotos) {
        if (!foto.ruta) {
          const ruta = 'bazar/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
          const { error: e } = await supabase.storage.from('changuito-fotos').upload(ruta, foto.blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
          if (e) throw new Error('No pudimos subir la foto. Revisa tu internet y vuelve a intentar.');
          foto.ruta = ruta;
        }
        urls.push(supabase.storage.from('changuito-fotos').getPublicUrl(foto.ruta).data.publicUrl);
      }
      const { error: err } = await supabase.from('bazar_items').insert({
        vendedor_id:    props.vendedorId,
        vendedor_email: props.vendedorEmail,
        titulo, descripcion, categoria,
        precio:      esGratis ? null : (precio ? parseFloat(precio) : null),
        es_gratis:   esGratis,
        contacto_wa: tel ? (tel.length === 10 ? '52' + tel : tel) : null,
        fotos:       urls.length > 0 ? urls : null,
      });
      if (err) throw err;
      props.onPublicado();
    } catch(e: any) { setError(e.message); }
    finally { setEnviando(false); }
  }

  return (
    <div className="mu-velo ce-velo" onClick={props.onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="bazar-publicar" className="mu-hoja ce-hoja" onClick={function (e) { e.stopPropagation(); }}>
        <button type="button" aria-label="Cerrar" className="mu-cerrar" onClick={props.onClose}><X size={20} /></button>
        <h2 id="bazar-publicar" style={{ marginBottom: "18px" }}>Nueva publicación</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingBottom: "18px" }}>
          <label className="mu-campo"><span>Título *</span><input value={titulo} onChange={function (e) { setTitulo(e.target.value); }} placeholder="¿Qué vendes?" /></label>
          <label className="mu-campo"><span>Descripción</span><textarea value={descripcion} onChange={function (e) { setDescripcion(e.target.value); }} placeholder="Estado del artículo, medidas…" rows={3} style={{ resize: "none" }} /></label>
          <label className="mu-campo"><span>Categoría</span>
            <select value={categoria} onChange={function (e) { setCategoria(e.target.value); }}>
              <option value="general">General</option>
              <option value="inmuebles">Inmuebles / Bienes Raíces</option>
              <option value="autos">Autos</option>
              <option value="ropa">Ropa y accesorios</option>
              <option value="tecnologia">Tecnología</option>
              <option value="libros">Libros</option>
            </select>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "12px", minHeight: "44px", fontSize: "16px", fontWeight: 650 }}>
            <input type="checkbox" checked={esGratis} onChange={function (e) { setEsGratis(e.target.checked); }} style={{ width: "24px", height: "24px", accentColor: "#0B4FA8" }} />Es gratis
          </label>
          {!esGratis && <label className="mu-campo"><span>Precio (MXN)</span><input type="number" inputMode="decimal" value={precio} onChange={function (e) { setPrecio(e.target.value); }} placeholder="0.00" /></label>}
          <label className="mu-campo"><span>Tu WhatsApp, para que te contacten</span><input type="tel" value={contactoWa} onChange={function (e) { setContactoWa(e.target.value); }} placeholder="10 números" /></label>
          <SelectorFotos titulo="Fotos" nota="Hasta 4." max={4} fotos={fotos} onCambio={setFotos} />
        </div>
        <div className="ce-pie">
          {error && <div style={{ marginBottom: "12px" }}><Aviso>{error}</Aviso></div>}
          <button type="button" className="mu-boton ce-press" onClick={publicar} disabled={enviando}>{enviando ? <span className="spinner" /> : "Publicar en el Bazar"}</button>
        </div>
      </section>
    </div>
  );
}
