-- The previous CHECK constraint is correct for new data, but PostgreSQL also
-- enforces it on unrelated updates such as toggling comercios.has_menu. Legacy
-- rows with oversized public text fields must not block owner-only has_menu
-- updates. Keep bounded input limits, but enforce them only when those fields
-- are inserted or explicitly updated.

ALTER TABLE public.comercios
  DROP CONSTRAINT IF EXISTS comercios_public_text_sizes;

CREATE OR REPLACE FUNCTION public.enforce_comercios_public_text_sizes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF length(COALESCE(NEW.descricao, '')) > 1000 THEN
    RAISE EXCEPTION 'commerce descricao is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.endereco, '')) > 200 THEN
    RAISE EXCEPTION 'commerce endereco is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.bairro, '')) > 100 THEN
    RAISE EXCEPTION 'commerce bairro is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.telefone, '')) > 20 THEN
    RAISE EXCEPTION 'commerce telefone is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.whatsapp, '')) > 20 THEN
    RAISE EXCEPTION 'commerce whatsapp is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.horario, '')) > 500 THEN
    RAISE EXCEPTION 'commerce horario is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.imagem_url, '')) > 512 THEN
    RAISE EXCEPTION 'commerce imagem_url is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.website, '')) > 512 THEN
    RAISE EXCEPTION 'commerce website is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.instagram, '')) > 80 THEN
    RAISE EXCEPTION 'commerce instagram is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.diretorio_google, '')) > 512 THEN
    RAISE EXCEPTION 'commerce diretorio_google is too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.tags, '')) > 1000 THEN
    RAISE EXCEPTION 'commerce tags are too long'
      USING ERRCODE = '22001';
  END IF;

  IF length(COALESCE(NEW.imagens_extras, '')) > 2000 THEN
    RAISE EXCEPTION 'commerce imagens_extras is too long'
      USING ERRCODE = '22001';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_comercios_public_text_sizes()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_comercios_public_text_sizes_insert ON public.comercios;
CREATE TRIGGER enforce_comercios_public_text_sizes_insert
BEFORE INSERT ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_public_text_sizes();

DROP TRIGGER IF EXISTS enforce_comercios_public_text_sizes_update ON public.comercios;
CREATE TRIGGER enforce_comercios_public_text_sizes_update
BEFORE UPDATE OF
  descricao,
  endereco,
  bairro,
  telefone,
  whatsapp,
  horario,
  imagem_url,
  website,
  instagram,
  diretorio_google,
  tags,
  imagens_extras
ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_public_text_sizes();
