-- Harden RPC inputs and make exposed function grants explicit.
-- Client-side Zod validation is only UX. Attackers can call /rest/v1/rpc/*
-- directly, so every exposed RPC must validate auth, shape, size, and grants.

CREATE OR REPLACE FUNCTION public.get_user_businesses(user_id_param uuid DEFAULT NULL::uuid)
RETURNS TABLE(
  business_id uuid,
  business_name text,
  pending_reviews_count bigint,
  total_reviews_count bigint,
  average_rating numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    c.id AS business_id,
    c.nome AS business_name,
    COUNT(r.id) FILTER (WHERE r.reply_text IS NULL) AS pending_reviews_count,
    COUNT(r.id) AS total_reviews_count,
    COALESCE(AVG(r.rating), 0) AS average_rating
  FROM public.business_owners bo
  JOIN public.comercios c ON c.id = bo.business_id
  LEFT JOIN public.reviews r ON r.comercio_id = c.id
  WHERE auth.uid() IS NOT NULL
    AND (
      user_id_param IS NULL
      OR user_id_param = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.admins adm
        WHERE adm.user_id = auth.uid()
          AND adm.ativo = true
      )
    )
    AND bo.user_id = COALESCE(user_id_param, auth.uid())
    AND bo.is_active = true
    AND c.ativo = true
  GROUP BY c.id, c.nome
  ORDER BY c.nome;
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_businesses(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_businesses(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_user_businesses(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.relatorio_modal_metricas(modal_id_param uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  resultado json;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required';
  END IF;

  IF modal_id_param IS NULL THEN
    RAISE EXCEPTION 'modal id is required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE user_id = auth.uid()
      AND ativo = true
  ) THEN
    RAISE EXCEPTION 'admin access required';
  END IF;

  SELECT json_build_object(
    'total_visualizacoes', (
      SELECT COUNT(*)
      FROM public.modal_metricas
      WHERE modal_id = modal_id_param
        AND tipo_evento = 'visualizacao'
    ),
    'total_cliques', (
      SELECT COUNT(*)
      FROM public.modal_metricas
      WHERE modal_id = modal_id_param
        AND tipo_evento = 'clique'
    ),
    'total_fechamentos', (
      SELECT COUNT(*)
      FROM public.modal_metricas
      WHERE modal_id = modal_id_param
        AND tipo_evento = 'fechamento'
    ),
    'taxa_clique', (
      CASE
        WHEN (
          SELECT COUNT(*)
          FROM public.modal_metricas
          WHERE modal_id = modal_id_param
            AND tipo_evento = 'visualizacao'
        ) > 0
        THEN ROUND(
          (
            SELECT COUNT(*)
            FROM public.modal_metricas
            WHERE modal_id = modal_id_param
              AND tipo_evento = 'clique'
          )::numeric /
          (
            SELECT COUNT(*)
            FROM public.modal_metricas
            WHERE modal_id = modal_id_param
              AND tipo_evento = 'visualizacao'
          )::numeric * 100,
          2
        )
        ELSE 0
      END
    ),
    'usuarios_unicos', (
      SELECT COUNT(DISTINCT usuario_id)
      FROM public.modal_metricas
      WHERE modal_id = modal_id_param
        AND usuario_id IS NOT NULL
    ),
    'dispositivos_mais_usados', (
      SELECT COALESCE(json_agg(json_build_object('dispositivo', dispositivo, 'count', count)), '[]'::json)
      FROM (
        SELECT
          CASE
            WHEN user_agent ILIKE '%mobile%' THEN 'Mobile'
            WHEN user_agent ILIKE '%tablet%' THEN 'Tablet'
            ELSE 'Desktop'
          END AS dispositivo,
          COUNT(*) AS count
        FROM public.modal_metricas
        WHERE modal_id = modal_id_param
        GROUP BY dispositivo
        ORDER BY count DESC
        LIMIT 3
      ) sub
    ),
    'horarios_pico', (
      SELECT COALESCE(json_agg(json_build_object('hora', hora, 'count', count)), '[]'::json)
      FROM (
        SELECT
          EXTRACT(HOUR FROM "timestamp") AS hora,
          COUNT(*) AS count
        FROM public.modal_metricas
        WHERE modal_id = modal_id_param
          AND tipo_evento = 'clique'
        GROUP BY hora
        ORDER BY count DESC
        LIMIT 5
      ) sub
    )
  )
  INTO resultado;

  RETURN resultado;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_business_today_summary(
  business_id_param uuid,
  timezone_param text DEFAULT 'America/Bahia'
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  day_start_local timestamp;
  day_end_local timestamp;
  day_start_utc timestamptz;
  day_end_utc timestamptz;
  result json;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required';
  END IF;

  IF business_id_param IS NULL THEN
    RAISE EXCEPTION 'business id is required';
  END IF;

  IF timezone_param IS NULL
    OR length(timezone_param) > 64
    OR NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_timezone_names
      WHERE name = timezone_param
    ) THEN
    RAISE EXCEPTION 'invalid timezone';
  END IF;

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

  day_start_local := date_trunc('day', timezone(timezone_param, now()));
  day_end_local := day_start_local + interval '1 day';
  day_start_utc := day_start_local AT TIME ZONE timezone_param;
  day_end_utc := day_end_local AT TIME ZONE timezone_param;

  WITH today_orders AS (
    SELECT *
    FROM orders
    WHERE business_id = business_id_param
      AND created_at >= day_start_utc
      AND created_at < day_end_utc
  )
  SELECT json_build_object(
    'total_orders', COALESCE(count(*), 0),
    'gross_sales', COALESCE(sum(total) FILTER (WHERE status <> 'canceled'), 0),
    'active_orders', COALESCE(count(*) FILTER (
      WHERE status NOT IN ('delivered', 'canceled')
    ), 0),
    'completed_orders', COALESCE(count(*) FILTER (
      WHERE status = 'delivered'
    ), 0),
    'canceled_orders', COALESCE(count(*) FILTER (
      WHERE status = 'canceled'
    ), 0),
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
        FROM today_orders
        ORDER BY created_at DESC
        LIMIT 5
      ) recent
    ), '[]'::json)
  )
  INTO result
  FROM today_orders;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_business_today_summary(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_business_today_summary(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_business_today_summary(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_order_tracking(order_id_param uuid, access_token_param text)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  IF order_id_param IS NULL
    OR access_token_param IS NULL
    OR access_token_param !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;

  PERFORM set_config('app.order_token', access_token_param, true);

  SELECT json_build_object(
    'order', json_build_object(
      'id', ord.id,
      'business_id', ord.business_id,
      'customer_id', ord.customer_id,
      'business_slug', c.slug,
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

REVOKE EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.attach_payment_receipt(
  order_id_param uuid,
  access_token_param text,
  receipt_url_param text
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  receipt_record public.order_payment_receipts%ROWTYPE;
  result json;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated customer is required';
  END IF;

  IF order_id_param IS NULL THEN
    RAISE EXCEPTION 'order id is required';
  END IF;

  IF access_token_param IS NULL
    OR access_token_param !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'invalid access_token';
  END IF;

  IF receipt_url_param IS NULL
    OR length(receipt_url_param) > 512
    OR receipt_url_param !~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/payment-receipts/[^?#]+$' THEN
    RAISE EXCEPTION 'invalid receipt_url';
  END IF;

  INSERT INTO public.order_payment_receipts (
    order_id,
    customer_id,
    receipt_url
  )
  SELECT
    ord.id,
    (SELECT auth.uid()),
    receipt_url_param
  FROM public.orders ord
  WHERE ord.id = order_id_param
    AND ord.access_token = access_token_param
    AND ord.customer_id = (SELECT auth.uid())
    AND ord.payment_method = 'pix'
    AND ord.payment_status IN ('pending', 'rejected')
    AND ord.status <> 'canceled'
  RETURNING *
  INTO receipt_record;

  IF receipt_record.id IS NULL THEN
    RAISE EXCEPTION 'order is not available for receipt attachment';
  END IF;

  SELECT json_build_object(
    'order_id', ord.id,
    'payment_status', ord.payment_status,
    'payment_receipt_url', ord.payment_receipt_url,
    'payment_receipt_uploaded_at', ord.payment_receipt_uploaded_at
  )
  INTO result
  FROM public.orders ord
  WHERE ord.id = order_id_param;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.attach_payment_receipt(uuid, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.attach_payment_receipt(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.attach_payment_receipt(uuid, text, text) TO authenticated;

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

    delivery_fee_value := settings_record.delivery_fee;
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

REVOKE EXECUTE ON FUNCTION public.submit_menu_order(jsonb, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_menu_order(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_menu_order(jsonb, jsonb) TO authenticated;

-- Internal SECURITY DEFINER helpers must remain trigger-only/internal.
DO $$
BEGIN
  IF to_regprocedure('public.clear_user_context()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.clear_user_context() FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.set_user_context(text, boolean)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.set_user_context(text, boolean) FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.set_current_user_id(text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.set_current_user_id(text) FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.handle_business_reply()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.handle_business_reply() FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.handle_new_user()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.apply_payment_receipt_submission()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.apply_payment_receipt_submission() FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;
