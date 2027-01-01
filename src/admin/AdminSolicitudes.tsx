/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Negocios que piden entrar a la app: el administrador ve todo lo que subieron,
// comprueba que la zona coincida y aprueba o rechaza.
import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, MapPin, MessageCircle, Store, X } from 'lucide-react';
import { supabase } from '../App';
import { TituloPanel, tarjetaPanel } from '../components/Panel';
import { enlaceWhatsApp } from '../enlaceWhatsApp';
import { bonito, zonaBonita } from '../fraccionamientos';
import { Aviso, btn, inputStyle, subirFotos } from './adminKit';
import { columnasHorario, fichaParecida, saleEnLaApp } from '../fichaNegocio.js';
import type { Borrador } from './AdminNegocios';

const CUBETA = 'solicitudes-negocio';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export interface SolicitudNegocio {
  id: string; estado: 'pendiente' | 'aprobada' | 'rechazada'; nombre: string; giro: string; descripcion: string; responsable: string; telefono: string; redes: string | null;
  tipo_local: 'local' | 'casa'; fraccionamiento: string; zona: string; direccion: string; referencias: string | null;
  lat: number | null; lng: number | null; gps_en_zona: boolean | null; dias: number[]; abre: string; cierra: string; preparacion: string | null; productos: string | null;
  fotos: { logo?: string[]; lugar?: string[]; menu?: string[] }; nota_admin: string | null; merchant_id: string | null; created_at: string;
}

export function useSolicitudesNegocio() {
  const [lista, setLista] = useState<SolicitudNegocio[]>([]);
  const recargar = useCallback(async function () {
    // Por estado: primero aprobadas y pendientes, para que las rechazadas nunca las dejen fuera.
    const { data } = await supabase.from('solicitudes_negocio').select('*').order('estado').order('created_at', { ascending: false }).limit(500);
    if (data) setLista(data as SolicitudNegocio[]);
  }, []);
  useEffect(function () { void recargar(); }, [recargar]);
  return { lista, pendientes: lista.filter(function (s) { return s.estado === 'pendiente'; }), recargar };
}

// Categoría con la que se guarda en la app cada tipo del formulario. Las de comida deben
// existir en SECCIONES_REST (Dashboard); lo que no está aquí se propone en Mandaditos.
const CATEGORIA: Record<string, string> = {
  'Desayunos y Comidas': 'Desayunos y Comidas', 'Tacos': 'Taqueria', 'Tortas': 'Tortas', 'Cemitas': 'Cemitas', 'Memelas y antojitos': 'Memelas', 'Hamburguesas': 'Hamburguesas',
  'Pizzas': 'Pizzeria', 'Pollos y alitas': 'Pollos Preparados', 'Pescados y Mariscos': 'Pescados y Mariscos', 'Pozole': 'Pozoleria', 'Comida Asiática': 'Comida Asiatica', 'Cafetería': 'Cafeteria',
  'Barbacoa': 'Barbacoa', 'Birria': 'Birria', 'Carnitas': 'Carnitas', 'Barbacoa, birria o carnitas': 'Barbacoa', 'Crepas y waffles': 'Crepas', 'Elotes y esquites': 'Elotes y Esquites',
  'Comida saludable': 'Saludable', 'Panadería y pasteles': 'Panaderia y Pasteles', 'Postres y helados': 'Postres y Helados', 'Bebidas': 'Bebidas',
};

function yaAbre(s: SolicitudNegocio, merchants: any[]): boolean {
  return saleEnLaApp(merchants.find(function (x) { return x.id === s.merchant_id; }));
}

export default function AdminSolicitudes(props: { solicitudes: SolicitudNegocio[]; merchants: any[];
  /** Ficha recién guardada que no alcanzó a unirse a su solicitud. */
  porUnir?: { solicitud: string; ficha: string } | null; onCambio: () => void; onCrearFicha: (s: SolicitudNegocio, datos: Partial<Borrador>) => void }) {
  const [verResueltas, setVerResueltas] = useState(false);
  const pendientes = props.solicitudes.filter(function (s) { return s.estado === 'pendiente'; });
  const resueltas = props.solicitudes.filter(function (s) { return s.estado !== 'pendiente'; });
  // Aprobadas sin ficha o sin abrir: siguen a la vista para no olvidarlas.
  const porCrear = resueltas.filter(function (s) { return s.estado === 'aprobada' && !yaAbre(s, props.merchants); });
  const cerradas = resueltas.filter(function (s) { return !porCrear.includes(s); });
  if (props.solicitudes.length === 0) return null;
  const tarjeta = function (s: SolicitudNegocio) {
    const suya = props.porUnir?.solicitud === s.id ? props.merchants.find(function (m) { return m.id === props.porUnir?.ficha; }) : null;
    const otra = suya ? { ficha: suya, igual: true } : fichaParecida(s, props.merchants);
    return <Tarjeta key={s.id} s={s} repetido={otra?.ficha ?? null} igual={!!otra?.igual} abre={yaAbre(s, props.merchants)} onCambio={props.onCambio} onCrearFicha={props.onCrearFicha} />;
  };
  return (
    <section style={{ marginBottom: '28px' }}>
      <TituloPanel>Negocios que quieren entrar{pendientes.length > 0 ? ' (' + pendientes.length + ')' : ''}</TituloPanel>
      {pendientes.map(tarjeta)}
      {porCrear.map(tarjeta)}
      {cerradas.length > 0 && (
        <button type="button" style={btn('ghost')} aria-expanded={verResueltas} onClick={function () { setVerResueltas(!verResueltas); }}>
          {verResueltas ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}Ya resueltas ({cerradas.length})
        </button>
      )}
      {verResueltas && <div style={{ marginTop: '12px' }}>{cerradas.map(tarjeta)}</div>}
    </section>
  );
}

function Comprobacion(props: { bien: boolean | null; children: React.ReactNode }) {
  const c = props.bien === null ? 'var(--text-secondary)' : props.bien ? 'var(--tinta-verde)' : 'var(--tinta-roja)';
  return (
    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '9px', fontSize: '15px', lineHeight: 1.4, color: 'var(--text-primary)' }}>
      <span style={{ flexShrink: 0, marginTop: '1px', color: c }}>{props.bien === null ? <MapPin size={18} aria-hidden="true" /> : props.bien ? <Check size={18} strokeWidth={3} aria-label="Coincide" /> : <X size={18} strokeWidth={3} aria-label="No coincide" />}</span>
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{props.children}</span>
    </li>
  );
}

function Tarjeta(props: { s: SolicitudNegocio; repetido: any | null; igual: boolean; abre: boolean; onCambio: () => void; onCrearFicha: (s: SolicitudNegocio, datos: Partial<Borrador>) => void }) {
  const s = props.s;
  const [abierta, setAbierta] = useState(s.estado === 'pendiente' || (s.estado === 'aprobada' && !s.merchant_id));
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [motivo, setMotivo] = useState('');
  const [rechazando, setRechazando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const rutas = [...(s.fotos.logo ?? []), ...(s.fotos.lugar ?? []), ...(s.fotos.menu ?? [])];
  const clave = rutas.join('|');

  // Las fotos son privadas: se piden enlaces que duran una hora.
  useEffect(function () {
    if (!abierta || !clave) return;
    let vivo = true;
    supabase.storage.from(CUBETA).createSignedUrls(clave.split('|'), 3600).then(function (r) {
      if (!vivo || !r.data) return;
      const m: Record<string, string> = {};
      r.data.forEach(function (x) { if (x.path && x.signedUrl) m[x.path] = x.signedUrl; });
      setFotos(m);
    }, function () {});
    return function () { vivo = false; };
  }, [abierta, clave]);

  async function resolver(decision: 'aprobada' | 'rechazada') {
    if (decision === 'rechazada' && motivo.trim().length < 3) { setError('Escribe el motivo para poder avisarle.'); return; }
    setOcupado(true); setError('');
    const { data, error: e } = await supabase.rpc('resolver_solicitud_negocio', { p_id: s.id, p_decision: decision, p_nota: motivo.trim() || null });
    setOcupado(false);
    if (e || !data?.ok) { setError(data?.error ?? 'No se guardó. Revisa tu internet y vuelve a intentar.'); return; }
    setRechazando(false); props.onCambio();
  }

  // El negocio ya tiene ficha (o se guardó y no alcanzó a unirse): se usa esa en vez de crear otra.
  async function usarFicha(id: string, nombre: string) {
    if (!window.confirm('¿«' + nombre + '» es el mismo negocio? La solicitud quedará unida a esa ficha y no se puede deshacer desde aquí.')) return;
    setOcupado(true); setError('');
    const { data, error: e } = await supabase.rpc('resolver_solicitud_negocio', { p_id: s.id, p_decision: 'aprobada', p_merchant: id });
    setOcupado(false);
    if (e || !data?.ok) { setError(data?.error ?? 'No se guardó. Revisa tu internet y vuelve a intentar.'); return; }
    props.onCambio();
  }

  async function abrirEnLaApp() {
    setOcupado(true); setError('');
    const semana = s.dias.map(function (dia) { return { dia, apertura: s.abre.slice(0, 5), cierre: s.cierra.slice(0, 5) }; });
    const { data, error: e } = await supabase.from('merchants').update(columnasHorario(semana)).eq('id', s.merchant_id).select('id');
    setOcupado(false);
    if (e || !data?.length) { setError('No se pudo abrir. Revisa tu internet y vuelve a intentar.'); return; }
    props.onCambio();
  }

  // Copia la foto elegida a la carpeta pública de negocios y abre la ficha llena.
  async function crearFicha() {
    setOcupado(true); setError('');
    let publicas: string[] = [];
    try {
      const ruta = s.fotos.lugar?.[0] ?? s.fotos.logo?.[0];
      if (ruta) {
        const { data, error: e } = await supabase.storage.from(CUBETA).download(ruta);
        if (e || !data) throw e ?? new Error('sin foto');
        publicas = await subirFotos([new File([data], 'negocio.jpg', { type: 'image/jpeg' })], 'negocios');
      }
    } catch { setError('No se pudo copiar la foto; agrégala en la ficha.'); }
    setOcupado(false);
    const cocina = CATEGORIA[s.giro] ?? '';
    props.onCrearFicha(s, {
      name: s.nombre, seccion: cocina ? 'restaurantes' : 'mandaditos', cocina, description: s.descripcion, phone_number: '52' + s.telefono,
      ...(s.preparacion && /min/.test(s.preparacion) ? { delivery_time: s.preparacion } : {}),
      address: s.direccion + ', ' + bonito(s.fraccionamiento),
      fotos: publicas,
    });
  }

  const quien = 'Hola, ' + s.responsable + '. Te escribimos de Changuito Express. ';
  const mensaje = props.abre ? quien + '¡' + s.nombre + ' ya está en la app! Entra a changuitoexpress.com y revisa que todo esté bien.' : s.merchant_id ? quien + 'Sobre la página de ' + s.nombre + ' en la app: ' : s.estado === 'aprobada' ? quien + 'Aprobamos la solicitud de ' + s.nombre + '. Estamos preparando su página en la app y te avisamos cuando esté lista.'
    : s.estado === 'rechazada' ? quien + 'Revisamos la solicitud de ' + s.nombre + ' y por ahora no podemos subirlo a la app.' + (s.nota_admin ? ' Motivo: ' + s.nota_admin : '')
      : quien + 'Recibimos la solicitud de ' + s.nombre + ' y tenemos una duda: ';
  const estado = s.estado === 'pendiente' ? 'Por revisar' : s.estado === 'aprobada' ? (!s.merchant_id ? 'Aprobada, falta su ficha' : props.abre ? 'Ya está en la app' : 'Aprobada, cerrada en la app') : 'Rechazada';
  const renglon = function (t: string, v: React.ReactNode) { return v ? <p style={{ margin: '0 0 10px', fontSize: '16px', lineHeight: 1.45, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}><strong style={{ display: 'block', fontSize: '14px', color: 'var(--text-secondary)' }}>{t}</strong>{v}</p> : null; };

  return (
    <article style={{ ...tarjetaPanel, marginBottom: '12px', overflow: 'hidden' }}>
      <button type="button" aria-expanded={abierta} onClick={function () { setAbierta(!abierta); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '64px', padding: '12px 16px', textAlign: 'left', color: 'var(--text-primary)' }}>
        <Store size={22} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--tinta-verde)' }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: '17px', lineHeight: 1.25, overflowWrap: 'anywhere' }}>{s.nombre}</strong>
          <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>{s.giro} · {estado} · {new Date(s.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</span>
        </span>
        {abierta ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
      </button>
      {abierta && (
        <div style={{ padding: '2px 16px 16px' }}>
          <ul style={{ display: 'grid', gap: '7px', margin: '0 0 16px', padding: '13px 14px', listStyle: 'none', borderRadius: '16px', background: 'var(--bg-base)' }}>
            <Comprobacion bien>{bonito(s.fraccionamiento)} ({zonaBonita(s.zona)}) está en tu lista de reparto</Comprobacion>
            <Comprobacion bien={s.gps_en_zona}>{s.gps_en_zona === null ? 'No compartió su ubicación' : <>{s.gps_en_zona ? 'Su ubicación cae dentro de la zona' : 'Su ubicación cae fuera de la zona'}. <a href={'https://www.google.com/maps?q=' + s.lat + ',' + s.lng} target="_blank" rel="noreferrer" style={{ color: 'var(--tinta-azul)', fontWeight: 750 }}>Ver en el mapa</a></>}</Comprobacion>
            {props.repetido && <Comprobacion bien={false}>Se parece a uno que ya tienes: {props.repetido.name}</Comprobacion>}
          </ul>
          {renglon('Qué vende', s.descripcion)}
          {renglon('Dónde está', (s.tipo_local === 'casa' ? 'Desde casa: ' : 'Local: ') + s.direccion + (s.referencias ? '\n' + s.referencias : ''))}
          {renglon('Horario', (s.dias.length === 7 ? 'Todos los días' : s.dias.map(function (d) { return DIAS[d]; }).join(', ')) + ', de ' + s.abre.slice(0, 5) + ' a ' + s.cierra.slice(0, 5) + (s.preparacion ? '\nPreparación: ' + s.preparacion : ''))}
          {renglon('Responsable', s.responsable + '\nWhatsApp ' + s.telefono + (s.redes ? '\n' + s.redes : ''))}
          {renglon('Productos y precios', s.productos)}
          {rutas.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '0 0 14px' }}>
              {rutas.map(function (r) {
                const que = (s.fotos.menu ?? []).includes(r) ? 'Menú' : (s.fotos.logo ?? []).includes(r) ? 'Logotipo' : 'Lugar';
                return (
                  <a key={r} href={fotos[r]} target="_blank" rel="noreferrer" aria-label={que + ': ver en grande'} style={{ position: 'relative', width: '92px', height: '92px', borderRadius: '14px', overflow: 'hidden', background: 'var(--bg-base)' }}>
                    {fotos[r] && <img src={fotos[r]} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '3px 0', textAlign: 'center', fontSize: '14px', fontWeight: 700, color: '#ffffff', background: 'rgba(0,0,0,.62)' }}>{que}</span>
                  </a>
                );
              })}
            </div>
          )}
          {s.estado === 'rechazada' && renglon('Motivo', s.nota_admin)}
          {error && <Aviso tipo="error" texto={error} />}
          {rechazando && (
            <label style={{ display: 'block', marginBottom: '12px', fontSize: '15px', fontWeight: 750 }}>¿Por qué no?
              <textarea rows={2} maxLength={500} value={motivo} onChange={function (e) { setMotivo(e.target.value); }} style={{ ...inputStyle, marginTop: '6px' }} />
            </label>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {s.estado === 'pendiente' && !rechazando && <button type="button" style={btn('green')} disabled={ocupado} onClick={function () { void resolver('aprobada'); }}><Check size={18} aria-hidden="true" />Aprobar</button>}
            {s.estado === 'pendiente' && <button type="button" style={btn('danger')} disabled={ocupado} onClick={function () { if (rechazando) void resolver('rechazada'); else setRechazando(true); }}>{rechazando ? 'Rechazar y guardar' : 'Rechazar'}</button>}
            {rechazando && <button type="button" style={btn('ghost')} onClick={function () { setRechazando(false); setError(''); }}>Cancelar</button>}
            {s.estado === 'aprobada' && !s.merchant_id && props.repetido && <button type="button" style={btn(props.igual ? 'primary' : 'ghost')} disabled={ocupado} onClick={function () { void usarFicha(props.repetido.id, props.repetido.name); }}><Check size={18} aria-hidden="true" />Es {props.repetido.name}: usar su ficha</button>}
            {s.estado === 'aprobada' && !s.merchant_id && <button type="button" style={btn(props.igual ? 'ghost' : 'primary')} disabled={ocupado} onClick={function () { void crearFicha(); }}><Store size={18} aria-hidden="true" />{ocupado ? 'Preparando…' : props.igual ? 'Es otro: crear su ficha' : 'Crear su ficha'}</button>}
            {s.estado === 'aprobada' && s.merchant_id && !props.abre && <button type="button" style={btn('primary')} disabled={ocupado} onClick={function () { void abrirEnLaApp(); }}><Store size={18} aria-hidden="true" />Ya tiene menú: abrir en la app</button>}
            {!rechazando && <a href={enlaceWhatsApp('52' + s.telefono, mensaje)} target="_blank" rel="noreferrer" style={{ ...btn('ghost'), textDecoration: 'none' }}><MessageCircle size={18} aria-hidden="true" />{s.estado === 'pendiente' ? 'Preguntarle' : 'Avisarle'}</a>}
          </div>
        </div>
      )}
    </article>
  );
}
