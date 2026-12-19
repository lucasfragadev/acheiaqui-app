-- Reviews maintain denormalized rating totals on public.comercios.
-- The owner-update hardening trigger must not block that internal aggregate
-- update, but clients still must not be able to edit rating fields directly.

CREATE OR REPLACE FUNCTION public.enforce_comercios_owner_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_is_admin boolean := false;
  actor_is_owner boolean := false;
  is_internal_rating_recalc boolean :=
    COALESCE(current_setting('app.internal_rating_recalc', true), '') = 'on';
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- SECURITY: only public.recalculate_comercio_rating sets this transaction
  -- flag. It may update only denormalized review aggregate columns.
  IF is_internal_rating_recalc THEN
    IF (to_jsonb(NEW) - 'rating_media' - 'total_avaliacoes')
      IS DISTINCT FROM
      (to_jsonb(OLD) - 'rating_media' - 'total_avaliacoes') THEN
      RAISE EXCEPTION 'internal rating recalculation can only update rating aggregates'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE admins.user_id = actor_id
      AND admins.ativo = true
  )
  INTO actor_is_admin;

  IF actor_is_admin THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id = OLD.id
      AND business_owners.user_id = actor_id
      AND business_owners.is_active = true
  )
  INTO actor_is_owner;

  IF NOT actor_is_owner THEN
    RAISE EXCEPTION 'only admins or active business owners can update comercios'
      USING ERRCODE = '42501';
  END IF;

  -- SECURITY: owners may only toggle menu availability.
  -- Any profile, ranking, billing, publication, geolocation, or future column
  -- must remain admin-controlled unless this trigger is intentionally changed.
  -- Owner-editable columns today: has_menu.
  -- To add more columns, edit the comparison below, for example:
  -- (to_jsonb(NEW) - 'has_menu' - 'new_column') IS DISTINCT FROM
  -- (to_jsonb(OLD) - 'has_menu' - 'new_column')
  IF (to_jsonb(NEW) - 'has_menu') IS DISTINCT FROM (to_jsonb(OLD) - 'has_menu') THEN
    RAISE EXCEPTION 'business owners can only update has_menu on comercios'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_comercios_owner_update_scope()
FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.recalculate_comercio_rating(comercio_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.internal_rating_recalc', 'on', true);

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

REVOKE EXECUTE ON FUNCTION public.recalculate_comercio_rating(uuid)
FROM PUBLIC, anon, authenticated;
