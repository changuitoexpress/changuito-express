-- ============================================================
-- CHANGUITO EXPRESS: volante de publicidad por entrega (aditiva)
-- Ejecuta en: Supabase Dashboard → SQL Editor. Se puede correr más de una vez.
--
-- Qué hace:
-- 1. Agrega pedidos.volante: 'entregado', 'sin_volantes' o vacío (sin dato).
-- 2. Agrega registrar_volante, que solo deja contestar al repartidor asignado y
--    mientras el pedido va en camino. No cambia estatus, importes ni permisos.
--
-- No modifica pedidos que ya existen. Si no se aplica, la app sigue cerrando
-- entregas igual; solo no guarda qué pasó con el volante.
-- ============================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS volante text;
ALTER TABLE public.pedidos DROP CONSTRAINT IF EXISTS pedidos_volante_check;
ALTER TABLE public.pedidos ADD CONSTRAINT pedidos_volante_check
  CHECK (volante IS NULL OR volante IN ('entregado', 'sin_volantes'));

CREATE OR REPLACE FUNCTION public.registrar_volante(p_pedido_id uuid, p_volante text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_volante IS NULL OR p_volante NOT IN ('entregado', 'sin_volantes') THEN
    RETURN false;
  END IF;

  UPDATE public.pedidos p
     SET volante = p_volante
   WHERE p.id = p_pedido_id
     AND p.repartidor_id = auth.uid()
     AND p.estatus = 'en_camino'
     AND EXISTS (
       SELECT 1 FROM public.perfiles perfil
       WHERE perfil.id = auth.uid() AND perfil.rol IN ('repartidor', 'admin')
     );
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.registrar_volante(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_volante(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
