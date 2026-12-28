/* DO NOT TRANSLATE THIS FILE - CHANGUITO EXPRESS */
// Enlaces de contacto por WhatsApp. Siempre abren con la solicitud ya escrita,
// según lo que tocó el cliente. No se usa para pedidos ni pagos.
export function enlaceWhatsApp(numero: string, mensaje: string): string {
  return "https://wa.me/" + numero.replace(/\D/g, "") + "?text=" + encodeURIComponent(mensaje);
}

/** «Hola, [negocio]. Vengo de la app Changuito Express y me interesa [algo].» */
export function mensajeInteres(interes: string, destinatario?: string | null): string {
  const nombre = (destinatario ?? "").trim();
  return "Hola" + (nombre ? ", " + nombre : "") + ". Vengo de la app Changuito Express y me interesa " + interes.trim() + ".";
}

export const MENSAJE_ACCESO_NEGOCIO =
  "Hola, Changuito. Vengo de la app Changuito Express y quiero acceso al dashboard de mi negocio.\nNombre del negocio: \nNombre de contacto: \nTeléfono de contacto: ";
