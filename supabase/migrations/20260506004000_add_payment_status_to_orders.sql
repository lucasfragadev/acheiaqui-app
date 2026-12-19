ALTER TABLE orders
ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'not_required',
ADD COLUMN IF NOT EXISTS payment_receipt_uploaded_at timestamptz,
ADD COLUMN IF NOT EXISTS payment_confirmed_at timestamptz,
ADD COLUMN IF NOT EXISTS payment_rejected_at timestamptz,
ADD COLUMN IF NOT EXISTS payment_rejection_reason text,
ADD COLUMN IF NOT EXISTS payment_reviewed_by uuid REFERENCES usuarios(id) ON DELETE SET NULL;

ALTER TABLE orders
DROP CONSTRAINT IF EXISTS orders_payment_status_check;

ALTER TABLE orders
ADD CONSTRAINT orders_payment_status_check
CHECK (
  payment_status IN (
    'not_required',
    'pending',
    'receipt_sent',
    'confirmed',
    'rejected'
  )
);

UPDATE orders
SET
  payment_status = CASE
    WHEN payment_method = 'pix' AND payment_receipt_url IS NOT NULL THEN 'receipt_sent'
    WHEN payment_method = 'pix' THEN 'pending'
    ELSE 'not_required'
  END,
  payment_receipt_uploaded_at = CASE
    WHEN payment_method = 'pix' AND payment_receipt_url IS NOT NULL THEN COALESCE(payment_receipt_uploaded_at, created_at)
    ELSE payment_receipt_uploaded_at
  END
WHERE payment_status = 'not_required'
   OR (
     payment_method = 'pix'
     AND payment_status NOT IN ('confirmed', 'rejected')
   );

CREATE INDEX IF NOT EXISTS idx_orders_business_payment_status
ON orders (business_id, payment_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_customer_created
ON orders (customer_id, created_at DESC);

CREATE OR REPLACE FUNCTION submit_menu_order(order_payload jsonb, items_payload jsonb)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  order_id_value uuid;
  access_token_value text;
  payment_method_value text;
  payment_receipt_url_value text;
  payment_status_value text;
  item_payload jsonb;
  option_payload jsonb;
  item_id_value uuid;
BEGIN
  order_id_value := (order_payload->>'id')::uuid;
  access_token_value := order_payload->>'access_token';
  payment_method_value := order_payload->>'payment_method';
  payment_receipt_url_value := NULLIF(order_payload->>'payment_receipt_url', '');

  IF access_token_value IS NULL OR access_token_value = '' THEN
    RAISE EXCEPTION 'access_token is required';
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated customer is required';
  END IF;

  payment_status_value := CASE
    WHEN payment_method_value = 'pix' AND payment_receipt_url_value IS NOT NULL THEN 'receipt_sent'
    WHEN payment_method_value = 'pix' THEN 'pending'
    ELSE 'not_required'
  END;

  PERFORM set_config('app.order_token', access_token_value, true);

  INSERT INTO orders (
    id,
    business_id,
    customer_id,
    access_token,
    order_code,
    customer_name,
    customer_phone,
    fulfillment_type,
    delivery_address,
    delivery_neighborhood,
    delivery_reference,
    delivery_latitude,
    delivery_longitude,
    payment_method,
    change_for,
    payment_receipt_url,
    payment_status,
    payment_receipt_uploaded_at,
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
    auth.uid(),
    access_token_value,
    order_payload->>'order_code',
    order_payload->>'customer_name',
    order_payload->>'customer_phone',
    order_payload->>'fulfillment_type',
    NULLIF(order_payload->>'delivery_address', ''),
    NULLIF(order_payload->>'delivery_neighborhood', ''),
    NULLIF(order_payload->>'delivery_reference', ''),
    NULLIF(order_payload->>'delivery_latitude', '')::numeric,
    NULLIF(order_payload->>'delivery_longitude', '')::numeric,
    payment_method_value,
    NULLIF(order_payload->>'change_for', '')::numeric,
    payment_receipt_url_value,
    payment_status_value,
    CASE WHEN payment_status_value = 'receipt_sent' THEN now() ELSE NULL END,
    NULLIF(order_payload->>'notes', ''),
    'created',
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
      'business_id', ord.business_id,
      'customer_id', ord.customer_id,
      'business_name', c.nome,
      'business_latitude', c.latitude,
      'business_longitude', c.longitude,
      'order_code', ord.order_code,
      'customer_name', ord.customer_name,
      'customer_phone', ord.customer_phone,
      'fulfillment_type', ord.fulfillment_type,
      'delivery_address', ord.delivery_address,
      'delivery_neighborhood', ord.delivery_neighborhood,
      'delivery_reference', ord.delivery_reference,
      'delivery_latitude', ord.delivery_latitude,
      'delivery_longitude', ord.delivery_longitude,
      'payment_method', ord.payment_method,
      'change_for', ord.change_for,
      'payment_receipt_url', ord.payment_receipt_url,
      'payment_status', ord.payment_status,
      'payment_receipt_uploaded_at', ord.payment_receipt_uploaded_at,
      'payment_confirmed_at', ord.payment_confirmed_at,
      'payment_rejected_at', ord.payment_rejected_at,
      'payment_rejection_reason', ord.payment_rejection_reason,
      'notes', ord.notes,
      'status', ord.status,
      'subtotal', ord.subtotal,
      'delivery_fee', ord.delivery_fee,
      'discount', ord.discount,
      'total', ord.total,
      'created_at', ord.created_at,
      'updated_at', ord.updated_at
    ),
    'items', COALESCE((
      SELECT json_agg(json_build_object(
        'id', oi.id,
        'menu_item_id', oi.menu_item_id,
        'item_name', oi.item_name,
        'item_description', oi.item_description,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'options_total', oi.options_total,
        'total', oi.total,
        'notes', oi.notes,
        'options', COALESCE((
          SELECT json_agg(json_build_object(
            'option_group_name', oio.option_group_name,
            'option_name', oio.option_name,
            'price_delta', oio.price_delta
          ))
          FROM order_item_options oio
          WHERE oio.order_item_id = oi.id
        ), '[]'::json)
      ))
      FROM order_items oi
      WHERE oi.order_id = ord.id
    ), '[]'::json),
    'history', COALESCE((
      SELECT json_agg(json_build_object(
        'status', osh.status,
        'note', osh.note,
        'created_at', osh.created_at
      ) ORDER BY osh.created_at ASC)
      FROM order_status_history osh
      WHERE osh.order_id = ord.id
    ), '[]'::json)
  )
  INTO result
  FROM orders ord
  JOIN comercios c ON c.id = ord.business_id
  WHERE ord.id = order_id_param
    AND ord.access_token = access_token_param;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION submit_menu_order(jsonb, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION submit_menu_order(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION submit_menu_order(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION get_order_tracking(uuid, text) TO anon, authenticated;
