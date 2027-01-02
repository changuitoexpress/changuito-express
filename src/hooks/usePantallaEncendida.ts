/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
import { useEffect } from "react";

// Mantiene la pantalla encendida mientras `activa` sea cierto (Screen Wake Lock).
// El sistema la suelta al salir de la app: se vuelve a pedir al regresar. Si el
// celular no lo permite (sin soporte, ahorro de batería), todo sigue igual.
export function usePantallaEncendida(activa: boolean) {
  useEffect(function () {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock;
    if (!activa || !wakeLock) return;
    let vivo = true;
    let pidiendo = false;
    let candado: WakeLockSentinel | null = null;

    async function pedir() {
      if (!vivo || pidiendo || document.visibilityState !== "visible" || (candado && !candado.released)) return;
      pidiendo = true;
      try {
        const nuevo = await wakeLock!.request("screen");
        if (vivo) candado = nuevo;
        else void nuevo.release().catch(function () {});
      } catch (_) { /* no se pudo: la pantalla se apaga como siempre */ }
      pidiendo = false;
    }

    void pedir();
    document.addEventListener("visibilitychange", pedir);
    // Algunos celulares solo lo conceden después de un toque.
    document.addEventListener("click", pedir);
    return function () {
      vivo = false;
      document.removeEventListener("visibilitychange", pedir);
      document.removeEventListener("click", pedir);
      if (candado && !candado.released) void candado.release().catch(function () {});
    };
  }, [activa]);
}
