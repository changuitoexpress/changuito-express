/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { supabase } from '../App';
import { pesos } from '../components/Panel';

export const mxn = pesos;

export const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', minHeight: '50px', padding: '12px 14px', borderRadius: '14px',
  border: '2px solid var(--border-medium)', background: 'var(--bg-base)',
  color: 'var(--text-primary)', fontSize: '16px', fontFamily: 'inherit',
};

export const cardStyle: React.CSSProperties = {
  borderRadius: '20px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
  boxShadow: 'var(--shadow-soft)',
};

export function btn(kind: 'primary' | 'ghost' | 'danger' | 'green'): React.CSSProperties {
  const base: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px', minHeight: '46px',
    padding: '8px 16px', borderRadius: '14px', fontSize: '15px', lineHeight: 1.15, fontWeight: 800,
    cursor: 'pointer', border: '2px solid transparent', whiteSpace: 'nowrap',
  };
  if (kind === 'primary') return { ...base, background: '#F6C62F', color: '#14231B' };
  if (kind === 'green') return { ...base, background: 'var(--boton-verde)', color: '#fff' };
  if (kind === 'danger') return { ...base, background: 'var(--color-red-dim)', color: 'var(--tinta-roja)' };
  return { ...base, background: 'var(--bg-card)', color: 'var(--text-primary)', border: '2px solid var(--border-medium)' };
}

/** Convierte image_url (texto con varias URLs separadas por coma) en lista. */
export function splitFotos(valor: unknown): string[] {
  if (Array.isArray(valor)) return valor.map(String).filter(Boolean);
  if (typeof valor !== 'string') return [];
  const t = valor.trim();
  if (!t || t.toLowerCase() === 'null') return [];
  return t.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
}

export async function subirFotos(archivos: File[], carpeta: string): Promise<string[]> {
  const urls: string[] = [];
  for (let i = 0; i < archivos.length; i++) {
    const a = archivos[i];
    const ext = (a.name.split('.').pop() ?? 'jpg').toLowerCase();
    const ruta = carpeta + '/' + Date.now() + '_' + i + '.' + ext;
    const { data, error } = await supabase.storage
      .from('changuito-fotos')
      .upload(ruta, a, { cacheControl: '3600', upsert: false });
    if (error || !data) throw new Error('No se pudo subir la foto: ' + (error?.message ?? 'error desconocido'));
    urls.push(supabase.storage.from('changuito-fotos').getPublicUrl(data.path).data.publicUrl);
  }
  return urls;
}

export function PhotoPicker(props: { fotos: string[]; carpeta: string; onChange: (f: string[]) => void; max?: number }) {
  const [subiendo, setSubiendo] = useState(false);
  const [err, setErr] = useState('');
  const max = props.max ?? 6;
  async function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, max - props.fotos.length);
    e.target.value = '';
    if (files.length === 0) return;
    setSubiendo(true); setErr('');
    try {
      const nuevas = await subirFotos(files, props.carpeta);
      props.onChange(props.fotos.concat(nuevas));
    } catch (ex: any) { setErr(ex.message); }
    finally { setSubiendo(false); }
  }
  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {props.fotos.map(function (url, i) {
          return (
            <div key={url + i} style={{ position: 'relative', width: '92px', height: '92px', borderRadius: '14px', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
              <img src={url} alt={'Foto ' + (i + 1)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <button type="button" aria-label="Quitar foto" onClick={function () { props.onChange(props.fotos.filter(function (_, k) { return k !== i; })); }}
                style={{ position: 'absolute', top: 0, right: 0, width: '44px', height: '44px', borderRadius: '0 0 0 14px', background: 'rgba(0,0,0,.72)', color: '#ffffff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><X size={20} /></button>
            </div>
          );
        })}
        {props.fotos.length < max && (
          <label style={{ width: '92px', height: '92px', borderRadius: '14px', border: '2px dashed var(--text-muted)', display: 'grid', placeItems: 'center', alignContent: 'center', gap: '4px', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 700, textAlign: 'center' }}>
            {subiendo ? 'Subiendo…' : <><Plus size={20} aria-hidden="true" />Foto</>}
            <input type="file" accept="image/*" multiple onChange={elegir} style={{ display: 'none' }} />
          </label>
        )}
      </div>
      {err && <p style={{ fontSize: '15px', color: 'var(--tinta-roja)', margin: '6px 0 0' }}>{err}</p>}
    </div>
  );
}

export function Modal(props: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={props.titulo}
      onClick={props.onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(5,12,20,.68)', fontFamily: 'var(--ce-texto)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '12px' }}>
      <div onClick={function (e) { e.stopPropagation(); }}
        style={{ ...cardStyle, width: '100%', maxWidth: '520px', maxHeight: '92dvh', overflowY: 'auto', padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <h3 className="ce-display" style={{ margin: 0, fontSize: '21px', overflowWrap: 'anywhere', color: 'var(--text-primary)' }}>{props.titulo}</h3>
          <button type="button" onClick={props.onClose} aria-label="Cerrar" style={{ ...btn('ghost'), padding: 0, width: '46px', flexShrink: 0 }}><X size={21} /></button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function Campo(props: { etiqueta: string; children: React.ReactNode; ayuda?: string }) {
  return (
    <label style={{ display: 'block', marginBottom: '16px' }}>
      <span style={{ display: 'block', fontSize: '15px', fontWeight: 750, color: 'var(--text-primary)', marginBottom: '6px' }}>{props.etiqueta}</span>
      {props.children}
      {props.ayuda && <span style={{ display: 'block', fontSize: '14px', lineHeight: 1.4, color: 'var(--text-secondary)', marginTop: '5px' }}>{props.ayuda}</span>}
    </label>
  );
}

export function Aviso(props: { tipo: 'error' | 'ok'; texto: string }) {
  const ok = props.tipo === 'ok';
  return (
    <div role={ok ? 'status' : 'alert'} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '14px', marginBottom: '14px', background: ok ? 'var(--color-green-dim)' : 'var(--color-red-dim)', border: '1px solid ' + (ok ? 'rgba(34,197,94,.3)' : 'rgba(239,68,68,.3)') }}>
      {ok && <Check size={20} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--tinta-verde)' }} />}
      <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.4, fontWeight: 700, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{props.texto}</p>
    </div>
  );
}
