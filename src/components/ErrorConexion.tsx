/* DO NOT TRANSLATE THIS FILE */
import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Changuito } from './Changuito';

interface ErrorConexionProps {
  mensaje?: string;
  onReintentar?: () => void;
}

export default function ErrorConexion(props: ErrorConexionProps) {
  const mensaje = props.mensaje ?? 'No se pudo conectar con el servidor.';
  return (
    <div role="alert" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '24px', background: 'var(--bg-base)', color: 'var(--text-primary)', fontFamily: 'var(--ce-texto)' }}>
      <div style={{ width: '100%', maxWidth: '340px', textAlign: 'center' }}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: '18px' }}><Changuito size={200} alt="Changuito Express" /></div>
        <h2 className="ce-display" style={{ fontSize: '34px' }}>Sin conexión</h2>
        <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px', margin: '12px 0 22px', fontSize: '16px', lineHeight: 1.45, color: 'var(--text-secondary)' }}><WifiOff size={20} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--tinta-roja)' }} />{mensaje}</p>
        {props.onReintentar && (
          <button type="button" className="ce-press" onClick={props.onReintentar} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '9px', minHeight: '54px', minWidth: '210px', borderRadius: '18px', background: 'var(--boton-verde)', color: '#ffffff', fontSize: '17px', fontWeight: 800 }}>
            <RefreshCw size={19} aria-hidden="true" /> Reintentar
          </button>
        )}
      </div>
    </div>
  );
}
