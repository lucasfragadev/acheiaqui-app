-- Reduce RLS per-row auth/current_setting re-evaluation and collapse overlapping
-- permissive policies introduced by the lightweight ordering system.

DROP POLICY IF EXISTS "Apenas admins podem atualizar comércios" ON comercios;
DROP POLICY IF EXISTS "Proprietarios podem atualizar cardapio do comercio" ON comercios;
CREATE POLICY "Admins e proprietarios podem atualizar comercios"
ON comercios FOR UPDATE
TO authenticated
USING (
  (SELECT auth.uid()) IN (
    SELECT admins.user_id FROM admins WHERE admins.ativo = true
  )
  OR EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  (SELECT auth.uid()) IN (
    SELECT admins.user_id FROM admins WHERE admins.ativo = true
  )
  OR EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode ver configuracoes de pedidos" ON business_order_settings;
DROP POLICY IF EXISTS "Proprietarios gerenciam configuracoes de pedidos" ON business_order_settings;
CREATE POLICY "Qualquer um pode ver configuracoes de pedidos"
ON business_order_settings FOR SELECT
TO anon, authenticated
USING (true);
CREATE POLICY "Proprietarios podem inserir configuracoes de pedidos"
ON business_order_settings FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem atualizar configuracoes de pedidos"
ON business_order_settings FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem deletar configuracoes de pedidos"
ON business_order_settings FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode ver grupos ativos" ON menu_option_groups;
DROP POLICY IF EXISTS "Proprietarios gerenciam grupos de opcoes" ON menu_option_groups;
CREATE POLICY "Publico e proprietarios podem ver grupos de opcoes"
ON menu_option_groups FOR SELECT
TO anon, authenticated
USING (
  is_active = true
  OR EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem inserir grupos de opcoes"
ON menu_option_groups FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem atualizar grupos de opcoes"
ON menu_option_groups FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem deletar grupos de opcoes"
ON menu_option_groups FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode ver ligacoes de opcoes" ON menu_item_option_groups;
DROP POLICY IF EXISTS "Proprietarios gerenciam ligacoes de opcoes" ON menu_item_option_groups;
CREATE POLICY "Publico e proprietarios podem ver ligacoes de opcoes"
ON menu_item_option_groups FOR SELECT
TO anon, authenticated
USING (true);
CREATE POLICY "Proprietarios podem inserir ligacoes de opcoes"
ON menu_item_option_groups FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);
CREATE POLICY "Proprietarios podem atualizar ligacoes de opcoes"
ON menu_item_option_groups FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);
CREATE POLICY "Proprietarios podem deletar ligacoes de opcoes"
ON menu_item_option_groups FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode ver opcoes disponiveis" ON menu_options;
DROP POLICY IF EXISTS "Proprietarios gerenciam opcoes" ON menu_options;
CREATE POLICY "Publico e proprietarios podem ver opcoes"
ON menu_options FOR SELECT
TO anon, authenticated
USING (
  is_available = true
  OR EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);
CREATE POLICY "Proprietarios podem inserir opcoes"
ON menu_options FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);
CREATE POLICY "Proprietarios podem atualizar opcoes"
ON menu_options FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);
CREATE POLICY "Proprietarios podem deletar opcoes"
ON menu_options FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = (SELECT auth.uid())
      AND owner.is_active = true
  )
);

DROP POLICY IF EXISTS "Clientes autenticados podem criar pedidos" ON orders;
DROP POLICY IF EXISTS "Clientes podem ver seus pedidos" ON orders;
DROP POLICY IF EXISTS "Proprietarios podem ver pedidos" ON orders;
DROP POLICY IF EXISTS "Proprietarios podem atualizar pedidos" ON orders;
DROP POLICY IF EXISTS "Cliente pode acompanhar pedido por token" ON orders;
CREATE POLICY "Clientes autenticados podem criar pedidos"
ON orders FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) IS NOT NULL
  AND customer_id = (SELECT auth.uid())
  AND access_token = (SELECT current_setting('app.order_token', true))
  AND EXISTS (
    SELECT 1
    FROM comercios
    WHERE comercios.id = orders.business_id
      AND comercios.ativo = true
      AND comercios.has_menu = true
  )
);
CREATE POLICY "Participantes podem ver pedidos"
ON orders FOR SELECT
TO anon, authenticated
USING (
  access_token = (SELECT current_setting('app.order_token', true))
  OR customer_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
CREATE POLICY "Proprietarios podem atualizar pedidos"
ON orders FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

DROP POLICY IF EXISTS "Qualquer um pode criar itens do pedido" ON order_items;
DROP POLICY IF EXISTS "Proprietarios podem ver itens do pedido" ON order_items;
CREATE POLICY "Cliente pode criar itens do pedido"
ON order_items FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.access_token = (SELECT current_setting('app.order_token', true))
      AND orders.customer_id = (SELECT auth.uid())
  )
);
CREATE POLICY "Participantes podem ver itens do pedido"
ON order_items FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM orders ord
    WHERE ord.id = order_items.order_id
      AND (
        ord.access_token = (SELECT current_setting('app.order_token', true))
        OR ord.customer_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM business_owners owner
          WHERE owner.business_id = ord.business_id
            AND owner.user_id = (SELECT auth.uid())
            AND owner.is_active = true
        )
      )
  )
);

DROP POLICY IF EXISTS "Qualquer um pode criar opcoes do item" ON order_item_options;
DROP POLICY IF EXISTS "Proprietarios podem ver opcoes do item" ON order_item_options;
CREATE POLICY "Cliente pode criar opcoes do item"
ON order_item_options FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM order_items item
    JOIN orders ord ON ord.id = item.order_id
    WHERE item.id = order_item_options.order_item_id
      AND ord.access_token = (SELECT current_setting('app.order_token', true))
      AND ord.customer_id = (SELECT auth.uid())
  )
);
CREATE POLICY "Participantes podem ver opcoes do item"
ON order_item_options FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM order_items item
    JOIN orders ord ON ord.id = item.order_id
    WHERE item.id = order_item_options.order_item_id
      AND (
        ord.access_token = (SELECT current_setting('app.order_token', true))
        OR ord.customer_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM business_owners owner
          WHERE owner.business_id = ord.business_id
            AND owner.user_id = (SELECT auth.uid())
            AND owner.is_active = true
        )
      )
  )
);

DROP POLICY IF EXISTS "Proprietarios podem ver historico" ON order_status_history;
DROP POLICY IF EXISTS "Sistema pode registrar historico do pedido" ON order_status_history;
CREATE POLICY "Participantes podem ver historico"
ON order_status_history FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM orders ord
    WHERE ord.id = order_status_history.order_id
      AND (
        ord.access_token = (SELECT current_setting('app.order_token', true))
        OR ord.customer_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM business_owners owner
          WHERE owner.business_id = ord.business_id
            AND owner.user_id = (SELECT auth.uid())
            AND owner.is_active = true
        )
      )
  )
);
CREATE POLICY "Sistema pode registrar historico do pedido"
ON order_status_history FOR INSERT
TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM orders ord
    WHERE ord.id = order_status_history.order_id
      AND (
        ord.access_token = (SELECT current_setting('app.order_token', true))
        OR ord.customer_id = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM business_owners owner
          WHERE owner.business_id = ord.business_id
            AND owner.user_id = (SELECT auth.uid())
            AND owner.is_active = true
        )
      )
  )
);
