/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../App';
import { Icono } from '../components/Icono';
import type { TurnoSemanal } from '../horarioNegocio';
import { Aviso, Campo, Modal, PhotoPicker, btn, cardStyle, inputStyle } from './adminKit';

type Seccion = 'restaurantes' | 'mandaditos' | 'tiendita';

export interface Borrador {
  id?: string;
  name: string;
  seccion: Seccion;
  cocina: string;
  description: string;
  phone_number: string;
  delivery_time: string;
  /** Un turno por día (0 = domingo), igual que en la página web. */
  semana: TurnoSemanal[];
  semanaTocada?: boolean;
  /** Cómo sale hoy en la app si no tiene horario. */
  abierto?: boolean;
  address?: string;
  cashback_pct: string;
  fotos: string[];
  soportaCashback: boolean;
}

function seccionDe(categoria: string | null | undefined): Seccion {
  const c = (categoria ?? '').toLowerCase().trim();
  if (c === 'mandaditos') return 'mandaditos';
  if (['tiendita', 'changui super', 'changui súper', 'changuito super', 'changuito súper'].includes(c)) return 'tiendita';
  return 'restaurantes';
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const estiloHora: React.CSSProperties = { ...inputStyle, flex: '0 1 122px', width: '122px', minWidth: 0, minHeight: '46px', padding: '6px 9px' };
const SEMANA = [1, 2, 3, 4, 5, 6, 0];
function hhmm(h: unknown): string { return typeof h === 'string' ? h.slice(0, 5) : ''; }
function semanaDe(m: any): TurnoSemanal[] {
  if (Array.isArray(m.horario_semanal) && m.horario_semanal.length > 0) {
    return m.horario_semanal.map(function (t: any) { return { dia: Number(t.dia), apertura: hhmm(t.apertura), cierre: hhmm(t.cierre) }; });
  }
  const a = hhmm(m.horario_apertura); const c = hhmm(m.horario_cierre);
  return a && c ? SEMANA.map(function (dia) { return { dia, apertura: a, cierre: c }; }) : [];
}
/** Lo que se guarda: los turnos en orden y, como hora general, la que más se repite. */
export function columnasHorario(semana: TurnoSemanal[]) {
  const orden = semana.slice().sort(function (a, b) { return a.dia - b.dia; });
  const veces = new Map<string, number>();
  orden.forEach(function (t) { const k = t.apertura + '|' + t.cierre; veces.set(k, (veces.get(k) ?? 0) + 1); });
  const [general] = [...veces].sort(function (a, b) { return b[1] - a[1]; })[0] ?? [''];
  const [apertura, cierre] = general.split('|');
  return { horario_semanal: orden.length > 0 ? orden : null, horario_apertura: apertura || null, horario_cierre: cierre || null };
}

const estiloNota: React.CSSProperties = { margin: '6px 0 0', fontSize: '14px', lineHeight: 1.4, color: 'var(--text-secondary)' };

function EditorHorario(props: { semana: TurnoSemanal[]; tocada: boolean; abierto: boolean; onCambio: (s: TurnoSemanal[]) => void }) {
  const primero = props.semana[0];
  // Sin horario guardado manda el botón Abierto/Cerrado: decirlo, en vez de pintar siete «Cerrado».
  if (props.semana.length === 0 && !props.tocada) {
    return (
      <fieldset style={{ minWidth: 0, margin: '0 0 16px', padding: 0, border: 0 }}>
        <legend style={{ padding: 0, fontSize: '15px', fontWeight: 750, color: 'var(--text-primary)', marginBottom: '6px' }}>Horario de cada día</legend>
        <p style={{ ...estiloNota, margin: '0 0 10px', fontSize: '15px' }}>{props.abierto ? 'No tiene horario: sale abierto a todas horas, todos los días.' : 'No tiene horario: sale cerrado hasta que lo abras con su botón.'}</p>
        <button type="button" style={btn('ghost')} onClick={function () { props.onCambio(SEMANA.map(function (dia) { return { dia, apertura: '09:00', cierre: '21:00' }; })); }}>Ponerle horario</button>
      </fieldset>
    );
  }
  function poner(dia: number, cambio: Partial<TurnoSemanal> | null) {
    const resto = props.semana.filter(function (t) { return t.dia !== dia; });
    if (!cambio) { props.onCambio(resto); return; }
    const antes = props.semana.find(function (t) { return t.dia === dia; }) ?? { dia, apertura: primero?.apertura ?? '09:00', cierre: primero?.cierre ?? '21:00' };
    props.onCambio(resto.concat({ ...antes, ...cambio }));
  }
  return (
    <fieldset style={{ minWidth: 0, margin: '0 0 16px', padding: 0, border: 0 }}>
      <legend style={{ padding: 0, fontSize: '15px', fontWeight: 750, color: 'var(--text-primary)', marginBottom: '6px' }}>Horario de cada día</legend>
      {SEMANA.map(function (dia) {
        const t = props.semana.find(function (x) { return x.dia === dia; });
        return (
          <div key={dia} style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '52px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '9px', flex: '1 1 66px', minWidth: '66px', minHeight: '44px', fontSize: '15px', fontWeight: 700 }}>
              <input type="checkbox" checked={!!t} onChange={function (e) { poner(dia, e.target.checked ? {} : null); }} style={{ width: '22px', height: '22px', accentColor: '#14784A', flexShrink: 0 }} /><abbr title={DIAS[dia]} style={{ textDecoration: 'none' }}>{DIAS[dia].slice(0, 3)}</abbr>
            </label>
            {t
              ? <>
                  <input type="time" className="ce-hora" aria-label={DIAS[dia] + ', abre'} value={t.apertura} onChange={function (e) { poner(dia, { apertura: e.target.value }); }} style={estiloHora} />
                  <input type="time" className="ce-hora" aria-label={DIAS[dia] + ', cierra'} value={t.cierre} onChange={function (e) { poner(dia, { cierre: e.target.value }); }} style={estiloHora} />
                </>
              : <span style={{ fontSize: '15px', color: 'var(--text-secondary)' }}>Cerrado</span>}
          </div>
        );
      })}
      {props.semana.length > 0
        ? <p style={estiloNota}>El negocio sale abierto en la app esos días y a esas horas.</p>
        : <p role="status" style={{ ...estiloNota, padding: '11px 13px', borderRadius: '14px', background: 'var(--color-red-dim)', color: 'var(--text-primary)', fontSize: '15px', fontWeight: 700 }}>Sin días marcados, el negocio queda cerrado. Su horario se borra: para abrirlo otra vez, márcale días aquí.</p>}
    </fieldset>
  );
}

const ETIQUETA: Record<Seccion, string> = { restaurantes: 'Restaurantes', mandaditos: 'Mandaditos', tiendita: 'Changui Súper' };

export default function AdminNegocios(props: { merchants: any[]; onCambio: () => void; abiertoAhora: (m: any) => boolean; onToggle: (id: string, actual: boolean) => void;
  /** Datos de una solicitud aprobada: abre la ficha ya llena. */
  nuevo?: Partial<Borrador> | null; onNuevoListo?: (id: string | null) => void }) {
  const [editando, setEditando] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'restaurantes' | 'tiendita'>('todas');

  function abrir(m?: any) {
    setError(''); setOk('');
    if (!m) {
      setEditando({ name: '', seccion: 'restaurantes', cocina: '', description: '', phone_number: '', delivery_time: '30-45 min', semana: [], cashback_pct: '', fotos: [], soportaCashback: props.merchants.some(function (x) { return 'cashback_pct' in x; }) });
      return;
    }
    const sec = seccionDe(m.category);
    setEditando({
      id: m.id, name: m.name ?? '', seccion: sec, cocina: sec === 'restaurantes' ? (m.category ?? '') : '',
      description: m.description ?? '', phone_number: m.phone_number ?? '', delivery_time: m.delivery_time ?? '',
      semana: semanaDe(m), abierto: !!m.is_open,
      cashback_pct: m.cashback_pct == null ? '' : String(m.cashback_pct),
      fotos: m.image_url ? [m.image_url] : [], soportaCashback: 'cashback_pct' in m,
    });
  }

  function cerrar() { setEditando(null); if (props.nuevo) props.onNuevoListo?.(null); }
  const nuevo = props.nuevo;
  useEffect(function () {
    if (!nuevo) return;
    abrir();
    setEditando(function (b) { return b && { ...b, ...nuevo }; });
  }, [nuevo]);

  async function guardar() {
    if (!editando) return;
    if (!editando.name.trim()) { setError('El nombre es obligatorio.'); return; }
    const categoria = editando.seccion === 'mandaditos' ? 'mandaditos' : editando.seccion === 'tiendita' ? 'tiendita' : (editando.cocina.trim() || 'restaurante');
    const fila: Record<string, unknown> = {
      name: editando.name.trim(), category: categoria,
      description: editando.description.trim() || null,
      phone_number: editando.phone_number.trim() || null,
      delivery_time: editando.delivery_time.trim() || null,
      image_url: editando.fotos[0] ?? null,
    };
    if (editando.address) fila.address = editando.address;
    // El horario solo se toca si aquí se cambió: también lo usa la página web.
    if (editando.semanaTocada) {
      if (editando.semana.some(function (t) { return !t.apertura || !t.cierre || t.apertura === t.cierre; })) { setError('Revisa la hora de cada día abierto.'); return; }
      Object.assign(fila, columnasHorario(editando.semana));
      // Sin horario manda is_open: si se quitaron todos los días, el negocio se cierra de verdad.
      if (editando.semana.length === 0) fila.is_open = false;
    }
    if (editando.soportaCashback) {
      const t = editando.cashback_pct.trim();
      if (t === '') fila.cashback_pct = null;
      else {
        const n = Number(t);
        if (!Number.isFinite(n) || n < 0 || n > 50) { setError('El cashback debe estar entre 0 y 50.'); return; }
        fila.cashback_pct = n;
      }
    }
    setGuardando(true); setError('');
    const resp = editando.id
      ? await supabase.from('merchants').update(fila).eq('id', editando.id).select('id')
      : await supabase.from('merchants').insert({ ...fila, is_open: false, rating: 4.5 }).select('id');
    setGuardando(false);
    if (resp.error || !resp.data?.length) { setError('No se guardó: ' + (resp.error?.message ?? 'sin permisos.')); return; }
    if (!editando.id && props.nuevo) props.onNuevoListo?.(resp.data[0].id);
    setEditando(null); setOk('Negocio guardado.'); props.onCambio();
  }

  const lista = props.merchants.filter(function (m) { return filtro === 'todas' || seccionDe(m.category) === filtro; });

  return (
    <div>
      {error && !editando && <Aviso tipo="error" texto={error} />}
      {ok && <Aviso tipo="ok" texto={ok} />}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px', alignItems: 'center' }}>
        {(['todas', 'restaurantes', 'tiendita'] as const).map(function (f) {
          const activo = filtro === f;
          return <button key={f} type="button" onClick={function () { setFiltro(f); }} style={{ ...btn(activo ? 'primary' : 'ghost'), padding: '8px 14px' }}>{f === 'todas' ? 'Todos' : ETIQUETA[f]}</button>;
        })}
        <span style={{ flex: 1 }} />
        <button type="button" style={btn('green')} onClick={function () { abrir(); }}><Plus size={19} aria-hidden="true" /> Negocio</button>
      </div>

      <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fill,minmax(min(300px,100%),1fr))' }}>
        {lista.map(function (m) {
          const abierto = props.abiertoAhora(m);
          return (
            <div key={m.id} style={{ ...cardStyle, padding: '12px', display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '14px', overflow: 'hidden', background: 'var(--bg-base)', color: 'var(--text-muted)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                {m.image_url ? <img src={m.image_url} loading="lazy" decoding="async" alt={m.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icono e="🏪" size={26} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: '17px', lineHeight: 1.25, fontWeight: 800, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{m.name}</p>
                <p style={{ margin: '2px 0 0', fontSize: '14px', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
                  {ETIQUETA[seccionDe(m.category)]}{seccionDe(m.category) === 'restaurantes' ? ' · ' + m.category : ''}
                  {'cashback_pct' in m && m.cashback_pct != null ? ' · ' + m.cashback_pct + '% cashback' : ''}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button type="button" aria-label={(abierto ? 'Cerrar ' : 'Abrir ') + m.name} onClick={function () { props.onToggle(m.id, m.is_open); }} style={{ ...btn(abierto ? 'green' : 'danger'), padding: '6px 10px' }}>{abierto ? 'Abierto' : 'Cerrado'}</button>
                <button type="button" onClick={function () { abrir(m); }} style={{ ...btn('ghost'), padding: '8px 12px' }}>Editar</button>
              </div>
            </div>
          );
        })}
      </div>

      {editando && (
        <Modal titulo={editando.id ? 'Editar negocio' : 'Nuevo negocio'} onClose={cerrar}>
          {error && <Aviso tipo="error" texto={error} />}
          <Campo etiqueta="Nombre"><input value={editando.name} onChange={function (e) { setEditando({ ...editando, name: e.target.value }); }} style={inputStyle} /></Campo>
          <Campo etiqueta="Aparece en">
            <select value={editando.seccion} onChange={function (e) { setEditando({ ...editando, seccion: e.target.value as Seccion }); }} style={inputStyle}>
              <option value="restaurantes">Restaurantes</option>
              <option value="mandaditos">Mandaditos (pedido por escrito)</option>
              <option value="tiendita">Changui Súper</option>
            </select>
          </Campo>
          {editando.seccion === 'restaurantes' && (
            <Campo etiqueta="Tipo de comida" ayuda="Ej. hamburguesas, pizzas, tacos. Agrupa el negocio en su sección.">
              <input value={editando.cocina} onChange={function (e) { setEditando({ ...editando, cocina: e.target.value }); }} style={inputStyle} />
            </Campo>
          )}
          <Campo etiqueta="Descripción"><textarea rows={2} value={editando.description} onChange={function (e) { setEditando({ ...editando, description: e.target.value }); }} style={inputStyle} /></Campo>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <Campo etiqueta="WhatsApp"><input value={editando.phone_number} onChange={function (e) { setEditando({ ...editando, phone_number: e.target.value }); }} style={inputStyle} /></Campo>
            <Campo etiqueta="Tiempo de entrega"><input value={editando.delivery_time} onChange={function (e) { setEditando({ ...editando, delivery_time: e.target.value }); }} style={inputStyle} /></Campo>
          </div>
          {props.nuevo
            ? <p style={{ fontSize: '15px', lineHeight: 1.45, color: 'var(--text-secondary)', margin: '0 0 16px' }}>Se guarda cerrado. Sube su menú en Productos y luego ábrelo desde su solicitud, con el horario que mandó.</p>
            : <EditorHorario semana={editando.semana} tocada={!!editando.semanaTocada} abierto={!!editando.abierto} onCambio={function (semana) { setEditando({ ...editando, semana, semanaTocada: true }); }} />}
          {editando.soportaCashback ? (
            <Campo etiqueta="Cashback a clientes (%)" ayuda="Vacío = regla anterior (5% en Cubiertos, Atómica y Trípoli; 0% en los demás). Se acredita al marcar el pedido como entregado.">
              <input inputMode="decimal" value={editando.cashback_pct} onChange={function (e) { setEditando({ ...editando, cashback_pct: e.target.value }); }} style={inputStyle} />
            </Campo>
          ) : (
            <p style={{ fontSize: '14px', lineHeight: 1.4, color: 'var(--text-secondary)', margin: '0 0 12px' }}>Para editar el cashback por negocio ejecuta supabase_admin_upgrade.sql en Supabase.</p>
          )}
          <Campo etiqueta="Foto del negocio"><PhotoPicker fotos={editando.fotos} max={1} carpeta="negocios" onChange={function (f) { setEditando({ ...editando, fotos: f }); }} /></Campo>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" style={btn('ghost')} onClick={cerrar}>Cancelar</button>
            <button type="button" style={btn('primary')} disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
