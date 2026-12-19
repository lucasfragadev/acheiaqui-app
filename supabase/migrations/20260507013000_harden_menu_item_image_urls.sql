CREATE OR REPLACE FUNCTION public.enforce_menu_items_image_url_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.image_url := COALESCE(NULLIF(btrim(NEW.image_url), ''), '');

  IF NEW.image_url <> ''
    AND NOT public.is_safe_public_image_url(NEW.image_url, 'menu-items') THEN
    RAISE EXCEPTION 'invalid menu item image URL'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_menu_items_image_url_scope()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_menu_items_image_url_scope ON public.menu_items;
CREATE TRIGGER enforce_menu_items_image_url_scope
BEFORE INSERT OR UPDATE OF image_url ON public.menu_items
FOR EACH ROW
EXECUTE FUNCTION public.enforce_menu_items_image_url_scope();
