-- Item 2 of the security audit (sprints/seguranca/RELATORIO.md):
-- when creating a review directly through the API it was possible to choose the date (and bypass
-- the limit of 3 per 10 minutes), invent a "merchant reply",
-- use any author name and review the same business many times.
-- On edit, the author could also change the name and photo freely.

-- The reviewer is always the logged-in user's profile, at the moment of reviewing.
-- Runs before the other reviews triggers (alphabetical order of the name).
CREATE OR REPLACE FUNCTION public.enforce_review_author_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  perfil record;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Name and photo stay as at creation; the author edits rating and comment
    NEW.nome_usuario := OLD.nome_usuario;
    NEW.foto_usuario := OLD.foto_usuario;
    RETURN NEW;
  END IF;

  SELECT usuario.nome, usuario.foto_perfil
  INTO perfil
  FROM public.usuarios AS usuario
  WHERE usuario.id = auth.uid();

  IF NOT FOUND OR NULLIF(btrim(COALESCE(perfil.nome, '')), '') IS NULL THEN
    RAISE EXCEPTION 'review author profile is required'
      USING ERRCODE = '42501';
  END IF;

  NEW.nome_usuario := btrim(perfil.nome);
  NEW.foto_usuario := COALESCE(perfil.foto_perfil, '');
  NEW.created_at := now();
  NEW.comentario := btrim(COALESCE(NEW.comentario, ''));
  IF NEW.comentario = '' THEN
    RAISE EXCEPTION 'review comment is required'
      USING ERRCODE = '23514';
  END IF;

  -- The store's reply only enters through an edit, made by the merchant
  NEW.reply_text := NULL;
  NEW.replied_by := NULL;
  NEW.replied_at := NULL;
  NEW.is_business_reply := false;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_review_author_fields() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_review_author_fields() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_review_author_fields() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_review_author_fields ON public.reviews;
CREATE TRIGGER enforce_review_author_fields
BEFORE INSERT OR UPDATE ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.enforce_review_author_fields();

-- One review per person per business; to change their mind, they edit theirs.
-- On 2026-11-06 there was no repeated pair. The plain index on the same
-- columns becomes redundant.
CREATE UNIQUE INDEX reviews_user_comercio_unique
ON public.reviews (user_id, comercio_id);

DROP INDEX IF EXISTS public.idx_reviews_user_comercio;
