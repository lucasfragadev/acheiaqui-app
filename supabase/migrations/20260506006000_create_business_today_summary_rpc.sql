CREATE OR REPLACE FUNCTION get_business_today_summary(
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

REVOKE EXECUTE ON FUNCTION get_business_today_summary(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION get_business_today_summary(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION get_business_today_summary(uuid, text) TO authenticated;
