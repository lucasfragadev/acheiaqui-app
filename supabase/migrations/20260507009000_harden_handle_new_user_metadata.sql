CREATE OR REPLACE FUNCTION public.is_valid_cpf(cpf_value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  digits text := regexp_replace(COALESCE(cpf_value, ''), '\D', '', 'g');
  sum_value integer := 0;
  first_digit integer;
  second_digit integer;
  index_value integer;
BEGIN
  IF digits !~ '^[0-9]{11}$' OR digits ~ '^([0-9])\1{10}$' THEN
    RETURN false;
  END IF;

  FOR index_value IN 1..9 LOOP
    sum_value := sum_value + substring(digits from index_value for 1)::integer * (11 - index_value);
  END LOOP;

  first_digit := 11 - (sum_value % 11);
  IF first_digit >= 10 THEN
    first_digit := 0;
  END IF;

  IF substring(digits from 10 for 1)::integer <> first_digit THEN
    RETURN false;
  END IF;

  sum_value := 0;
  FOR index_value IN 1..10 LOOP
    sum_value := sum_value + substring(digits from index_value for 1)::integer * (12 - index_value);
  END LOOP;

  second_digit := 11 - (sum_value % 11);
  IF second_digit >= 10 THEN
    second_digit := 0;
  END IF;

  RETURN substring(digits from 11 for 1)::integer = second_digit;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_valid_cpf(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_valid_cpf(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_valid_cpf(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_cpf(text) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  normalized_email text := lower(btrim(COALESCE(NEW.email, '')));
  normalized_name text := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'nome', '')), '');
  cpf_digits text := NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'cpf', ''), '\D', '', 'g'), '');
  phone_digits text := NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'telefone', ''), '\D', '', 'g'), '');
BEGIN
  IF normalized_email = '' THEN
    RAISE EXCEPTION 'user email is required'
      USING ERRCODE = '23514';
  END IF;

  normalized_name := COALESCE(normalized_name, split_part(normalized_email, '@', 1));

  IF length(normalized_name) < 2 OR length(normalized_name) > 120 THEN
    RAISE EXCEPTION 'user name must be between 2 and 120 characters'
      USING ERRCODE = '23514';
  END IF;

  IF phone_digits IS NULL OR phone_digits !~ '^[0-9]{10,11}$' THEN
    RAISE EXCEPTION 'user phone must contain 10 or 11 digits'
      USING ERRCODE = '23514';
  END IF;

  IF cpf_digits IS NOT NULL THEN
    IF NOT public.is_valid_cpf(cpf_digits) THEN
      RAISE EXCEPTION 'invalid CPF value'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- SECURITY: raw_user_meta_data is client-controlled. Only sanitized,
  -- bounded values are copied into public.usuarios. Do not catch broad
  -- unique_violation here; duplicate email/CPF must fail the signup.
  INSERT INTO public.usuarios (
    id,
    nome,
    email,
    cpf,
    telefone
  )
  VALUES (
    NEW.id,
    normalized_name,
    normalized_email,
    cpf_digits,
    phone_digits
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
