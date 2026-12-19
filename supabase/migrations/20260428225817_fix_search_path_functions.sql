-- Fix: Set a fixed search_path on the menu functions

CREATE OR REPLACE FUNCTION public.get_business_menu(business_id_param uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  result json;
BEGIN
  SELECT json_build_object(
    'business_id', business_id_param,
    'has_menu', c.has_menu,
    'categories', COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', cat.id,
            'name', cat.name,
            'description', cat.description,
            'display_order', cat.display_order,
            'items', COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', item.id,
                    'name', item.name,
                    'description', item.description,
                    'price', item.price,
                    'image_url', item.image_url,
                    'display_order', item.display_order
                  )
                  ORDER BY item.display_order, item.name
                )
                FROM public.menu_items item
                WHERE item.category_id = cat.id 
                AND item.is_available = true
              ), '[]'::json
            )
          )
          ORDER BY cat.display_order, cat.name
        )
        FROM public.menu_categories cat
        WHERE cat.business_id = business_id_param 
        AND cat.is_active = true
      ), '[]'::json
    )
  ) INTO result
  FROM public.comercios c
  WHERE c.id = business_id_param;
  
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.business_has_menu(business_id_param uuid)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(has_menu, false) 
  FROM public.comercios 
  WHERE id = business_id_param AND ativo = true;
$$;