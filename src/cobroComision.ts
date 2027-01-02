/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Qué negocios pagan comisión a Changuito (tabla negocio_comision,
// supabase_comision_por_negocio.sql). Un negocio que no está en la tabla sí paga.
import { supabase } from './App';

// Mientras no se aplique el SQL, la tabla no existe y todo sigue como antes.
function faltaTabla(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST205' || error?.code === '42P01';
}

/** Para el panel del negocio. null = no se pudo saber; ahí no se enseña comisión. */
export async function leerCobro(negocioId: string): Promise<boolean | null> {
  const { data, error } = await supabase.from('negocio_comision').select('cobra').eq('negocio_id', negocioId).maybeSingle();
  if (error) return faltaTabla(error) ? true : null;
  return data?.cobra !== false;
}

/** Para el administrador: los negocios con la comisión apagada. */
export async function leerSinComision(): Promise<Set<string>> {
  const { data, error } = await supabase.from('negocio_comision').select('negocio_id').eq('cobra', false);
  if (error && !faltaTabla(error)) throw error;
  return new Set((data ?? []).map(function (f: any) { return String(f.negocio_id); }));
}

function motivo(error: { code?: string; message: string }): string {
  if (faltaTabla(error)) return 'Esto todavía no se activa en la base de datos.';
  if (error.code === 'PGRST301' || error.code === 'PGRST303' || /jwt/i.test(error.message)) return 'Tu sesión venció. Sal y vuelve a entrar.';
  if (/fetch|network|load failed/i.test(error.message)) return 'No pude confirmar el cambio. Revisa tu internet e intenta otra vez.';
  return 'No se guardó: ' + error.message;
}

export async function guardarCobro(negocioId: string, cobra: boolean): Promise<void> {
  const { data, error } = await supabase.from('negocio_comision').upsert({ negocio_id: negocioId, cobra }, { onConflict: 'negocio_id' }).select('cobra');
  if (error) throw new Error(motivo(error));
  if (!data?.length) throw new Error('No se guardó: tu cuenta no tiene permiso.');
}
