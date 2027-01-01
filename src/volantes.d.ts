export type Volante = "entregado" | "sin_volantes";
export const PEDIR_VOLANTE: boolean;
export function faltaVolante(estatus: string, volante: Volante | null | undefined, pedir?: boolean): boolean;
export function textoVolante(volante: string | null | undefined): string;
export function registrarVolante(supabase: any, pedidoId: string, volante: Volante, limite?: number): Promise<boolean>;
