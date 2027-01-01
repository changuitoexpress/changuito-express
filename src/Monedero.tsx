/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import React, { useState, useEffect } from 'react';
import { ChevronRight, Wallet } from 'lucide-react';
import { supabase } from './App';
import type { AppSession, Theme } from './App';
import { getFreeShippingProgress } from './freeShippingProgress';

interface Props {
  session: AppSession;
  theme:   Theme;
  onAbrir?: () => void;
}

export default function Monedero(props: Props) {
  const [monedero, setMonedero] = useState<any>(null);
  const [pedidosEntregados, setPedidosEntregados] = useState<number | null>(null);
  const [loading,  setLoading]  = useState(true);
  const userId = props.session.user?.id;

  useEffect(function() {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setMonedero(null);
    setPedidosEntregados(null);
    let activo = true;
    let solicitud = 0;
    const cargarMonedero = async function() {
      const solicitudActual = ++solicitud;
      try {
        let { data, error } = await supabase
          .from('monedero_cliente')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;

        if (!data) {
          const { data: nuevo, error: errorCreacion } = await supabase
            .from('monedero_cliente')
            .insert([{ user_id: userId }])
            .select()
            .single();
          if (errorCreacion) throw errorCreacion;
          data = nuevo;
        }

        const { count, error: errorPedidos } = await supabase
          .from('pedidos')
          .select('id', { count: 'exact', head: true })
          .eq('cliente_id', userId)
          .eq('estatus', 'entregado');

        if (!activo || solicitudActual !== solicitud) return;
        setMonedero(data);
        setPedidosEntregados(errorPedidos || count === null ? null : count);
      } catch (error) {
        console.error(error);
        if (activo && solicitudActual === solicitud) {
          setMonedero(null);
          setPedidosEntregados(null);
        }
      } finally {
        if (activo && solicitudActual === solicitud) setLoading(false);
      }
    };
    const refrescarMonedero = function() {
      if (document.visibilityState === 'visible') cargarMonedero();
    };

    cargarMonedero();
    window.addEventListener('focus', refrescarMonedero);
    document.addEventListener('visibilitychange', refrescarMonedero);
    const channel = supabase
      .channel('monedero-progreso-' + userId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'pedidos',
        filter: 'cliente_id=eq.' + userId,
      }, refrescarMonedero)
      .subscribe();

    return function() {
      activo = false;
      window.removeEventListener('focus', refrescarMonedero);
      document.removeEventListener('visibilitychange', refrescarMonedero);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  if (loading || !monedero) return null;

  const envioGratis = pedidosEntregados === null
    ? null
    : getFreeShippingProgress(
      pedidosEntregados,
      monedero.envios_gratis_usados ?? 0,
    );

  const progreso = envioGratis === null
    ? 'Progreso no disponible'
    : envioGratis.available
      ? '¡Tienes un envío gratis!'
      : envioGratis.remainingOrders + ' pedido' + (envioGratis.remainingOrders === 1 ? '' : 's') + ' para tu envío gratis';

  return (
    <button type="button" className="ce-monedero ce-card-press" onClick={props.onAbrir}>
      <span className="ce-monedero-ficha" aria-hidden="true"><Wallet size={24} strokeWidth={2.2} /></span>
      <span className="ce-monedero-txt">
        <span>Mi Monedero</span>
        <b className="ce-price">${(monedero.saldo_cashback ?? 0).toFixed(2)}</b>
      </span>
      <span className="ce-monedero-meta">
        <span>{progreso}</span>
        <span className="ce-monedero-barra" aria-hidden="true"><i style={{ width: (envioGratis === null ? 0 : envioGratis.progressPercent) + '%' }} /></span>
      </span>
      <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" style={{ flexShrink: 0 }} />
    </button>
  );
}
