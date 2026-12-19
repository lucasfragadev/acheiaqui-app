-- Lighter functions for the Free plan machine (stress test of 2026-11-09,
-- steps 12 to 17: with login, the server goes down from ~10 customers ordering together).
--
-- 1. get_business_sales_summary: the timezone validation queried
--    pg_timezone_names, which reads the timezone files from disk on every call
--    (254 ms in production, 86% of the function's time). Now the conversion itself
--    of a date rejects an unknown timezone.
--
-- 2. get_order_tracking and submit_menu_order become SECURITY DEFINER.
--    Being SECURITY INVOKER, each read inside them dragged along the chained
--    access rules (items -> order -> merchant -> admin; menu -> store),
--    and Postgres spent more time planning than executing: the tracking
--    went from 35-45 ms on the first call to 1-5 ms; the order spent ~35 ms
--    just planning (measured on a fast machine; on Free it multiplies).
--    Authorization stays inside each function:
--    - get_order_tracking only returns the order whose id AND secret code
--      (access_token) match, which is the same rule that allowed reading.
--    - submit_menu_order requires a logged-in customer, writes customer_id = auth.uid(),
--      checks the store is active, has a menu, the menu is on (menu_enabled, which used to
--      come only from the INSERT rule of orders) and open, items and options available
--      from the store itself and prices from the database. The orders triggers (order
--      limit, history, receipt) keep running: they read the user
--      from the JWT (auth.uid()/auth.role()), not from the database role.

CREATE OR REPLACE FUNCTION public.get_business_sales_summary(
  business_id_param uuid,
  start_at_param timestamptz,
  end_at_param timestamptz,
  timezone_param text DEFAULT 'America/Bahia'
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required';
  END IF;

  IF business_id_param IS NULL THEN
    RAISE EXCEPTION 'business id is required';
  END IF;

  IF start_at_param IS NULL OR end_at_param IS NULL OR start_at_param >= end_at_param THEN
    RAISE EXCEPTION 'invalid summary period';
  END IF;

  IF end_at_param - start_at_param > interval '370 days' THEN
    RAISE EXCEPTION 'summary period is too large';
  END IF;

  IF timezone_param IS NULL OR length(timezone_param) > 64 THEN
    RAISE EXCEPTION 'invalid timezone';
  END IF;

  -- pg_timezone_names reads ~600 timezone files from disk on every query
  -- (254 ms in production); converting a date already rejects an unknown timezone.
  BEGIN
    PERFORM now() AT TIME ZONE timezone_param;
  EXCEPTION WHEN invalid_parameter_value THEN
    RAISE EXCEPTION 'invalid timezone';
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM business_owners
    WHERE business_owners.business_id = business_id_param
      AND business_owners.user_id = auth.uid()
      AND business_owners.is_active = true
  )
  AND NOT EXISTS (
    SELECT 1
    FROM admins
    WHERE admins.user_id = auth.uid()
      AND admins.ativo = true
  ) THEN
    RAISE EXCEPTION 'business access denied';
  END IF;

  WITH period_orders AS (
    SELECT *
    FROM orders
    WHERE business_id = business_id_param
      AND created_at >= start_at_param
      AND created_at < end_at_param
  ),
  paid_orders AS (
    SELECT *
    FROM period_orders
    WHERE status <> 'canceled'
  ),
  daily_series AS (
    SELECT generate_series(
      (start_at_param AT TIME ZONE timezone_param)::date,
      ((end_at_param AT TIME ZONE timezone_param) - interval '1 day')::date,
      interval '1 day'
    )::date AS sales_date
  ),
  daily_totals AS (
    SELECT
      (created_at AT TIME ZONE timezone_param)::date AS sales_date,
      count(*)::integer AS orders,
      COALESCE(sum(total) FILTER (WHERE status <> 'canceled'), 0)::numeric AS total
    FROM period_orders
    GROUP BY (created_at AT TIME ZONE timezone_param)::date
  )
  SELECT json_build_object(
    'total_orders', COALESCE((SELECT count(*) FROM period_orders), 0),
    'gross_sales', COALESCE((SELECT sum(total) FROM paid_orders), 0),
    'active_orders', COALESCE((
      SELECT count(*)
      FROM period_orders
      WHERE status NOT IN ('delivered', 'canceled')
    ), 0),
    'completed_orders', COALESCE((
      SELECT count(*)
      FROM period_orders
      WHERE status = 'delivered'
    ), 0),
    'canceled_orders', COALESCE((
      SELECT count(*)
      FROM period_orders
      WHERE status = 'canceled'
    ), 0),
    'average_ticket', COALESCE((
      SELECT sum(total) / NULLIF(count(*), 0)
      FROM paid_orders
    ), 0),
    'payment_totals', json_build_object(
      'money', COALESCE((
        SELECT sum(total)
        FROM paid_orders
        WHERE payment_method = 'money'
      ), 0),
      'card_on_delivery', COALESCE((
        SELECT sum(total)
        FROM paid_orders
        WHERE payment_method = 'card_on_delivery'
      ), 0),
      'pix', COALESCE((
        SELECT sum(total)
        FROM paid_orders
        WHERE payment_method = 'pix'
      ), 0)
    ),
    'daily_sales', COALESCE((
      SELECT json_agg(json_build_object(
        'date', daily_series.sales_date,
        'label', to_char(daily_series.sales_date, 'DD/MM'),
        'total', COALESCE(daily_totals.total, 0),
        'orders', COALESCE(daily_totals.orders, 0)
      ) ORDER BY daily_series.sales_date)
      FROM daily_series
      LEFT JOIN daily_totals USING (sales_date)
    ), '[]'::json),
    'recent_orders', COALESCE((
      SELECT json_agg(json_build_object(
        'id', recent.id,
        'order_code', recent.order_code,
        'customer_name', recent.customer_name,
        'total', recent.total,
        'payment_method', recent.payment_method,
        'status', recent.status,
        'created_at', recent.created_at,
        'created_time', to_char(recent.created_at AT TIME ZONE timezone_param, 'HH24:MI')
      ) ORDER BY recent.created_at DESC)
      FROM (
        SELECT *
        FROM period_orders
        ORDER BY created_at DESC
        LIMIT 5
      ) recent
    ), '[]'::json),
    'period_orders', COALESCE((
      SELECT json_agg(json_build_object(
        'id', period_order.id,
        'order_code', period_order.order_code,
        'customer_name', period_order.customer_name,
        'total', period_order.total,
        'payment_method', period_order.payment_method,
        'status', period_order.status,
        'created_at', period_order.created_at,
        'created_time', to_char(period_order.created_at AT TIME ZONE timezone_param, 'HH24:MI')
      ) ORDER BY period_order.created_at DESC)
      FROM (
        SELECT *
        FROM period_orders
        ORDER BY created_at DESC
        LIMIT 100
      ) period_order
    ), '[]'::json)
  )
  INTO result;

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_menu_order(order_payload jsonb, items_payload jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  order_id_value uuid := NULLIF(order_payload->>'id', '')::uuid;
  business_id_value uuid := NULLIF(order_payload->>'business_id', '')::uuid;
  access_token_value text := gen_random_uuid()::text;
  order_code_value text;
  fulfillment_type_value text := NULLIF(order_payload->>'fulfillment_type', '');
  payment_method_value text := NULLIF(order_payload->>'payment_method', '');
  payment_receipt_url_value text := NULLIF(order_payload->>'payment_receipt_url', '');
  payment_status_value text;
  change_for_value numeric(10,2);
  delivery_fee_value numeric(10,2) := 0;
  delivery_latitude_value double precision;
  delivery_longitude_value double precision;
  delivery_distance_km double precision;
  delivery_range integer;
  subtotal_value numeric(10,2) := 0;
  total_value numeric(10,2) := 0;
  item_payload jsonb;
  option_payload jsonb;
  item_id_value uuid;
  order_item_id_value uuid;
  quantity_value integer;
  selected_option_ids uuid[];
  selected_option_count integer;
  distinct_option_count integer;
  valid_option_count integer;
  selected_group_count integer;
  options_total_value numeric(10,2);
  item_total_value numeric(10,2);
  validated_options jsonb;
  validated_items jsonb := '[]'::jsonb;
  settings_record record;
  menu_item_record record;
  group_record record;
  existing_order record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated customer is required';
  END IF;

  IF jsonb_typeof(order_payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'order payload must be an object';
  END IF;

  IF order_id_value IS NULL THEN
    RAISE EXCEPTION 'order id is required';
  END IF;

  -- Resend of the same order (the response of the 1st attempt got lost on the way):
  -- returns the already stored order instead of creating another. Only valid for the customer themselves.
  SELECT id, access_token, order_code, subtotal, delivery_fee, total
  INTO existing_order
  FROM orders
  WHERE id = order_id_value
    AND customer_id = auth.uid();

  IF FOUND THEN
    RETURN json_build_object(
      'order_id', existing_order.id,
      'access_token', existing_order.access_token,
      'order_code', existing_order.order_code,
      'subtotal', existing_order.subtotal,
      'delivery_fee', existing_order.delivery_fee,
      'total', existing_order.total
    );
  END IF;

  IF business_id_value IS NULL THEN
    RAISE EXCEPTION 'business id is required';
  END IF;

  IF jsonb_typeof(items_payload) IS DISTINCT FROM 'array'
    OR jsonb_array_length(items_payload) = 0 THEN
    RAISE EXCEPTION 'items are required';
  END IF;

  IF jsonb_array_length(items_payload) > 50 THEN
    RAISE EXCEPTION 'too many order items';
  END IF;

  IF length(COALESCE(btrim(order_payload->>'customer_name'), '')) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'invalid customer name';
  END IF;

  IF COALESCE(btrim(order_payload->>'customer_phone'), '') !~ '^\+?[0-9(). -]{10,20}$' THEN
    RAISE EXCEPTION 'invalid customer phone';
  END IF;

  IF length(COALESCE(order_payload->>'delivery_address', '')) > 200
    OR length(COALESCE(order_payload->>'delivery_neighborhood', '')) > 100
    OR length(COALESCE(order_payload->>'delivery_reference', '')) > 200
    OR length(COALESCE(order_payload->>'notes', '')) > 500
    OR length(COALESCE(payment_receipt_url_value, '')) > 512 THEN
    RAISE EXCEPTION 'order payload exceeds allowed size';
  END IF;

  SELECT
    c.id,
    c.ativo,
    c.has_menu,
    c.menu_enabled,
    c.latitude,
    c.longitude,
    c.cidade_id,
    COALESCE(bos.accepts_delivery, true) AS accepts_delivery,
    COALESCE(bos.accepts_pickup, true) AS accepts_pickup,
    COALESCE(bos.delivery_fee, 0)::numeric(10,2) AS delivery_fee,
    bos.delivery_fee_second_range_km,
    bos.delivery_fee_second_range_fee,
    bos.delivery_fee_third_range_fee,
    bos.delivery_max_distance_km,
    COALESCE(bos.minimum_order, 0)::numeric(10,2) AS minimum_order,
    COALESCE(
      bos.payment_methods,
      ARRAY['money', 'card_on_delivery', 'pix']::text[]
    ) AS payment_methods,
    COALESCE(bos.is_open_for_orders, true) AS is_open_for_orders
  INTO settings_record
  FROM comercios c
  LEFT JOIN business_order_settings bos ON bos.business_id = c.id
  WHERE c.id = business_id_value;

  IF NOT FOUND
    OR settings_record.ativo IS NOT TRUE
    OR settings_record.has_menu IS NOT TRUE
    OR settings_record.menu_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'business is not available for orders';
  END IF;

  IF settings_record.is_open_for_orders IS NOT TRUE THEN
    RAISE EXCEPTION 'business is closed for orders';
  END IF;

  IF fulfillment_type_value = 'delivery' THEN
    IF settings_record.accepts_delivery IS NOT TRUE THEN
      RAISE EXCEPTION 'delivery is not accepted';
    END IF;

    IF NULLIF(order_payload->>'delivery_address', '') IS NULL THEN
      RAISE EXCEPTION 'delivery address is required';
    END IF;

    IF NULLIF(order_payload->>'delivery_fee', '') IS NULL THEN
      RAISE EXCEPTION 'delivery fee is required';
    END IF;

    IF (order_payload->>'delivery_fee') !~ '^[0-9]{1,8}([.][0-9]{1,2})?$' THEN
      RAISE EXCEPTION 'invalid delivery fee';
    END IF;

    delivery_fee_value := (order_payload->>'delivery_fee')::numeric(10,2);

    IF delivery_fee_value < 0 OR delivery_fee_value > 9999 THEN
      RAISE EXCEPTION 'invalid delivery fee';
    END IF;

    -- The fee and delivery area checked here (item 3 of the audit).
    -- The site calculates the fee by road distance (Google), which the database
    -- cannot calculate; but the road is never shorter than the straight line.
    -- So the fee tier is the straight-line one or a farther one.
    IF jsonb_typeof(order_payload->'delivery_latitude') IS DISTINCT FROM 'number'
      OR jsonb_typeof(order_payload->'delivery_longitude') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'delivery location is required';
    END IF;

    delivery_latitude_value := (order_payload->>'delivery_latitude')::double precision;
    delivery_longitude_value := (order_payload->>'delivery_longitude')::double precision;

    IF settings_record.latitude IS NULL OR settings_record.longitude IS NULL THEN
      RAISE EXCEPTION 'business is not available for orders';
    END IF;

    IF NOT public.ponto_na_area_da_cidade(
      settings_record.cidade_id,
      delivery_latitude_value,
      delivery_longitude_value
    ) THEN
      RAISE EXCEPTION 'delivery address is outside delivery area';
    END IF;

    -- 300 m of slack: Google snaps points to the nearest street
    delivery_distance_km := greatest(
      0,
      public.distancia_em_linha_reta_km(
        settings_record.latitude::double precision,
        settings_record.longitude::double precision,
        delivery_latitude_value,
        delivery_longitude_value
      ) - 0.3
    );

    IF settings_record.delivery_max_distance_km IS NOT NULL
      AND delivery_distance_km > settings_record.delivery_max_distance_km THEN
      RAISE EXCEPTION 'delivery address is outside delivery area';
    END IF;

    IF settings_record.delivery_fee_second_range_km IS NULL
      OR settings_record.delivery_fee_second_range_fee IS NULL
      OR settings_record.delivery_fee_third_range_fee IS NULL THEN
      -- Without tiers, the fee is always the fixed one
      IF delivery_fee_value <> settings_record.delivery_fee THEN
        RAISE EXCEPTION 'invalid delivery fee';
      END IF;
    ELSE
      -- The same tiers as src/lib/deliveryFee.ts: up to 3 km, up to the 2nd, beyond
      delivery_range := CASE
        WHEN delivery_distance_km <= 3 THEN 1
        WHEN delivery_distance_km <= settings_record.delivery_fee_second_range_km THEN 2
        ELSE 3
      END;

      IF NOT (
        (delivery_range <= 1 AND delivery_fee_value = settings_record.delivery_fee)
        OR (delivery_range <= 2 AND delivery_fee_value = settings_record.delivery_fee_second_range_fee)
        OR delivery_fee_value = settings_record.delivery_fee_third_range_fee
      ) THEN
        RAISE EXCEPTION 'invalid delivery fee';
      END IF;
    END IF;
  ELSIF fulfillment_type_value = 'pickup' THEN
    IF settings_record.accepts_pickup IS NOT TRUE THEN
      RAISE EXCEPTION 'pickup is not accepted';
    END IF;

    delivery_fee_value := 0;
  ELSE
    RAISE EXCEPTION 'invalid fulfillment type';
  END IF;

  IF payment_method_value IS NULL OR NOT (payment_method_value = ANY(settings_record.payment_methods)) THEN
    RAISE EXCEPTION 'payment method is not accepted';
  END IF;

  IF payment_method_value = 'money' THEN
    IF NULLIF(order_payload->>'change_for', '') IS NOT NULL
      AND (order_payload->>'change_for') !~ '^[0-9]{1,8}([.,][0-9]{1,2})?$' THEN
      RAISE EXCEPTION 'invalid change amount';
    END IF;

    change_for_value := replace(NULLIF(order_payload->>'change_for', ''), ',', '.')::numeric;
  ELSE
    change_for_value := NULL;
  END IF;

  IF payment_method_value <> 'pix' THEN
    payment_receipt_url_value := NULL;
  END IF;

  payment_status_value := CASE
    WHEN payment_method_value = 'pix' AND payment_receipt_url_value IS NOT NULL THEN 'receipt_sent'
    WHEN payment_method_value = 'pix' THEN 'pending'
    ELSE 'not_required'
  END;

  FOR item_payload IN SELECT value FROM jsonb_array_elements(items_payload) AS item_row(value)
  LOOP
    IF jsonb_typeof(item_payload) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'order item must be an object';
    END IF;

    IF length(COALESCE(item_payload->>'notes', '')) > 300 THEN
      RAISE EXCEPTION 'item note exceeds allowed size';
    END IF;

    item_id_value := NULLIF(item_payload->>'menu_item_id', '')::uuid;
    quantity_value := COALESCE(NULLIF(item_payload->>'quantity', '')::integer, 1);

    IF item_id_value IS NULL THEN
      RAISE EXCEPTION 'menu item id is required';
    END IF;

    IF quantity_value < 1 OR quantity_value > 99 THEN
      RAISE EXCEPTION 'invalid item quantity';
    END IF;

    IF item_payload ? 'options' AND jsonb_typeof(item_payload->'options') <> 'array' THEN
      RAISE EXCEPTION 'item options must be an array';
    END IF;

    IF jsonb_array_length(COALESCE(item_payload->'options', '[]'::jsonb)) > 30 THEN
      RAISE EXCEPTION 'too many selected options';
    END IF;

    SELECT id, name, description, price
    INTO menu_item_record
    FROM menu_items
    WHERE id = item_id_value
      AND business_id = business_id_value
      AND is_available = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'menu item is not available';
    END IF;

    SELECT
      COALESCE(array_agg((option_data->>'option_id')::uuid), ARRAY[]::uuid[]),
      count(*)::integer,
      count(DISTINCT option_data->>'option_id')::integer
    INTO selected_option_ids, selected_option_count, distinct_option_count
    FROM jsonb_array_elements(COALESCE(item_payload->'options', '[]'::jsonb)) AS option_row(option_data)
    WHERE NULLIF(option_data->>'option_id', '') IS NOT NULL;

    IF jsonb_array_length(COALESCE(item_payload->'options', '[]'::jsonb)) <> selected_option_count THEN
      RAISE EXCEPTION 'option_id is required for every selected option';
    END IF;

    IF selected_option_count <> distinct_option_count THEN
      RAISE EXCEPTION 'duplicate selected option';
    END IF;

    options_total_value := 0;
    validated_options := '[]'::jsonb;

    IF selected_option_count > 0 THEN
      SELECT
        count(*)::integer,
        COALESCE(sum(opt.price_delta), 0)::numeric(10,2),
        COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'option_group_name', grp.name,
              'option_name', opt.name,
              'price_delta', opt.price_delta
            )
            ORDER BY grp.display_order, opt.display_order, opt.name
          ),
          '[]'::jsonb
        )
      INTO valid_option_count, options_total_value, validated_options
      FROM menu_options opt
      JOIN menu_option_groups grp ON grp.id = opt.option_group_id
      JOIN menu_item_option_groups link
        ON link.option_group_id = grp.id
       AND link.item_id = item_id_value
      WHERE opt.id = ANY(selected_option_ids)
        AND opt.is_available = true
        AND grp.is_active = true
        AND grp.business_id = business_id_value;

      IF valid_option_count <> selected_option_count THEN
        RAISE EXCEPTION 'selected option is not available for this item';
      END IF;
    END IF;

    FOR group_record IN
      SELECT grp.id, grp.name, grp.min_select, grp.max_select, grp.is_required
      FROM menu_option_groups grp
      JOIN menu_item_option_groups link
        ON link.option_group_id = grp.id
       AND link.item_id = item_id_value
      WHERE grp.business_id = business_id_value
        AND grp.is_active = true
    LOOP
      SELECT count(*)::integer
      INTO selected_group_count
      FROM menu_options opt
      WHERE opt.option_group_id = group_record.id
        AND opt.id = ANY(selected_option_ids);

      IF selected_group_count < COALESCE(group_record.min_select, 0) THEN
        RAISE EXCEPTION 'minimum options not selected for group %', group_record.name;
      END IF;

      IF selected_group_count > COALESCE(group_record.max_select, 0) THEN
        RAISE EXCEPTION 'too many options selected for group %', group_record.name;
      END IF;
    END LOOP;

    item_total_value := (
      (COALESCE(menu_item_record.price, 0)::numeric(10,2) + options_total_value)
      * quantity_value
    )::numeric(10,2);
    subtotal_value := (subtotal_value + item_total_value)::numeric(10,2);
    order_item_id_value := gen_random_uuid();

    validated_items := validated_items || jsonb_build_array(jsonb_build_object(
      'id', order_item_id_value,
      'menu_item_id', menu_item_record.id,
      'item_name', menu_item_record.name,
      'item_description', menu_item_record.description,
      'quantity', quantity_value,
      'unit_price', COALESCE(menu_item_record.price, 0),
      'options_total', options_total_value,
      'total', item_total_value,
      'notes', NULLIF(item_payload->>'notes', ''),
      'options', validated_options
    ));
  END LOOP;

  IF subtotal_value < settings_record.minimum_order THEN
    RAISE EXCEPTION 'order subtotal is below the minimum order';
  END IF;

  total_value := (subtotal_value + delivery_fee_value)::numeric(10,2);
  order_code_value := upper(substring(order_id_value::text, 1, 8));

  IF change_for_value IS NOT NULL AND change_for_value < total_value THEN
    RAISE EXCEPTION 'change amount must be greater than or equal to order total';
  END IF;

  PERFORM set_config('app.order_token', access_token_value, true);

  BEGIN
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
    business_id_value,
    auth.uid(),
    access_token_value,
    order_code_value,
    btrim(order_payload->>'customer_name'),
    btrim(order_payload->>'customer_phone'),
    fulfillment_type_value,
    CASE WHEN fulfillment_type_value = 'delivery' THEN NULLIF(order_payload->>'delivery_address', '') ELSE NULL END,
    CASE WHEN fulfillment_type_value = 'delivery' THEN NULLIF(order_payload->>'delivery_neighborhood', '') ELSE NULL END,
    CASE WHEN fulfillment_type_value = 'delivery' THEN NULLIF(order_payload->>'delivery_reference', '') ELSE NULL END,
    CASE WHEN fulfillment_type_value = 'delivery' THEN delivery_latitude_value::numeric ELSE NULL END,
    CASE WHEN fulfillment_type_value = 'delivery' THEN delivery_longitude_value::numeric ELSE NULL END,
    payment_method_value,
    change_for_value,
    payment_receipt_url_value,
    payment_status_value,
    CASE WHEN payment_status_value = 'receipt_sent' THEN now() ELSE NULL END,
    NULLIF(order_payload->>'notes', ''),
    'created',
    subtotal_value,
    delivery_fee_value,
    0,
    total_value
  );
  EXCEPTION WHEN unique_violation THEN
    -- Both attempts arrived together and the other one saved first: returns theirs
    SELECT id, access_token, order_code, subtotal, delivery_fee, total
    INTO existing_order
    FROM orders
    WHERE id = order_id_value
      AND customer_id = auth.uid();

    IF FOUND THEN
      RETURN json_build_object(
        'order_id', existing_order.id,
        'access_token', existing_order.access_token,
        'order_code', existing_order.order_code,
        'subtotal', existing_order.subtotal,
        'delivery_fee', existing_order.delivery_fee,
        'total', existing_order.total
      );
    END IF;

    RAISE;
  END;

  FOR item_payload IN SELECT value FROM jsonb_array_elements(validated_items) AS item_row(value)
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
      (item_payload->>'menu_item_id')::uuid,
      item_payload->>'item_name',
      NULLIF(item_payload->>'item_description', ''),
      (item_payload->>'quantity')::integer,
      (item_payload->>'unit_price')::numeric,
      (item_payload->>'options_total')::numeric,
      (item_payload->>'total')::numeric,
      NULLIF(item_payload->>'notes', '')
    );

    FOR option_payload IN SELECT value FROM jsonb_array_elements(item_payload->'options') AS option_row(value)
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
        (option_payload->>'price_delta')::numeric
      );
    END LOOP;
  END LOOP;

  RETURN json_build_object(
    'order_id', order_id_value,
    'access_token', access_token_value,
    'order_code', order_code_value,
    'subtotal', subtotal_value,
    'delivery_fee', delivery_fee_value,
    'total', total_value
  );
END;
$function$;

ALTER FUNCTION public.get_order_tracking(uuid, text) SECURITY DEFINER;
ALTER FUNCTION public.get_order_tracking(uuid, text) SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.get_business_sales_summary(uuid, timestamptz, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_business_sales_summary(uuid, timestamptz, timestamptz, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_menu_order(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_menu_order(jsonb, jsonb) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) TO anon, authenticated;
