ALTER TABLE public.business_order_settings
  ADD COLUMN IF NOT EXISTS delivery_fee_second_range_km numeric(5,2),
  ADD COLUMN IF NOT EXISTS delivery_fee_second_range_fee numeric(10,2),
  ADD COLUMN IF NOT EXISTS delivery_fee_third_range_fee numeric(10,2);

ALTER TABLE public.business_order_settings
  ADD CONSTRAINT business_order_settings_delivery_fee_ranges_valid
  CHECK (
    (
      delivery_fee_second_range_km IS NULL
      AND delivery_fee_second_range_fee IS NULL
      AND delivery_fee_third_range_fee IS NULL
    )
    OR (
      delivery_fee_second_range_km IS NOT NULL
      AND delivery_fee_second_range_fee IS NOT NULL
      AND delivery_fee_third_range_fee IS NOT NULL
      AND delivery_fee_second_range_km > 3
      AND delivery_fee_second_range_fee >= 0
      AND delivery_fee_third_range_fee >= 0
    )
  ) NOT VALID;

CREATE OR REPLACE FUNCTION public.calculate_business_delivery_fee(
  business_id_param uuid,
  delivery_latitude_param numeric,
  delivery_longitude_param numeric
)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH delivery_settings AS (
    SELECT
      COALESCE(bos.delivery_fee, 0)::numeric(10,2) AS base_fee,
      bos.delivery_fee_second_range_km,
      bos.delivery_fee_second_range_fee,
      bos.delivery_fee_third_range_fee,
      c.latitude,
      c.longitude
    FROM public.comercios c
    LEFT JOIN public.business_order_settings bos ON bos.business_id = c.id
    WHERE c.id = business_id_param
  ),
  delivery_distance AS (
    SELECT
      base_fee,
      delivery_fee_second_range_km,
      delivery_fee_second_range_fee,
      delivery_fee_third_range_fee,
      CASE
        WHEN latitude IS NULL
          OR longitude IS NULL
          OR delivery_latitude_param IS NULL
          OR delivery_longitude_param IS NULL
        THEN NULL
        ELSE 6371 * acos(
          least(
            1,
            greatest(
              -1,
              cos(radians(latitude::double precision))
                * cos(radians(delivery_latitude_param::double precision))
                * cos(radians(delivery_longitude_param::double precision) - radians(longitude::double precision))
                + sin(radians(latitude::double precision))
                * sin(radians(delivery_latitude_param::double precision))
            )
          )
        )
      END AS distance_km
    FROM delivery_settings
  )
  SELECT
    CASE
      WHEN distance_km IS NULL
        OR delivery_fee_second_range_km IS NULL
        OR delivery_fee_second_range_fee IS NULL
        OR delivery_fee_third_range_fee IS NULL
      THEN base_fee
      WHEN distance_km <= 3 THEN base_fee
      WHEN distance_km <= delivery_fee_second_range_km THEN delivery_fee_second_range_fee
      ELSE delivery_fee_third_range_fee
    END::numeric(10,2)
  FROM delivery_distance;
$$;

CREATE OR REPLACE FUNCTION public.submit_menu_order(order_payload jsonb, items_payload jsonb)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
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
    COALESCE(bos.accepts_delivery, true) AS accepts_delivery,
    COALESCE(bos.accepts_pickup, true) AS accepts_pickup,
    COALESCE(bos.delivery_fee, 0)::numeric(10,2) AS delivery_fee,
    bos.delivery_fee_second_range_km,
    bos.delivery_fee_second_range_fee,
    bos.delivery_fee_third_range_fee,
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

  IF NOT FOUND OR settings_record.ativo IS NOT TRUE OR settings_record.has_menu IS NOT TRUE THEN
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

    delivery_fee_value := public.calculate_business_delivery_fee(
      business_id_value,
      NULLIF(order_payload->>'delivery_latitude', '')::numeric,
      NULLIF(order_payload->>'delivery_longitude', '')::numeric
    );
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
    -- SECURITY: discount is always 0 here.
    -- When implementing coupons, validate the coupon server-side in this
    -- function and subtract from total_value before inserting.
    -- NEVER accept discount values from the client payload.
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
    CASE WHEN fulfillment_type_value = 'delivery' THEN NULLIF(order_payload->>'delivery_latitude', '')::numeric ELSE NULL END,
    CASE WHEN fulfillment_type_value = 'delivery' THEN NULLIF(order_payload->>'delivery_longitude', '')::numeric ELSE NULL END,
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
    total_value -- = subtotal_value + delivery_fee_value - 0
  );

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
$$;
