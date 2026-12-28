export function detectarComerciosMandadito<T extends { name: string; category?: string | null }>(
  texto: string,
  negocios: T[],
): T[];
