ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cancellation_reason text;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_cancellation_reason_size,
  ADD CONSTRAINT orders_cancellation_reason_size
  CHECK (cancellation_reason IS NULL OR char_length(cancellation_reason) <= 300);

CREATE OR REPLACE FUNCTION public.create_order_status_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.order_status_history(order_id, status, changed_by, note)
    VALUES (
      NEW.id,
      NEW.status,
      auth.uid(),
      CASE WHEN NEW.status = 'canceled' THEN NEW.cancellation_reason ELSE NULL END
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_orders_owner_update_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_is_owner boolean := false;
  status_changed boolean := false;
  payment_changed boolean := false;
  cancellation_changed boolean := false;
  expected_status text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF current_setting('app.order_receipt_submission', true) = 'true' THEN
    IF (
      to_jsonb(NEW)
      - 'payment_receipt_url'
      - 'payment_status'
      - 'payment_receipt_uploaded_at'
      - 'payment_rejected_at'
      - 'payment_rejection_reason'
      - 'payment_reviewed_by'
      - 'updated_at'
    ) IS DISTINCT FROM (
      to_jsonb(OLD)
      - 'payment_receipt_url'
      - 'payment_status'
      - 'payment_receipt_uploaded_at'
      - 'payment_rejected_at'
      - 'payment_rejection_reason'
      - 'payment_reviewed_by'
      - 'updated_at'
    ) THEN
      RAISE EXCEPTION 'receipt submission cannot update protected order fields'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.payment_method <> 'pix'
      OR COALESCE(OLD.payment_status, 'pending') NOT IN ('pending', 'rejected')
      OR OLD.status = 'canceled'
      OR NEW.payment_status <> 'receipt_sent'
      OR NEW.payment_receipt_url IS NULL
      OR NEW.payment_receipt_uploaded_at IS NULL
      OR NEW.payment_reviewed_by IS NOT NULL
      OR NEW.payment_rejected_at IS NOT NULL
      OR NEW.payment_rejection_reason IS NOT NULL THEN
      RAISE EXCEPTION 'invalid receipt submission order update'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id = OLD.business_id
      AND business_owners.user_id = actor_id
      AND business_owners.is_active = true
  )
  INTO actor_is_owner;

  IF NOT actor_is_owner THEN
    RAISE EXCEPTION 'only active business owners can update orders'
      USING ERRCODE = '42501';
  END IF;

  IF (
    to_jsonb(NEW)
    - 'status'
    - 'payment_status'
    - 'payment_reviewed_by'
    - 'payment_confirmed_at'
    - 'payment_rejected_at'
    - 'payment_rejection_reason'
    - 'cancellation_reason'
    - 'updated_at'
  ) IS DISTINCT FROM (
    to_jsonb(OLD)
    - 'status'
    - 'payment_status'
    - 'payment_reviewed_by'
    - 'payment_confirmed_at'
    - 'payment_rejected_at'
    - 'payment_rejection_reason'
    - 'cancellation_reason'
    - 'updated_at'
  ) THEN
    RAISE EXCEPTION 'business owners cannot update protected order fields'
      USING ERRCODE = '42501';
  END IF;

  status_changed := NEW.status IS DISTINCT FROM OLD.status;
  cancellation_changed := NEW.cancellation_reason IS DISTINCT FROM OLD.cancellation_reason;
  payment_changed :=
    NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.payment_reviewed_by IS DISTINCT FROM OLD.payment_reviewed_by
    OR NEW.payment_confirmed_at IS DISTINCT FROM OLD.payment_confirmed_at
    OR NEW.payment_rejected_at IS DISTINCT FROM OLD.payment_rejected_at
    OR NEW.payment_rejection_reason IS DISTINCT FROM OLD.payment_rejection_reason;

  IF NOT status_changed AND NOT payment_changed AND NOT cancellation_changed THEN
    RETURN NEW;
  END IF;

  IF cancellation_changed AND NOT (status_changed AND NEW.status = 'canceled') THEN
    RAISE EXCEPTION 'cancellation reason can only be set when canceling an order'
      USING ERRCODE = '42501';
  END IF;

  IF payment_changed THEN
    IF OLD.payment_method <> 'pix' THEN
      RAISE EXCEPTION 'only Pix orders can have payment status reviewed'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.payment_receipt_url IS NULL THEN
      RAISE EXCEPTION 'Pix payment review requires an attached receipt'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.status IN ('delivered', 'canceled') THEN
      RAISE EXCEPTION 'payment cannot be reviewed after order is finalized'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.payment_status = 'confirmed' THEN
      IF COALESCE(OLD.payment_status, 'pending') NOT IN ('pending', 'receipt_sent', 'rejected') THEN
        RAISE EXCEPTION 'invalid Pix payment confirmation transition'
          USING ERRCODE = '42501';
      END IF;

      expected_status := CASE
        WHEN OLD.status = 'created' THEN 'received'
        ELSE OLD.status
      END;

      IF NEW.status IS DISTINCT FROM expected_status THEN
        RAISE EXCEPTION 'Pix confirmation can only keep current status or move created to received'
          USING ERRCODE = '42501';
      END IF;

      NEW.payment_reviewed_by := actor_id;
      NEW.payment_confirmed_at := now();
      NEW.payment_rejected_at := NULL;
      NEW.payment_rejection_reason := NULL;
      RETURN NEW;
    END IF;

    IF NEW.payment_status = 'rejected' THEN
      IF COALESCE(OLD.payment_status, 'pending') = 'confirmed' THEN
        RAISE EXCEPTION 'confirmed Pix payment cannot be rejected'
          USING ERRCODE = '42501';
      END IF;

      IF status_changed THEN
        RAISE EXCEPTION 'Pix rejection cannot change order workflow status'
          USING ERRCODE = '42501';
      END IF;

      NEW.payment_reviewed_by := actor_id;
      NEW.payment_confirmed_at := NULL;
      NEW.payment_rejected_at := now();
      NEW.payment_rejection_reason := NULLIF(btrim(NEW.payment_rejection_reason), '');
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'business owners can only confirm or reject Pix payments'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.payment_method = 'pix'
    AND COALESCE(OLD.payment_status, 'pending') <> 'confirmed'
    AND NEW.status <> 'canceled' THEN
    RAISE EXCEPTION 'Pix order must be confirmed before workflow status can advance'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status = 'ready_for_pickup' AND OLD.fulfillment_type <> 'pickup' THEN
    RAISE EXCEPTION 'delivery orders cannot be marked ready for pickup'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status = 'out_for_delivery' AND OLD.fulfillment_type <> 'delivery' THEN
    RAISE EXCEPTION 'pickup orders cannot be marked out for delivery'
      USING ERRCODE = '42501';
  END IF;

  IF NOT (
    (OLD.status = 'created' AND NEW.status IN ('received', 'canceled'))
    OR (OLD.status = 'received' AND NEW.status IN ('preparing', 'canceled'))
    OR (OLD.status = 'preparing' AND NEW.status IN ('ready_for_pickup', 'out_for_delivery', 'canceled'))
    OR (OLD.status = 'ready_for_pickup' AND NEW.status IN ('delivered', 'canceled'))
    OR (OLD.status = 'out_for_delivery' AND NEW.status IN ('delivered', 'canceled'))
  ) THEN
    RAISE EXCEPTION 'invalid order status transition from % to %', OLD.status, NEW.status
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status = 'canceled' THEN
    NEW.cancellation_reason := NULLIF(btrim(NEW.cancellation_reason), '');
    IF NEW.cancellation_reason IS NULL THEN
      RAISE EXCEPTION 'cancellation reason is required'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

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
      'business_whatsapp', c.whatsapp,
      'business_phone', c.telefone,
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
      'cancellation_reason', ord.cancellation_reason,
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
  FROM public.orders ord
  JOIN public.comercios c ON c.id = ord.business_id
  WHERE ord.id = order_id_param
    AND ord.access_token = access_token_param;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_tracking(uuid, text) TO anon, authenticated;
