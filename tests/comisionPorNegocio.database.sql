-- Prueba de supabase_comision_por_negocio.sql en un Postgres local y vacío. NUNCA en Supabase.
--   createdb prueba && psql -v ON_ERROR_STOP=1 -d prueba -f tests/comisionPorNegocio.database.sql
-- Todos los datos son inventados.
\set QUIET on
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT COALESCE(NULLIF(current_setting('request.jwt', true), ''), '{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt() ->> 'sub')::uuid $$;
CREATE FUNCTION public.is_changuito_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT COALESCE(auth.jwt() ->> 'email' = 'admin@example.test', false) $$;
CREATE TABLE public.merchants (id uuid PRIMARY KEY, name text, commission numeric DEFAULT 0.15, owner_id uuid);
CREATE TABLE public.merchant_admins (merchant_id uuid, user_id uuid, rol text);
ALTER TABLE public.merchant_admins ENABLE ROW LEVEL SECURITY;
CREATE POLICY admins_read_own ON public.merchant_admins FOR SELECT USING (auth.uid() = user_id);
CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), negocio_id uuid, subtotal numeric, total_pagar numeric NOT NULL,
  costo_envio numeric DEFAULT 50, estatus text DEFAULT 'pendiente', ganancia_admin numeric DEFAULT 0, ganancia_negocio numeric DEFAULT 0
);
GRANT SELECT ON public.merchants, public.merchant_admins TO authenticated, anon;
INSERT INTO public.merchants VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Tacos Inventados', 0.15, NULL),
  ('a0000000-0000-4000-8000-000000000002', 'Café Inventado', 0.10, 'e0000000-0000-4000-8000-000000000002');
INSERT INTO public.merchant_admins VALUES ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'owner');
-- Un pedido de antes de que existiera la comisión: trae 0 y 0.
INSERT INTO public.pedidos (id, negocio_id, subtotal, total_pagar) VALUES ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 100, 150);

\ir ../supabase_comisiones.sql
INSERT INTO public.pedidos (id, negocio_id, subtotal, total_pagar) VALUES ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 150, 200);
CREATE TEMP TABLE antes AS SELECT * FROM public.pedidos;

-- Se aplica dos veces: la segunda no debe fallar ni cambiar nada.
\ir ../supabase_comision_por_negocio.sql
\ir ../supabase_comision_por_negocio.sql

CREATE FUNCTION public.exigir(ok boolean, que text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; RAISE NOTICE 'bien: %', que; END $$;
CREATE FUNCTION public.soy(p_id text, p_email text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt', json_build_object('sub', p_id, 'email', p_email)::text, false) $$;
-- Crea un pedido y devuelve lo que guardó: {Changuito, negocio}.
CREATE FUNCTION public.vender(p_negocio integer, p_subtotal numeric) RETURNS numeric[] LANGUAGE sql AS $$
  INSERT INTO public.pedidos (negocio_id, subtotal, total_pagar) VALUES (('a0000000-0000-4000-8000-00000000000' || p_negocio)::uuid, p_subtotal, p_subtotal + 50)
  RETURNING ARRAY[ganancia_admin, ganancia_negocio] $$;
CREATE FUNCTION public.guardado(p_id text) RETURNS numeric[] LANGUAGE sql AS $$ SELECT ARRAY[ganancia_admin, ganancia_negocio] FROM public.pedidos WHERE id = p_id::uuid $$;

SELECT exigir(NOT EXISTS (SELECT * FROM public.pedidos EXCEPT SELECT * FROM antes), 'los pedidos que ya existían no cambiaron');
SELECT exigir(NOT EXISTS (SELECT 1 FROM public.negocio_comision), 'la tabla empieza vacía');
SELECT exigir(vender(1, 150) = ARRAY[22.5, 127.5], 'sin mover nada cobra 15% como hoy');
SELECT exigir(vender(2, 200) = ARRAY[20, 180]::numeric[], 'sin mover nada cobra 10% como hoy');

-- El administrador apaga el negocio 1.
SET ROLE authenticated;
SELECT soy('e0000000-0000-4000-8000-00000000000a', 'admin@example.test');
INSERT INTO public.negocio_comision VALUES ('a0000000-0000-4000-8000-000000000001', false) ON CONFLICT (negocio_id) DO UPDATE SET cobra = EXCLUDED.cobra;
INSERT INTO public.negocio_comision VALUES ('a0000000-0000-4000-8000-000000000002', true) ON CONFLICT (negocio_id) DO UPDATE SET cobra = EXCLUDED.cobra;
RESET ROLE;
SELECT exigir(vender(1, 150) = ARRAY[0, 150]::numeric[], 'apagado: 0 para Changuito y todo para el negocio');
SELECT exigir(vender(2, 200) = ARRAY[20, 180]::numeric[], 'el otro negocio sigue pagando');
SELECT exigir((SELECT commission FROM public.merchants WHERE name = 'Tacos Inventados') = 0.15, 'su porcentaje no se pierde');

-- Pedidos ya guardados, con el interruptor apagado.
SELECT exigir(guardado('b0000000-0000-4000-8000-000000000002') = ARRAY[22.5, 127.5], 'el pedido de antes conserva su comisión');
UPDATE public.pedidos SET estatus = 'entregado';
SELECT exigir(guardado('b0000000-0000-4000-8000-000000000002') = ARRAY[22.5, 127.5] AND guardado('b0000000-0000-4000-8000-000000000001') = ARRAY[0, 0]::numeric[], 'entregarlo no lo cambia');
UPDATE public.pedidos SET subtotal = 200, total_pagar = 250 WHERE id = 'b0000000-0000-4000-8000-000000000002';
SELECT exigir(guardado('b0000000-0000-4000-8000-000000000002') = ARRAY[30, 170]::numeric[], 'corregir su importe lo deja con comisión');

-- Permisos: cada negocio ve solo el suyo y ninguno lo cambia.
SET ROLE authenticated;
SELECT soy('e0000000-0000-4000-8000-000000000001', 'tacos@example.test');
SELECT exigir((SELECT array_agg(cobra) FROM public.negocio_comision) = ARRAY[false], 'el negocio 1 ve solo su renglón');
DO $$ DECLARE n integer; BEGIN
  UPDATE public.negocio_comision SET cobra = false; GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM public.exigir(n = 0, 'un negocio no lo puede cambiar');
  BEGIN
    INSERT INTO public.negocio_comision VALUES ('a0000000-0000-4000-8000-000000000002', false) ON CONFLICT (negocio_id) DO UPDATE SET cobra = false;
    PERFORM public.exigir(false, 'un negocio pudo agregar');
  EXCEPTION WHEN insufficient_privilege THEN PERFORM public.exigir(true, 'ni agregar uno'); END;
END $$;
SELECT soy('e0000000-0000-4000-8000-000000000002', 'cafe@example.test');
SELECT exigir((SELECT array_agg(cobra) FROM public.negocio_comision) = ARRAY[true], 'el dueño del negocio 2 ve solo el suyo');
SELECT soy('c0000000-0000-4000-8000-000000000001', 'cliente@example.test');
SELECT exigir((SELECT count(*) FROM public.negocio_comision) = 0, 'un cliente no ve nada');
SET ROLE anon;
DO $$ BEGIN PERFORM 1 FROM public.negocio_comision; PERFORM public.exigir(false, 'un visitante pudo leer');
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'bien: un visitante no puede ni leer'; END $$;
RESET ROLE;

-- Se vuelve a encender.
UPDATE public.negocio_comision SET cobra = true;
SELECT exigir(vender(1, 150) = ARRAY[22.5, 127.5], 'encendido otra vez: cobra el mismo 15%');
UPDATE public.pedidos SET subtotal = 100, total_pagar = 150 WHERE negocio_id = 'a0000000-0000-4000-8000-000000000001' AND ganancia_admin = 0 AND ganancia_negocio = 150;
SELECT exigir(EXISTS (SELECT 1 FROM public.pedidos WHERE ganancia_admin = 0 AND ganancia_negocio = 100), 'un pedido sin comisión sigue sin comisión al corregirlo');
DELETE FROM public.merchants WHERE name = 'Café Inventado';
SELECT exigir((SELECT count(*) FROM public.negocio_comision) = 1, 'borrar un negocio borra su renglón');
