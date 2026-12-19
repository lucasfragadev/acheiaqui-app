CREATE OR REPLACE FUNCTION public.is_safe_instagram_handle(instagram_value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  normalized_handle text;
BEGIN
  normalized_handle := regexp_replace(btrim(instagram_value), '^@+', '');

  IF normalized_handle IS NULL OR normalized_handle = '' THEN
    RETURN true;
  END IF;

  RETURN normalized_handle ~ '^[A-Za-z0-9._]{1,30}$'
    AND normalized_handle !~ '\.\.';
END;
$$;

CREATE OR REPLACE FUNCTION public.is_safe_brazil_phone(phone_value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  phone_digits text;
BEGIN
  phone_digits := regexp_replace(COALESCE(phone_value, ''), '\D', '', 'g');

  IF phone_digits = '' THEN
    RETURN true;
  END IF;

  RETURN length(phone_digits) IN (10, 11)
    OR (length(phone_digits) IN (12, 13) AND phone_digits LIKE '55%');
END;
$$;

CREATE OR REPLACE FUNCTION public.is_safe_google_maps_url(target_url text)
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
    'google.com',
    'www.google.com',
    'maps.google.com',
    'maps.app.goo.gl'
  ]);
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_comercios_public_url_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  extra_images_json jsonb;
  extra_image_url text;
BEGIN
  NEW.website := COALESCE(NULLIF(btrim(NEW.website), ''), '');
  NEW.instagram := COALESCE(
    NULLIF(regexp_replace(btrim(NEW.instagram), '^@+', ''), ''),
    ''
  );
  NEW.telefone := COALESCE(NULLIF(btrim(NEW.telefone), ''), '');
  NEW.whatsapp := COALESCE(NULLIF(btrim(NEW.whatsapp), ''), '');
  NEW.diretorio_google := NULLIF(btrim(NEW.diretorio_google), '');
  NEW.imagem_url := COALESCE(NULLIF(btrim(NEW.imagem_url), ''), '');
  NEW.imagens_extras := NULLIF(btrim(NEW.imagens_extras), '');

  IF NEW.website <> '' AND NOT public.is_safe_https_url(NEW.website) THEN
    RAISE EXCEPTION 'invalid commerce website URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.instagram <> '' AND NOT public.is_safe_instagram_handle(NEW.instagram) THEN
    RAISE EXCEPTION 'invalid commerce instagram handle'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_safe_brazil_phone(NEW.telefone)
    OR NOT public.is_safe_brazil_phone(NEW.whatsapp) THEN
    RAISE EXCEPTION 'invalid commerce phone value'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.diretorio_google IS NOT NULL
    AND NOT public.is_safe_google_maps_url(NEW.diretorio_google) THEN
    RAISE EXCEPTION 'invalid commerce Google Maps URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.imagem_url <> ''
    AND NOT public.is_safe_public_image_url(NEW.imagem_url, 'comercios') THEN
    RAISE EXCEPTION 'invalid commerce image URL'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.imagens_extras IS NOT NULL THEN
    BEGIN
      extra_images_json := NEW.imagens_extras::jsonb;
    EXCEPTION
      WHEN others THEN
        RAISE EXCEPTION 'commerce extra images must be a JSON array'
          USING ERRCODE = '22023';
    END;

    IF jsonb_typeof(extra_images_json) <> 'array'
      OR jsonb_array_length(extra_images_json) > 4 THEN
      RAISE EXCEPTION 'commerce extra images must be an array with up to 4 items'
        USING ERRCODE = '23514';
    END IF;

    FOR extra_image_url IN
      SELECT jsonb_array_elements_text(extra_images_json)
    LOOP
      IF NOT public.is_safe_public_image_url(extra_image_url, 'comercios') THEN
        RAISE EXCEPTION 'invalid commerce extra image URL'
          USING ERRCODE = '42501';
      END IF;
    END LOOP;

    NEW.imagens_extras := extra_images_json::text;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_safe_instagram_handle(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_brazil_phone(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_safe_google_maps_url(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_comercios_public_url_scope() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_comercios_public_url_insert_scope ON public.comercios;
CREATE TRIGGER enforce_comercios_public_url_insert_scope
BEFORE INSERT ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_public_url_scope();

DROP TRIGGER IF EXISTS enforce_comercios_public_url_update_scope ON public.comercios;
CREATE TRIGGER enforce_comercios_public_url_update_scope
BEFORE UPDATE OF website, instagram, telefone, whatsapp, diretorio_google, imagem_url, imagens_extras
ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_public_url_scope();
