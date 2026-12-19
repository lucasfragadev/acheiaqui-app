-- Add Google OAuth support while keeping phone required before account features.

ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS perfil_completo boolean NOT NULL DEFAULT true;

ALTER TABLE public.usuarios DISABLE TRIGGER enforce_usuarios_update_scope;

UPDATE public.usuarios
SET perfil_completo = false
WHERE telefone IS NULL OR telefone !~ '^[0-9]{10,11}$';

ALTER TABLE public.usuarios ENABLE TRIGGER enforce_usuarios_update_scope;

CREATE OR REPLACE FUNCTION public.is_oauth_user(app_meta jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(app_meta->>'provider', 'email') <> 'email';
$$;

REVOKE EXECUTE ON FUNCTION public.is_oauth_user(jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_oauth_user(jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_oauth_user(jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.is_oauth_user(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  normalized_email text := lower(btrim(COALESCE(NEW.email, '')));
  raw_name text := NULLIF(btrim(COALESCE(
    NEW.raw_user_meta_data->>'nome',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    ''
  )), '');
  normalized_name text;
  phone_digits text := NULLIF(regexp_replace(
    COALESCE(NEW.raw_user_meta_data->>'telefone', ''),
    '\D',
    '',
    'g'
  ), '');
  cpf_digits text := NULLIF(regexp_replace(
    COALESCE(NEW.raw_user_meta_data->>'cpf', ''),
    '\D',
    '',
    'g'
  ), '');
  is_oauth boolean := public.is_oauth_user(NEW.raw_app_meta_data);
  perfil_ok boolean;
BEGIN
  IF normalized_email = '' THEN
    RAISE EXCEPTION 'user email is required'
      USING ERRCODE = '23514';
  END IF;

  normalized_name := COALESCE(raw_name, split_part(normalized_email, '@', 1));
  IF length(normalized_name) < 2 THEN
    normalized_name := 'Usuario';
  END IF;

  IF length(normalized_name) > 120 THEN
    RAISE EXCEPTION 'user name must be between 2 and 120 characters'
      USING ERRCODE = '23514';
  END IF;

  IF NOT is_oauth THEN
    IF phone_digits IS NULL OR phone_digits !~ '^[0-9]{10,11}$' THEN
      RAISE EXCEPTION 'user phone must contain 10 or 11 digits'
        USING ERRCODE = '23514';
    END IF;
  ELSIF phone_digits IS NOT NULL AND phone_digits !~ '^[0-9]{10,11}$' THEN
    phone_digits := NULL;
  END IF;

  IF cpf_digits IS NOT NULL AND NOT public.is_valid_cpf(cpf_digits) THEN
    RAISE EXCEPTION 'invalid CPF value'
      USING ERRCODE = '23514';
  END IF;

  perfil_ok := phone_digits IS NOT NULL;

  INSERT INTO public.usuarios (
    id,
    nome,
    email,
    cpf,
    telefone,
    perfil_completo
  )
  VALUES (
    NEW.id,
    normalized_name,
    normalized_email,
    cpf_digits,
    phone_digits,
    perfil_ok
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_usuarios_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  completing_profile boolean := COALESCE(
    current_setting('app.completing_profile', true),
    'false'
  ) = 'true';
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF actor_id IS NULL OR OLD.id IS DISTINCT FROM actor_id THEN
    RAISE EXCEPTION 'only the profile owner can update profile fields'
      USING ERRCODE = '42501';
  END IF;

  IF completing_profile THEN
    IF OLD.perfil_completo IS TRUE THEN
      RAISE EXCEPTION 'profile is already complete'
        USING ERRCODE = '42501';
    END IF;

    IF (
      to_jsonb(NEW)
      - 'telefone'
      - 'cpf'
      - 'perfil_completo'
      - 'updated_at'
    ) IS DISTINCT FROM (
      to_jsonb(OLD)
      - 'telefone'
      - 'cpf'
      - 'perfil_completo'
      - 'updated_at'
    ) THEN
      RAISE EXCEPTION 'completion path can only update telefone, cpf and perfil_completo'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.telefone IS NULL OR NEW.telefone !~ '^[0-9]{10,11}$' THEN
      RAISE EXCEPTION 'user phone must contain 10 or 11 digits'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.cpf IS NOT NULL
      AND NEW.cpf <> ''
      AND NOT public.is_valid_cpf(NEW.cpf) THEN
      RAISE EXCEPTION 'invalid CPF value'
        USING ERRCODE = '23514';
    END IF;

    IF NEW.perfil_completo IS NOT TRUE THEN
      RAISE EXCEPTION 'profile completion must mark perfil_completo true'
        USING ERRCODE = '23514';
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  IF (
    to_jsonb(NEW)
    - 'data_nascimento'
    - 'genero'
    - 'endereco'
    - 'bairro'
    - 'cep'
    - 'profissao'
    - 'bio'
    - 'foto_perfil'
    - 'preferencias_notificacao'
    - 'aceita_promocoes'
    - 'updated_at'
  ) IS DISTINCT FROM (
    to_jsonb(OLD)
    - 'data_nascimento'
    - 'genero'
    - 'endereco'
    - 'bairro'
    - 'cep'
    - 'profissao'
    - 'bio'
    - 'foto_perfil'
    - 'preferencias_notificacao'
    - 'aceita_promocoes'
    - 'updated_at'
  ) THEN
    RAISE EXCEPTION 'protected user fields cannot be updated'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.genero IS NOT NULL
    AND NEW.genero NOT IN ('masculino', 'feminino', 'outro', 'prefiro_nao_informar') THEN
    RAISE EXCEPTION 'invalid gender value'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.cep IS NOT NULL AND NEW.cep <> '' AND NEW.cep !~ '^[0-9]{8}$' THEN
    RAISE EXCEPTION 'invalid CEP value'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.foto_perfil IS DISTINCT FROM OLD.foto_perfil
    AND NOT public.is_valid_profile_image_url(NEW.foto_perfil, OLD.id) THEN
    RAISE EXCEPTION 'invalid profile image URL'
      USING ERRCODE = '42501';
  END IF;

  NEW.endereco := COALESCE(btrim(NEW.endereco), '');
  NEW.bairro := COALESCE(btrim(NEW.bairro), '');
  NEW.cep := COALESCE(btrim(NEW.cep), '');
  NEW.profissao := COALESCE(btrim(NEW.profissao), '');
  NEW.bio := COALESCE(btrim(NEW.bio), '');
  NEW.foto_perfil := NULLIF(btrim(COALESCE(NEW.foto_perfil, '')), '');
  NEW.updated_at := now();

  RETURN NEW;
END;
$$;
