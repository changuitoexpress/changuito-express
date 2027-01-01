-- Solicitudes de negocios que quieren entrar a Changuito Express.
-- Solo agrega cosas nuevas (una tabla, cuatro funciones y una carpeta privada de fotos);
-- no cambia ninguna tabla que ya exista. Se puede ejecutar más de una vez.
--
-- El negocio llena el formulario dentro de la app. La base vuelve a revisar todo
-- (zona de reparto, teléfono, horario) y guarda la solicitud como pendiente.
-- Solo el administrador puede aprobarla o rechazarla desde el panel.

-- El tope de fotos necesita contar archivos. Si la base no lo permite, todo se detiene aquí
-- y no cambia nada.
DO $$
BEGIN
  IF NOT has_table_privilege(current_user, 'storage.objects', 'SELECT')
     OR NOT (SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user) THEN
    RAISE EXCEPTION 'Este usuario de la base no puede contar las fotos guardadas. No se cambió nada.';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.solicitudes_negocio (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  estado             text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobada','rechazada')),
  nombre             text NOT NULL,
  giro               text NOT NULL,
  descripcion        text NOT NULL,
  responsable        text NOT NULL,
  telefono           text NOT NULL,
  redes              text,
  tipo_local         text NOT NULL CHECK (tipo_local IN ('local','casa')),
  fraccionamiento_id uuid REFERENCES public.fraccionamientos(id) ON DELETE SET NULL,
  fraccionamiento    text NOT NULL,
  zona               text NOT NULL,
  direccion          text NOT NULL,
  referencias        text,
  lat                double precision,
  lng                double precision,
  gps_en_zona        boolean,
  dias               smallint[] NOT NULL,
  abre               time NOT NULL,
  cierra             time NOT NULL,
  preparacion        text,
  productos          text,
  fotos              jsonb NOT NULL DEFAULT '{}'::jsonb,
  nota_admin         text,
  merchant_id        uuid REFERENCES public.merchants(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  resuelta_at        timestamptz
);
CREATE INDEX IF NOT EXISTS solicitudes_negocio_estado_idx ON public.solicitudes_negocio (estado, created_at DESC);
CREATE INDEX IF NOT EXISTS solicitudes_negocio_user_idx ON public.solicitudes_negocio (user_id, created_at DESC);

ALTER TABLE public.solicitudes_negocio ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.solicitudes_negocio FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.solicitudes_negocio TO authenticated;

-- Cada quien ve lo suyo; el administrador, todo. Nadie escribe directo: solo por las funciones.
DROP POLICY IF EXISTS solicitudes_negocio_ver ON public.solicitudes_negocio;
CREATE POLICY solicitudes_negocio_ver ON public.solicitudes_negocio
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_changuito_admin());

-- Zona de reparto (Lomas 1, 2, 3, lateral, Sonata y La Vista) con margen: solo compara el GPS.
CREATE OR REPLACE FUNCTION public.punto_en_zona_changuito(p_lat double precision, p_lng double precision)
RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT polygon '((-98.306,18.952),(-98.286,18.932),(-98.268,18.932),(-98.250,18.982),(-98.238,19.013),(-98.244,19.025),(-98.257,19.022),(-98.271,19.014),(-98.293,18.999),(-98.299,18.984))'
         @> point(p_lng, p_lat)
$$;

CREATE OR REPLACE FUNCTION public.enviar_solicitud_negocio(p jsonb)
RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_fr    public.fraccionamientos%ROWTYPE;
  v_tel   text := regexp_replace(coalesce(p->>'telefono',''), '\D', '', 'g');
  v_dias  smallint[];
  v_fotos jsonb := coalesce(p->'fotos', '{}'::jsonb);
  v_ruta  text;
  v_n     integer := 0;
  v_lat   double precision;
  v_lng   double precision;
  v_abre  time;
  v_cierra time;
  v_id    uuid;
  t text;
BEGIN
  IF v_uid IS NULL THEN RETURN json_build_object('error','Inicia sesión para enviar tu solicitud.'); END IF;
  IF pg_column_size(p) > 20000 THEN RETURN json_build_object('error','La solicitud es demasiado larga.'); END IF;

  -- Uno por uno, para que dos toques seguidos no dejen la solicitud repetida.
  PERFORM pg_advisory_xact_lock(hashtextextended('solicitud-negocio:' || v_uid::text, 0));
  IF (SELECT count(*) FROM public.solicitudes_negocio WHERE user_id = v_uid AND estado = 'pendiente') >= 3 THEN
    RETURN json_build_object('error','Ya tienes 3 solicitudes en revisión. Espera nuestra respuesta para mandar otra.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.solicitudes_negocio WHERE user_id = v_uid AND estado = 'pendiente'
             AND lower(nombre) = lower(btrim(coalesce(p->>'nombre','')))) THEN
    RETURN json_build_object('error','Ya recibimos la solicitud de este negocio. Está en revisión.');
  END IF;

  IF length(btrim(coalesce(p->>'nombre',''))) NOT BETWEEN 2 AND 80 THEN RETURN json_build_object('error','Escribe el nombre del negocio.'); END IF;
  IF length(btrim(coalesce(p->>'giro',''))) NOT BETWEEN 2 AND 60 THEN RETURN json_build_object('error','Elige qué tipo de negocio es.'); END IF;
  IF length(btrim(coalesce(p->>'descripcion',''))) NOT BETWEEN 10 AND 600 THEN RETURN json_build_object('error','Cuéntanos qué vendes.'); END IF;
  IF length(btrim(coalesce(p->>'responsable',''))) NOT BETWEEN 3 AND 80 THEN RETURN json_build_object('error','Escribe el nombre de la persona responsable.'); END IF;
  IF length(v_tel) = 12 AND left(v_tel,2) = '52' THEN v_tel := right(v_tel,10); END IF;
  IF length(v_tel) <> 10 THEN RETURN json_build_object('error','El WhatsApp debe tener 10 números.'); END IF;
  IF coalesce(p->>'tipo_local','') NOT IN ('local','casa') THEN RETURN json_build_object('error','Dinos si es un local o si vendes desde casa.'); END IF;

  -- La zona sale de la lista de reparto, no de lo que escriba la persona.
  BEGIN
    SELECT * INTO v_fr FROM public.fraccionamientos WHERE id = (p->>'fraccionamiento_id')::uuid AND coalesce(activo, true);
  EXCEPTION WHEN invalid_text_representation THEN v_fr.id := NULL; END;
  IF v_fr.id IS NULL THEN RETURN json_build_object('error','Elige tu fraccionamiento o plaza de la lista. Por ahora solo recibimos negocios dentro de nuestra zona de reparto.'); END IF;
  IF length(btrim(coalesce(p->>'direccion',''))) NOT BETWEEN 5 AND 200 THEN RETURN json_build_object('error','Escribe la calle y el número o el local.'); END IF;
  IF coalesce(p->>'confirma_zona','') <> 'true' THEN RETURN json_build_object('error','Confirma que el negocio está en esa zona.'); END IF;

  BEGIN
    v_dias := ARRAY(SELECT DISTINCT d::smallint FROM jsonb_array_elements_text(coalesce(p->'dias','[]'::jsonb)) d ORDER BY 1);
    v_abre := (p->>'abre')::time; v_cierra := (p->>'cierra')::time;
    v_lat := (p->>'lat')::double precision; v_lng := (p->>'lng')::double precision;
  EXCEPTION WHEN others THEN RETURN json_build_object('error','Revisa los días y el horario.'); END;
  IF cardinality(v_dias) = 0 OR array_position(v_dias, NULL) IS NOT NULL OR v_dias[1] < 0 OR v_dias[cardinality(v_dias)] > 6 THEN RETURN json_build_object('error','Elige los días que abres.'); END IF;
  IF v_abre IS NULL OR v_cierra IS NULL OR v_abre = v_cierra THEN RETURN json_build_object('error','Revisa la hora en que abres y cierras.'); END IF;
  IF v_lat IS NULL OR v_lng IS NULL OR abs(v_lat) > 90 OR abs(v_lng) > 180 THEN v_lat := NULL; v_lng := NULL; END IF;

  -- Las fotos deben estar en la carpeta privada de quien envía.
  IF jsonb_typeof(v_fotos) <> 'object' THEN v_fotos := '{}'::jsonb; END IF;
  FOREACH t IN ARRAY ARRAY['logo','lugar','menu'] LOOP
    IF jsonb_typeof(v_fotos->t) IS DISTINCT FROM 'array' THEN v_fotos := v_fotos || jsonb_build_object(t, '[]'::jsonb); END IF;
    FOR v_ruta IN SELECT jsonb_array_elements_text(v_fotos->t) LOOP
      v_n := v_n + 1;
      IF v_ruta IS NULL OR v_ruta NOT LIKE v_uid::text || '/%' OR length(v_ruta) > 200
         OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'solicitudes-negocio' AND o.name = v_ruta) THEN RETURN json_build_object('error','No pudimos ligar una foto. Quítala y vuelve a subirla.'); END IF;
    END LOOP;
  END LOOP;
  IF v_n > 10 THEN RETURN json_build_object('error','Son demasiadas fotos: el máximo es 10.'); END IF;
  IF jsonb_array_length(v_fotos->'menu') = 0 AND length(btrim(coalesce(p->>'productos',''))) < 10 THEN
    RETURN json_build_object('error','Sube fotos de tu menú o escribe tus productos con precio.');
  END IF;

  INSERT INTO public.solicitudes_negocio (user_id, nombre, giro, descripcion, responsable, telefono, redes, tipo_local,
    fraccionamiento_id, fraccionamiento, zona, direccion, referencias, lat, lng, gps_en_zona, dias, abre, cierra, preparacion, productos, fotos)
  VALUES (v_uid, btrim(p->>'nombre'), btrim(p->>'giro'), btrim(p->>'descripcion'), btrim(p->>'responsable'), v_tel,
    nullif(left(btrim(coalesce(p->>'redes','')),160),''), p->>'tipo_local', v_fr.id, v_fr.nombre, coalesce(v_fr.zona, ''),
    btrim(p->>'direccion'), nullif(left(btrim(coalesce(p->>'referencias','')),300),''), v_lat, v_lng,
    CASE WHEN v_lat IS NULL THEN NULL ELSE public.punto_en_zona_changuito(v_lat, v_lng) END,
    v_dias, v_abre, v_cierra, nullif(left(btrim(coalesce(p->>'preparacion','')),40),''),
    nullif(left(btrim(coalesce(p->>'productos','')),4000),''),
    jsonb_build_object('logo', v_fotos->'logo', 'lugar', v_fotos->'lugar', 'menu', v_fotos->'menu'))
  RETURNING id INTO v_id;
  RETURN json_build_object('ok', true, 'id', v_id);
END;
$$;

-- Aprobar, rechazar (con motivo) o dejar anotado qué ficha se creó. Solo el administrador.
CREATE OR REPLACE FUNCTION public.resolver_solicitud_negocio(p_id uuid, p_decision text, p_nota text DEFAULT NULL, p_merchant uuid DEFAULT NULL)
RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT coalesce(public.is_changuito_admin(), false) THEN RETURN json_build_object('error','Solo el administrador puede resolver solicitudes.'); END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('aprobada','rechazada') THEN RETURN json_build_object('error','Decisión no válida.'); END IF;
  IF p_decision = 'rechazada' AND length(btrim(coalesce(p_nota,''))) < 3 THEN RETURN json_build_object('error','Escribe el motivo para poder avisarle.'); END IF;
  UPDATE public.solicitudes_negocio
     SET estado = p_decision, nota_admin = coalesce(nullif(left(btrim(coalesce(p_nota,'')),500),''), nota_admin),
         merchant_id = coalesce(p_merchant, merchant_id), resuelta_at = now()
   WHERE id = p_id;
  IF NOT FOUND THEN RETURN json_build_object('error','Solicitud no encontrada.'); END IF;
  RETURN json_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.enviar_solicitud_negocio(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.resolver_solicitud_negocio(uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enviar_solicitud_negocio(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolver_solicitud_negocio(uuid, text, text, uuid) TO authenticated;

-- Fotos: carpeta privada. Cada quien sube y ve solo lo suyo; el administrador ve todo.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('solicitudes-negocio', 'solicitudes-negocio', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Tope: 40 fotos por persona al día (una solicitud lleva 10 como máximo).
CREATE OR REPLACE FUNCTION public.cabe_otra_foto_solicitud()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT count(*) < 40 FROM storage.objects o
   WHERE o.bucket_id = 'solicitudes-negocio' AND o.name LIKE auth.uid()::text || '/%' AND o.created_at > now() - interval '1 day'
$$;
REVOKE ALL ON FUNCTION public.cabe_otra_foto_solicitud() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cabe_otra_foto_solicitud() TO authenticated;

DROP POLICY IF EXISTS solicitudes_negocio_fotos_subir ON storage.objects;
CREATE POLICY solicitudes_negocio_fotos_subir ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'solicitudes-negocio' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.cabe_otra_foto_solicitud());
DROP POLICY IF EXISTS solicitudes_negocio_fotos_ver ON storage.objects;
CREATE POLICY solicitudes_negocio_fotos_ver ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'solicitudes-negocio' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_changuito_admin()));
