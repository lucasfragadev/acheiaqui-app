-- Phase 1: lightweight ordering system for AcheiAqui menus

CREATE TABLE IF NOT EXISTS business_order_settings (
  business_id uuid PRIMARY KEY REFERENCES comercios(id) ON DELETE CASCADE,
  accepts_delivery boolean NOT NULL DEFAULT true,
  accepts_pickup boolean NOT NULL DEFAULT true,
  delivery_fee numeric(10,2) NOT NULL DEFAULT 0,
  minimum_order numeric(10,2) NOT NULL DEFAULT 0,
  average_delivery_minutes integer,
  payment_methods text[] NOT NULL DEFAULT ARRAY['money', 'card_on_delivery', 'pix'],
  pix_key text,
  pickup_address text,
  is_open_for_orders boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_option_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  min_select integer NOT NULL DEFAULT 0,
  max_select integer NOT NULL DEFAULT 1,
  is_required boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT menu_option_groups_select_bounds CHECK (min_select >= 0 AND max_select >= 1 AND max_select >= min_select)
);

CREATE TABLE IF NOT EXISTS menu_item_option_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  option_group_id uuid NOT NULL REFERENCES menu_option_groups(id) ON DELETE CASCADE,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, option_group_id)
);

CREATE TABLE IF NOT EXISTS menu_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  option_group_id uuid NOT NULL REFERENCES menu_option_groups(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  price_delta numeric(10,2) NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  order_code text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  fulfillment_type text NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup')),
  delivery_address text,
  delivery_neighborhood text,
  delivery_reference text,
  payment_method text NOT NULL CHECK (payment_method IN ('money', 'card_on_delivery', 'pix')),
  change_for numeric(10,2),
  payment_receipt_url text,
  notes text,
  status text NOT NULL DEFAULT 'created' CHECK (
    status IN (
      'created',
      'received',
      'preparing',
      'ready_for_pickup',
      'out_for_delivery',
      'delivered',
      'canceled'
    )
  ),
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  delivery_fee numeric(10,2) NOT NULL DEFAULT 0,
  discount numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  item_description text,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  options_total numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_item_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  option_group_name text NOT NULL,
  option_name text NOT NULL,
  price_delta numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  changed_by uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_order_settings_business ON business_order_settings(business_id);
CREATE INDEX IF NOT EXISTS idx_menu_option_groups_business ON menu_option_groups(business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_menu_item_option_groups_item ON menu_item_option_groups(item_id);
CREATE INDEX IF NOT EXISTS idx_menu_options_group ON menu_options(option_group_id, is_available);
CREATE INDEX IF NOT EXISTS idx_orders_business_status_created ON orders(business_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_access_token ON orders(id, access_token);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_item_options_item ON order_item_options(order_item_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history(order_id, created_at);

CREATE TRIGGER update_business_order_settings_updated_at
BEFORE UPDATE ON business_order_settings
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_menu_option_groups_updated_at
BEFORE UPDATE ON menu_option_groups
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_menu_options_updated_at
BEFORE UPDATE ON menu_options
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at
BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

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

CREATE TRIGGER insert_order_status_history
AFTER INSERT OR UPDATE OF status ON orders
FOR EACH ROW EXECUTE FUNCTION create_order_status_history();

ALTER TABLE business_order_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Proprietarios podem atualizar cardapio do comercio"
ON comercios FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = comercios.id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Qualquer um pode ver configuracoes de pedidos"
ON business_order_settings FOR SELECT
USING (true);

CREATE POLICY "Proprietarios gerenciam configuracoes de pedidos"
ON business_order_settings FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = business_order_settings.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Qualquer um pode ver grupos ativos"
ON menu_option_groups FOR SELECT
USING (is_active = true);

CREATE POLICY "Proprietarios gerenciam grupos de opcoes"
ON menu_option_groups FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = menu_option_groups.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Qualquer um pode ver ligacoes de opcoes"
ON menu_item_option_groups FOR SELECT
USING (true);

CREATE POLICY "Proprietarios gerenciam ligacoes de opcoes"
ON menu_item_option_groups FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = auth.uid()
      AND owner.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_items item
    JOIN business_owners owner ON owner.business_id = item.business_id
    WHERE item.id = menu_item_option_groups.item_id
      AND owner.user_id = auth.uid()
      AND owner.is_active = true
  )
);

CREATE POLICY "Qualquer um pode ver opcoes disponiveis"
ON menu_options FOR SELECT
USING (is_available = true);

CREATE POLICY "Proprietarios gerenciam opcoes"
ON menu_options FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = auth.uid()
      AND owner.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM menu_option_groups grp
    JOIN business_owners owner ON owner.business_id = grp.business_id
    WHERE grp.id = menu_options.option_group_id
      AND owner.user_id = auth.uid()
      AND owner.is_active = true
  )
);

CREATE POLICY "Qualquer um pode criar pedidos"
ON orders FOR INSERT
WITH CHECK (
  access_token = current_setting('app.order_token', true)
  AND
  EXISTS (
    SELECT 1 FROM comercios
    WHERE comercios.id = orders.business_id
      AND comercios.ativo = true
      AND comercios.has_menu = true
  )
);

CREATE POLICY "Proprietarios podem ver pedidos"
ON orders FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Cliente pode acompanhar pedido por token"
ON orders FOR SELECT
USING (access_token = current_setting('app.order_token', true));

CREATE POLICY "Proprietarios podem atualizar pedidos"
ON orders FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = orders.business_id
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Qualquer um pode criar itens do pedido"
ON order_items FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM orders
    WHERE orders.id = order_items.order_id
      AND orders.access_token = current_setting('app.order_token', true)
  )
);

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
    id,
    business_id,
    access_token,
    order_code,
    customer_name,
    customer_phone,
    fulfillment_type,
    delivery_address,
    delivery_neighborhood,
    delivery_reference,
    payment_method,
    change_for,
    notes,
    status,
    subtotal,
    delivery_fee,
    discount,
    total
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
      id,
      order_id,
      menu_item_id,
      item_name,
      item_description,
      quantity,
      unit_price,
      options_total,
      total,
      notes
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
        order_item_id,
        option_group_name,
        option_name,
        price_delta
      )
      VALUES (
        item_id_value,
        option_payload->>'option_group_name',
        option_payload->>'option_name',
        COALESCE((option_payload->>'price_delta')::numeric, 0)
      );
    END LOOP;
  END LOOP;

  RETURN json_build_object(
    'order_id', order_id_value,
    'access_token', access_token_value
  );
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

COMMENT ON TABLE business_order_settings IS 'Configuracoes de entrega, retirada e pagamento do cardapio';
COMMENT ON TABLE orders IS 'Pedidos leves feitos pelo cardapio AcheiAqui';
COMMENT ON FUNCTION submit_menu_order IS 'Cria pedido publico usando RLS e token temporario de sessao';
COMMENT ON FUNCTION get_order_tracking IS 'Consulta acompanhamento de pedido usando RLS e token temporario de sessao';
