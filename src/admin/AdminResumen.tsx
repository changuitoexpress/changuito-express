/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../App';
import { Aviso, cardStyle, mxn } from './adminKit';
import { BARRA_ESTADO } from '../components/Panel';

interface Fila { id: string; total_pagar: number | null; estatus: string; created_at: string; negocio_nombre: string | null; forma_pago: string | null; cliente_id: string | null }

const ETIQ: Record<string, string> = { pendiente: 'Pendientes', en_camino: 'En camino', entregado: 'Entregados', cancelado: 'Cancelados' };

function dia(d: Date): string { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

function Kpi(props: { titulo: string; valor: string; sub?: string; delta?: number | null }) {
  return (
    <div style={{ ...cardStyle, boxShadow: 'none', padding: '14px', minWidth: 0 }}>
      <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.25, fontWeight: 700, color: 'var(--text-secondary)' }}>{props.titulo}</p>
      <p className="ce-price" style={{ margin: '6px 0 4px', fontSize: '25px', fontWeight: 850, color: 'var(--text-primary)', lineHeight: 1.1, overflowWrap: 'anywhere' }}>{props.valor}</p>
      <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.35, color: 'var(--text-secondary)' }}>
        {props.delta != null && <strong style={{ color: props.delta >= 0 ? 'var(--tinta-verde)' : 'var(--tinta-roja)' }}>{props.delta >= 0 ? '▲ ' : '▼ '}{Math.abs(props.delta).toFixed(0)}% </strong>}
        {props.sub}
      </p>
    </div>
  );
}

function Barra(props: { pct: number; color: string }) {
  return <div style={{ height: '8px', borderRadius: '4px', background: 'var(--border-subtle)' }}><div style={{ height: '100%', width: props.pct + '%', borderRadius: '4px', background: props.color }} /></div>;
}

export default function AdminResumen(props: { totalClientes: number; negociosAbiertos: number; totalNegocios: number; comision: number | null }) {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [rango, setRango] = useState<7 | 14 | 30>(7);
  const [diaVisto, setDiaVisto] = useState<number | null>(null);

  useEffect(function () {
    let vivo = true;
    (async function () {
      const { data, error: err } = await supabase.from('pedidos')
        .select('id, total_pagar, estatus, created_at, negocio_nombre, forma_pago, cliente_id')
        .order('created_at', { ascending: false }).limit(5000);
      if (!vivo) return;
      if (err) setError('No se pudieron cargar las ventas: ' + err.message);
      setFilas((data ?? []) as Fila[]); setCargando(false);
    })();
    return function () { vivo = false; };
  }, []);

  const datos = useMemo(function () {
    const validos = filas.filter(function (f) { return f.estatus !== 'cancelado'; });
    const total = function (l: Fila[]) { return l.reduce(function (a, f) { return a + Number(f.total_pagar ?? 0); }, 0); };
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const desde = function (n: number) { const d = new Date(hoy); d.setDate(d.getDate() - n); return d; };
    const entre = function (a: Date, b: Date) { return validos.filter(function (f) { const t = new Date(f.created_at); return t >= a && t < b; }); };
    const finHoy = new Date(hoy); finHoy.setDate(finHoy.getDate() + 1);
    const semana = entre(desde(6), finHoy), previa = entre(desde(13), desde(6));
    const ventasSemana = total(semana), ventasPrevia = total(previa);
    const serie: { etiqueta: string; ventas: number; pedidos: number }[] = [];
    for (let i = rango - 1; i >= 0; i--) {
      const d = desde(i); const clave = dia(d);
      const delDia = validos.filter(function (f) { return dia(new Date(f.created_at)) === clave; });
      serie.push({ etiqueta: d.getDate() + '/' + (d.getMonth() + 1), ventas: total(delDia), pedidos: delDia.length });
    }
    const porNegocio = new Map<string, { ventas: number; pedidos: number }>();
    validos.forEach(function (f) {
      const k = f.negocio_nombre ?? 'Sin negocio'; const a = porNegocio.get(k) ?? { ventas: 0, pedidos: 0 };
      a.ventas += Number(f.total_pagar ?? 0); a.pedidos += 1; porNegocio.set(k, a);
    });
    const estatus: Record<string, number> = { pendiente: 0, en_camino: 0, entregado: 0, cancelado: 0 };
    filas.forEach(function (f) { estatus[f.estatus] = (estatus[f.estatus] ?? 0) + 1; });
    const efectivo = validos.filter(function (f) { return f.forma_pago === 'efectivo'; }).length;
    const clientes = new Set(validos.map(function (f) { return f.cliente_id; }).filter(Boolean));
    const recurrentes = Array.from(clientes).filter(function (c) { return validos.filter(function (f) { return f.cliente_id === c; }).length > 1; }).length;
    return {
      ventasTotal: total(validos), ventasHoy: total(entre(hoy, finHoy)), pedidosHoy: entre(hoy, finHoy).length,
      ticket: validos.length ? total(validos) / validos.length : 0,
      delta: ventasPrevia > 0 ? ((ventasSemana - ventasPrevia) / ventasPrevia) * 100 : null,
      ventasSemana, serie, estatus, efectivo, transferencia: validos.length - efectivo,
      top: Array.from(porNegocio.entries()).sort(function (a, b) { return b[1].ventas - a[1].ventas; }).slice(0, 8),
      compradores: clientes.size, recurrentes, validos: validos.length,
    };
  }, [filas, rango]);

  if (cargando) return <p style={{ textAlign: 'center', fontSize: '16px', color: 'var(--text-secondary)', padding: '40px' }}>Calculando métricas…</p>;

  const maxV = Math.max(1, ...datos.serie.map(function (s) { return s.ventas; }));
  const visto = datos.serie[diaVisto ?? datos.serie.length - 1] ?? datos.serie[datos.serie.length - 1];
  const cadaCuantos = rango === 7 ? 1 : rango === 14 ? 3 : 7;
  const maxTop = Math.max(1, ...datos.top.map(function (t) { return t[1].ventas; }));
  const totalEst = Object.values(datos.estatus).reduce(function (a, b) { return a + b; }, 0);

  return (
    <div>
      {error && <Aviso tipo="error" texto={error} />}
      <div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', marginBottom: '16px' }}>
        <Kpi titulo="Hoy" valor={mxn(datos.ventasHoy)} sub={datos.pedidosHoy === 1 ? '1 pedido' : datos.pedidosHoy + ' pedidos'} />
        <Kpi titulo="Esta semana" valor={mxn(datos.ventasSemana)} delta={datos.delta} sub={datos.delta != null ? 'contra la anterior' : 'Últimos 7 días'} />
        <Kpi titulo="Ventas totales" valor={mxn(datos.ventasTotal)} sub={datos.validos + ' pedidos sin cancelar'} />
        <Kpi titulo="Pedido promedio" valor={mxn(datos.ticket)} sub={props.comision === null ? undefined : 'Comisión de Changuito: ' + mxn(props.comision)} />
      </div>

      <div style={{ ...cardStyle, padding: '16px', marginBottom: '16px' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: '18px', fontWeight: 850, color: 'var(--text-primary)' }}>Ventas por día</h3>
        <div role="group" aria-label="Días que muestra la gráfica" style={{ display: 'flex', gap: '6px', padding: '4px', borderRadius: '16px', background: 'var(--border-subtle)' }}>
          {([7, 14, 30] as const).map(function (r) {
            const activo = rango === r;
            return <button key={r} type="button" aria-pressed={activo} onClick={function () { setRango(r); setDiaVisto(null); }} style={{ flex: 1, minHeight: '44px', cursor: 'pointer', borderRadius: '12px', fontSize: '15px', fontWeight: activo ? 800 : 650, background: activo ? '#F6C62F' : 'transparent', color: activo ? '#14231B' : 'var(--text-primary)' }}>{r} días</button>;
          })}
        </div>
        {/* Al tocar o recorrer un día se lee aquí su venta */}
        <p aria-live="polite" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 12px', margin: '14px 0 10px', fontSize: '15px', color: 'var(--text-secondary)' }}>
          <span>{visto.etiqueta} · {visto.pedidos === 1 ? '1 pedido' : visto.pedidos + ' pedidos'}</span>
          <b className="ce-price" style={{ fontSize: '20px', color: 'var(--text-primary)' }}>{mxn(visto.ventas)}</b>
        </p>
        <div role="group" aria-label="Gráfica de ventas por día" style={{ display: 'flex', height: '150px', borderBottom: '2px solid var(--border-medium)' }}>
          {datos.serie.map(function (s, i) {
            const marcado = visto === s;
            return (
              <button key={s.etiqueta} type="button" aria-label={s.etiqueta + ': ' + mxn(s.ventas) + ', ' + s.pedidos + ' pedidos'} aria-pressed={marcado}
                onClick={function () { setDiaVisto(i); }} onMouseEnter={function () { setDiaVisto(i); }} onFocus={function () { setDiaVisto(i); }}
                style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 1px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', cursor: 'pointer', background: marcado ? 'var(--color-green-dim)' : 'transparent' }}>
                <span style={{ width: '100%', maxWidth: '26px', height: s.ventas > 0 ? Math.max(3, (s.ventas / maxV) * 100) + '%' : 0, borderRadius: '4px 4px 0 0', background: 'var(--color-green)' }} />
              </button>
            );
          })}
        </div>
        <div aria-hidden="true" style={{ display: 'flex', marginTop: '6px', fontSize: '14px', color: 'var(--text-secondary)' }}>
          {datos.serie.map(function (s, i) {
            const conFecha = (datos.serie.length - 1 - i) % cadaCuantos === 0;
            return <span key={s.etiqueta} style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: i === datos.serie.length - 1 && rango !== 7 ? 'flex-end' : 'center', whiteSpace: 'nowrap' }}>{conFecha ? s.etiqueta : ''}</span>;
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))' }}>
        <div style={{ ...cardStyle, padding: '16px' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '18px', fontWeight: 850, color: 'var(--text-primary)' }}>Negocios con más ventas</h3>
          {datos.top.length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>Aún no hay ventas.</p>}
          {datos.top.map(function (t) {
            return (
              <div key={t[0]} style={{ marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '15px', marginBottom: '5px' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{t[0]}</span>
                  <b className="ce-price" style={{ whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>{mxn(t[1].ventas)}</b>
                </div>
                <Barra pct={(t[1].ventas / maxTop) * 100} color="var(--color-green)" />
              </div>
            );
          })}
        </div>
        <div style={{ ...cardStyle, padding: '16px' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '18px', fontWeight: 850, color: 'var(--text-primary)' }}>Todos los pedidos</h3>
          {Object.keys(ETIQ).map(function (s) {
            const n = datos.estatus[s] ?? 0; const p = totalEst ? (n / totalEst) * 100 : 0;
            return (
              <div key={s} style={{ marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '15px', marginBottom: '5px' }}><span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{ETIQ[s]}</span><b className="ce-price" style={{ color: 'var(--text-primary)' }}>{n} · {p.toFixed(0)}%</b></div>
                <Barra pct={p} color={BARRA_ESTADO[s]} />
              </div>
            );
          })}
          <p style={{ margin: '16px 0 0', fontSize: '15px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            Pago: {datos.efectivo} en efectivo · {datos.transferencia} por transferencia u otro<br />
            Clientes: {props.totalClientes} registrados · {datos.compradores} han comprado · {datos.recurrentes} recurrentes<br />
            Negocios: {props.negociosAbiertos} abiertos de {props.totalNegocios}
          </p>
        </div>
      </div>
    </div>
  );
}
