-- Items 5, 6 and 7 of the security audit (sprints/seguranca/RELATORIO.md).

-- Item 5: the order status history only comes from the trigger on orders.
-- The INSERT rule existed so the trigger could write with the caller's role,
-- but it also let the customer write fake status, notes and date
-- in their own order's tracking. Now the trigger writes as the owner
-- of the table, and the rule goes away. auth.uid() is still whoever changed the status.
CREATE OR REPLACE FUNCTION public.create_order_status_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.order_status_history(order_id, status, changed_by, note)
    VALUES (
      NEW.id,
      NEW.status,
      auth.uid(),
      CASE WHEN NEW.status = 'canceled' THEN NEW.cancellation_reason ELSE NULL END
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_order_status_history() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_order_status_history() FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_order_status_history() FROM authenticated;

DROP POLICY IF EXISTS "Sistema pode registrar historico do pedido"
ON public.order_status_history;

-- Item 6: the old menu rules did not require menu_enabled and, since
-- the rules add up, they bypassed the admin's block. Only the
-- manage_menu_*_owner rules remain, which require the menu to be enabled.
DROP POLICY IF EXISTS insert_menu_items_owner ON public.menu_items;
DROP POLICY IF EXISTS update_menu_items_owner ON public.menu_items;
DROP POLICY IF EXISTS delete_menu_items_owner ON public.menu_items;
DROP POLICY IF EXISTS insert_menu_categories_owner ON public.menu_categories;
DROP POLICY IF EXISTS update_menu_categories_owner ON public.menu_categories;
DROP POLICY IF EXISTS delete_menu_categories_owner ON public.menu_categories;

-- Item 7: the profile is only created at signup, by the handle_new_user trigger
-- (SECURITY DEFINER). The INSERT rule let an account without a profile create
-- its own, skipping the signup validations. The site never used it.
DROP POLICY IF EXISTS "Apenas sistema pode inserir usuários" ON public.usuarios;
