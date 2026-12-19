-- Item 1 of the security audit (sprints/seguranca/RELATORIO.md):
-- the calculate-delivery-route function forwarded any origin and
-- destination to Google to anyone with the site's public key. Now it asks
-- the database, with the customer's login, whether it may calculate. The database checks:
--   - the customer is logged in;
--   - the store exists, is active, has a menu and delivers (the origin becomes
--     the store's coordinate saved here, not the one the site sends);
--   - the destination is inside the store's city area (the same square
--     do checkout, src/lib/cidadeArea.ts);
--   - the customer made fewer than 30 calculations in the last hour.

CREATE TABLE public.calculos_de_rota (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.comercios(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_calculos_de_rota_user_created
ON public.calculos_de_rota (user_id, created_at DESC);

-- Only the function below reads and writes this table
ALTER TABLE public.calculos_de_rota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.calculos_de_rota FROM PUBLIC;
REVOKE ALL ON TABLE public.calculos_de_rota FROM anon;
REVOKE ALL ON TABLE public.calculos_de_rota FROM authenticated;

CREATE OR REPLACE FUNCTION public.autorizar_calculo_de_rota(
  business_id_param uuid,
  destino_lat double precision,
  destino_lng double precision
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  usuario uuid := auth.uid();
  loja record;
  graus_lat double precision;
  graus_lng double precision;
  calculos_na_hora integer;
BEGIN
  IF usuario IS NULL THEN
    RAISE EXCEPTION 'login required';
  END IF;

  IF business_id_param IS NULL OR destino_lat IS NULL OR destino_lng IS NULL THEN
    RAISE EXCEPTION 'destination outside city';
  END IF;

  SELECT
    comercio.latitude,
    comercio.longitude,
    cidade.latitude AS cidade_lat,
    cidade.longitude AS cidade_lng,
    cidade.raio_busca_km
  INTO loja
  FROM public.comercios AS comercio
  JOIN public.cidades AS cidade ON cidade.id = comercio.cidade_id
  JOIN public.business_order_settings AS ajustes
    ON ajustes.business_id = comercio.id
  WHERE comercio.id = business_id_param
    AND comercio.ativo
    AND comercio.menu_enabled
    AND ajustes.accepts_delivery
    AND comercio.latitude IS NOT NULL
    AND comercio.longitude IS NOT NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'delivery not available';
  END IF;

  -- The city square: its radius on each side, from the center.
  -- NaN and infinity are left out (in Postgres, NaN is greater than everything).
  graus_lat := loja.raio_busca_km / 111.32;
  graus_lng := loja.raio_busca_km / (111.32 * cos(radians(loja.cidade_lat)));

  IF NOT (
    abs(destino_lat - loja.cidade_lat) <= graus_lat
    AND abs(destino_lng - loja.cidade_lng) <= graus_lng
  ) THEN
    RAISE EXCEPTION 'destination outside city';
  END IF;

  -- One call at a time for the same customer, so the count holds
  PERFORM pg_advisory_xact_lock(hashtextextended('calculo_de_rota:' || usuario::text, 0));

  DELETE FROM public.calculos_de_rota
  WHERE user_id = usuario
    AND created_at < now() - interval '1 hour';

  SELECT count(*) INTO calculos_na_hora
  FROM public.calculos_de_rota
  WHERE user_id = usuario;

  IF calculos_na_hora >= 30 THEN
    RAISE EXCEPTION 'route rate limit exceeded';
  END IF;

  INSERT INTO public.calculos_de_rota (user_id, business_id)
  VALUES (usuario, business_id_param);

  RETURN jsonb_build_object('lat', loja.latitude, 'lng', loja.longitude);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.autorizar_calculo_de_rota(uuid, double precision, double precision) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.autorizar_calculo_de_rota(uuid, double precision, double precision) FROM anon;
GRANT EXECUTE ON FUNCTION public.autorizar_calculo_de_rota(uuid, double precision, double precision) TO authenticated;
