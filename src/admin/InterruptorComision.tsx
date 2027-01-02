/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useState } from 'react';
import { porcentajeTexto } from '../comisiones.js';

/** Los negocios sin comisión y cómo cambiar uno. null = todavía no se sabe. */
export interface CobroComision {
  sin: Set<string> | null;
  cambiar: (id: string, cobra: boolean) => Promise<string | null>;
}

/** Renglón «Cobra comisión» de la tarjeta de un negocio. */
export function InterruptorComision(props: { negocio: { id: string; name: string; commission?: unknown }; cobro: CobroComision }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const listo = props.cobro.sin !== null;
  const cobra = !props.cobro.sin?.has(props.negocio.id);

  const valor = !listo ? '…' : cobra ? 'Sí, ' + porcentajeTexto(props.negocio.commission) : 'No';
  useEffect(function () { setError(''); }, [cobra]);

  async function mover() {
    if (!listo || guardando) return;
    setGuardando(true); setError('');
    const fallo = await props.cobro.cambiar(props.negocio.id, !cobra);
    setGuardando(false);
    if (fallo) setError(fallo);
  }

  return (
    <div style={{ flex: '1 0 100%', borderTop: '1px solid var(--border-subtle)', paddingTop: '6px' }}>
      <button type="button" role="switch" aria-checked={listo && cobra} aria-label={'Cobra comisión: ' + valor + '. ' + props.negocio.name} aria-disabled={!listo || guardando} onClick={mover}
        style={{ width: '100%', minHeight: '46px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', color: 'var(--text-primary)', fontSize: '15px', textAlign: 'left', cursor: 'pointer', opacity: guardando ? 0.6 : 1 }}>
        <span style={{ fontWeight: 700 }}>Cobra comisión</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 800 }}>
          {valor}
          <span aria-hidden="true" style={{ width: '52px', height: '30px', padding: '3px', flexShrink: 0, borderRadius: '999px', background: listo && cobra ? 'var(--boton-verde)' : 'var(--text-muted)', display: 'flex', justifyContent: listo && cobra ? 'flex-end' : 'flex-start' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#ffffff' }} />
          </span>
        </span>
      </button>
      {error && <p role="alert" style={{ margin: '4px 0 0', fontSize: '14px', lineHeight: 1.35, fontWeight: 700, color: 'var(--tinta-roja)', overflowWrap: 'anywhere' }}>{error}</p>}
    </div>
  );
}
