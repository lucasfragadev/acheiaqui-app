DROP POLICY IF EXISTS "Admins e proprietarios podem atualizar comercios" ON public.comercios;
DROP POLICY IF EXISTS "Admins podem atualizar comercios" ON public.comercios;
DROP POLICY IF EXISTS "Proprietarios podem atualizar has_menu do comercio" ON public.comercios;

CREATE POLICY "Admins podem atualizar comercios"
ON public.comercios
FOR UPDATE
TO authenticated
USING (
  (SELECT auth.uid()) IN (
    SELECT admins.user_id
    FROM public.admins
    WHERE admins.ativo = true
  )
)
WITH CHECK (
  (SELECT auth.uid()) IN (
    SELECT admins.user_id
    FROM public.admins
    WHERE admins.ativo = true
  )
);

CREATE POLICY "Proprietarios podem atualizar has_menu do comercio"
ON public.comercios
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

CREATE OR REPLACE FUNCTION public.enforce_comercios_owner_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_is_admin boolean := false;
  actor_is_owner boolean := false;
BEGIN
  IF auth.role() = 'service_role' THEN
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

REVOKE EXECUTE ON FUNCTION public.enforce_comercios_owner_update_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_comercios_owner_update_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_comercios_owner_update_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_comercios_owner_update_scope ON public.comercios;
CREATE TRIGGER enforce_comercios_owner_update_scope
BEFORE UPDATE ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_owner_update_scope();
