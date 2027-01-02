-- ============================================================
-- CHANGUITO EXPRESS: el pedido de la app se guarda completo (aditiva)
-- Ejecuta en: Supabase Dashboard → SQL Editor. Se puede correr más de una vez.
--
-- Qué hace:
-- 1. Agrega a pedidos las columnas detalle y fraccionamiento (texto, pueden ir vacías).
--    `detalle` es la misma que agrega el SQL del bot de WhatsApp; da igual cuál corra primero.
-- 2. Crea pedido_contacto: teléfono e instrucciones de entrega, aparte del pedido.
--    Solo los leen el administrador, el propio cliente y el repartidor que lo lleva,
--    mientras lo lleva. Los negocios y los demás repartidores no.
-- 3. Crea crear_pedidos_app: guarda de una sola vez el pedido (uno por negocio) con
--    productos, subtotal, envío, fraccionamiento y teléfono. El envío, las sumas y el texto
--    de `detalle` se arman aquí; el precio de cada producto llega del carrito, como hoy.
--    Si algo falla, no se guarda nada.
-- 4. Crea pedido_intentos: una clave por cada intento de compra. Si se corta la señal y el
--    cliente vuelve a tocar «Confirmar», recibe el pedido que ya entró y no se duplica.
--
-- No modifica los pedidos que ya existen, ni quita permisos ni funciones anteriores.
-- Mientras no se aplique, la app sigue recibiendo pedidos como antes.
-- ============================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS detalle text;
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS fraccionamiento text;

CREATE TABLE IF NOT EXISTS public.pedido_contacto (
  pedido_id uuid PRIMARY KEY REFERENCES public.pedidos(id) ON DELETE CASCADE,
  telefono text NOT NULL CHECK (telefono ~ '^[0-9]{10}$'),
  instrucciones text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pedido_contacto ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pedido_contacto FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pedido_contacto TO authenticated;
DROP POLICY IF EXISTS pedido_contacto_lectura ON public.pedido_contacto;
CREATE POLICY pedido_contacto_lectura ON public.pedido_contacto FOR SELECT TO authenticated
USING (
  public.is_changuito_admin()
  OR EXISTS (
    SELECT 1 FROM public.pedidos p
    WHERE p.id = pedido_contacto.pedido_id
      AND (
        p.cliente_id = auth.uid()
        OR (
          p.repartidor_id = auth.uid()
          AND p.estatus IN ('pendiente', 'en_camino')
          AND EXISTS (SELECT 1 FROM public.perfiles perfil WHERE perfil.id = auth.uid() AND perfil.rol = 'repartidor')
        )
      )
  )
);

-- Nadie la lee ni la escribe desde la app: solo la función de abajo.
CREATE TABLE IF NOT EXISTS public.pedido_intentos (
  clave uuid PRIMARY KEY,
  cliente_id uuid NOT NULL,
  pedido_ids uuid[],
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pedido_intentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pedido_intentos FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.crear_pedidos_app(
  p_pedidos jsonb,
  p_telefono text,
  p_forma_pago text,
  p_direccion text,
  p_instrucciones text DEFAULT NULL,
  p_fraccionamiento_id uuid DEFAULT NULL,
  p_usar_envio_gratis boolean DEFAULT false,
  p_total numeric DEFAULT NULL,
  p_clave uuid DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_usuario uuid := auth.uid();
  v_negocios integer;
  v_zona text;
  v_envio numeric := 50;
  v_costo numeric;
  v_subtotal numeric;
  v_total numeric := 0;
  v_usados integer;
  v_entregados bigint;
  v_pedido jsonb;
  v_negocio text;
  v_items jsonb;
  v_id uuid;
  v_ids uuid[] := ARRAY[]::uuid[];
  v_cliente text;
  v_detalle text;
  v_primero text;
BEGIN
  IF v_usuario IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Inicia sesión para continuar.');
  END IF;
  IF p_pedidos IS NULL OR jsonb_typeof(p_pedidos) <> 'array' THEN
    RETURN json_build_object('ok', false, 'error', 'El pedido no es válido.');
  END IF;
  v_negocios := jsonb_array_length(p_pedidos);
  IF v_negocios < 1 OR v_negocios > 4
     OR (SELECT count(DISTINCT e ->> 'negocio_id') FROM jsonb_array_elements(p_pedidos) e) <> v_negocios THEN
    RETURN json_build_object('ok', false, 'error', 'El pedido no es válido.');
  END IF;
  IF COALESCE(p_telefono, '') !~ '^[0-9]{10}$' THEN
    RETURN json_build_object('ok', false, 'error', 'Escribe tu celular a 10 dígitos.');
  END IF;
  IF COALESCE(btrim(p_direccion), '') = '' OR length(p_direccion) > 800 THEN
    RETURN json_build_object('ok', false, 'error', 'Revisa la dirección de entrega.');
  END IF;
  -- El pago en línea entra por Mercado Pago, nunca por aquí.
  IF p_forma_pago IS NULL OR p_forma_pago NOT IN ('efectivo', 'tarjeta', 'transferencia') THEN
    RETURN json_build_object('ok', false, 'error', 'Elige otra forma de pago.');
  END IF;

  IF p_fraccionamiento_id IS NOT NULL THEN
    SELECT f.nombre, COALESCE(f.costo_envio, 50) INTO v_zona, v_envio
      FROM public.fraccionamientos f WHERE f.id = p_fraccionamiento_id;
    IF NOT FOUND THEN
      RETURN json_build_object('ok', false, 'error', 'Vuelve a elegir tu fraccionamiento.');
    END IF;
  END IF;

  -- Mismo intento otra vez: si el primero ya se guardó, se contesta con ese pedido.
  -- (Si los dos llegan juntos, el segundo espera aquí a que termine el primero.)
  IF p_clave IS NOT NULL THEN
    INSERT INTO public.pedido_intentos (clave, cliente_id) VALUES (p_clave, v_usuario)
      ON CONFLICT (clave) DO NOTHING;
    IF NOT FOUND THEN
      SELECT i.pedido_ids INTO v_ids FROM public.pedido_intentos i
        WHERE i.clave = p_clave AND i.cliente_id = v_usuario FOR UPDATE;
      IF v_ids IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'No pudimos revisar tu pedido. Intenta de nuevo.';
      END IF;
      -- Solo vale si ese pedido sigue vivo y es de hace poco; si no, es una compra nueva.
      IF EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id = ANY (v_ids) AND p.estatus IN ('pendiente', 'en_camino')
          AND p.created_at > now() - interval '30 minutes'
      ) THEN
        RETURN json_build_object('ok', true, 'pedido_ids', to_json(v_ids));
      END IF;
      v_ids := ARRAY[]::uuid[];
    END IF;
  END IF;

  SELECT left(btrim(regexp_replace(COALESCE(perfil.nombre, ''), '\s+', ' ', 'g')), 80) INTO v_cliente
    FROM public.perfiles perfil WHERE perfil.id = v_usuario;

  IF p_usar_envio_gratis THEN
    INSERT INTO public.monedero_cliente (user_id, saldo_cashback, pedidos_realizados, envios_gratis_usados)
      VALUES (v_usuario, 0, 0, 0) ON CONFLICT (user_id) DO NOTHING;
    SELECT COALESCE(envios_gratis_usados, 0) INTO v_usados
      FROM public.monedero_cliente WHERE user_id = v_usuario FOR UPDATE;
    SELECT count(*) INTO v_entregados
      FROM public.pedidos WHERE cliente_id = v_usuario AND estatus = 'entregado';
    IF floor(v_entregados / 10.0)::integer <= v_usados THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001',
        MESSAGE = 'Tu envío gratis ya no está disponible. Revisa el total antes de volver a intentar.';
    END IF;
    v_envio := 0;
  END IF;
  v_envio := v_envio + (v_negocios - 1) * 15;

  FOR v_pedido IN SELECT e FROM jsonb_array_elements(p_pedidos) e LOOP
    SELECT m.name INTO v_negocio FROM public.merchants m WHERE m.id = (v_pedido ->> 'negocio_id')::uuid;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Uno de los negocios ya no está disponible.';
    END IF;
    v_items := v_pedido -> 'items';
    IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array'
       OR jsonb_array_length(v_items) < 1 OR jsonb_array_length(v_items) > 60 THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Revisa los productos de tu carrito.';
    END IF;
    -- Solo se guardan las tres claves conocidas, con tipos y tamaños revisados.
    SELECT jsonb_agg(jsonb_build_object(
             'nombre', left(btrim(regexp_replace(i ->> 'nombre', '\s+', ' ', 'g')), 2000),
             'cantidad', (i ->> 'cantidad')::integer,
             'importe', round((i ->> 'importe')::numeric, 2)) ORDER BY n),
           sum(round((i ->> 'importe')::numeric, 2))
      INTO v_items, v_subtotal
      FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(i, n);
    IF v_subtotal IS NULL OR EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_items) i
      WHERE COALESCE(btrim(i ->> 'nombre'), '') = ''
         OR COALESCE((i ->> 'cantidad')::integer, 0) NOT BETWEEN 1 AND 999
         OR NOT COALESCE((i ->> 'importe')::numeric BETWEEN 0 AND 100000, false)
    ) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Revisa los productos de tu carrito.';
    END IF;

    v_costo := CASE WHEN cardinality(v_ids) = 0 THEN v_envio ELSE 0 END;
    v_primero := COALESCE(v_primero, v_negocio);
    -- Mismo formato que el bot de WhatsApp; el teléfono nunca va aquí.
    SELECT string_agg((i ->> 'cantidad') || ' × ' || (i ->> 'nombre')
             || CASE WHEN (i ->> 'importe')::numeric = 0 THEN ' · por cotizar' ELSE '' END
             || ' ($' || to_char((i ->> 'importe')::numeric,
                  CASE WHEN (i ->> 'importe')::numeric % 1 = 0 THEN 'FM999990' ELSE 'FM999990.00' END) || ')',
             E'\n' ORDER BY n)
      INTO v_detalle
      FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(i, n);
    v_detalle := v_detalle || E'\n' || CASE WHEN cardinality(v_ids) = 0
        THEN 'Envío: $' || to_char(v_costo, CASE WHEN v_costo % 1 = 0 THEN 'FM999990' ELSE 'FM999990.00' END)
             || ' (' || COALESCE(v_zona, 'zona por confirmar') || ')'
             || CASE WHEN p_usar_envio_gratis THEN ' · envío gratis aplicado' ELSE '' END
        ELSE 'Envío: va en el pedido de ' || v_primero END
      || E'\nCliente por la app: ' || COALESCE(NULLIF(v_cliente, ''), 'sin nombre');
    INSERT INTO public.pedidos (
      cliente_id, cliente_email, negocio_id, negocio_nombre, items_detalle, detalle,
      subtotal, costo_envio, total_pagar, estatus, canal, forma_pago, direccion, fraccionamiento
    ) VALUES (
      v_usuario, auth.jwt() ->> 'email', (v_pedido ->> 'negocio_id')::uuid, v_negocio, v_items,
      v_detalle, v_subtotal, v_costo, v_subtotal + v_costo,
      'pendiente', 'webapp', p_forma_pago, btrim(p_direccion), v_zona
    ) RETURNING id INTO v_id;
    INSERT INTO public.pedido_contacto (pedido_id, telefono, instrucciones)
      VALUES (v_id, p_telefono, NULLIF(left(btrim(p_instrucciones), 2000), ''));
    v_ids := v_ids || v_id;
    v_total := v_total + v_subtotal + v_costo;
  END LOOP;

  -- El cliente paga lo que vio: si la tarifa cambió mientras pedía, se le avisa antes de guardar.
  IF p_total IS NOT NULL AND abs(p_total - v_total) > 0.01 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'El total cambió a $' || to_char(v_total, 'FM999990.00') || '. Cierra el carrito, ábrelo de nuevo y revisa antes de confirmar.';
  END IF;

  IF p_usar_envio_gratis THEN
    UPDATE public.monedero_cliente
       SET envios_gratis_usados = COALESCE(envios_gratis_usados, 0) + 1,
           pedidos_realizados = COALESCE(pedidos_realizados, 0) + 1,
           updated_at = now()
     WHERE user_id = v_usuario;
  END IF;

  IF p_clave IS NOT NULL THEN
    UPDATE public.pedido_intentos SET pedido_ids = v_ids WHERE clave = p_clave;
  END IF;
  RETURN json_build_object('ok', true, 'pedido_ids', to_json(v_ids));
EXCEPTION
  WHEN SQLSTATE 'P0001' THEN
    RETURN json_build_object('ok', false, 'error', SQLERRM);
  WHEN invalid_text_representation OR numeric_value_out_of_range THEN
    RETURN json_build_object('ok', false, 'error', 'El pedido no es válido.');
END $$;

REVOKE ALL ON FUNCTION public.crear_pedidos_app(jsonb, text, text, text, text, uuid, boolean, numeric, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crear_pedidos_app(jsonb, text, text, text, text, uuid, boolean, numeric, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
