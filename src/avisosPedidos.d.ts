export interface PedidoAviso {
  id: string;
  negocio_nombre: string | null;
  total_pagar: number | null;
  estatus: string;
  repartidor_id: string | null;
  created_at: string;
}
export const VIGENCIA_MS: number;
export const CADA_MS: number;
export const REPETIR_CADA_MS: number;
export const MAX_SONIDOS: number;
export function pedidosPorAvisar(pedidos: PedidoAviso[] | null | undefined, atendidos: string[], ahora: number): PedidoAviso[];
export function recienLlegados(porAvisar: PedidoAviso[], anteriores: string[]): PedidoAviso[];
export function agregarAtendidos(atendidos: string[], ids: string[]): string[];
export function textoAviso(pedidos: PedidoAviso[]): { titulo: string; nota: string };
