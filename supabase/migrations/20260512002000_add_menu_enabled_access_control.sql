ALTER TABLE public.comercios
  ADD COLUMN IF NOT EXISTS menu_enabled boolean NOT NULL DEFAULT false;

DROP TRIGGER IF EXISTS enforce_comercios_owner_update_scope ON public.comercios;

UPDATE public.comercios
SET menu_enabled = true
WHERE has_menu = true;

UPDATE public.comercios
SET has_menu = false
WHERE menu_enabled = false
  AND has_menu = true;

COMMENT ON COLUMN public.comercios.menu_enabled IS
  'Admin-controlled permission that allows a business to use the digital menu feature.';

CREATE OR REPLACE FUNCTION public.enforce_comercios_owner_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_is_admin boolean := false;
  actor_is_owner boolean := false;
  is_internal_rating_recalc boolean :=
    COALESCE(current_setting('app.internal_rating_recalc', true), '') = 'on';
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- SECURITY: only public.recalculate_comercio_rating sets this transaction
  -- flag. It may update only denormalized review aggregate columns.
  IF is_internal_rating_recalc THEN
    IF (to_jsonb(NEW) - 'rating_media' - 'total_avaliacoes')
      IS DISTINCT FROM
      (to_jsonb(OLD) - 'rating_media' - 'total_avaliacoes') THEN
      RAISE EXCEPTION 'internal rating recalculation can only update rating aggregates'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE admins.user_id = actor_id
      AND admins.ativo = true
  )
  INTO actor_is_admin;

  IF actor_is_admin THEN
    IF NEW.menu_enabled IS NOT TRUE THEN
      NEW.has_menu := false;
    END IF;

    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id = OLD.id
      AND business_owners.user_id = actor_id
      AND business_owners.is_active = true
  )
  INTO actor_is_owner;

  IF NOT actor_is_owner THEN
    RAISE EXCEPTION 'only admins or active business owners can update comercios'
      USING ERRCODE = '42501';
  END IF;

  -- SECURITY: owners may only toggle public menu publication when the admin
  -- has enabled menu access for the business.
  IF (to_jsonb(NEW) - 'has_menu') IS DISTINCT FROM (to_jsonb(OLD) - 'has_menu') THEN
    RAISE EXCEPTION 'business owners can only update has_menu on comercios'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.has_menu IS TRUE AND OLD.menu_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'menu access is not enabled for this business'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_comercios_owner_update_scope()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER enforce_comercios_owner_update_scope
BEFORE UPDATE ON public.comercios
FOR EACH ROW
EXECUTE FUNCTION public.enforce_comercios_owner_update_scope();

DROP POLICY IF EXISTS "Clientes autenticados podem criar pedidos" ON public.orders;
CREATE POLICY "Clientes autenticados podem criar pedidos"
ON public.orders FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) IS NOT NULL
  AND customer_id = (SELECT auth.uid())
  AND access_token = (SELECT current_setting('app.order_token', true))
  AND EXISTS (
    SELECT 1
    FROM public.comercios
    LEFT JOIN public.business_order_settings
      ON business_order_settings.business_id = comercios.id
    WHERE comercios.id = orders.business_id
      AND comercios.ativo = true
      AND comercios.menu_enabled = true
      AND comercios.has_menu = true
      AND COALESCE(business_order_settings.is_open_for_orders, true) = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode ver configuracoes de pedidos" ON public.business_order_settings;
DROP POLICY IF EXISTS "Proprietarios podem inserir configuracoes de pedidos" ON public.business_order_settings;
DROP POLICY IF EXISTS "Proprietarios podem atualizar configuracoes de pedidos" ON public.business_order_settings;
DROP POLICY IF EXISTS "Proprietarios podem deletar configuracoes de pedidos" ON public.business_order_settings;

CREATE POLICY "Qualquer um pode ver configuracoes de pedidos"
ON public.business_order_settings FOR SELECT
TO anon, authenticated
USING (
  (
    EXISTS (
      SELECT 1
      FROM public.comercios
      WHERE comercios.id = business_order_settings.business_id
        AND comercios.ativo = true
        AND comercios.menu_enabled = true
        AND comercios.has_menu = true
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem inserir configuracoes de pedidos"
ON public.business_order_settings FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem atualizar configuracoes de pedidos"
ON public.business_order_settings FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem deletar configuracoes de pedidos"
ON public.business_order_settings FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

DROP POLICY IF EXISTS "select_menu_categories" ON public.menu_categories;
DROP POLICY IF EXISTS "manage_menu_categories_owner" ON public.menu_categories;

CREATE POLICY "select_menu_categories"
ON public.menu_categories FOR SELECT
TO anon, authenticated
USING (
  (
    is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.comercios
      WHERE comercios.id = menu_categories.business_id
        AND comercios.ativo = true
        AND comercios.menu_enabled = true
        AND comercios.has_menu = true
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_categories.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "manage_menu_categories_owner"
ON public.menu_categories FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_categories.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_categories.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

DROP POLICY IF EXISTS "select_menu_items" ON public.menu_items;
DROP POLICY IF EXISTS "manage_menu_items_owner" ON public.menu_items;

CREATE POLICY "select_menu_items"
ON public.menu_items FOR SELECT
TO anon, authenticated
USING (
  (
    is_available = true
    AND EXISTS (
      SELECT 1
      FROM public.comercios
      WHERE comercios.id = menu_items.business_id
        AND comercios.ativo = true
        AND comercios.menu_enabled = true
        AND comercios.has_menu = true
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_items.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "manage_menu_items_owner"
ON public.menu_items FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_items.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_items.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

DROP POLICY IF EXISTS "Publico e proprietarios podem ver grupos de opcoes" ON public.menu_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem inserir grupos de opcoes" ON public.menu_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem atualizar grupos de opcoes" ON public.menu_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem deletar grupos de opcoes" ON public.menu_option_groups;

CREATE POLICY "Publico e proprietarios podem ver grupos de opcoes"
ON public.menu_option_groups FOR SELECT
TO anon, authenticated
USING (
  (
    is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.comercios
      WHERE comercios.id = menu_option_groups.business_id
        AND comercios.ativo = true
        AND comercios.menu_enabled = true
        AND comercios.has_menu = true
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem inserir grupos de opcoes"
ON public.menu_option_groups FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem atualizar grupos de opcoes"
ON public.menu_option_groups FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem deletar grupos de opcoes"
ON public.menu_option_groups FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.business_owners
    JOIN public.comercios ON comercios.id = business_owners.business_id
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
      AND comercios.menu_enabled = true
  )
);

DROP POLICY IF EXISTS "Publico e proprietarios podem ver ligacoes de opcoes" ON public.menu_item_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem inserir ligacoes de opcoes" ON public.menu_item_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem atualizar ligacoes de opcoes" ON public.menu_item_option_groups;
DROP POLICY IF EXISTS "Proprietarios podem deletar ligacoes de opcoes" ON public.menu_item_option_groups;

CREATE POLICY "Publico e proprietarios podem ver ligacoes de opcoes"
ON public.menu_item_option_groups FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND c.ativo = true
      AND c.menu_enabled = true
      AND c.has_menu = true
  )
  OR EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.business_owners owner ON owner.business_id = item.business_id
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem inserir ligacoes de opcoes"
ON public.menu_item_option_groups FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.business_owners owner ON owner.business_id = item.business_id
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem atualizar ligacoes de opcoes"
ON public.menu_item_option_groups FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.business_owners owner ON owner.business_id = item.business_id
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.business_owners owner ON owner.business_id = item.business_id
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem deletar ligacoes de opcoes"
ON public.menu_item_option_groups FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_items item
    JOIN public.business_owners owner ON owner.business_id = item.business_id
    JOIN public.comercios c ON c.id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

DROP POLICY IF EXISTS "Publico e proprietarios podem ver opcoes" ON public.menu_options;
DROP POLICY IF EXISTS "Proprietarios podem inserir opcoes" ON public.menu_options;
DROP POLICY IF EXISTS "Proprietarios podem atualizar opcoes" ON public.menu_options;
DROP POLICY IF EXISTS "Proprietarios podem deletar opcoes" ON public.menu_options;

CREATE POLICY "Publico e proprietarios podem ver opcoes"
ON public.menu_options FOR SELECT
TO anon, authenticated
USING (
  (
    is_available = true
    AND EXISTS (
      SELECT 1
      FROM public.menu_option_groups grp
      JOIN public.comercios c ON c.id = grp.business_id
      WHERE grp.id = menu_options.option_group_id
        AND c.ativo = true
        AND c.menu_enabled = true
        AND c.has_menu = true
    )
  )
  OR EXISTS (
    SELECT 1
    FROM public.menu_option_groups grp
    JOIN public.business_owners owner ON owner.business_id = grp.business_id
    JOIN public.comercios c ON c.id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem inserir opcoes"
ON public.menu_options FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_option_groups grp
    JOIN public.business_owners owner ON owner.business_id = grp.business_id
    JOIN public.comercios c ON c.id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem atualizar opcoes"
ON public.menu_options FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_option_groups grp
    JOIN public.business_owners owner ON owner.business_id = grp.business_id
    JOIN public.comercios c ON c.id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.menu_option_groups grp
    JOIN public.business_owners owner ON owner.business_id = grp.business_id
    JOIN public.comercios c ON c.id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);

CREATE POLICY "Proprietarios podem deletar opcoes"
ON public.menu_options FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.menu_option_groups grp
    JOIN public.business_owners owner ON owner.business_id = grp.business_id
    JOIN public.comercios c ON c.id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
      AND c.menu_enabled = true
  )
);
