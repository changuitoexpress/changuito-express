export function detectarComerciosMandadito<T extends { name: string; category?: string | null }>(
  texto: string,
  negocios: T[],
): T[];
export function encargoDeUnaTienda<T extends { name: string; category?: string | null }>(
  texto: string,
  negocios: T[],
): T | null;
export function identifica(palabra: string): boolean;
export function negociosNombrados<T extends { name: string }>(texto: string, negocios: T[]): T[];
