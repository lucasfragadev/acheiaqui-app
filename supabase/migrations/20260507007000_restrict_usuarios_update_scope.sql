CREATE OR REPLACE FUNCTION public.is_valid_profile_image_url(
  image_url text,
  user_id_value uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  object_path text;
  object_folders text[];
  object_exists boolean;
BEGIN
  IF image_url IS NULL OR NULLIF(btrim(image_url), '') IS NULL THEN
    RETURN true;
  END IF;

  IF user_id_value IS NULL THEN
    RETURN false;
  END IF;

  IF auth.role() <> 'service_role'
    AND user_id_value IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;

  object_path := substring(
    image_url
    FROM '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/(perfis/[^?#]+)$'
  );

  IF object_path IS NULL THEN
    RETURN false;
  END IF;

  object_folders := storage.foldername(object_path);

  IF object_folders[1] IS DISTINCT FROM 'perfis'
    OR object_folders[2] IS DISTINCT FROM user_id_value::text
    OR storage.filename(object_path) !~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif)$' THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.objects
    WHERE bucket_id = 'acheiaqui-db'
      AND name = object_path
  )
  INTO object_exists;

  RETURN object_exists;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_valid_profile_image_url(text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_valid_profile_image_url(text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_valid_profile_image_url(text, uuid) FROM authenticated;

CREATE OR REPLACE FUNCTION public.enforce_usuarios_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid := auth.uid();
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF actor_id IS NULL OR OLD.id IS DISTINCT FROM actor_id THEN
    RAISE EXCEPTION 'only the profile owner can update profile fields'
      USING ERRCODE = '42501';
  END IF;

  -- SECURITY: users can update only non-privileged profile fields.
  -- System-controlled fields today: id, nome, email, cpf, telefone, ativo,
  -- created_at. updated_at is maintained here.
  -- User-editable columns today:
  --   data_nascimento, genero, endereco, bairro, cep, profissao, bio,
  --   foto_perfil, preferencias_notificacao, aceita_promocoes
  -- To add more user-editable fields, update this immutable comparison and
  -- add validation below.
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

REVOKE EXECUTE ON FUNCTION public.enforce_usuarios_update_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_usuarios_update_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_usuarios_update_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_usuarios_update_scope ON public.usuarios;
CREATE TRIGGER enforce_usuarios_update_scope
BEFORE UPDATE ON public.usuarios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_usuarios_update_scope();
