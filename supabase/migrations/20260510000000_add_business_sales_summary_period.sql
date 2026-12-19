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

REVOKE EXECUTE ON FUNCTION public.get_business_sales_summary(uuid, timestamptz, timestamptz, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_business_sales_summary(uuid, timestamptz, timestamptz, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_business_sales_summary(uuid, timestamptz, timestamptz, text) TO authenticated;
