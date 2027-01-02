-- ============================================================
-- CHANGUITO EXPRESS: qué negocios pagan comisión y cuáles no (aditiva)
-- Ejecuta en: Supabase Dashboard → SQL Editor. Se puede correr más de una vez.
-- Va después de supabase_comisiones.sql (ya aplicado).
--
-- Qué hace:
-- 1. Crea negocio_comision: guarda el sí o no de cada negocio. Empieza vacía, y un
--    negocio que no está en ella sigue pagando como hoy. Nada cambia hasta que el
--    administrador mueva un interruptor.
--    Va aparte de merchants porque esa tabla la puede leer cualquiera: aquí cada
--    negocio ve solo su propio renglón y únicamente el administrador lo cambia.
-- 2. Un pedido nuevo de un negocio sin comisión guarda 0 para Changuito
--    (ganancia_admin) y toda la venta para el negocio (ganancia_negocio).
--
-- No modifica pedidos que ya existen ni el porcentaje de ningún negocio
-- (merchants.commission): si se vuelve a encender, cobra el mismo de antes.
-- Para deshacer: volver a correr supabase_comisiones.sql y luego
-- DELETE FROM public.negocio_comision; (si no, la app seguiría enseñando «No» en
-- negocios a los que la base ya les cobra otra vez).
-- ============================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.negocio_comision (
  negocio_id uuid PRIMARY KEY REFERENCES public.merchants(id) ON DELETE CASCADE,
  cobra boolean NOT NULL DEFAULT true
);
ALTER TABLE public.negocio_comision ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.negocio_comision FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.negocio_comision TO authenticated;

DROP POLICY IF EXISTS negocio_comision_lectura ON public.negocio_comision;
CREATE POLICY negocio_comision_lectura ON public.negocio_comision FOR SELECT TO authenticated
USING (
  public.is_changuito_admin()
  OR EXISTS (SELECT 1 FROM public.merchants m WHERE m.id = negocio_comision.negocio_id AND m.owner_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.merchant_admins ma WHERE ma.merchant_id = negocio_comision.negocio_id AND ma.user_id = auth.uid())
);
DROP POLICY IF EXISTS negocio_comision_alta ON public.negocio_comision;
CREATE POLICY negocio_comision_alta ON public.negocio_comision FOR INSERT TO authenticated
WITH CHECK (public.is_changuito_admin());
DROP POLICY IF EXISTS negocio_comision_cambio ON public.negocio_comision;
CREATE POLICY negocio_comision_cambio ON public.negocio_comision FOR UPDATE TO authenticated
USING (public.is_changuito_admin()) WITH CHECK (public.is_changuito_admin());

-- Igual que en supabase_comisiones.sql, más el sí o no de cada negocio (v_cobra).
CREATE OR REPLACE FUNCTION public.calcular_comision_pedido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tasa numeric;
  v_base numeric;
  v_cobra boolean;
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

  -- Si solo se corrige el importe de un pedido, sigue con o sin comisión como nació,
  -- aunque el interruptor del negocio haya cambiado después.
  IF TG_OP = 'UPDATE' AND NEW.negocio_id IS NOT DISTINCT FROM OLD.negocio_id THEN
    IF COALESCE(OLD.ganancia_admin, 0) > 0 THEN
      v_cobra := true;
    ELSIF COALESCE(OLD.ganancia_negocio, 0) > 0 THEN
      v_cobra := false;
    END IF;
  END IF;
  IF v_cobra IS NULL THEN
    SELECT nc.cobra INTO v_cobra FROM public.negocio_comision nc WHERE nc.negocio_id = NEW.negocio_id;
    v_cobra := COALESCE(v_cobra, true);
  END IF;

  SELECT m.commission INTO v_tasa FROM public.merchants m WHERE m.id = NEW.negocio_id;
  IF v_tasa IS NULL OR v_tasa < 0 OR v_tasa > 100 THEN
    v_tasa := 0.10;
  ELSIF v_tasa > 1 THEN
    v_tasa := v_tasa / 100;
  END IF;
  IF NOT v_cobra THEN
    v_tasa := 0;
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

COMMIT;
