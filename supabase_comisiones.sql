-- ============================================================
-- CHANGUITO EXPRESS — Comisión por pedido (aditiva)
-- Ejecuta en: Supabase Dashboard → SQL Editor. Se puede correr más de una vez.
--
-- Qué hace:
-- 1. Cada pedido nuevo guarda cuánto le toca a Changuito (ganancia_admin) y
--    cuánto al negocio (ganancia_negocio). La tasa sale de merchants.commission
--    (0.10 = 10%); si el negocio no la tiene, se usa 10%. El envío no se cuenta.
-- 2. El panel del negocio recibe los pedidos al instante (tiempo real). Las
--    reglas de acceso (RLS) siguen igual: cada negocio solo ve los suyos.
--
-- No cambia pedidos que ya existen: para esos, la app calcula la comisión al
-- mostrarla, con la tasa de cada negocio.
--
-- OJO: si ya se aplicó supabase_comision_por_negocio.sql, correr este archivo otra vez
-- le vuelve a cobrar a todos. Después de este hay que correr aquel.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.calcular_comision_pedido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tasa numeric;
  v_base numeric;
BEGIN
  -- En una edición que no toca importes ni negocio, se conserva lo ya calculado.
  IF TG_OP = 'UPDATE'
     AND NEW.subtotal    IS NOT DISTINCT FROM OLD.subtotal
     AND NEW.total_pagar IS NOT DISTINCT FROM OLD.total_pagar
     AND NEW.costo_envio IS NOT DISTINCT FROM OLD.costo_envio
     AND NEW.negocio_id  IS NOT DISTINCT FROM OLD.negocio_id THEN
    NEW.ganancia_admin   := OLD.ganancia_admin;
    NEW.ganancia_negocio := OLD.ganancia_negocio;
    RETURN NEW;
  END IF;

  IF NEW.negocio_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT m.commission INTO v_tasa FROM public.merchants m WHERE m.id = NEW.negocio_id;
  IF v_tasa IS NULL OR v_tasa < 0 OR v_tasa > 100 THEN
    v_tasa := 0.10;
  ELSIF v_tasa > 1 THEN
    v_tasa := v_tasa / 100;
  END IF;

  v_base := CASE
    WHEN COALESCE(NEW.subtotal, 0) > 0 THEN NEW.subtotal
    ELSE GREATEST(0, COALESCE(NEW.total_pagar, 0) - COALESCE(NEW.costo_envio, 0))
  END;

  NEW.ganancia_admin   := round(v_base * v_tasa, 2);
  NEW.ganancia_negocio := v_base - NEW.ganancia_admin;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.calcular_comision_pedido() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pedidos_calcular_comision ON public.pedidos;
CREATE TRIGGER pedidos_calcular_comision
  BEFORE INSERT OR UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.calcular_comision_pedido();

-- Tiempo real para la pestaña "Pedidos" del negocio.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'pedidos'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pedidos;
  END IF;
END $$;

COMMIT;
