-- Replace complete_user_profile as SECURITY INVOKER after linter warning.
-- This keeps the RPC callable by authenticated users without exposing a
-- SECURITY DEFINER function through PostgREST. RLS restricts the update to
-- auth.uid(), the usuarios trigger validates the completion path, and existing
-- unique indexes enforce duplicate phone/CPF protection.

CREATE OR REPLACE FUNCTION public.complete_user_profile(
  telefone_param text,
  cpf_param text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id uuid := auth.uid();
  phone_digits text := NULLIF(regexp_replace(
    COALESCE(telefone_param, ''),
    '\D',
    '',
    'g'
  ), '');
  cpf_digits text := NULLIF(regexp_replace(
    COALESCE(cpf_param, ''),
    '\D',
    '',
    'g'
  ), '');
  already_ok boolean;
  rows_updated integer;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT perfil_completo
  INTO already_ok
  FROM public.usuarios
  WHERE id = caller_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user profile not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF already_ok IS TRUE THEN
    RAISE EXCEPTION 'profile is already complete'
      USING ERRCODE = '23514';
  END IF;

  IF phone_digits IS NULL OR phone_digits !~ '^[0-9]{10,11}$' THEN
    RAISE EXCEPTION 'telefone must contain 10 or 11 digits'
      USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('app.completing_profile', 'true', true);

  UPDATE public.usuarios
  SET
    telefone = phone_digits,
    cpf = COALESCE(cpf_digits, cpf),
    perfil_completo = true
  WHERE id = caller_id;

  GET DIAGNOSTICS rows_updated = ROW_COUNT;

  IF rows_updated = 0 THEN
    RAISE EXCEPTION 'update affected no rows - profile not found'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_user_profile(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.complete_user_profile(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.complete_user_profile(text, text) TO authenticated;
