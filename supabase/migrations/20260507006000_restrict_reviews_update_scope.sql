CREATE OR REPLACE FUNCTION public.enforce_reviews_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_is_business_owner boolean := false;
  reply_fields_changed boolean := false;
  content_fields_changed boolean := false;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  -- SECURITY: review authors can edit only their own review content.
  -- Business owners can edit only reply fields, and replied_by/replied_at are
  -- always overwritten here. Never trust client-supplied reply identity fields.
  -- Author-editable columns today: rating, comentario, nome_usuario, foto_usuario
  -- Owner-editable columns today: reply_text, replied_by, replied_at, is_business_reply
  -- To add more editable columns, update this immutable comparison and the
  -- validation branches below.
  IF (
    to_jsonb(NEW)
    - 'rating'
    - 'comentario'
    - 'nome_usuario'
    - 'foto_usuario'
    - 'reply_text'
    - 'replied_by'
    - 'replied_at'
    - 'is_business_reply'
  ) IS DISTINCT FROM (
    to_jsonb(OLD)
    - 'rating'
    - 'comentario'
    - 'nome_usuario'
    - 'foto_usuario'
    - 'reply_text'
    - 'replied_by'
    - 'replied_at'
    - 'is_business_reply'
  ) THEN
    RAISE EXCEPTION 'protected review fields cannot be updated'
      USING ERRCODE = '42501';
  END IF;

  reply_fields_changed :=
    NEW.reply_text IS DISTINCT FROM OLD.reply_text
    OR NEW.replied_by IS DISTINCT FROM OLD.replied_by
    OR NEW.replied_at IS DISTINCT FROM OLD.replied_at
    OR NEW.is_business_reply IS DISTINCT FROM OLD.is_business_reply;

  content_fields_changed :=
    NEW.rating IS DISTINCT FROM OLD.rating
    OR NEW.comentario IS DISTINCT FROM OLD.comentario
    OR NEW.nome_usuario IS DISTINCT FROM OLD.nome_usuario
    OR NEW.foto_usuario IS DISTINCT FROM OLD.foto_usuario;

  IF reply_fields_changed THEN
    IF content_fields_changed THEN
      RAISE EXCEPTION 'review content and business reply must be updated separately'
        USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM public.business_owners bo
      WHERE bo.business_id = OLD.comercio_id
        AND bo.user_id = actor_id
        AND bo.is_active = true
    )
    INTO actor_is_business_owner;

    IF NOT actor_is_business_owner THEN
      RAISE EXCEPTION 'only active business owners can update business replies'
        USING ERRCODE = '42501';
    END IF;

    IF NULLIF(btrim(COALESCE(NEW.reply_text, '')), '') IS NULL THEN
      NEW.reply_text := NULL;
      NEW.replied_by := NULL;
      NEW.replied_at := NULL;
      NEW.is_business_reply := false;
    ELSE
      NEW.reply_text := btrim(NEW.reply_text);
      NEW.replied_by := actor_id;
      NEW.replied_at := now();
      NEW.is_business_reply := true;
    END IF;

    RETURN NEW;
  END IF;

  IF content_fields_changed THEN
    IF OLD.user_id IS DISTINCT FROM actor_id THEN
      RAISE EXCEPTION 'only the review author can update review content'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.rating < 1 OR NEW.rating > 5 THEN
      RAISE EXCEPTION 'review rating must be between 1 and 5'
        USING ERRCODE = '23514';
    END IF;

    IF NULLIF(btrim(COALESCE(NEW.comentario, '')), '') IS NULL THEN
      RAISE EXCEPTION 'review comment is required'
        USING ERRCODE = '23514';
    END IF;

    IF NULLIF(btrim(COALESCE(NEW.nome_usuario, '')), '') IS NULL THEN
      RAISE EXCEPTION 'review author name is required'
        USING ERRCODE = '23514';
    END IF;

    NEW.comentario := btrim(NEW.comentario);
    NEW.nome_usuario := btrim(NEW.nome_usuario);
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_reviews_update_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_reviews_update_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_reviews_update_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_reviews_update_scope ON public.reviews;
CREATE TRIGGER enforce_reviews_update_scope
BEFORE UPDATE ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.enforce_reviews_update_scope();
