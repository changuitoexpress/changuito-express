/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Icono } from "./components/Icono";
import { Fallo, Vacio } from "./components/Mundo";
import { Changuito } from "./components/Changuito";
import { ArrowLeft, Wallet, Package, RefreshCw, ChevronRight, MessageCircle } from 'lucide-react';
import { supabase, ThemeToggle } from './App';
import type { AppSession, Theme } from './App';
import { getFreeShippingProgress } from './freeShippingProgress';
import { getOrderTrackingStage, ORDER_TRACKING_STEPS } from './orderTracking.js';
import PedidoChat from './components/PedidoChat';

interface Props {
  session:       AppSession;
  theme:         Theme;
  onThemeToggle: () => void;
  onVolver:      () => void;
}

interface MonederoData {
  id:                  string;
  user_id:             string;
  saldo_cashback:      number;
  pedidos_realizados:  number;
  envios_gratis_usados?: number;
}

interface PedidoResumen {
  id:            string;
  negocio_nombre: string | null;
  total_pagar:   number | null;
  estatus:       string;
  created_at:    string;
  repartidor_id: string | null;
}

function etiquetaEstatus(estatus: string) {
  const paso = getOrderTrackingStage(estatus);
  return paso < 0 ? 'Cancelado' : ORDER_TRACKING_STEPS[paso] ?? estatus;
}

function colorEstatus(estatus: string) {
  const paso = getOrderTrackingStage(estatus);
  if (paso < 0) return 'var(--tinta-roja)';
  if (paso === 2) return 'var(--tinta-azul)';
  if (paso === 3) return 'var(--tinta-verde)';
  return 'var(--tinta-oro)';
}

function SeguimientoPedido(props: { estatus: string }) {
  const pasoActual = getOrderTrackingStage(props.estatus);
  if (pasoActual < 0) return null;

  const colorActual = pasoActual === 2
    ? 'var(--tinta-azul)'
    : pasoActual === 3
      ? 'var(--tinta-verde)'
      : 'var(--tinta-oro)';
  const progreso = (pasoActual / (ORDER_TRACKING_STEPS.length - 1)) * 75;

  return (
    <div
      role="group"
      aria-label={'Seguimiento del pedido: ' + ORDER_TRACKING_STEPS[pasoActual]}
      style={{ marginTop: '14px', padding: '12px 4px 10px', borderRadius: '16px', background: 'var(--bg-base)', border: '1px solid var(--border-subtle)' }}
    >
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: '6px' }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: '13px', left: '12.5%', right: '12.5%', height: '3px', borderRadius: '3px', background: 'var(--border-medium)' }} />
        <div aria-hidden="true" style={{ position: 'absolute', top: '13px', left: '12.5%', width: progreso + '%', height: '3px', borderRadius: '3px', background: 'var(--color-green)' }} />
        {ORDER_TRACKING_STEPS.map(function (etapa, indice) {
          const completado = indice < pasoActual || pasoActual === 3;
          const activo = indice === pasoActual;
          const color = completado ? 'var(--boton-verde)' : activo ? colorActual : 'var(--border-medium)';
          return (
            <div key={etapa} aria-current={activo ? 'step' : undefined} style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', minWidth: 0 }}>
              <span style={{ width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: completado ? color : 'var(--bg-card)', border: '2px solid ' + color, color: completado ? '#ffffff' : 'var(--text-primary)', fontSize: '14px', lineHeight: 1, fontWeight: 900 }}>
                {completado ? <Icono e="✓" size={16} strokeWidth={3} /> : indice + 1}
              </span>
              <span className={activo ? undefined : 'ce-etapa'} style={{ textAlign: 'center', letterSpacing: '-.025em', color: activo || completado ? 'var(--text-primary)' : 'var(--text-muted)', fontSize: '14px', lineHeight: 1.15, fontWeight: activo ? 800 : 600 }}>
                {etapa}
              </span>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" aria-atomic="true" style={{ margin: '8px 0 0', textAlign: 'center', color: colorActual, fontSize: '14px', fontWeight: 800 }}>
        Actualizado en tiempo real · {ORDER_TRACKING_STEPS[pasoActual]}
      </p>
    </div>
  );
}

async function cargarResumenEntregados(uid: string): Promise<{ entregados: number; totalGastado: number }> {
  const pageSize = 1000;
  const orderQuery = function(from: number, includeCount: boolean) {
    return supabase
      .from('pedidos')
      .select('total_pagar', includeCount ? { count: 'exact' } : undefined)
      .eq('cliente_id', uid)
      .eq('estatus', 'entregado')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
  };

  const { data, error, count } = await orderQuery(0, true);
  if (error) throw error;
  if (count === null) throw new Error('No se pudo contar el historial de pedidos entregados');

  let entregados = 0;
  let totalGastado = 0;
  let offset = 0;
  let page = data ?? [];

  while (true) {
    page.forEach(function(p) {
      entregados += 1;
      totalGastado += p.total_pagar ?? 0;
    });
    offset += page.length;

    if (offset >= count) break;
    if (page.length === 0) throw new Error('El historial de pedidos entregados está incompleto');

    const { data: nextPage, error: nextError } = await orderQuery(offset, false);
    if (nextError) throw nextError;
    page = nextPage ?? [];
  }

  return { entregados, totalGastado };
}

const ORO = 'linear-gradient(135deg,#facc15,#f59e0b)';
const botonCabecera: React.CSSProperties = { width: '44px', height: '44px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: '14px', background: 'var(--border-subtle)', color: 'var(--text-primary)', cursor: 'pointer' };

export default function ChangoMonedero(props: Props) {
  const [monedero, setMonedero]   = useState<MonederoData | null>(null);
  const [pedidos,  setPedidos]    = useState<PedidoResumen[]>([]);
  const [pedidosHistorial, setPedidosHistorial] = useState<PedidoResumen[]>([]);
  const [totalPedidos, setTotalPedidos] = useState(0);
  const [offsetHistorial, setOffsetHistorial] = useState(0);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState(false);
  const [entregados, setEntregados] = useState(0);
  const [totalGastado, setTotalGastado] = useState(0);
  const [loading,  setLoading]    = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const historyRequestSequence = useRef(0);
  const [tab,      setTab]        = useState<'resumen' | 'historial' | 'como'>('resumen');
  const [chatPedido, setChatPedido] = useState<PedidoResumen | null>(null);

  const uid    = props.session.user.id;

  const cargar = useCallback(async function() {
    const requestId = ++requestSequence.current;
    const isCurrentRequest = function() {
      return requestSequence.current === requestId;
    };

    historyRequestSequence.current += 1;
    setLoading(true);
    setLoadError(false);
    setCargandoHistorial(false);
    setErrorHistorial(false);
    try {
      // Cargar o crear monedero
      let { data: mon, error: monError } = await supabase
        .from('monedero_cliente')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();
      if (!isCurrentRequest()) return;
      if (monError) throw monError;
      if (!mon) {
        const { data: nuevo, error: nuevoError } = await supabase
          .from('monedero_cliente')
          .insert([{ user_id: uid, saldo_cashback: 0, pedidos_realizados: 0 }])
          .select()
          .single();
        if (!isCurrentRequest()) return;
        if (nuevoError || !nuevo) throw nuevoError ?? new Error('No se pudo crear el monedero');
        mon = nuevo;
      }

      // Mantener acotado el historial visible y calcular los totales con todo el historial entregado.
      const [pedidosResult, resumenEntregados] = await Promise.all([
        supabase
          .from('pedidos')
          .select('id, negocio_nombre, total_pagar, estatus, created_at, repartidor_id', { count: 'exact' })
          .eq('cliente_id', uid)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(50),
        cargarResumenEntregados(uid),
      ]);
      if (!isCurrentRequest()) return;
      if (pedidosResult.error) throw pedidosResult.error;
      if (pedidosResult.count === null) throw new Error('No se pudo contar el historial de pedidos');

      setMonedero(mon);
      setPedidos(pedidosResult.data ?? []);
      setPedidosHistorial(pedidosResult.data ?? []);
      setTotalPedidos(pedidosResult.count);
      setOffsetHistorial(0);
      setEntregados(resumenEntregados.entregados);
      setTotalGastado(resumenEntregados.totalGastado);
      setLoadedUserId(uid);
    } catch(e) {
      if (!isCurrentRequest()) return;
      console.error(e);
      setMonedero(null);
      setPedidos([]);
      setPedidosHistorial([]);
      setTotalPedidos(0);
      setOffsetHistorial(0);
      setEntregados(0);
      setTotalGastado(0);
      setLoadError(true);
      setLoadedUserId(uid);
    }
    finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [uid]);

  const cargarPaginaHistorial = useCallback(async function(offset: number) {
    const requestId = ++historyRequestSequence.current;
    setCargandoHistorial(true);
    setErrorHistorial(false);
    try {
      const { data, error } = await supabase
        .from('pedidos')
        .select('id, negocio_nombre, total_pagar, estatus, created_at, repartidor_id')
        .eq('cliente_id', uid)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + 49);
      if (historyRequestSequence.current !== requestId) return;
      if (error) throw error;
      setPedidosHistorial(data ?? []);
      setOffsetHistorial(offset);
    } catch (e) {
      if (historyRequestSequence.current !== requestId) return;
      console.error(e);
      setErrorHistorial(true);
    } finally {
      if (historyRequestSequence.current === requestId) setCargandoHistorial(false);
    }
  }, [uid]);

  useEffect(function() {
    let activo = true;
    const refrescar = function() {
      if (activo && document.visibilityState === 'visible') cargar();
    };

    cargar();
    window.addEventListener('focus', refrescar);
    document.addEventListener('visibilitychange', refrescar);
    const channel = supabase
      .channel('changomonedero-pedidos-' + uid)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'pedidos',
        filter: 'cliente_id=eq.' + uid,
      }, refrescar)
      .subscribe();

    return function() {
      activo = false;
      requestSequence.current += 1;
      historyRequestSequence.current += 1;
      window.removeEventListener('focus', refrescar);
      document.removeEventListener('visibilitychange', refrescar);
      supabase.removeChannel(channel);
    };
  }, [cargar, uid]);

  const loadingCurrentUser = loading || loadedUserId !== uid;
  const loadErrorCurrentUser = loadedUserId === uid && loadError;
  const envioGratis  = getFreeShippingProgress(
    entregados,
    monedero?.envios_gratis_usados ?? 0,
  );
  const cashback     = monedero?.saldo_cashback ?? 0;
  const nivel        = totalGastado >= 5000 ? 'Oro' : totalGastado >= 1000 ? 'Plata' : 'Bronce';
  const colorNivel   = props.theme === 'dark'
    ? { Oro: '#F6C62F', Plata: '#94A3B8', Bronce: '#CD7F32' }
    : { Oro: 'var(--tinta-oro)', Plata: '#64748B', Bronce: '#A05A1C' };

  if (chatPedido) {
    return (
      <PedidoChat
        session={props.session}
        theme={props.theme}
        pedido={chatPedido}
        role="cliente"
        onBack={function () { setChatPedido(null); }}
      />
    );
  }

  return (
    <div className="ce-pantalla ce-columna" style={{ minHeight: '100vh', maxWidth: '480px', margin: '0 auto', background: 'var(--bg-base)', color: 'var(--text-primary)' }}>

      {/* Encabezado */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, background: 'var(--bg-nav)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--border-subtle)', padding: '12px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 3vw, 12px)', marginBottom: '12px' }}>
          <button type="button" className="ce-press" aria-label="Volver" onClick={props.onVolver} style={botonCabecera}><ArrowLeft size={20} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--tinta-oro)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.12em' }}><Icono e="💰" size={13} />Mi cuenta</p>
            <h1 style={{ fontSize: 'clamp(14px, calc(9vw - 14px), 20px)', whiteSpace: 'nowrap', lineHeight: 1.15, fontWeight: 900, letterSpacing: '-.02em', color: 'var(--text-primary)' }}>ChanguiMonedero</h1>
          </div>
          <button type="button" className="ce-press" onClick={cargar} aria-label="Recargar monedero" title="Recargar monedero" style={botonCabecera}><RefreshCw size={18} style={{ color: 'var(--text-muted)' }} /></button>
          <ThemeToggle theme={props.theme} onToggle={props.onThemeToggle} />
        </div>
        <div role="group" aria-label="Secciones del monedero" style={{ display: 'flex', gap: '3px', padding: '3px', borderRadius: '15px', background: 'var(--border-subtle)' }}>
          {([['resumen', 'Saldo', '💰'], ['historial', 'Pedidos', '📦'], ['como', 'Beneficios', '🎁']] as const).map(function (t) {
            const activo = tab === t[0];
            return <button type="button" key={t[0]} className="ce-press" aria-pressed={activo} onClick={function () { setTab(t[0]); }} style={{ flex: 1, minHeight: '44px', padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', border: 'none', borderRadius: '12px', cursor: 'pointer', fontSize: '14px', fontWeight: activo ? 850 : 650, background: activo ? 'var(--color-yellow)' : 'transparent', color: activo ? '#020617' : 'var(--text-secondary)' }}><Icono e={t[2]} size={15} />{t[1]}</button>;
          })}
        </div>
      </header>

      <div style={{ padding: '16px 16px 50px' }}>

        {loadingCurrentUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[1,2,3].map(function(i) {
              return <div key={i} className="skeleton" style={{ height: '80px', borderRadius: '18px' }} />;
            })}
          </div>
        )}

        {!loadingCurrentUser && loadErrorCurrentUser && (
          <Fallo que="tu monedero" onReintentar={cargar} />
        )}

        {/* ── TAB RESUMEN ── */}
        {!loadingCurrentUser && !loadErrorCurrentUser && tab === 'resumen' && (
          <div>
            {/* Tarjeta principal ChanguiMonedas */}
            <section aria-label="Saldo" style={{ position: 'relative', overflow: 'hidden', padding: '24px', borderRadius: '22px', background: ORO, color: '#020617', marginBottom: '16px' }}>
              <span aria-hidden="true" style={{ position: 'absolute', right: '-20px', top: '-20px', width: '120px', height: '120px', borderRadius: '50%', background: 'rgba(255,255,255,0.15)' }} />
              <span aria-hidden="true" style={{ position: 'absolute', right: '20px', bottom: '-30px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
              <p style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', fontSize: '13px', fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: '#3b3208' }}><Wallet size={22} aria-hidden="true" />ChangoPesos</p>
              <p style={{ position: 'relative', fontSize: '14px', fontWeight: 700, color: '#3b3208' }}>Saldo disponible</p>
              <p style={{ position: 'relative', margin: '4px 0 6px', fontSize: '44px', fontWeight: 900, letterSpacing: '-.02em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>${cashback.toFixed(2)}</p>
              <p style={{ position: 'relative', fontSize: '14px', color: '#3b3208', overflowWrap: 'anywhere' }}>{props.session.user.nombre ?? props.session.user.email?.split('@')[0]}</p>
            </section>

            {/* Stats grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              {[
                { emoji: '📦', label: 'Pedidos totales',   value: String(monedero?.pedidos_realizados ?? 0), color: 'var(--text-primary)' },
                { emoji: '💸', label: 'Total gastado',     value: '$' + totalGastado.toLocaleString('es-MX', { maximumFractionDigits: 0 }), color: 'var(--tinta-oro)' },
                { emoji: '🚚', label: 'Envíos gratis',     value: String(monedero?.envios_gratis_usados ?? 0), color: 'var(--tinta-verde)' },
                { emoji: '⭐', label: 'Nivel',             value: nivel, color: colorNivel[nivel] },
              ].map(function(s) {
                return (
                  <div key={s.label} style={{ padding: '16px', borderRadius: '18px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                    <p style={{ margin: '0 0 6px 0', color: s.color }}><Icono e={s.emoji} size={22} /></p>
                    <p style={{ fontSize: '20px', fontWeight: 900, color: s.color, margin: '0 0 4px 0', lineHeight: 1 }}>{s.value}</p>
                    <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0, fontWeight: 700, lineHeight: 1.25 }}>{s.label}</p>
                  </div>
                );
              })}
            </div>

            {/* Barra progreso hacia envío gratis */}
            <div style={{ padding: '18px', borderRadius: '18px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div>
                  <p style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}><Icono e="🚚" size={14} style={{ color: 'var(--tinta-verde)', marginRight: '5px', verticalAlign: '-2px' }} />{envioGratis.available ? 'Envío gratis disponible' : 'Próximo envío gratis'}</p>
                  <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                    {envioGratis.available ? '¡Ya tienes envío gratis disponible!' : envioGratis.remainingOrders + ' pedido' + (envioGratis.remainingOrders !== 1 ? 's' : '') + ' más'}
                  </p>
                </div>
                <span style={{ fontSize: '20px', fontWeight: 900, color: envioGratis.available ? 'var(--tinta-verde)' : 'var(--tinta-oro)' }}>
                  {envioGratis.progressPercent}%
                </span>
              </div>
              <div style={{ height: '10px', borderRadius: '5px', background: 'var(--border-subtle)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: Math.min(envioGratis.progressPercent, 100) + '%', borderRadius: '5px', background: envioGratis.available ? 'linear-gradient(90deg,#1E9158,#14784A)' : 'linear-gradient(90deg,#facc15,#f59e0b)', transition: 'width 0.8s ease' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                <span style={{ fontSize: '14px', color: 'var(--text-muted)', fontWeight: 600 }}>{envioGratis.cycleCount}/10 pedidos</span>
                <span style={{ fontSize: '14px', color: 'var(--tinta-verde)', fontWeight: 700 }}>¡Cada 10 entregados!</span>
              </div>
            </div>

            {/* Últimos pedidos - preview */}
            {pedidos.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <p style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Últimos pedidos</p>
                  <button onClick={function(){ setTab('historial'); }}
                    style={{ minHeight: '44px', display: 'flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tinta-oro)', fontSize: '14px', fontWeight: 700 }}>
                    Ver todos <ChevronRight style={{ width: '14px', height: '14px' }} />
                  </button>
                </div>
                {pedidos.slice(0, 3).map(function(p) {
                  const fecha = new Date(p.created_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
                  return (
                    <div key={p.id} style={{ padding: '12px 14px', borderRadius: '14px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--color-yellow-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package style={{ width: '16px', height: '16px', color: 'var(--tinta-oro)' }} />
                          </div>
                          <div>
                            <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 1px 0', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.negocio_nombre ?? 'Pedido'}</p>
                            <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0 }}>{fecha}</p>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontSize: '14px', fontWeight: 900, color: 'var(--tinta-oro)', margin: '0 0 2px 0' }}>${(p.total_pagar ?? 0).toFixed(0)}</p>
                          <span style={{ fontSize: '14px', fontWeight: 800, color: colorEstatus(p.estatus) }}>{etiquetaEstatus(p.estatus)}</span>
                        </div>
                      </div>
                      <SeguimientoPedido estatus={p.estatus} />
                      {p.repartidor_id && p.estatus !== 'entregado' && p.estatus !== 'cancelado' && (
                        <button type="button" onClick={function () { setChatPedido(p); }}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, width: '100%', marginTop: 9, minHeight: 48, padding: '8px 12px', border: '1px solid var(--border-medium)', borderRadius: 14, background: 'var(--bg-base)', color: 'var(--text-primary)', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
                          <MessageCircle size={14} /> Chat con el repartidor
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB HISTORIAL ── */}
        {!loadingCurrentUser && !loadErrorCurrentUser && tab === 'historial' && (
          <div>
            <p style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 14px 0' }}>
              {totalPedidos === 0
                ? 'Tus pedidos'
                : `Pedidos ${offsetHistorial + 1}–${offsetHistorial + pedidosHistorial.length} de ${totalPedidos}`}
            </p>
            {errorHistorial && (
              <div role="alert" style={{ padding: '12px 14px', borderRadius: '14px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', marginBottom: '12px', color: 'var(--text-muted)', fontSize: '14px' }}>
                No pudimos cargar estos pedidos. Inténtalo de nuevo.
              </div>
            )}
            {pedidosHistorial.length === 0 && (
              <Vacio titulo="Aún no hay pedidos" texto="Haz tu primer pedido y empieza a juntar ChanguiMonedas." />
            )}
            {pedidosHistorial.map(function(p) {
              const fecha = new Date(p.created_at);
              const label = fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) + ' · ' + fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
              const color = colorEstatus(p.estatus);
              return (
                <div key={p.id} style={{ padding: '14px 16px', borderRadius: '16px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--color-yellow-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Package style={{ width: '18px', height: '18px', color: 'var(--tinta-oro)' }} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                          {p.negocio_nombre ?? 'Pedido'}
                        </p>
                        <p style={{ fontSize: '14px', color: 'var(--text-muted)', margin: 0 }}>{label}</p>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <p style={{ fontSize: '14px', fontWeight: 900, color: 'var(--tinta-oro)', margin: '0 0 3px 0' }}>${(p.total_pagar ?? 0).toFixed(0)}</p>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: color }}>{etiquetaEstatus(p.estatus)}</span>
                    </div>
                  </div>
                  <SeguimientoPedido estatus={p.estatus} />
                  {p.repartidor_id && p.estatus !== 'entregado' && p.estatus !== 'cancelado' && (
                    <button type="button" onClick={function () { setChatPedido(p); }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, width: '100%', marginTop: 10, minHeight: 48, padding: '9px 12px', border: '1px solid var(--border-medium)', borderRadius: 14, background: 'var(--bg-base)', color: 'var(--text-primary)', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
                      <MessageCircle size={15} /> Chat con el repartidor
                    </button>
                  )}
                  {!p.repartidor_id && p.estatus !== 'entregado' && p.estatus !== 'cancelado' && (
                    <p style={{ margin: '9px 0 0', color: 'var(--text-muted)', fontSize: 14 }}>El chat se activa cuando se asigne un repartidor.</p>
                  )}
                </div>
              );
            })}
            {totalPedidos > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginTop: '16px' }}>
                <button
                  onClick={function() { cargarPaginaHistorial(Math.max(0, offsetHistorial - 50)); }}
                  disabled={cargandoHistorial || offsetHistorial === 0}
                  style={{ flex: 1, minHeight: '48px', padding: '11px 12px', borderRadius: '14px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, cursor: offsetHistorial === 0 || cargandoHistorial ? 'default' : 'pointer', opacity: offsetHistorial === 0 || cargandoHistorial ? 0.5 : 1 }}
                >
                  Pedidos más recientes
                </button>
                <button
                  onClick={function() { cargarPaginaHistorial(offsetHistorial + 50); }}
                  disabled={cargandoHistorial || offsetHistorial + pedidosHistorial.length >= totalPedidos}
                  style={{ flex: 1, minHeight: '48px', padding: '11px 12px', borderRadius: '14px', border: 'none', background: 'var(--color-yellow)', color: '#020617', fontWeight: 800, cursor: cargandoHistorial || offsetHistorial + pedidosHistorial.length >= totalPedidos ? 'default' : 'pointer', opacity: cargandoHistorial || offsetHistorial + pedidosHistorial.length >= totalPedidos ? 0.5 : 1 }}
                >
                  {cargandoHistorial ? 'Cargando…' : 'Pedidos anteriores'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── TAB CÓMO FUNCIONA ── */}
        {!loadingCurrentUser && !loadErrorCurrentUser && tab === 'como' && (
          <div>
            {/* Hero */}
            <div style={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: '16px', padding: '18px 20px', borderRadius: '22px', background: ORO, color: '#020617', marginBottom: '16px' }}>
              <span aria-hidden="true" style={{ position: 'absolute', right: '-20px', top: '-20px', width: '120px', height: '120px', borderRadius: '50%', background: 'rgba(255,255,255,0.15)' }} />
              <Changuito size={84} style={{ flexShrink: 0 }} />
              <div style={{ position: 'relative' }}>
                <h2 style={{ fontSize: '21px', fontWeight: 900, letterSpacing: '-.02em', lineHeight: 1.15 }}>ChanguiMonedas</h2>
                <p style={{ marginTop: '4px', fontSize: '14px', lineHeight: 1.4, color: '#3b3208' }}>El programa de lealtad de Changuito Express</p>
              </div>
            </div>

            {/* Beneficios */}
            {[
              {
                emoji: '🚚',
                titulo: 'Envío Gratis cada 10 pedidos entregados',
                desc: 'Completa 10 entregas y tu siguiente envío es completamente gratis. El contador se reinicia automáticamente.',
              },
              {
                emoji: '💸',
                titulo: '5-10% Cashback en productos seleccionados',
                desc: 'En restaurantes y negocios aliados participantes, ganas entre 5% y 10% de cashback en ChanguiMonedas aplicables en futuros pedidos.',
              },
              {
                emoji: '⭐',
                titulo: 'Sube de nivel',
                desc: 'Bronce → Plata ($1,000 gastados) → Oro ($5,000 gastados). Cada nivel trae beneficios exclusivos y mayor cashback.',
              },
              {
                emoji: '🎁',
                titulo: 'Sorpresas y promociones',
                desc: 'Los usuarios activos reciben cupones especiales, días de envío gratis y acceso anticipado a nuevos negocios.',
              },
            ].map(function(b) {
              return (
                <div key={b.titulo} style={{ display: 'flex', gap: '14px', padding: '16px', borderRadius: '18px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', marginBottom: '12px' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'var(--color-yellow-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', flexShrink: 0 }}>
                    <Icono e={b.emoji} size={22} style={{ color: 'var(--tinta-oro)' }} />
                  </div>
                  <div>
                    <p style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>{b.titulo}</p>
                    <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{b.desc}</p>
                  </div>
                </div>
              );
            })}

            <div style={{ padding: '14px 16px', borderRadius: '16px', background: 'var(--color-yellow-dim)', border: '1px solid rgba(246,198,47,0.3)', textAlign: 'center' }}>
              <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--tinta-oro)', margin: '0 0 4px 0' }}><Icono e="🐒" size={14} style={{ marginRight: '5px', verticalAlign: '-2px' }} />Tip Changuito</p>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                Las ChanguiMonedas no caducan mientras tu cuenta esté activa. ¡Pide seguido y ahorra más!
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
