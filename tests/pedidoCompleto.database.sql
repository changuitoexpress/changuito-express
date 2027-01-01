-- Prueba de supabase_pedido_completo.sql en un Postgres local y vacío. NUNCA en Supabase.
--   createdb prueba && psql -v ON_ERROR_STOP=1 -d prueba -f tests/pedidoCompleto.database.sql
-- Todos los datos son inventados.
\set QUIET on
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT COALESCE(NULLIF(current_setting('request.jwt', true), ''), '{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt() ->> 'sub')::uuid $$;
CREATE TABLE public.perfiles (id uuid PRIMARY KEY, rol text, telefono text, nombre text);
CREATE TABLE public.merchants (id uuid PRIMARY KEY, name text, commission numeric, owner_id uuid);
CREATE TABLE public.fraccionamientos (id uuid PRIMARY KEY, nombre text, costo_envio numeric);
CREATE TABLE public.monedero_cliente (user_id uuid UNIQUE, saldo_cashback numeric, pedidos_realizados integer, envios_gratis_usados integer, updated_at timestamptz);
CREATE TABLE public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cliente_id uuid, repartidor_id uuid, total_pagar numeric NOT NULL,
  estatus text, forma_pago text, direccion text, created_at timestamptz DEFAULT now(), negocio_id uuid, negocio_nombre text,
  subtotal numeric, costo_envio numeric DEFAULT 50, cliente_email text, canal text, items_detalle jsonb NOT NULL DEFAULT '[]'
);
CREATE FUNCTION public.is_changuito_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT COALESCE(auth.jwt() ->> 'email' = 'admin@example.test', false) $$;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.pedidos, public.perfiles, public.merchants TO authenticated;
CREATE POLICY lectura ON public.pedidos FOR SELECT TO authenticated USING (
  public.is_changuito_admin() OR cliente_id = auth.uid()
  OR (EXISTS (SELECT 1 FROM public.perfiles p WHERE p.id = auth.uid() AND p.rol = 'repartidor')
      AND (repartidor_id = auth.uid() OR (estatus = 'pendiente' AND repartidor_id IS NULL)))
  OR EXISTS (SELECT 1 FROM public.merchants m WHERE m.id = negocio_id AND m.owner_id = auth.uid()));
INSERT INTO public.pedidos (cliente_id, total_pagar, estatus) VALUES ('c0000000-0000-4000-8000-000000000009', 99, 'entregado');
INSERT INTO public.perfiles (id, rol) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'cliente'), ('c0000000-0000-4000-8000-000000000002', 'cliente'),
  ('d0000000-0000-4000-8000-000000000001', 'repartidor'), ('d0000000-0000-4000-8000-000000000002', 'repartidor'),
  ('e0000000-0000-4000-8000-000000000001', 'negocio');
INSERT INTO public.merchants VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Tacos Inventados', 10, 'e0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000002', 'Café Inventado', 15, NULL);
INSERT INTO public.fraccionamientos VALUES ('f0000000-0000-4000-8000-000000000001', 'Cluster Inventado', 65);

UPDATE public.perfiles SET nombre = E'Ana\nPrueba' WHERE id = 'c0000000-0000-4000-8000-000000000001';

-- Se aplica dos veces: la segunda no debe fallar ni cambiar nada.
\ir ../supabase_pedido_completo.sql
\ir ../supabase_pedido_completo.sql

CREATE FUNCTION public.soy(p_id text, p_email text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt', json_build_object('sub', p_id, 'email', p_email)::text, false) $$;
CREATE FUNCTION public.pedir(p jsonb, p_total numeric, p_tel text DEFAULT '2221234567', p_gratis boolean DEFAULT false, p_zona uuid DEFAULT 'f0000000-0000-4000-8000-000000000001', p_pago text DEFAULT 'efectivo', p_clave uuid DEFAULT NULL)
RETURNS json LANGUAGE sql AS $$ SELECT public.crear_pedidos_app(p, p_tel, p_pago, 'Av. Sol 12, Cluster Inventado', 'Tocar timbre', p_zona, p_gratis, p_total, p_clave) $$;
CREATE FUNCTION public.exigir(ok boolean, que text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; RAISE NOTICE 'bien: %', que; END $$;
CREATE TEMP TABLE carrito AS SELECT '[
  {"negocio_id":"a0000000-0000-4000-8000-000000000001","detalle":"2222222222 texto falso que se ignora","items":[{"nombre":"Pastor","cantidad":2,"importe":191,"extra":"no se guarda"}]},
  {"negocio_id":"a0000000-0000-4000-8000-000000000002","items":[{"nombre":"Pan","cantidad":1,"importe":0}]}
]'::jsonb AS j;
GRANT SELECT ON carrito TO authenticated;

SET ROLE authenticated;
SELECT public.soy('c0000000-0000-4000-8000-000000000001', 'ana@example.test');
SELECT public.exigir((public.pedir(j, 271) ->> 'ok')::boolean, 'guarda el pedido de dos negocios') FROM carrito;
SELECT public.exigir(count(*) = 2 AND sum(total_pagar) = 271 AND sum(costo_envio) = 80 AND sum(subtotal) = 191
  AND bool_and(fraccionamiento = 'Cluster Inventado' AND canal = 'webapp' AND estatus = 'pendiente' AND cliente_email = 'ana@example.test')
  , 'importes, envío y fraccionamiento') FROM public.pedidos;
SELECT public.exigir(array_agg(detalle ORDER BY subtotal DESC) = ARRAY[
  E'2 × Pastor ($191)\nEnvío: $80 (Cluster Inventado)\nCliente por la app: Ana Prueba',
  E'1 × Pan · por cotizar ($0)\nEnvío: va en el pedido de Tacos Inventados\nCliente por la app: Ana Prueba'
], 'el detalle lo arma la base, con el formato del bot y sin teléfono') FROM public.pedidos;
SELECT public.exigir(items_detalle = '[{"nombre":"Pastor","cantidad":2,"importe":191.00}]'::jsonb AND negocio_nombre = 'Tacos Inventados', 'productos limpios y nombre real del negocio')
  FROM public.pedidos WHERE subtotal > 0;
SELECT public.exigir(count(*) = 2 AND bool_and(telefono = '2221234567' AND instrucciones = 'Tocar timbre'), 'el cliente ve su contacto') FROM public.pedido_contacto;

-- Rechazos: ninguno guarda nada.
SELECT public.exigir(NOT (public.pedir(j, 200) ->> 'ok')::boolean AND public.pedir(j, 200) ->> 'error' LIKE 'El total cambió a $271.00%', 'avisa si el total no coincide') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j, 271, '222123') ->> 'ok')::boolean, 'teléfono incompleto') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j, 271, '2221234567', true) ->> 'ok')::boolean, 'envío gratis sin recompensa') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j, 271, '2221234567', false, 'f0000000-0000-4000-8000-000000000099') ->> 'ok')::boolean, 'fraccionamiento inexistente') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j, 271, p_pago => 'en_linea') ->> 'ok')::boolean, 'pago en línea no entra por aquí') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j || j, 542) ->> 'ok')::boolean, 'negocio repetido') FROM carrito;
SELECT public.exigir(NOT (public.pedir('[]', 50) ->> 'ok')::boolean, 'carrito vacío');
SELECT public.exigir(NOT (public.pedir(jsonb_set(j, '{0,items,0,importe}', '-5'), 75) ->> 'ok')::boolean, 'importe negativo') FROM carrito;
SELECT public.exigir(NOT (public.pedir(jsonb_set(j, '{0,items,0,importe}', '"NaN"'), 75) ->> 'ok')::boolean, 'importe NaN') FROM carrito;
SELECT public.exigir(NOT (public.pedir(jsonb_set(j, '{0,items,0,importe}', '"abc"'), 75) ->> 'ok')::boolean, 'importe con letras') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j #- '{0,items,0,cantidad}', 271) ->> 'ok')::boolean, 'sin cantidad') FROM carrito;
SELECT public.exigir(NOT (public.pedir(jsonb_set(j, '{1,negocio_id}', '"a0000000-0000-4000-8000-000000000077"'), 271) ->> 'ok')::boolean, 'negocio inexistente') FROM carrito;
SELECT public.exigir(count(*) = 2, 'después de los rechazos no quedó ningún pedido a medias') FROM public.pedidos;
SELECT public.exigir((public.pedir(j, 256, p_zona => NULL) ->> 'ok')::boolean, 'sin fraccionamiento usa $50') FROM carrito;

-- Reintentos: la misma clave nunca crea otro pedido.
SELECT public.exigir((public.pedir(j, 271, p_clave => '99999999-0000-4000-8000-000000000001') ->> 'pedido_ids')
  = (public.pedir(j, 271, p_clave => '99999999-0000-4000-8000-000000000001') ->> 'pedido_ids'), 'el reintento devuelve el mismo pedido') FROM carrito;
SELECT public.exigir(count(*) = 6, 'y no se duplicó') FROM public.pedidos;
SELECT public.exigir(NOT (public.pedir(j, 1, p_clave => '99999999-0000-4000-8000-000000000002') ->> 'ok')::boolean
  AND (public.pedir(j, 271, p_clave => '99999999-0000-4000-8000-000000000002') ->> 'ok')::boolean, 'si el primer intento falló, el segundo sí entra') FROM carrito;
SELECT public.exigir((public.pedir(jsonb_set(j, '{0,items,0,importe}', '95.5'), 175.5) ->> 'ok')::boolean, 'pedido con centavos') FROM carrito;
SELECT public.exigir(count(*) = 1, 'los centavos salen como $95.50') FROM public.pedidos WHERE detalle LIKE '2 × Pastor ($95.50)%';
SELECT public.soy('c0000000-0000-4000-8000-000000000002');
SELECT public.exigir(NOT (public.pedir(j, 271, p_clave => '99999999-0000-4000-8000-000000000001') ->> 'ok')::boolean, 'la clave de otra persona no enseña su pedido') FROM carrito;

-- Quién ve el teléfono.
SELECT public.soy('c0000000-0000-4000-8000-000000000002');
SELECT public.exigir(count(*) = 0, 'otro cliente no ve teléfonos') FROM public.pedido_contacto;
SELECT public.soy('e0000000-0000-4000-8000-000000000001');
SELECT public.exigir((SELECT count(*) FROM public.pedidos) > 0 AND (SELECT count(*) FROM public.pedido_contacto) = 0, 'el negocio ve su pedido pero no el teléfono');
SELECT public.soy('d0000000-0000-4000-8000-000000000001');
SELECT public.exigir((SELECT count(*) FROM public.pedidos) > 0 AND (SELECT count(*) FROM public.pedido_contacto) = 0, 'un repartidor sin asignar no ve el teléfono');
RESET ROLE;
UPDATE public.pedidos SET repartidor_id = 'd0000000-0000-4000-8000-000000000001', estatus = 'en_camino' WHERE id = (SELECT id FROM public.pedidos WHERE costo_envio = 80 LIMIT 1);
SET ROLE authenticated;
SELECT public.exigir(count(*) = 1, 'el repartidor asignado sí lo ve') FROM public.pedido_contacto;
SELECT public.soy('d0000000-0000-4000-8000-000000000002');
SELECT public.exigir(count(*) = 0, 'otro repartidor no lo ve') FROM public.pedido_contacto;
RESET ROLE;
UPDATE public.pedidos SET estatus = 'entregado' WHERE repartidor_id IS NOT NULL;
SET ROLE authenticated;
SELECT public.soy('d0000000-0000-4000-8000-000000000001');
SELECT public.exigir(count(*) = 0, 'al entregar, el repartidor deja de ver el teléfono') FROM public.pedido_contacto;
SELECT public.soy('b0000000-0000-4000-8000-000000000001', 'admin@example.test');
SELECT public.exigir(count(*) = 10, 'el administrador ve todos') FROM public.pedido_contacto;

-- Envío gratis: se gana con diez entregas y se usa una sola vez.
RESET ROLE;
INSERT INTO public.pedidos (cliente_id, total_pagar, estatus) SELECT 'c0000000-0000-4000-8000-000000000002', 10, 'entregado' FROM generate_series(1, 10);
SET ROLE authenticated;
SELECT public.soy('c0000000-0000-4000-8000-000000000002');
SELECT public.exigir((public.pedir(j, 206, p_gratis => true) ->> 'ok')::boolean, 'envío gratis: solo se cobra el negocio extra') FROM carrito;
SELECT public.exigir(NOT (public.pedir(j, 206, p_gratis => true) ->> 'ok')::boolean, 'el envío gratis no se usa dos veces') FROM carrito;
RESET ROLE;
SELECT public.exigir(envios_gratis_usados = 1, 'queda anotado en el monedero') FROM public.monedero_cliente WHERE user_id = 'c0000000-0000-4000-8000-000000000002';

-- Una clave de un pedido cancelado ya no vale: la compra nueva sí entra.
UPDATE public.pedidos SET estatus = 'cancelado' WHERE id = ANY ((SELECT pedido_ids FROM public.pedido_intentos WHERE clave = '99999999-0000-4000-8000-000000000001')::uuid[]);
CREATE TEMP TABLE antes AS SELECT count(*) AS n FROM public.pedidos; GRANT SELECT ON antes TO authenticated;
SET ROLE authenticated;
SELECT public.soy('c0000000-0000-4000-8000-000000000001');
SELECT public.exigir((public.pedir(j, 271, p_clave => '99999999-0000-4000-8000-000000000001') ->> 'ok')::boolean, 'clave de un pedido cancelado: se acepta la compra') FROM carrito;
RESET ROLE;
SELECT public.exigir((SELECT count(*) FROM public.pedidos) = n + 2, 'y crea pedidos nuevos') FROM antes;

-- Permisos.
SELECT public.exigir(NOT has_function_privilege('anon', 'public.crear_pedidos_app(jsonb,text,text,text,text,uuid,boolean,numeric,uuid)', 'EXECUTE'), 'sin sesión no se puede llamar');
SELECT public.exigir(NOT has_table_privilege('anon', 'public.pedido_contacto', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.pedido_contacto', 'INSERT') AND NOT has_table_privilege('authenticated', 'public.pedido_intentos', 'SELECT'), 'nadie escribe teléfonos por fuera');
SELECT public.exigir(total_pagar = 99 AND detalle IS NULL AND fraccionamiento IS NULL, 'los pedidos anteriores quedan iguales') FROM public.pedidos WHERE cliente_id = 'c0000000-0000-4000-8000-000000000009';
