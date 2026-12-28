export const COMISION_PREDETERMINADA: number;
export interface Reparto { base: number; comision: number; negocio: number; }
export function tasaComision(commission: unknown): number;
export function baseComisionable(pedido: any): number;
export function repartoPedido(pedido: any, commission: unknown): Reparto;
export function sumarComisiones(pedidos: any[], tasas: Record<string, unknown>): Reparto;
export function porcentajeTexto(commission: unknown): string;
