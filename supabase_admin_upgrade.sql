-- ============================================================
-- CHANGUITO EXPRESS — Mejora del panel God Mode (aditiva)
-- Ejecuta en: Supabase Dashboard → SQL Editor, DESPUÉS de supabase_setup.sql.
-- No borra ni reescribe políticas existentes: solo agrega permisos para el
-- administrador, una columna de cashback por negocio y el pedido por negocio.
-- ============================================================

-- 0. Asegurar el helper del admin antes de crear políticas y RPCs que lo usan.
CREATE OR REPLACE FUNCTION public.is_changuito_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    lower(auth.jwt() ->> 'email') = 'uliseseven.7@gmail.com',
    false
  );
$$;
REVOKE ALL ON FUNCTION public.is_changuito_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_changuito_admin() TO authenticated;

-- 1. Porcentaje de cashback por negocio. NULL = regla anterior (5% para
--    Cubiertos, Atómica y Trípoli; 0% para los demás).
ALTER TABLE IF EXISTS public.merchants
  ADD COLUMN IF NOT EXISTS cashback_pct numeric
  CHECK (cashback_pct IS NULL OR (cashback_pct >= 0 AND cashback_pct <= 50));

CREATE TABLE IF NOT EXISTS public.cashback_pedidos (
  pedido_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  monto numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cashback_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cashback_pedidos FROM PUBLIC, anon, authenticated;

-- 2. El administrador puede leer y editar el catálogo completo.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','bazar_items','servicios','changuishopping','fraccionamientos']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_all', t);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin())',
        t || '_admin_all', t);
    END IF;
  END LOOP;
END $$;

-- 3. Un pedido por negocio cuando el carrito mezcla varios negocios.
--    Todo ocurre en una transacción; el envío gratis se descuenta una sola vez.
CREATE OR REPLACE FUNCTION public.crear_pedidos_multinegocio(
  p_pedidos jsonb,
  p_cliente_email text,
  p_forma_pago text,
  p_direccion text,
  p_usar_envio_gratis boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usados integer;
  v_entregados bigint;
  v_item jsonb;
  v_ids uuid[] := ARRAY[]::uuid[];
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Inicia sesión para continuar.');
  END IF;
  IF jsonb_typeof(p_pedidos) <> 'array' OR jsonb_array_length(p_pedidos) < 1
     OR jsonb_array_length(p_pedidos) > 4 THEN
    RETURN json_build_object('ok', false, 'error', 'El pedido no es válido.');
  END IF;

  IF p_usar_envio_gratis THEN
    INSERT INTO public.monedero_cliente (user_id, saldo_cashback, pedidos_realizados, envios_gratis_usados)
    VALUES (auth.uid(), 0, 0, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT COALESCE(envios_gratis_usados, 0) INTO v_usados
    FROM public.monedero_cliente WHERE user_id = auth.uid() FOR UPDATE;

    SELECT count(*) INTO v_entregados
    FROM public.pedidos WHERE cliente_id = auth.uid() AND estatus = 'entregado';

    IF floor(v_entregados / 10.0)::integer <= v_usados THEN
      RETURN json_build_object('ok', false,
        'error', 'Tu envío gratis ya no está disponible. Revisa el total antes de volver a intentar.');
    END IF;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_pedidos) LOOP
    IF COALESCE((v_item ->> 'total_pagar')::numeric, -1) < 0 THEN
      RAISE EXCEPTION 'El total del pedido no es válido.';
    END IF;
    INSERT INTO public.pedidos (
      cliente_id, negocio_id, negocio_nombre, total_pagar, estatus, canal,
      cliente_email, forma_pago, direccion
    ) VALUES (
      auth.uid(), (v_item ->> 'negocio_id')::uuid, v_item ->> 'negocio_nombre',
      (v_item ->> 'total_pagar')::numeric, 'pendiente', 'webapp',
      p_cliente_email, p_forma_pago, p_direccion
    ) RETURNING id INTO v_id;
    v_ids := v_ids || v_id;
  END LOOP;

  IF p_usar_envio_gratis THEN
    UPDATE public.monedero_cliente
    SET envios_gratis_usados = COALESCE(envios_gratis_usados, 0) + 1,
        pedidos_realizados = COALESCE(pedidos_realizados, 0) + 1,
        updated_at = now()
    WHERE user_id = auth.uid();
  END IF;

  RETURN json_build_object('ok', true, 'pedido_ids', to_json(v_ids));
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('ok', false, 'error', SQLERRM);
END;
$$;
REVOKE ALL ON FUNCTION public.crear_pedidos_multinegocio(jsonb, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crear_pedidos_multinegocio(jsonb, text, text, text, boolean) TO authenticated;

-- 4. Estatus del pedido con cashback configurable por negocio
--    (misma firma y misma protección contra doble crédito que la versión anterior).
--    DROP es necesario si la función instalada devuelve jsonb en lugar de json.
DROP FUNCTION IF EXISTS public.cambiar_estatus_pedido(uuid, text);
CREATE FUNCTION public.cambiar_estatus_pedido(p_id uuid, p_estatus text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pedido public.pedidos%ROWTYPE;
  v_pct numeric;
  v_nombre text;
  v_cashback numeric;
BEGIN
  IF NOT public.is_changuito_admin() THEN
    RETURN json_build_object('ok', false, 'error', 'Sin permisos.');
  END IF;
  IF p_estatus IS NULL OR p_estatus NOT IN ('pendiente','en_camino','entregado','cancelado') THEN
    RETURN json_build_object('ok', false, 'error', 'Estatus no válido.');
  END IF;

  SELECT * INTO v_pedido FROM public.pedidos WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Pedido no encontrado.');
  END IF;

  UPDATE public.pedidos SET estatus = p_estatus WHERE id = p_id;

  IF p_estatus = 'entregado' AND v_pedido.cliente_id IS NOT NULL THEN
    SELECT m.cashback_pct INTO v_pct FROM public.merchants m WHERE m.id = v_pedido.negocio_id;
    IF v_pct IS NULL THEN
      v_nombre := translate(lower(COALESCE(v_pedido.negocio_nombre, '')), 'áéíóúüñ', 'aeiouun');
      v_pct := CASE
        WHEN v_nombre LIKE '%cubiertos%' OR v_nombre LIKE '%atomica%' OR v_nombre LIKE '%tripoli%'
        THEN 5 ELSE 0 END;
    END IF;
    IF v_pct > 0 THEN
      v_cashback := round(COALESCE(v_pedido.total_pagar, 0)::numeric * v_pct / 100, 2);
      INSERT INTO public.cashback_pedidos (pedido_id, user_id, monto)
      VALUES (p_id, v_pedido.cliente_id, v_cashback)
      ON CONFLICT (pedido_id) DO NOTHING;
      IF FOUND THEN
        INSERT INTO public.monedero_cliente AS wallet (user_id, saldo_cashback)
        VALUES (v_pedido.cliente_id, v_cashback)
        ON CONFLICT (user_id) DO UPDATE
          SET saldo_cashback = COALESCE(wallet.saldo_cashback, 0) + EXCLUDED.saldo_cashback;
      END IF;
    END IF;
  END IF;
  RETURN json_build_object('ok', true, 'estatus', p_estatus);
END;
$$;
REVOKE ALL ON FUNCTION public.cambiar_estatus_pedido(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cambiar_estatus_pedido(uuid, text) TO authenticated;

-- 5. Chat por pedido entre cliente y repartidor asignado; el admin puede
--    supervisar. Las fotos se guardan de forma privada en Supabase Storage.
CREATE TABLE IF NOT EXISTS public.mensajes_chat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  autor_id uuid NOT NULL REFERENCES auth.users(id),
  autor_rol text NOT NULL CHECK (autor_rol IN ('repartidor', 'cliente', 'admin')),
  texto text NOT NULL,
  adjunto_path text,
  adjunto_nombre text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mensajes_chat
  ADD COLUMN IF NOT EXISTS adjunto_path text,
  ADD COLUMN IF NOT EXISTS adjunto_nombre text;
ALTER TABLE public.mensajes_chat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mensajes_chat FROM PUBLIC, anon;
GRANT SELECT, INSERT ON TABLE public.mensajes_chat TO authenticated;
CREATE INDEX IF NOT EXISTS mensajes_chat_pedido_created_at_idx
  ON public.mensajes_chat (pedido_id, created_at);

DROP POLICY IF EXISTS mensajes_chat_select_allow ON public.mensajes_chat;
DROP POLICY IF EXISTS mensajes_chat_select_scope_guard ON public.mensajes_chat;
DROP POLICY IF EXISTS mensajes_chat_insert_allow ON public.mensajes_chat;
DROP POLICY IF EXISTS mensajes_chat_insert_scope_guard ON public.mensajes_chat;

CREATE POLICY mensajes_chat_select_allow ON public.mensajes_chat
  FOR SELECT TO authenticated
  USING (
    public.is_changuito_admin()
    OR EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = mensajes_chat.pedido_id
        AND (
          (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
          OR (
            p.repartidor_id = auth.uid()
            AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
          )
        )
    )
  );
CREATE POLICY mensajes_chat_select_scope_guard ON public.mensajes_chat
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND (
      public.is_changuito_admin()
      OR EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id = mensajes_chat.pedido_id
          AND (
            (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
            OR (
              p.repartidor_id = auth.uid()
              AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
            )
          )
      )
    )
  );
CREATE POLICY mensajes_chat_insert_allow ON public.mensajes_chat
  FOR INSERT TO authenticated
  WITH CHECK (
    autor_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = mensajes_chat.pedido_id
        AND (
          (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL AND autor_rol = 'cliente')
          OR (
            p.repartidor_id = auth.uid()
            AND autor_rol = 'repartidor'
            AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
          )
          OR (public.is_changuito_admin() AND autor_rol = 'admin')
        )
    )
  );
CREATE POLICY mensajes_chat_insert_scope_guard ON public.mensajes_chat
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND autor_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = mensajes_chat.pedido_id
        AND (
          (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL AND autor_rol = 'cliente')
          OR (
            p.repartidor_id = auth.uid()
            AND autor_rol = 'repartidor'
            AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
          )
          OR (public.is_changuito_admin() AND autor_rol = 'admin')
        )
    )
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-pedidos',
  'chat-pedidos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

DROP POLICY IF EXISTS chat_pedidos_select_allow ON storage.objects;
DROP POLICY IF EXISTS chat_pedidos_select_scope_guard ON storage.objects;
DROP POLICY IF EXISTS chat_pedidos_insert_allow ON storage.objects;
DROP POLICY IF EXISTS chat_pedidos_insert_scope_guard ON storage.objects;
CREATE POLICY chat_pedidos_select_allow ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-pedidos'
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          public.is_changuito_admin()
          OR (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
          OR (
            p.repartidor_id = auth.uid()
            AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
          )
        )
    )
  );
CREATE POLICY chat_pedidos_select_scope_guard ON storage.objects
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    bucket_id <> 'chat-pedidos'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND (
            public.is_changuito_admin()
            OR (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
            OR (
              p.repartidor_id = auth.uid()
              AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
            )
          )
      )
    )
  );
CREATE POLICY chat_pedidos_insert_allow ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-pedidos'
    AND EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND (
          public.is_changuito_admin()
          OR (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
          OR (
            p.repartidor_id = auth.uid()
            AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
          )
        )
    )
  );
CREATE POLICY chat_pedidos_insert_scope_guard ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'chat-pedidos'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND (
            public.is_changuito_admin()
            OR (p.cliente_id = auth.uid() AND p.repartidor_id IS NOT NULL)
            OR (
              p.repartidor_id = auth.uid()
              AND EXISTS (SELECT 1 FROM public.perfiles r WHERE r.id = auth.uid() AND r.rol = 'repartidor')
            )
          )
      )
    )
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'mensajes_chat'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.mensajes_chat;
  END IF;
END $$;

-- 6. REPARACION_BASE_SEGURA
-- Reparación de compatibilidad y permisos; no borra registros ni recalcula saldos.
-- Este bloque puede aplicarse por separado sobre una instalación parcial.
-- La validación del importe contra líneas de catálogo es una etapa posterior:
-- los RPCs heredados todavía reciben el total calculado por el cliente.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
  IF to_regprocedure('public.is_changuito_admin()') IS NULL THEN
    RAISE EXCEPTION 'Falta is_changuito_admin; no se aplicó la reparación.';
  END IF;
  IF EXISTS (
    SELECT user_id FROM public.monedero_cliente
    WHERE user_id IS NOT NULL GROUP BY user_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Hay monederos duplicados; revisar sin fusionar ni borrar saldos.';
  END IF;
END $$;

-- Compatibilidad del monedero con cashback y canje atómico de envío gratis.
ALTER TABLE public.monedero_cliente
  ADD COLUMN IF NOT EXISTS envios_gratis_usados integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS monedero_cliente_user_id_unique
  ON public.monedero_cliente (user_id);

-- Los perfiles propios se pueden completar, pero nunca elevar su propio rol.
CREATE OR REPLACE FUNCTION public.protect_perfiles_role()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;
  IF NOT public.is_changuito_admin() THEN
    IF TG_OP = 'INSERT' AND COALESCE(NEW.rol, 'cliente') <> 'cliente' THEN
      RAISE EXCEPTION 'No se puede asignar un rol privilegiado';
    ELSIF TG_OP = 'UPDATE' AND OLD.rol IS DISTINCT FROM NEW.rol THEN
      RAISE EXCEPTION 'No se puede cambiar el rol de la cuenta';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_perfiles_role() FROM PUBLIC, anon;
DROP TRIGGER IF EXISTS protect_perfiles_role ON public.perfiles;
CREATE TRIGGER protect_perfiles_role BEFORE INSERT OR UPDATE ON public.perfiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_perfiles_role();

ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.perfiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.perfiles TO authenticated;
DROP POLICY IF EXISTS perfiles_repair_select ON public.perfiles;
CREATE POLICY perfiles_repair_select ON public.perfiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_changuito_admin());
DROP POLICY IF EXISTS perfiles_repair_insert ON public.perfiles;
CREATE POLICY perfiles_repair_insert ON public.perfiles FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() OR public.is_changuito_admin());
DROP POLICY IF EXISTS perfiles_repair_update ON public.perfiles;
CREATE POLICY perfiles_repair_update ON public.perfiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_changuito_admin())
  WITH CHECK (id = auth.uid() OR public.is_changuito_admin());
DROP POLICY IF EXISTS perfiles_repair_delete ON public.perfiles;
CREATE POLICY perfiles_repair_delete ON public.perfiles FOR DELETE TO authenticated
  USING (public.is_changuito_admin());
DROP POLICY IF EXISTS perfiles_repair_scope_guard ON public.perfiles;
CREATE POLICY perfiles_repair_scope_guard ON public.perfiles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL AND (id = auth.uid() OR public.is_changuito_admin()))
  WITH CHECK (auth.uid() IS NOT NULL AND (id = auth.uid() OR public.is_changuito_admin()));
DROP POLICY IF EXISTS perfiles_repair_delete_guard ON public.perfiles;
CREATE POLICY perfiles_repair_delete_guard ON public.perfiles
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_changuito_admin());

-- Catálogo visible; edición solo para admin, propietario o editor asignado.
-- Los campos de propiedad y financieros quedan reservados al administrador.
CREATE OR REPLACE FUNCTION public.protect_merchant_authority()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin')
     AND NOT public.is_changuito_admin()
     AND (
       OLD.owner_id IS DISTINCT FROM NEW.owner_id
       OR OLD.owner_email IS DISTINCT FROM NEW.owner_email
       OR OLD.commission IS DISTINCT FROM NEW.commission
       OR OLD.cashback_pct IS DISTINCT FROM NEW.cashback_pct
     ) THEN
    RAISE EXCEPTION 'Solo el administrador puede cambiar propiedad, comisión o cashback.';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_merchant_authority() FROM PUBLIC, anon;
DROP TRIGGER IF EXISTS protect_merchant_authority ON public.merchants;
CREATE TRIGGER protect_merchant_authority BEFORE UPDATE ON public.merchants
  FOR EACH ROW EXECUTE FUNCTION public.protect_merchant_authority();

ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.merchants FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.merchants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.merchants TO authenticated;
DROP POLICY IF EXISTS merchants_repair_read ON public.merchants;
CREATE POLICY merchants_repair_read ON public.merchants FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS merchants_repair_admin ON public.merchants;
CREATE POLICY merchants_repair_admin ON public.merchants FOR ALL TO authenticated
  USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS merchants_repair_editor ON public.merchants;
CREATE POLICY merchants_repair_editor ON public.merchants FOR UPDATE TO authenticated
  USING (
    public.is_changuito_admin() OR owner_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.merchant_admins ma WHERE ma.merchant_id = merchants.id
      AND ma.user_id = auth.uid() AND ma.rol IN ('owner', 'editor'))
  )
  WITH CHECK (
    public.is_changuito_admin() OR owner_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.merchant_admins ma WHERE ma.merchant_id = merchants.id
      AND ma.user_id = auth.uid() AND ma.rol IN ('owner', 'editor'))
  );
DROP POLICY IF EXISTS merchants_repair_update_guard ON public.merchants;
CREATE POLICY merchants_repair_update_guard ON public.merchants
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    public.is_changuito_admin() OR owner_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.merchant_admins ma WHERE ma.merchant_id = merchants.id
      AND ma.user_id = auth.uid() AND ma.rol IN ('owner', 'editor'))
  )
  WITH CHECK (
    public.is_changuito_admin() OR owner_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.merchant_admins ma WHERE ma.merchant_id = merchants.id
      AND ma.user_id = auth.uid() AND ma.rol IN ('owner', 'editor'))
  );
DROP POLICY IF EXISTS merchants_repair_insert_guard ON public.merchants;
CREATE POLICY merchants_repair_insert_guard ON public.merchants
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS merchants_repair_delete_guard ON public.merchants;
CREATE POLICY merchants_repair_delete_guard ON public.merchants
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_changuito_admin());

-- Tabla heredada: sus IDs no son identidades de auth.users. No dar acceso
-- por coincidencia de ID; conservar su administración y el acceso del servidor.
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.usuarios FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.usuarios TO authenticated;
DROP POLICY IF EXISTS usuarios_repair_admin ON public.usuarios;
CREATE POLICY usuarios_repair_admin ON public.usuarios FOR ALL TO authenticated
  USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS usuarios_repair_scope_guard ON public.usuarios;
CREATE POLICY usuarios_repair_scope_guard ON public.usuarios
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());

-- Solo cada participante autorizado puede leer el pedido. El helper no consulta
-- pedidos y es invoker: evita recursión RLS y no eleva privilegios.
CREATE OR REPLACE FUNCTION public.can_read_pedido_scope(
  p_cliente uuid, p_repartidor uuid, p_estatus text, p_negocio uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_changuito_admin()
    OR p_cliente = auth.uid()
    OR (
      EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor')
      AND (p_repartidor = auth.uid() OR (p_estatus = 'pendiente' AND p_repartidor IS NULL))
    )
    OR EXISTS (
      SELECT 1 FROM public.merchants m WHERE m.id = p_negocio
      AND (m.owner_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.merchant_admins ma
        WHERE ma.merchant_id = m.id AND ma.user_id = auth.uid()
      ))
    )
  );
$$;
REVOKE ALL ON FUNCTION public.can_read_pedido_scope(uuid, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_pedido_scope(uuid, uuid, text, uuid) TO authenticated;

ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pedidos FROM PUBLIC, anon, authenticated;
-- Revocar también concesiones por columna de instalaciones anteriores.
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pedidos'
  LOOP
    EXECUTE format(
      'REVOKE UPDATE (%I), INSERT (%I) ON public.pedidos FROM PUBLIC, anon, authenticated',
      c.column_name, c.column_name
    );
  END LOOP;
END $$;
GRANT SELECT, DELETE ON public.pedidos TO authenticated;
GRANT INSERT (
  cliente_id, negocio_id, negocio_nombre, total_pagar, estatus, canal,
  cliente_email, forma_pago, direccion, subtotal, costo_envio
) ON public.pedidos TO authenticated;
GRANT UPDATE (estatus, repartidor_id) ON public.pedidos TO authenticated;
DROP POLICY IF EXISTS pedidos_repair_select ON public.pedidos;
CREATE POLICY pedidos_repair_select ON public.pedidos FOR SELECT TO authenticated
  USING (public.can_read_pedido_scope(cliente_id, repartidor_id, estatus, negocio_id));
DROP POLICY IF EXISTS pedidos_repair_select_guard ON public.pedidos;
CREATE POLICY pedidos_repair_select_guard ON public.pedidos
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.can_read_pedido_scope(cliente_id, repartidor_id, estatus, negocio_id));
DROP POLICY IF EXISTS pedidos_repair_insert ON public.pedidos;
CREATE POLICY pedidos_repair_insert ON public.pedidos FOR INSERT TO authenticated
  WITH CHECK (cliente_id = auth.uid());
DROP POLICY IF EXISTS pedidos_repair_insert_guard ON public.pedidos;
CREATE POLICY pedidos_repair_insert_guard ON public.pedidos
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL AND cliente_id = auth.uid()
    AND estatus = 'pendiente' AND repartidor_id IS NULL
    AND total_pagar >= 0 AND total_pagar::text NOT IN ('NaN', 'Infinity', '-Infinity')
  );
DROP POLICY IF EXISTS pedidos_repair_update ON public.pedidos;
CREATE POLICY pedidos_repair_update ON public.pedidos FOR UPDATE TO authenticated
  USING (
    public.is_changuito_admin() OR (repartidor_id = auth.uid()
      AND EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor'))
  )
  WITH CHECK (
    public.is_changuito_admin() OR (repartidor_id = auth.uid()
      AND EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor'))
  );
DROP POLICY IF EXISTS pedidos_repair_update_guard ON public.pedidos;
CREATE POLICY pedidos_repair_update_guard ON public.pedidos
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    public.is_changuito_admin() OR (repartidor_id = auth.uid()
      AND EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor'))
  )
  WITH CHECK (
    public.is_changuito_admin() OR (repartidor_id = auth.uid()
      AND EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor'))
  );
DROP POLICY IF EXISTS pedidos_repair_delete ON public.pedidos;
CREATE POLICY pedidos_repair_delete ON public.pedidos FOR DELETE TO authenticated
  USING (public.is_changuito_admin());
DROP POLICY IF EXISTS pedidos_repair_delete_guard ON public.pedidos;
CREATE POLICY pedidos_repair_delete_guard ON public.pedidos
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_changuito_admin());

ALTER TABLE public.monedero_cliente ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.monedero_cliente FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monedero_cliente TO authenticated;
DROP POLICY IF EXISTS monedero_repair_select ON public.monedero_cliente;
CREATE POLICY monedero_repair_select ON public.monedero_cliente FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_changuito_admin());
DROP POLICY IF EXISTS monedero_repair_select_guard ON public.monedero_cliente;
CREATE POLICY monedero_repair_select_guard ON public.monedero_cliente
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND (user_id = auth.uid() OR public.is_changuito_admin()));
DROP POLICY IF EXISTS monedero_repair_insert ON public.monedero_cliente;
CREATE POLICY monedero_repair_insert ON public.monedero_cliente FOR INSERT TO authenticated
  WITH CHECK (
    public.is_changuito_admin() OR (
      user_id = auth.uid() AND COALESCE(saldo_cashback, 0) = 0
      AND COALESCE(saldo_puntos, 0) = 0 AND COALESCE(pedidos_realizados, 0) = 0
      AND envios_gratis_usados = 0
    )
  );
DROP POLICY IF EXISTS monedero_repair_insert_guard ON public.monedero_cliente;
CREATE POLICY monedero_repair_insert_guard ON public.monedero_cliente
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    public.is_changuito_admin() OR (
      user_id = auth.uid() AND COALESCE(saldo_cashback, 0) = 0
      AND COALESCE(saldo_puntos, 0) = 0 AND COALESCE(pedidos_realizados, 0) = 0
      AND envios_gratis_usados = 0
    )
  );
DROP POLICY IF EXISTS monedero_repair_admin_write ON public.monedero_cliente;
CREATE POLICY monedero_repair_admin_write ON public.monedero_cliente FOR ALL TO authenticated
  USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS monedero_repair_update_guard ON public.monedero_cliente;
CREATE POLICY monedero_repair_update_guard ON public.monedero_cliente
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS monedero_repair_delete_guard ON public.monedero_cliente;
CREATE POLICY monedero_repair_delete_guard ON public.monedero_cliente
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_changuito_admin());

-- Reclamo atómico: dos repartidores no pueden tomar el mismo pedido.
CREATE OR REPLACE FUNCTION public.tomar_pedido_repartidor(p_pedido_id uuid, p_repartidor_id uuid)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_actualizados integer;
BEGIN
  IF auth.uid() IS NULL OR p_repartidor_id IS DISTINCT FROM auth.uid()
     OR NOT (public.is_changuito_admin() OR EXISTS (
       SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor'
     )) THEN
    RETURN json_build_object('ok', false, 'error', 'Sin permisos.');
  END IF;
  UPDATE public.pedidos SET repartidor_id = auth.uid(), estatus = 'en_camino'
    WHERE id = p_pedido_id AND estatus = 'pendiente' AND repartidor_id IS NULL;
  GET DIAGNOSTICS v_actualizados = ROW_COUNT;
  IF v_actualizados = 1 THEN RETURN json_build_object('ok', true); END IF;
  RETURN json_build_object('ok', false, 'error', 'Pedido no disponible.');
END $$;
REVOKE ALL ON FUNCTION public.tomar_pedido_repartidor(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tomar_pedido_repartidor(uuid, uuid) TO authenticated;

-- Compatibilidad del checkout de un negocio con recompensa de envío gratis.
CREATE OR REPLACE FUNCTION public.crear_pedido_con_envio_gratis(
  p_negocio_id uuid, p_negocio_nombre text, p_total_pagar numeric,
  p_cliente_email text, p_forma_pago text, p_direccion text
)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_usados integer;
  v_entregados bigint;
  v_pedido_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Inicia sesión para usar el envío gratis.');
  END IF;
  IF p_total_pagar IS NULL OR p_total_pagar < 0
     OR p_total_pagar::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RETURN json_build_object('ok', false, 'error', 'El total del pedido no es válido.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.merchants WHERE id = p_negocio_id) THEN
    RETURN json_build_object('ok', false, 'error', 'Negocio no disponible.');
  END IF;
  INSERT INTO public.monedero_cliente (user_id, saldo_cashback, pedidos_realizados, envios_gratis_usados)
    VALUES (auth.uid(), 0, 0, 0) ON CONFLICT (user_id) DO NOTHING;
  SELECT COALESCE(envios_gratis_usados, 0) INTO v_usados
    FROM public.monedero_cliente WHERE user_id = auth.uid() FOR UPDATE;
  SELECT count(*) INTO v_entregados FROM public.pedidos
    WHERE cliente_id = auth.uid() AND estatus = 'entregado';
  IF floor(v_entregados / 10.0)::integer <= v_usados THEN
    RETURN json_build_object('ok', false,
      'error', 'Tu envío gratis ya no está disponible. Revisa el total antes de volver a intentar.');
  END IF;
  INSERT INTO public.pedidos (
    cliente_id, negocio_id, negocio_nombre, total_pagar, estatus, canal,
    cliente_email, forma_pago, direccion
  ) VALUES (
    auth.uid(), p_negocio_id, p_negocio_nombre, p_total_pagar, 'pendiente', 'webapp',
    p_cliente_email, p_forma_pago, p_direccion
  ) RETURNING id INTO v_pedido_id;
  UPDATE public.monedero_cliente
    SET envios_gratis_usados = COALESCE(envios_gratis_usados, 0) + 1,
        pedidos_realizados = COALESCE(pedidos_realizados, 0) + 1, updated_at = now()
    WHERE user_id = auth.uid();
  RETURN json_build_object('ok', true, 'pedido_id', v_pedido_id);
END $$;
REVOKE ALL ON FUNCTION public.crear_pedido_con_envio_gratis(uuid, text, numeric, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crear_pedido_con_envio_gratis(uuid, text, numeric, text, text, text)
  TO authenticated;

-- WHATSAPP_CRM_BEGIN
-- Independent WhatsApp test-channel CRM. Never references pedidos/mensajes_chat.
CREATE TABLE IF NOT EXISTS public.whatsapp_contactos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^[1-9][0-9]{6,14}$'),
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.whatsapp_conversaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.whatsapp_contactos(id),
  phone_number_id text NOT NULL,
  status text NOT NULL DEFAULT 'abierta' CHECK (status IN ('abierta','archivada')),
  assigned_to uuid REFERENCES public.perfiles(id),
  last_inbound_at timestamptz,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  send_lock uuid,
  send_lock_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(phone_number_id,contact_id)
);
CREATE TABLE IF NOT EXISTS public.whatsapp_mensajes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.whatsapp_conversaciones(id),
  direction text NOT NULL CHECK (direction IN ('in','out')),
  kind text NOT NULL CHECK (kind IN ('text','image','unsupported')),
  body text NOT NULL DEFAULT '',
  actor_id uuid REFERENCES public.perfiles(id),
  wa_message_id text UNIQUE,
  client_nonce uuid UNIQUE,
  media_id text,
  image_path text,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','sending','sent','delivered','read','failed','unknown')),
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.whatsapp_asignaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.whatsapp_conversaciones(id),
  previous_courier uuid REFERENCES public.perfiles(id),
  next_courier uuid REFERENCES public.perfiles(id),
  actor_id uuid REFERENCES public.perfiles(id),
  event text NOT NULL CHECK (event IN ('assign','archive','reopen')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id text PRIMARY KEY,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','processed','failed')),
  lease_until timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_conversations_assignee ON public.whatsapp_conversaciones(assigned_to,status,last_message_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_conversations_inbox ON public.whatsapp_conversaciones(phone_number_id,status,last_message_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_messages_history ON public.whatsapp_mensajes(conversation_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS whatsapp_assignments_history ON public.whatsapp_asignaciones(conversation_id,created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_events_pending ON public.whatsapp_webhook_events(status,created_at);

CREATE OR REPLACE FUNCTION public.whatsapp_actor_admin(p_actor uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM public.perfiles WHERE id=p_actor AND rol='admin')
$$;
CREATE OR REPLACE FUNCTION public.whatsapp_can_read(p_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM public.whatsapp_conversaciones c
    WHERE c.id=p_id AND (public.whatsapp_actor_admin(auth.uid()) OR
      (c.assigned_to=auth.uid() AND EXISTS(SELECT 1 FROM public.perfiles WHERE id=auth.uid() AND rol='repartidor'))))
$$;
ALTER TABLE public.whatsapp_contactos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_conversaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_asignaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_contactos,public.whatsapp_conversaciones,public.whatsapp_mensajes,
  public.whatsapp_asignaciones,public.whatsapp_webhook_events FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.whatsapp_contactos,public.whatsapp_conversaciones,public.whatsapp_mensajes,
  public.whatsapp_asignaciones,public.whatsapp_webhook_events TO service_role;
GRANT SELECT ON public.whatsapp_contactos,public.whatsapp_conversaciones,
  public.whatsapp_mensajes,public.whatsapp_asignaciones TO authenticated;
DROP POLICY IF EXISTS whatsapp_contact_read ON public.whatsapp_contactos;
CREATE POLICY whatsapp_contact_read ON public.whatsapp_contactos FOR SELECT TO authenticated
  USING (EXISTS(SELECT 1 FROM public.whatsapp_conversaciones c WHERE c.contact_id=whatsapp_contactos.id AND public.whatsapp_can_read(c.id)));
DROP POLICY IF EXISTS whatsapp_conversation_read ON public.whatsapp_conversaciones;
CREATE POLICY whatsapp_conversation_read ON public.whatsapp_conversaciones FOR SELECT TO authenticated
  USING(public.whatsapp_can_read(id));
DROP POLICY IF EXISTS whatsapp_message_read ON public.whatsapp_mensajes;
CREATE POLICY whatsapp_message_read ON public.whatsapp_mensajes FOR SELECT TO authenticated
  USING(public.whatsapp_can_read(conversation_id));
DROP POLICY IF EXISTS whatsapp_assignment_read ON public.whatsapp_asignaciones;
CREATE POLICY whatsapp_assignment_read ON public.whatsapp_asignaciones FOR SELECT TO authenticated
  USING(public.whatsapp_can_read(conversation_id));
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  VALUES('whatsapp-crm','whatsapp-crm',false,5242880,ARRAY['image/jpeg','image/png'])
  ON CONFLICT(id) DO NOTHING;
-- No browser storage policies: authorized backend issues short-lived signed URLs.

CREATE OR REPLACE FUNCTION public.whatsapp_ingest(
  p_number text,p_phone text,p_name text,p_wamid text,p_text text,p_kind text,p_media text,p_time timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_contact uuid; v_conv public.whatsapp_conversaciones; v_msg public.whatsapp_mensajes; v_inserted boolean;
BEGIN
  INSERT INTO public.whatsapp_contactos(phone,display_name) VALUES(p_phone,left(p_name,160))
    ON CONFLICT(phone) DO UPDATE SET display_name=coalesce(nullif(EXCLUDED.display_name,''),whatsapp_contactos.display_name)
    RETURNING id INTO v_contact;
  INSERT INTO public.whatsapp_conversaciones(contact_id,phone_number_id)
    VALUES(v_contact,p_number) ON CONFLICT(phone_number_id,contact_id) DO NOTHING;
  SELECT * INTO v_conv FROM public.whatsapp_conversaciones WHERE contact_id=v_contact AND phone_number_id=p_number FOR UPDATE;
  INSERT INTO public.whatsapp_mensajes(conversation_id,direction,kind,body,wa_message_id,media_id,created_at)
    VALUES(v_conv.id,'in',p_kind,left(p_text,4096),p_wamid,p_media,p_time)
    ON CONFLICT(wa_message_id) DO NOTHING RETURNING * INTO v_msg;
  v_inserted := FOUND;
  IF NOT v_inserted THEN SELECT * INTO v_msg FROM public.whatsapp_mensajes WHERE wa_message_id=p_wamid; END IF;
  IF v_inserted THEN
    IF v_conv.status='archivada' AND p_time>v_conv.archived_at THEN
      INSERT INTO public.whatsapp_asignaciones(conversation_id,previous_courier,event)
        VALUES(v_conv.id,v_conv.assigned_to,'reopen');
      UPDATE public.whatsapp_conversaciones SET status='abierta',assigned_to=NULL,archived_at=NULL WHERE id=v_conv.id;
    END IF;
    UPDATE public.whatsapp_conversaciones SET
      last_inbound_at=greatest(coalesce(last_inbound_at,p_time),p_time),
      last_message_at=greatest(last_message_at,p_time) WHERE id=v_conv.id;
  END IF;
  RETURN to_jsonb(v_msg);
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_change_case(p_id uuid,p_actor uuid,p_action text,p_courier uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c public.whatsapp_conversaciones;
BEGIN
  IF NOT public.whatsapp_actor_admin(p_actor) THEN RAISE EXCEPTION 'Solo un administrador puede cambiar el caso'; END IF;
  SELECT * INTO c FROM public.whatsapp_conversaciones WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversación no encontrada'; END IF;
  IF c.send_lock_until>now() THEN RAISE EXCEPTION 'Hay un envío en curso. Espera antes de cambiar el caso'; END IF;
  IF p_action='assign' THEN
    IF c.status<>'abierta' THEN RAISE EXCEPTION 'El caso está archivado'; END IF;
    IF p_courier IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.perfiles WHERE id=p_courier AND rol='repartidor')
      THEN RAISE EXCEPTION 'Elige un repartidor válido'; END IF;
    IF c.assigned_to IS DISTINCT FROM p_courier THEN
      INSERT INTO public.whatsapp_asignaciones(conversation_id,previous_courier,next_courier,actor_id,event)
        VALUES(c.id,c.assigned_to,p_courier,p_actor,'assign');
      UPDATE public.whatsapp_conversaciones SET assigned_to=p_courier WHERE id=c.id;
    END IF;
  ELSIF p_action='archive' THEN
    IF c.status<>'archivada' THEN
      INSERT INTO public.whatsapp_asignaciones(conversation_id,previous_courier,next_courier,actor_id,event)
        VALUES(c.id,c.assigned_to,c.assigned_to,p_actor,'archive');
      UPDATE public.whatsapp_conversaciones SET status='archivada',archived_at=now() WHERE id=c.id;
    END IF;
  ELSE RAISE EXCEPTION 'Acción no válida'; END IF;
  RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_reserve_send(
  p_id uuid,p_actor uuid,p_nonce uuid,p_text text,p_kind text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c public.whatsapp_conversaciones; m public.whatsapp_mensajes;
BEGIN
  SELECT * INTO c FROM public.whatsapp_conversaciones WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversación no encontrada'; END IF;
  IF NOT coalesce((public.whatsapp_actor_admin(p_actor) OR (c.assigned_to=p_actor AND
    EXISTS(SELECT 1 FROM public.perfiles WHERE id=p_actor AND rol='repartidor'))),false) THEN
    RAISE EXCEPTION 'Ya no tienes acceso a esta conversación'; END IF;
  SELECT * INTO m FROM public.whatsapp_mensajes WHERE client_nonce=p_nonce;
  IF FOUND THEN
    IF m.conversation_id<>p_id OR m.actor_id<>p_actor OR m.body<>p_text OR m.kind<>p_kind
      THEN RAISE EXCEPTION 'Identificador de envío utilizado para otro mensaje'; END IF;
    RETURN jsonb_build_object('existing',true,'message',to_jsonb(m));
  END IF;
  IF c.status<>'abierta' THEN RAISE EXCEPTION 'El caso está archivado'; END IF;
  IF c.last_inbound_at IS NULL OR c.last_inbound_at < now()-interval '24 hours'
    THEN RAISE EXCEPTION 'La ventana de 24 horas terminó; se necesita una plantilla aprobada'; END IF;
  IF c.send_lock_until>now() THEN RAISE EXCEPTION 'Hay otro envío en curso'; END IF;
  INSERT INTO public.whatsapp_mensajes(conversation_id,direction,kind,body,actor_id,client_nonce,status)
    VALUES(p_id,'out',p_kind,p_text,p_actor,p_nonce,'sending') RETURNING * INTO m;
  UPDATE public.whatsapp_conversaciones SET send_lock=m.id,send_lock_until=now()+interval '2 minutes'
    WHERE id=p_id;
  RETURN jsonb_build_object('existing',false,'message',to_jsonb(m));
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_finish_send(
  p_message uuid,p_status text,p_wamid text,p_error text,p_image text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE m public.whatsapp_mensajes;
BEGIN
  SELECT * INTO m FROM public.whatsapp_mensajes WHERE id=p_message;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mensaje no encontrado'; END IF;
  PERFORM 1 FROM public.whatsapp_conversaciones WHERE id=m.conversation_id FOR UPDATE;
  UPDATE public.whatsapp_mensajes SET
    status=CASE WHEN status IN ('read','delivered') THEN status ELSE p_status END,
    wa_message_id=coalesce(wa_message_id,p_wamid),
    error=CASE WHEN status IN ('read','delivered') THEN NULL ELSE left(p_error,300) END,
    image_path=coalesce(image_path,p_image)
    WHERE id=p_message RETURNING * INTO m;
  UPDATE public.whatsapp_conversaciones SET send_lock=NULL,send_lock_until=NULL,last_message_at=greatest(last_message_at,m.created_at)
    WHERE id=m.conversation_id AND send_lock=p_message;
  RETURN to_jsonb(m);
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_claim_event(p_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  UPDATE public.whatsapp_webhook_events SET status='processing',lease_until=now()+interval '2 minutes',attempts=attempts+1,error=NULL
    WHERE id=p_id AND (status IN ('pending','failed') OR (status='processing' AND lease_until<now()));
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_delivery_status(p_wamid text,p_status text,p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  UPDATE public.whatsapp_mensajes SET status=p_status,error=left(p_error,300)
    WHERE wa_message_id=p_wamid AND direction='out' AND
      ((p_status='read' AND status IN ('sending','sent','delivered','unknown')) OR
       (p_status='delivered' AND status IN ('sending','sent','unknown')) OR
       (p_status='sent' AND status IN ('sending','unknown')) OR
       (p_status='failed' AND status IN ('sending','sent','unknown')));
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_expire_sends()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c public.whatsapp_conversaciones;
BEGIN
  FOR c IN SELECT * FROM public.whatsapp_conversaciones
    WHERE send_lock IS NOT NULL AND send_lock_until<now() FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.whatsapp_mensajes SET status='unknown',
      error='El envío se interrumpió sin confirmación. No reenviar automáticamente.'
      WHERE id=c.send_lock AND status='sending';
    UPDATE public.whatsapp_conversaciones SET send_lock=NULL,send_lock_until=NULL WHERE id=c.id;
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.whatsapp_actor_admin(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.whatsapp_can_read(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.whatsapp_can_read(uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.whatsapp_ingest(text,text,text,text,text,text,text,timestamptz),
  public.whatsapp_change_case(uuid,uuid,text,uuid),
  public.whatsapp_reserve_send(uuid,uuid,uuid,text,text),
  public.whatsapp_finish_send(uuid,text,text,text,text),
  public.whatsapp_claim_event(text),public.whatsapp_delivery_status(text,text,text),public.whatsapp_expire_sends()
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_actor_admin(uuid),
  public.whatsapp_ingest(text,text,text,text,text,text,text,timestamptz),
  public.whatsapp_change_case(uuid,uuid,text,uuid),
  public.whatsapp_reserve_send(uuid,uuid,uuid,text,text),
  public.whatsapp_finish_send(uuid,text,text,text,text),
  public.whatsapp_claim_event(text),public.whatsapp_delivery_status(text,text,text),public.whatsapp_expire_sends() TO service_role;
-- WHATSAPP_CRM_END

-- WHATSAPP_BOT_BEGIN
-- ChanguiBot por WhatsApp (canal de prueba). Aditivo: no cambia el CRM ni los
-- pedidos de la app. Liga pedidos creados por WhatsApp con su conversación y,
-- cuando un repartidor toma uno de esos pedidos, le asigna la conversación.
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS detalle text;
-- subtotal y costo_envio ya existen si se aplicó supabase_comisiones.sql; la
-- comisión se calcula sobre el subtotal (sin envío).
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS subtotal numeric;
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS costo_envio numeric;
-- Mismo formato que el checkout de la app: [{nombre, cantidad, importe}].
ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS items_detalle jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE TABLE IF NOT EXISTS public.whatsapp_bot_estado (
  conversation_id uuid PRIMARY KEY REFERENCES public.whatsapp_conversaciones(id),
  etapa text NOT NULL DEFAULT 'armando'
    CHECK (etapa IN ('armando','salsas','direccion','pago','confirmar','en_curso','humano')),
  borrador jsonb NOT NULL DEFAULT '[]'::jsonb,
  historial jsonb NOT NULL DEFAULT '[]'::jsonb,
  direccion text,
  forma_pago text CHECK (forma_pago IS NULL OR forma_pago IN ('efectivo','transferencia')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.whatsapp_pedidos (
  pedido_id uuid PRIMARY KEY REFERENCES public.pedidos(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.whatsapp_conversaciones(id),
  origen_wamid text NOT NULL,
  ultimo_estatus_avisado text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_pedidos_conversation ON public.whatsapp_pedidos(conversation_id,created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_pedidos_origen ON public.whatsapp_pedidos(origen_wamid);
ALTER TABLE public.whatsapp_bot_estado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_bot_estado,public.whatsapp_pedidos FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.whatsapp_bot_estado,public.whatsapp_pedidos TO service_role;

-- Bot messages have no human actor; same 24-hour window and send lock as the CRM.
CREATE OR REPLACE FUNCTION public.whatsapp_bot_reserve_send(p_id uuid,p_nonce uuid,p_text text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c public.whatsapp_conversaciones; m public.whatsapp_mensajes; v_retry boolean := false;
BEGIN
  SELECT * INTO c FROM public.whatsapp_conversaciones WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversación no encontrada'; END IF;
  SELECT * INTO m FROM public.whatsapp_mensajes WHERE client_nonce=p_nonce FOR UPDATE;
  IF FOUND THEN
    IF m.conversation_id<>p_id OR m.actor_id IS NOT NULL THEN RAISE EXCEPTION 'Identificador de envío utilizado para otro mensaje'; END IF;
    -- Only a send that Meta rejected is retried; 'unknown' may have arrived.
    IF m.status<>'failed' THEN RETURN jsonb_build_object('existing',true,'message',to_jsonb(m)); END IF;
    v_retry := true;
  END IF;
  IF c.last_inbound_at IS NULL OR c.last_inbound_at < now()-interval '24 hours'
    THEN RAISE EXCEPTION 'La ventana de 24 horas terminó; se necesita una plantilla aprobada'; END IF;
  IF c.send_lock_until>now() THEN RAISE EXCEPTION 'Hay otro envío en curso'; END IF;
  IF v_retry THEN
    UPDATE public.whatsapp_mensajes SET status='sending',error=NULL WHERE id=m.id RETURNING * INTO m;
  ELSE
    INSERT INTO public.whatsapp_mensajes(conversation_id,direction,kind,body,actor_id,client_nonce,status)
      VALUES(p_id,'out','text',left(p_text,4096),NULL,p_nonce,'sending') RETURNING * INTO m;
  END IF;
  UPDATE public.whatsapp_conversaciones SET send_lock=m.id,send_lock_until=now()+interval '2 minutes'
    WHERE id=p_id;
  RETURN jsonb_build_object('existing',false,'message',to_jsonb(m));
END $$;

-- Creates one pending order per business, once per confirming WhatsApp message.
CREATE OR REPLACE FUNCTION public.whatsapp_crear_pedidos(
  p_conversation uuid,p_wamid text,p_pedidos jsonb,p_direccion text,p_forma_pago text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_item jsonb; v_id uuid; v_ids uuid[]; v_total numeric; v_sub numeric; v_envio numeric;
BEGIN
  PERFORM 1 FROM public.whatsapp_conversaciones WHERE id=p_conversation FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversación no encontrada'; END IF;
  SELECT array_agg(pedido_id) INTO v_ids FROM public.whatsapp_pedidos WHERE origen_wamid=p_wamid;
  IF v_ids IS NOT NULL THEN
    RETURN jsonb_build_object('ok',true,'existing',true,'pedidos',to_jsonb(v_ids));
  END IF;
  v_ids := ARRAY[]::uuid[];
  IF p_forma_pago IS NULL OR p_forma_pago NOT IN ('efectivo','transferencia') THEN RAISE EXCEPTION 'Forma de pago no válida'; END IF;
  IF length(coalesce(trim(p_direccion),''))<5 THEN RAISE EXCEPTION 'Falta la dirección de entrega'; END IF;
  IF jsonb_typeof(p_pedidos)<>'array' OR jsonb_array_length(p_pedidos) NOT BETWEEN 1 AND 4
    THEN RAISE EXCEPTION 'El pedido debe tener de 1 a 4 negocios'; END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_pedidos) LOOP
    IF NOT EXISTS(SELECT 1 FROM public.merchants WHERE id=(v_item->>'negocio_id')::uuid)
      THEN RAISE EXCEPTION 'Negocio no disponible'; END IF;
    v_total := (v_item->>'total_pagar')::numeric;
    IF v_total IS NULL OR v_total<0 OR v_total::text IN ('NaN','Infinity','-Infinity')
      THEN RAISE EXCEPTION 'Total no válido'; END IF;
    v_sub := coalesce((v_item->>'subtotal')::numeric,v_total);
    v_envio := coalesce((v_item->>'costo_envio')::numeric,0);
    IF v_sub<0 OR v_envio<0 OR v_sub+v_envio<>v_total THEN RAISE EXCEPTION 'Total no válido'; END IF;
    IF jsonb_typeof(coalesce(v_item->'items_detalle','[]'::jsonb))<>'array' THEN RAISE EXCEPTION 'Detalle de productos no válido'; END IF;
    INSERT INTO public.pedidos(negocio_id,negocio_nombre,subtotal,costo_envio,total_pagar,estatus,canal,forma_pago,direccion,detalle,items_detalle)
      VALUES((v_item->>'negocio_id')::uuid,left(v_item->>'negocio_nombre',160),v_sub,v_envio,v_total,'pendiente','whatsapp',
        p_forma_pago,left(trim(p_direccion),200),left(v_item->>'detalle',2000),coalesce(v_item->'items_detalle','[]'::jsonb))
      RETURNING id INTO v_id;
    INSERT INTO public.whatsapp_pedidos(pedido_id,conversation_id,origen_wamid) VALUES(v_id,p_conversation,p_wamid);
    v_ids := v_ids || v_id;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'existing',false,'pedidos',to_jsonb(v_ids));
END $$;

-- When a courier takes a WhatsApp order, give them its conversation so they
-- talk with the customer directly. Admin keeps full supervision and history.
CREATE OR REPLACE FUNCTION public.whatsapp_pedido_tomado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE c public.whatsapp_conversaciones;
BEGIN
  IF NEW.repartidor_id IS NULL OR NEW.repartidor_id IS NOT DISTINCT FROM OLD.repartidor_id THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.perfiles WHERE id=NEW.repartidor_id AND rol='repartidor') THEN RETURN NEW; END IF;
  FOR c IN SELECT wc.* FROM public.whatsapp_conversaciones wc
      JOIN public.whatsapp_pedidos wp ON wp.conversation_id=wc.id
      WHERE wp.pedido_id=NEW.id FOR UPDATE OF wc
  LOOP
    IF c.assigned_to IS DISTINCT FROM NEW.repartidor_id OR c.status<>'abierta' THEN
      INSERT INTO public.whatsapp_asignaciones(conversation_id,previous_courier,next_courier,actor_id,event)
        VALUES(c.id,c.assigned_to,NEW.repartidor_id,NEW.repartidor_id,'assign');
      UPDATE public.whatsapp_conversaciones SET assigned_to=NEW.repartidor_id,status='abierta',archived_at=NULL
        WHERE id=c.id;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS whatsapp_pedido_tomado ON public.pedidos;
CREATE TRIGGER whatsapp_pedido_tomado AFTER UPDATE OF repartidor_id ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.whatsapp_pedido_tomado();

-- Coexistencia: lo que Gallo manda desde el WhatsApp Business del celular
-- llega como "eco". Se guarda como mensaje de salida con origen 'celular' y
-- pausa al bot 12 horas en ese chat. Pedidos por HTTP: origen de la clave.
ALTER TABLE public.whatsapp_mensajes ADD COLUMN IF NOT EXISTS origen text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='whatsapp_mensajes_origen_check') THEN
    ALTER TABLE public.whatsapp_mensajes ADD CONSTRAINT whatsapp_mensajes_origen_check
      CHECK (origen IS NULL OR origen IN ('celular'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.whatsapp_registrar_eco(
  p_number text,p_phone text,p_wamid text,p_text text,p_time timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_contact uuid; v_conv public.whatsapp_conversaciones; v_msg public.whatsapp_mensajes; v_nac text;
BEGIN
  IF p_phone IS NULL OR p_phone !~ '^[1-9][0-9]{6,14}$' THEN RAISE EXCEPTION 'Número no válido'; END IF;
  IF coalesce(p_wamid,'')='' THEN RAISE EXCEPTION 'Mensaje sin identificador'; END IF;
  -- A message the API already recorded (sent by the bot or the CRM) is not an echo.
  IF EXISTS(SELECT 1 FROM public.whatsapp_mensajes WHERE wa_message_id=p_wamid) THEN
    RETURN jsonb_build_object('ok',true,'existing',true);
  END IF;
  -- Mexico: the same cellphone can come as 52… or 521…; pause the chat the customer has.
  IF p_phone ~ '^521?[0-9]{10}$' THEN
    v_nac := right(p_phone,10);
    SELECT k.id INTO v_contact FROM public.whatsapp_contactos k
      JOIN public.whatsapp_conversaciones wc ON wc.contact_id=k.id AND wc.phone_number_id=p_number
      WHERE k.phone IN ('52'||v_nac,'521'||v_nac)
      ORDER BY wc.last_inbound_at DESC NULLS LAST LIMIT 1;
  END IF;
  IF v_contact IS NULL THEN
    INSERT INTO public.whatsapp_contactos(phone) VALUES(p_phone)
      ON CONFLICT(phone) DO UPDATE SET phone=EXCLUDED.phone RETURNING id INTO v_contact;
  END IF;
  INSERT INTO public.whatsapp_conversaciones(contact_id,phone_number_id)
    VALUES(v_contact,p_number) ON CONFLICT(phone_number_id,contact_id) DO NOTHING;
  SELECT * INTO v_conv FROM public.whatsapp_conversaciones WHERE contact_id=v_contact AND phone_number_id=p_number FOR UPDATE;
  INSERT INTO public.whatsapp_mensajes(conversation_id,direction,kind,body,wa_message_id,status,origen,created_at)
    VALUES(v_conv.id,'out','text',left(coalesce(p_text,''),4096),p_wamid,'sent','celular',coalesce(p_time,now()))
    ON CONFLICT(wa_message_id) DO NOTHING RETURNING * INTO v_msg;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',true,'existing',true); END IF;
  UPDATE public.whatsapp_conversaciones SET last_message_at=greatest(last_message_at,v_msg.created_at) WHERE id=v_conv.id;
  -- The 12-hour pause counts from when the owner wrote; a very late echo pauses nothing.
  IF v_msg.created_at > now()-interval '12 hours' THEN
    INSERT INTO public.whatsapp_bot_estado(conversation_id,etapa,updated_at) VALUES(v_conv.id,'humano',least(v_msg.created_at,now()))
      ON CONFLICT(conversation_id) DO UPDATE SET etapa='humano',updated_at=greatest(whatsapp_bot_estado.updated_at,least(EXCLUDED.updated_at,now()));
  END IF;
  RETURN jsonb_build_object('ok',true,'existing',false,'message',to_jsonb(v_msg));
END $$;

-- Pedido que otro sistema manda por HTTP (/api/whatsapp/pedido). El servidor ya
-- calculó los precios con el catálogo; aquí solo se liga al cliente y se crea
-- una vez por clave, aunque la misma solicitud llegue dos veces.
CREATE OR REPLACE FUNCTION public.whatsapp_pedido_http(
  p_number text,p_phone text,p_name text,p_clave text,p_pedidos jsonb,p_direccion text,p_forma_pago text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_contact uuid; v_conv uuid; v_nac text;
BEGIN
  IF p_clave IS NULL OR p_clave !~ '^[A-Za-z0-9:._-]{8,100}$' THEN RAISE EXCEPTION 'Clave de pedido no válida'; END IF;
  IF p_phone IS NULL OR p_phone !~ '^[1-9][0-9]{6,14}$' THEN RAISE EXCEPTION 'Número no válido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('whatsapp_pedido_http:'||p_clave));
  -- Mexico: WhatsApp may write the same cellphone as 52… or 521…. Reuse the
  -- chat the customer already has on this number so notices reach it.
  IF p_phone ~ '^521?[0-9]{10}$' THEN
    v_nac := right(p_phone,10);
    SELECT k.id INTO v_contact FROM public.whatsapp_contactos k
      JOIN public.whatsapp_conversaciones wc ON wc.contact_id=k.id AND wc.phone_number_id=p_number
      WHERE k.phone IN ('52'||v_nac,'521'||v_nac)
      ORDER BY wc.last_inbound_at DESC NULLS LAST LIMIT 1;
  END IF;
  IF v_contact IS NULL THEN
    INSERT INTO public.whatsapp_contactos(phone,display_name) VALUES(p_phone,left(p_name,160))
      ON CONFLICT(phone) DO UPDATE SET display_name=coalesce(nullif(EXCLUDED.display_name,''),whatsapp_contactos.display_name)
      RETURNING id INTO v_contact;
  END IF;
  INSERT INTO public.whatsapp_conversaciones(contact_id,phone_number_id)
    VALUES(v_contact,p_number) ON CONFLICT(phone_number_id,contact_id) DO NOTHING;
  SELECT id INTO v_conv FROM public.whatsapp_conversaciones WHERE contact_id=v_contact AND phone_number_id=p_number;
  IF EXISTS(SELECT 1 FROM public.whatsapp_pedidos WHERE origen_wamid='http:'||p_clave AND conversation_id<>v_conv)
    THEN RAISE EXCEPTION 'Esa clave ya se usó para otro cliente'; END IF;
  RETURN public.whatsapp_crear_pedidos(v_conv,'http:'||p_clave,p_pedidos,p_direccion,p_forma_pago);
END $$;

REVOKE ALL ON FUNCTION public.whatsapp_bot_reserve_send(uuid,uuid,text),
  public.whatsapp_crear_pedidos(uuid,text,jsonb,text,text),
  public.whatsapp_registrar_eco(text,text,text,text,timestamptz),
  public.whatsapp_pedido_http(text,text,text,text,jsonb,text,text),
  public.whatsapp_pedido_tomado() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_bot_reserve_send(uuid,uuid,text),
  public.whatsapp_crear_pedidos(uuid,text,jsonb,text,text),
  public.whatsapp_registrar_eco(text,text,text,text,timestamptz),
  public.whatsapp_pedido_http(text,text,text,text,jsonb,text,text) TO service_role;
-- WHATSAPP_BOT_END

NOTIFY pgrst, 'reload schema';
COMMIT;
