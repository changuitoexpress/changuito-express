export interface ItemPropuesta {
  id: string;
  nombre: string;
  precio: number;
  cantidad: number;
  negocio: string;
  negocio_id: string;
  phone_number: string;
  tipo: "producto" | "mandadito";
  emoji?: string;
}
export interface EstadoNegocio { abierto: boolean; detalle: string; }
export interface NegocioCerrado { nombre: string; detalle: string; }
interface ProductoMinimo { id: string; merchant_id: string; name: string; price: number; }
interface NegocioMinimo { id: string; name: string; category?: string | null; phone_number?: string | null; }
export interface CatalogoIA<P, N> {
  catalog: { id: string; merchantId: string; name: string; price: number; merchantName: string }[];
  productoDe: Map<string, P>;
  tiendaDe: Map<string, N>;
  negocioPorId: Map<string, N>;
  claveDe: (item: ItemPropuesta) => string;
}
export const RENGLON_MANDADITO: string;
export function normalizar(texto: unknown): string;
export function esTiendaDeMandaditos(negocio: { category?: string | null } | null | undefined): boolean;
export function prepararCatalogo<P extends ProductoMinimo, N extends NegocioMinimo>(datos: {
  productos: P[];
  negocios: N[];
  texto: string;
  enPropuesta?: string[];
  sePuedeVender: (producto: P) => boolean;
  estadoDe: (negocio: N) => EstadoNegocio;
}): CatalogoIA<P, N>;
export function armarPropuesta<P, N>(
  respuesta: unknown,
  catalogo: CatalogoIA<P, N>,
  estadoDe: (negocio: N) => EstadoNegocio,
): { items: ItemPropuesta[]; cerrados: NegocioCerrado[] };
export function avisoCerrados(cerrados: NegocioCerrado[]): string;
export function avisoFaltantes(nombrados: NegocioMinimo[], items: ItemPropuesta[], cerrados: NegocioCerrado[], reply: string, mensaje?: string, carrito?: { negocio_id: string }[]): string;
export function haceUnaPregunta(reply: string): boolean;
export function conservarArmado(propuesta: ItemPropuesta[], recibidos: ItemPropuesta[], cerrados: NegocioCerrado[], mensaje: string, reply: string): ItemPropuesta[];
export function avisoConservados(items: ItemPropuesta[], recibidos: ItemPropuesta[]): string;
export function pideQuitar(texto: string): boolean;
export function negociosQueSuenan<N extends NegocioMinimo>(texto: string, negocios: N[], productos: { name: string }[]): N[];
export function textoDelEncargo(mensaje: string, delAsistente: string): string;
export function armarHistorial(
  mensajes: { id: string; rol: "user" | "bot"; texto: string }[],
  propuesta: ItemPropuesta[],
  carrito: { nombre: string; cantidad: number; negocio: string; tipo?: string }[],
): { role: "user" | "bot"; text: string }[];
export function esConfirmacion(texto: string, ultimoDelBot?: string): boolean;
export function esCancelacion(texto: string): boolean;
