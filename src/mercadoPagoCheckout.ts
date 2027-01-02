import { useEffect, useState } from "react";
import { supabase } from "./App";

export async function iniciarPagoMercadoPago(
  items: Array<{ id: string; quantity: number }>,
  address: string,
  shippingZoneId: string | null,
) {
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (error || !accessToken) {
    throw new Error("Tu sesión venció. Inicia sesión de nuevo para pagar.");
  }

  const response = await fetch("/api/mercadopago/create-preference", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + accessToken,
    },
    body: JSON.stringify({
      items: items.map(function (item) {
        return { id: item.id, quantity: item.quantity };
      }),
      address,
      shipping_zone_id: shippingZoneId,
    }),
  });

  let result: any = null;
  try {
    result = await response.json();
  } catch {}
  if (typeof result?.init_point !== "string") {
    throw new Error(result?.error ?? "No pudimos iniciar el pago con Mercado Pago.");
  }
  return result as { checkout_id: string; init_point: string; total: number; currency: string };
}

// ─── ¿Se puede pagar en línea? ────────────────────────────────────────────────
// Lo contesta el servidor: solo dice que sí cuando Mercado Pago está configurado.
// Mientras no conteste, o si falla, la opción no se muestra.
let consulta: Promise<boolean> | null = null;

function consultarPagoEnLinea(): Promise<boolean> {
  if (!consulta) {
    consulta = fetch("/api/mercadopago/status?disponible=1")
      .then(async function (r) { return r.ok && (await r.json())?.disponible === true; })
      .catch(function () { consulta = null; return false; });
  }
  return consulta;
}

export function usePagoEnLinea(): boolean {
  const [disponible, setDisponible] = useState(false);
  useEffect(function () {
    let vigente = true;
    void consultarPagoEnLinea().then(function (si) { if (vigente) setDisponible(si); });
    return function () { vigente = false; };
  }, []);
  return disponible;
}
