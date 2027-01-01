/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Botón Atrás del celular en pantallas con pasos. La pantalla abierta registra qué
// hacer: devuelve true si solo regresó un paso y false si ya toca salir al inicio.
let regresar: (() => boolean) | null = null;

export function alVolver(f: () => boolean): () => void {
  regresar = f;
  return function () { if (regresar === f) regresar = null; };
}

export function unPasoAtras(): boolean {
  return regresar ? regresar() : false;
}
