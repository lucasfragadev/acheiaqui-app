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
BEGIN
  IF digits !~ '^[0-9]{11}$' OR digits ~ '^([0-9])\1{10}$' THEN
    RETURN false;
  END IF;

  FOR i IN 1..9 LOOP
    sum_value := sum_value + substring(digits from i for 1)::integer * (11 - i);
  END LOOP;

  first_digit := 11 - (sum_value % 11);
  IF first_digit >= 10 THEN
    first_digit := 0;
  END IF;

  IF substring(digits from 10 for 1)::integer <> first_digit THEN
    RETURN false;
  END IF;

  sum_value := 0;
  FOR i IN 1..10 LOOP
    sum_value := sum_value + substring(digits from i for 1)::integer * (12 - i);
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
