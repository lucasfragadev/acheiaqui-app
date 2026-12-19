-- Menu in a single query (stress test of 2026-11-09, step 19).
--
-- The public menu was 7 queries (store, categories, items, settings,
-- groups, links and options), each one with chained access rules.
-- When the Cloudflare cache expired or failed, those 7 queries went to
-- Supabase right when it was already slow; they were the first errors of the outage.
--
-- 1. comercios.slug existed only in production (created through the dashboard). It is
--    documented here, the same as production; there these commands change nothing.
-- 2. get_public_menu returns the whole menu at once. It is SECURITY DEFINER
--    so as not to plan the access rules of 7 tables on every call, and
--    it filters exactly what the rules allow for visitors: active store,
--    with a menu and the menu on; active categories and groups; available items and options;
--    links only for available items. It is the public menu, the same
--    for everyone (the merchant sees the same as the customer). Ties in display_order
--    come out in id order (the tie order used to be random). Visitors
--    already read all the columns of those tables, so returning the
--    whole rows exposes nothing new.

-- 1. store slug (address /cardapio/<slug>)
ALTER TABLE public.comercios ADD COLUMN IF NOT EXISTS slug text UNIQUE;

CREATE OR REPLACE FUNCTION public.gerar_slug()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.slug := lower(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          translate(NEW.nome,
            'áàãâäéèêëíìîïóòõôöúùûüçñÁÀÃÂÄÉÈÊËÍÌÎÏÓÒÕÔÖÚÙÛÜÇÑ',
            'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'
          ),
        '[^a-zA-Z0-9\s]', '', 'g'),
      '\s+', '-', 'g'),
    '-+', '-', 'g')
  );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE TRIGGER trigger_gerar_slug
  BEFORE INSERT ON public.comercios
  FOR EACH ROW WHEN (NEW.slug IS NULL)
  EXECUTE FUNCTION public.gerar_slug();

-- 2. public menu in one call (same format as the /api/publico/cardapio route)
CREATE OR REPLACE FUNCTION public.get_public_menu(slug_param text)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH loja AS (
    SELECT c.*
    FROM public.comercios c
    WHERE c.slug = slug_param
      AND c.ativo = true
      AND c.menu_enabled = true
      AND c.has_menu = true
  ),
  grupos AS (
    SELECT g.*
    FROM public.menu_option_groups g
    JOIN loja ON loja.id = g.business_id
    WHERE g.is_active = true
  )
  SELECT json_build_object(
    'business', to_json(loja),
    'categories', COALESCE((
      SELECT json_agg(cat ORDER BY cat.display_order, cat.id)
      FROM public.menu_categories cat
      WHERE cat.business_id = loja.id AND cat.is_active = true
    ), '[]'::json),
    'items', COALESCE((
      SELECT json_agg(item ORDER BY item.display_order, item.id)
      FROM public.menu_items item
      WHERE item.business_id = loja.id AND item.is_available = true
    ), '[]'::json),
    'settings', (
      SELECT to_json(conf)
      FROM public.business_order_settings conf
      WHERE conf.business_id = loja.id
    ),
    'groups', COALESCE((
      SELECT json_agg(grupo ORDER BY grupo.display_order, grupo.id)
      FROM grupos grupo
    ), '[]'::json),
    'links', COALESCE((
      SELECT json_agg(link ORDER BY link.display_order, link.id)
      FROM public.menu_item_option_groups link
      JOIN public.menu_items item ON item.id = link.item_id AND item.is_available = true
      WHERE link.option_group_id IN (SELECT id FROM grupos)
    ), '[]'::json),
    'options', COALESCE((
      SELECT json_agg(opcao ORDER BY opcao.display_order, opcao.id)
      FROM public.menu_options opcao
      WHERE opcao.option_group_id IN (SELECT id FROM grupos)
        AND opcao.is_available = true
    ), '[]'::json)
  )
  FROM loja;
$$;

REVOKE EXECUTE ON FUNCTION public.get_public_menu(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_menu(text) TO anon, authenticated;
