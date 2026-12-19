CREATE OR REPLACE FUNCTION public.is_safe_https_url(target_url text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  normalized_url text;
BEGIN
  normalized_url := btrim(target_url);

  IF normalized_url IS NULL OR normalized_url = '' THEN
    RETURN true;
  END IF;

  IF length(normalized_url) > 2048
    OR normalized_url !~* '^https://[^/?#[:space:]]+([/?#].*)?$'
    OR normalized_url ~ '[[:cntrl:][:space:]<>"''`@]' THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_safe_whatsapp_url(target_url text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  normalized_url text;
  url_host text;
BEGIN
  normalized_url := btrim(target_url);

  IF normalized_url IS NULL OR normalized_url = '' THEN
    RETURN true;
  END IF;

  IF NOT public.is_safe_https_url(normalized_url) THEN
    RETURN false;
  END IF;

  url_host := lower(substring(normalized_url FROM '^https://([^/?#:]+)'));

  RETURN url_host = ANY (ARRAY[
    'wa.me',
    'api.whatsapp.com',
    'web.whatsapp.com'
  ]);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_safe_public_image_url(
  image_url text,
  required_folder text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  normalized_url text;
  object_path text;
  object_folders text[];
  object_exists boolean;
BEGIN
  normalized_url := btrim(image_url);

  IF normalized_url IS NULL OR normalized_url = '' THEN
    RETURN true;
  END IF;

  IF required_folder IS NULL OR required_folder = '' THEN
    RETURN false;
  END IF;

  IF length(normalized_url) > 2048 THEN
    RETURN false;
  END IF;

  object_path := substring(
    normalized_url
    FROM '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/([^?#]+)$'
  );

  IF object_path IS NULL THEN
    RETURN false;
  END IF;

  object_folders := storage.foldername(object_path);

  IF object_folders[1] IS DISTINCT FROM required_folder
    OR storage.filename(object_path) !~* '^[a-z0-9._-]+\.(jpg|jpeg|png|webp|avif)$' THEN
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

CREATE OR REPLACE FUNCTION public.is_safe_css_background(background_value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  normalized_value text;
BEGIN
  normalized_value := btrim(background_value);

  IF normalized_value IS NULL OR normalized_value = '' THEN
    RETURN true;
  END IF;

  IF length(normalized_value) > 240
    OR normalized_value ~* '(url\(|expression\(|javascript:|data:|@import)' THEN
    RETURN false;
  END IF;

  RETURN normalized_value ~* '^#[0-9a-f]{3}([0-9a-f]{3})?$'
    OR normalized_value ~* '^linear-gradient\([0-9a-z#%,.() -]+\)$';
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_banners_url_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.titulo := NULLIF(btrim(NEW.titulo), '');
  NEW.subtitulo := COALESCE(btrim(NEW.subtitulo), '');
  NEW.link := COALESCE(btrim(NEW.link), '');
  NEW.link_url := NULLIF(btrim(NEW.link_url), '');
  NEW.imagem := COALESCE(NULLIF(btrim(NEW.imagem), ''), '');
  NEW.imagem_fundo := COALESCE(NULLIF(btrim(NEW.imagem_fundo), ''), '');
  NEW.cor_fundo := COALESCE(NULLIF(btrim(NEW.cor_fundo), ''), '#3B82F6');
  NEW.cor_texto := COALESCE(NULLIF(btrim(NEW.cor_texto), ''), '#FFFFFF');
  NEW.ordem := COALESCE(NEW.ordem, 0);
  NEW.data_inicio := COALESCE(NEW.data_inicio, CURRENT_DATE);

  IF NEW.titulo IS NOT NULL AND length(NEW.titulo) > 120 THEN
    RAISE EXCEPTION 'banner title is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(NEW.subtitulo) > 240 THEN
    RAISE EXCEPTION 'banner subtitle is too long'
      USING ERRCODE = '22001';
  END IF;

  IF NEW.link <> '' AND NOT public.is_safe_https_url(NEW.link) THEN
    RAISE EXCEPTION 'invalid banner legacy link URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.link_url IS NOT NULL AND NOT public.is_safe_https_url(NEW.link_url) THEN
    RAISE EXCEPTION 'invalid banner link URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.ativo = true AND NEW.imagem = '' THEN
    RAISE EXCEPTION 'active banner requires an image'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.imagem <> ''
    AND NOT public.is_safe_public_image_url(NEW.imagem, 'banners') THEN
    RAISE EXCEPTION 'invalid banner image URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.imagem_fundo <> ''
    AND NOT public.is_safe_public_image_url(NEW.imagem_fundo, 'banners') THEN
    RAISE EXCEPTION 'invalid banner background image URL'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_safe_css_background(NEW.cor_fundo) THEN
    RAISE EXCEPTION 'invalid banner background'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.cor_texto !~* '^#[0-9a-f]{3}([0-9a-f]{3})?$' THEN
    RAISE EXCEPTION 'invalid banner text color'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.ordem < 0 THEN
    RAISE EXCEPTION 'banner order must be non-negative'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.data_fim IS NOT NULL AND NEW.data_fim < NEW.data_inicio THEN
    RAISE EXCEPTION 'banner end date must be after start date'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_modais_publicitarios_url_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.titulo := btrim(NEW.titulo);
  NEW.subtitulo := NULLIF(btrim(NEW.subtitulo), '');
  NEW.descricao := NULLIF(btrim(NEW.descricao), '');
  NEW.imagem_url := NULLIF(btrim(NEW.imagem_url), '');
  NEW.link_destino := NULLIF(btrim(NEW.link_destino), '');
  NEW.cor_fundo := COALESCE(NULLIF(btrim(NEW.cor_fundo), ''), '#3B82F6');
  NEW.cor_texto := COALESCE(NULLIF(btrim(NEW.cor_texto), ''), '#FFFFFF');
  NEW.prioridade := COALESCE(NEW.prioridade, 1);
  NEW.frequencia_exibicao := COALESCE(NEW.frequencia_exibicao, 1);
  NEW.delay_exibicao := COALESCE(NEW.delay_exibicao, 3000);
  NEW.ordem := COALESCE(NEW.ordem, 0);
  NEW.data_inicio := COALESCE(NEW.data_inicio, now());

  IF NEW.titulo IS NULL OR length(NEW.titulo) < 2 OR length(NEW.titulo) > 120 THEN
    RAISE EXCEPTION 'modal title must be between 2 and 120 characters'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.subtitulo IS NOT NULL AND length(NEW.subtitulo) > 180 THEN
    RAISE EXCEPTION 'modal subtitle is too long'
      USING ERRCODE = '22001';
  END IF;

  IF NEW.descricao IS NOT NULL AND length(NEW.descricao) > 500 THEN
    RAISE EXCEPTION 'modal description is too long'
      USING ERRCODE = '22001';
  END IF;

  IF NEW.imagem_url IS NOT NULL
    AND NOT public.is_safe_public_image_url(NEW.imagem_url, 'modals') THEN
    RAISE EXCEPTION 'invalid modal image URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.link_destino IS NOT NULL
    AND NOT public.is_safe_whatsapp_url(NEW.link_destino) THEN
    RAISE EXCEPTION 'invalid modal destination URL'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_safe_css_background(NEW.cor_fundo) THEN
    RAISE EXCEPTION 'invalid modal background'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.cor_texto !~* '^#[0-9a-f]{3}([0-9a-f]{3})?$' THEN
    RAISE EXCEPTION 'invalid modal text color'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.prioridade NOT BETWEEN 1 AND 3 THEN
    RAISE EXCEPTION 'modal priority must be between 1 and 3'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.frequencia_exibicao NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'modal frequency must be between 1 and 10'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.delay_exibicao NOT BETWEEN 0 AND 60000 THEN
    RAISE EXCEPTION 'modal display delay must be between 0 and 60000 milliseconds'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.ordem < 0 THEN
    RAISE EXCEPTION 'modal order must be non-negative'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.data_fim IS NOT NULL AND NEW.data_fim < NEW.data_inicio THEN
    RAISE EXCEPTION 'modal end date must be after start date'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_safe_https_url(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_whatsapp_url(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_public_image_url(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_css_background(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_banners_url_scope() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_modais_publicitarios_url_scope() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_banners_url_scope ON public.banners;
CREATE TRIGGER enforce_banners_url_scope
BEFORE INSERT OR UPDATE ON public.banners
FOR EACH ROW
EXECUTE FUNCTION public.enforce_banners_url_scope();

DROP TRIGGER IF EXISTS enforce_modais_publicitarios_url_scope ON public.modais_publicitarios;
CREATE TRIGGER enforce_modais_publicitarios_url_scope
BEFORE INSERT OR UPDATE ON public.modais_publicitarios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_modais_publicitarios_url_scope();
