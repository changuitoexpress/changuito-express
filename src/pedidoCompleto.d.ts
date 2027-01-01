export interface ProductoGuardado { nombre: string; cantidad: number; importe: number }
export interface PedidoArmado {
  negocio_id: string;
  negocio_nombre: string;
  items: ProductoGuardado[];
  subtotal: number;
  costo_envio: number;
  total_pagar: number;
}
interface ItemCarrito { id: string; nombre: string; precio: number; cantidad: number; negocio: string; negocio_id: string; tipo: string; salsas?: string[] }
interface ConProductos { items_detalle?: unknown; detalle?: string | null }

export const ENVIO_SIN_ZONA: number;
export const RECARGO_NEGOCIO_EXTRA: number;
export const MAX_NEGOCIOS: number;
export function limpiarTelefono(valor: unknown): string;
export function verTelefono(valor: unknown): string;
export function textoDireccion(dir: { calle?: string; numero_casa?: string; referencias?: string | null } | null, fraccionamiento?: string | null): string;
export function direccionParaMapa(direccion: string | null | undefined): string;
export function calcularEnvio(tarifaZona: number | null | undefined, negocios: number, gratis?: boolean): number;
export function armarPedidos<T extends ItemCarrito>(datos: {
  carrito: T[];
  fraccionamiento: { nombre: string; costo_envio: number } | null;
  envioGratis?: boolean;
  salsas?: (item: T) => string;
}): PedidoArmado[];
export function totalDe(pedidos: PedidoArmado[]): number;
export function mensajeWhatsApp(datos: {
  pedidos: PedidoArmado[];
  clienteNombre?: string;
  telefono: string;
  direccion: string;
  fraccionamiento?: string | null;
  instrucciones?: string | null;
  pago: string;
  envioGratis?: boolean;
}): string;
export const VIGENCIA_INTENTO_MS: number;
export interface Intento { clave: string | null; firma: string; envioGratis: boolean; hora: number }
export function intentoDe(guardado: string, firma: string, envioGratis: boolean, ahora: number): Intento;
export function guardarPedidos(supabase: any, datos: {
  pedidos: PedidoArmado[];
  clienteId: string;
  clienteEmail: string;
  telefono: string;
  formaPago: string;
  direccion: string;
  /** Con referencias: solo se usa si la base todavía no tiene dónde guardarlas aparte. */
  direccionSinSql?: string;
  instrucciones?: string | null;
  /** La misma en cada reintento: si el pedido ya entró, no se guarda otra vez. */
  clave?: string | null;
  fraccionamientoId?: string | null;
  envioGratis?: boolean;
}): Promise<{ completo: boolean; ids: string[] }>;
export function productosDe(pedido: ConProductos | null | undefined): { nombre: string; cantidad: number; importe: number | null }[];
export function notaDetalle(pedido: ConProductos | null | undefined): string;
