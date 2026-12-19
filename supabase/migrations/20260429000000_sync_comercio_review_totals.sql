-- Keeps the average rating and the number of reviews materialized in comercios.
-- The Home can read these fields directly without fetching all the reviews on mobile.

CREATE OR REPLACE FUNCTION public.recalculate_comercio_rating(comercio_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.comercios
  SET
    rating_media = COALESCE(stats.rating_media, 0)::numeric(3, 2),
    total_avaliacoes = COALESCE(stats.total_avaliacoes, 0)::integer
  FROM (
    SELECT
      COUNT(*)::integer AS total_avaliacoes,
      ROUND(AVG(r.rating)::numeric, 2) AS rating_media
    FROM public.reviews r
    WHERE r.comercio_id = comercio_id_param
  ) stats
  WHERE public.comercios.id = comercio_id_param;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_review_rating_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.recalculate_comercio_rating(NEW.comercio_id);
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.comercio_id IS DISTINCT FROM OLD.comercio_id THEN
      PERFORM public.recalculate_comercio_rating(OLD.comercio_id);
      PERFORM public.recalculate_comercio_rating(NEW.comercio_id);
    ELSIF NEW.rating IS DISTINCT FROM OLD.rating THEN
      PERFORM public.recalculate_comercio_rating(NEW.comercio_id);
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_comercio_rating(OLD.comercio_id);
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_reviews_rating_totals ON public.reviews;

CREATE TRIGGER trigger_reviews_rating_totals
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.handle_review_rating_totals();

UPDATE public.comercios c
SET
  rating_media = COALESCE(stats.rating_media, 0)::numeric(3, 2),
  total_avaliacoes = COALESCE(stats.total_avaliacoes, 0)::integer
FROM (
  SELECT
    c2.id,
    COUNT(r.id)::integer AS total_avaliacoes,
    ROUND(AVG(r.rating)::numeric, 2) AS rating_media
  FROM public.comercios c2
  LEFT JOIN public.reviews r ON r.comercio_id = c2.id
  GROUP BY c2.id
) stats
WHERE c.id = stats.id;

REVOKE ALL ON FUNCTION public.recalculate_comercio_rating(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recalculate_comercio_rating(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.recalculate_comercio_rating(uuid) FROM authenticated;

REVOKE ALL ON FUNCTION public.handle_review_rating_totals() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_review_rating_totals() FROM anon;
REVOKE ALL ON FUNCTION public.handle_review_rating_totals() FROM authenticated;
