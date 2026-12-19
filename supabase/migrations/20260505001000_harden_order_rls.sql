-- Hardening for the first lightweight ordering migration.
-- Keeps public tracking via token, without exposed SECURITY DEFINER functions
-- and without always-true INSERT policies.

CREATE OR REPLACE FUNCTION create_order_status_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO order_status_history(order_id, status, changed_by)
    VALUES (NEW.id, NEW.status, auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "Qualquer um pode criar pedidos" ON orders;
CREATE POLICY "Qualquer um pode criar pedidos"
ON orders FOR INSERT
WITH CHECK (
  access_token = current_setting('app.order_token', true)
  AND EXISTS (
    SELECT 1 FROM comercios
    WHERE comercios.id = orders.business_id
      AND comercios.ativo = true
      AND comercios.has_menu = true
  )
);

DROP POLICY IF EXISTS "Cliente pode acompanhar pedido por token" ON orders;
CREATE POLICY "Cliente pode acompanhar pedido por token"
ON orders FOR SELECT
USING (access_token = current_setting('app.order_token', true));

DROP POLICY IF EXISTS "Qualquer um pode criar itens do pedido" ON order_items;
CREATE POLICY "Qualquer um pode criar itens do pedido"
ON order_items FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.access_token = current_setting('app.order_token', true)
  )
);

DROP POLICY IF EXISTS "Proprietarios podem ver itens do pedido" ON order_items;
CREATE POLICY "Proprietarios podem ver itens do pedido"
ON order_items FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM orders
    JOIN business_owners ON business_owners.business_id = orders.business_id
    WHERE orders.id = order_items.order_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
  OR EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.access_token = current_setting('app.order_token', true)
  )
);

DROP POLICY IF EXISTS "Qualquer um pode criar opcoes do item" ON order_item_options;
CREATE POLICY "Qualquer um pode criar opcoes do item"
ON order_item_options FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM order_items item
    JOIN orders ord ON ord.id = item.order_id
    WHERE item.id = order_item_options.order_item_id
      AND ord.access_token = current_setting('app.order_token', true)
  )
);

DROP POLICY IF EXISTS "Proprietarios podem ver opcoes do item" ON order_item_options;
CREATE POLICY "Proprietarios podem ver opcoes do item"
ON order_item_options FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM order_items item
    JOIN orders ord ON ord.id = item.order_id
    JOIN business_owners owner ON owner.business_id = ord.business_id
    WHERE item.id = order_item_options.order_item_id
      AND owner.user_id = auth.uid()
      AND owner.is_active = true
  )
  OR EXISTS (
    SELECT 1
    FROM order_items item
    JOIN orders ord ON ord.id = item.order_id
    WHERE item.id = order_item_options.order_item_id
      AND ord.access_token = current_setting('app.order_token', true)
  )
);

DROP POLICY IF EXISTS "Proprietarios podem ver historico" ON order_status_history;
CREATE POLICY "Proprietarios podem ver historico"
ON order_status_history FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM orders
    JOIN business_owners ON business_owners.business_id = orders.business_id
    WHERE orders.id = order_status_history.order_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
  OR EXISTS (
    SELECT 1
    FROM orders
    WHERE orders.id = order_status_history.order_id
      AND orders.access_token = current_setting('app.order_token', true)
  )
);

DROP POLICY IF EXISTS "Sistema pode registrar historico do pedido" ON order_status_history;
CREATE POLICY "Sistema pode registrar historico do pedido"
ON order_status_history FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM orders
    WHERE orders.id = order_status_history.order_id
      AND orders.access_token = current_setting('app.order_token', true)
  )
  OR EXISTS (
    SELECT 1
    FROM orders
    JOIN business_owners ON business_owners.business_id = orders.business_id
    WHERE orders.id = order_status_history.order_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE OR REPLACE FUNCTION submit_menu_order(order_payload jsonb, items_payload jsonb)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  order_id_value uuid;
  access_token_value text;
  item_payload jsonb;
  option_payload jsonb;
  item_id_value uuid;
BEGIN
  order_id_value := (order_payload->>'id')::uuid;
  access_token_value := order_payload->>'access_token';

  IF access_token_value IS NULL OR access_token_value = '' THEN
    RAISE EXCEPTION 'access_token is required';
  END IF;

  PERFORM set_config('app.order_token', access_token_value, true);

  INSERT INTO orders (
    id, business_id, access_token, order_code, customer_name, customer_phone,
    fulfillment_type, delivery_address, delivery_neighborhood,
    delivery_reference, payment_method, change_for, notes, status, subtotal,
    delivery_fee, discount, total
  )
  VALUES (
    order_id_value,
    (order_payload->>'business_id')::uuid,
    access_token_value,
    order_payload->>'order_code',
    order_payload->>'customer_name',
    order_payload->>'customer_phone',
    order_payload->>'fulfillment_type',
    NULLIF(order_payload->>'delivery_address', ''),
    NULLIF(order_payload->>'delivery_neighborhood', ''),
    NULLIF(order_payload->>'delivery_reference', ''),
    order_payload->>'payment_method',
    NULLIF(order_payload->>'change_for', '')::numeric,
    NULLIF(order_payload->>'notes', ''),
    COALESCE(order_payload->>'status', 'created'),
    COALESCE((order_payload->>'subtotal')::numeric, 0),
    COALESCE((order_payload->>'delivery_fee')::numeric, 0),
    COALESCE((order_payload->>'discount')::numeric, 0),
    COALESCE((order_payload->>'total')::numeric, 0)
  );

  FOR item_payload IN SELECT * FROM jsonb_array_elements(items_payload)
  LOOP
    item_id_value := (item_payload->>'id')::uuid;

    INSERT INTO order_items (
      id, order_id, menu_item_id, item_name, item_description, quantity,
      unit_price, options_total, total, notes
    )
    VALUES (
      item_id_value,
      order_id_value,
      NULLIF(item_payload->>'menu_item_id', '')::uuid,
      item_payload->>'item_name',
      NULLIF(item_payload->>'item_description', ''),
      COALESCE((item_payload->>'quantity')::integer, 1),
      COALESCE((item_payload->>'unit_price')::numeric, 0),
      COALESCE((item_payload->>'options_total')::numeric, 0),
      COALESCE((item_payload->>'total')::numeric, 0),
      NULLIF(item_payload->>'notes', '')
    );

    FOR option_payload IN
      SELECT * FROM jsonb_array_elements(COALESCE(item_payload->'options', '[]'::jsonb))
    LOOP
      INSERT INTO order_item_options (
        order_item_id, option_group_name, option_name, price_delta
      )
      VALUES (
        item_id_value,
        option_payload->>'option_group_name',
        option_payload->>'option_name',
        COALESCE((option_payload->>'price_delta')::numeric, 0)
      );
    END LOOP;
  END LOOP;

  RETURN json_build_object('order_id', order_id_value, 'access_token', access_token_value);
END;
$$;

CREATE OR REPLACE FUNCTION get_order_tracking(order_id_param uuid, access_token_param text)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  PERFORM set_config('app.order_token', access_token_param, true);

  SELECT json_build_object(
    'order', json_build_object(
      'id', ord.id,
      'order_code', ord.order_code,
      'business_id', ord.business_id,
      'business_name', biz.nome,
      'customer_name', ord.customer_name,
      'customer_phone', ord.customer_phone,
      'fulfillment_type', ord.fulfillment_type,
      'delivery_address', ord.delivery_address,
      'delivery_neighborhood', ord.delivery_neighborhood,
      'delivery_reference', ord.delivery_reference,
      'payment_method', ord.payment_method,
      'change_for', ord.change_for,
      'notes', ord.notes,
      'status', ord.status,
      'subtotal', ord.subtotal,
      'delivery_fee', ord.delivery_fee,
      'discount', ord.discount,
      'total', ord.total,
      'created_at', ord.created_at,
      'updated_at', ord.updated_at
    ),
    'items', COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', item.id,
            'item_name', item.item_name,
            'item_description', item.item_description,
            'quantity', item.quantity,
            'unit_price', item.unit_price,
            'options_total', item.options_total,
            'total', item.total,
            'notes', item.notes,
            'options', COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'option_group_name', opt.option_group_name,
                    'option_name', opt.option_name,
                    'price_delta', opt.price_delta
                  )
                  ORDER BY opt.created_at
                )
                FROM order_item_options opt
                WHERE opt.order_item_id = item.id
              ), '[]'::json
            )
          )
          ORDER BY item.created_at
        )
        FROM order_items item
        WHERE item.order_id = ord.id
      ), '[]'::json
    ),
    'history', COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'status', hist.status,
            'note', hist.note,
            'created_at', hist.created_at
          )
          ORDER BY hist.created_at
        )
        FROM order_status_history hist
        WHERE hist.order_id = ord.id
      ), '[]'::json
    )
  ) INTO result
  FROM orders ord
  JOIN comercios biz ON biz.id = ord.business_id
  WHERE ord.id = order_id_param;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION submit_menu_order(jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_order_tracking(uuid, text) TO anon, authenticated;
