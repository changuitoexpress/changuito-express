import type { TurnoSemanal } from './horarioNegocio';

export function columnasHorario(semana: TurnoSemanal[]): {
  horario_semanal: TurnoSemanal[] | null;
  horario_apertura: string | null;
  horario_cierre: string | null;
  is_open: boolean;
};
export function saleEnLaApp(m: any): boolean;
export function fichaParecida(solicitud: { nombre: string; telefono: string; merchant_id: string | null }, merchants: any[]): { ficha: any; igual: boolean } | null;
