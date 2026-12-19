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

GRANT EXECUTE ON FUNCTION get_order_tracking(uuid, text) TO anon, authenticated;
