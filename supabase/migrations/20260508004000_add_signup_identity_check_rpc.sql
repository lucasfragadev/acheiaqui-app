CREATE OR REPLACE FUNCTION public.check_signup_identity(
  email_param text,
  telefone_param text,
  cpf_param text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  normalized_email text := lower(btrim(COALESCE(email_param, '')));
  phone_digits text := NULLIF(regexp_replace(COALESCE(telefone_param, ''), '\D', '', 'g'), '');
  cpf_digits text := NULLIF(regexp_replace(COALESCE(cpf_param, ''), '\D', '', 'g'), '');
  email_exists boolean;
  phone_exists boolean;
  cpf_exists boolean;
BEGIN
  IF normalized_email = ''
    OR length(normalized_email) > 320
    OR normalized_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'invalid email'
      USING ERRCODE = '23514';
  END IF;

  IF phone_digits IS NULL OR phone_digits !~ '^[0-9]{10,11}$' THEN
    RAISE EXCEPTION 'invalid phone'
      USING ERRCODE = '23514';
  END IF;

  IF cpf_digits IS NOT NULL AND cpf_digits !~ '^[0-9]{11}$' THEN
    RAISE EXCEPTION 'invalid cpf'
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = normalized_email
  )
  OR EXISTS (
    SELECT 1
    FROM public.usuarios
    WHERE lower(email) = normalized_email
  )
  INTO email_exists;

  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios
    WHERE telefone = phone_digits
  )
  INTO phone_exists;

  SELECT cpf_digits IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.usuarios
    WHERE cpf = cpf_digits
  )
  INTO cpf_exists;

  RETURN jsonb_build_object(
    'email_exists', email_exists,
    'telefone_exists', phone_exists,
    'cpf_exists', cpf_exists
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_signup_identity(text, text, text)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_signup_identity(text, text, text)
TO anon, authenticated;
