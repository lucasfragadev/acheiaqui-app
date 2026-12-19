-- Removes the legacy format: receipts only in the private order-receipts bucket.
DROP POLICY IF EXISTS "Clientes podem anexar comprovantes de pagamento" ON storage.objects;

CREATE OR REPLACE FUNCTION public.is_valid_payment_receipt_url(
  receipt_url text,
  customer_id_value uuid,
  order_id_value uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  receipt_folders text[];
  receipt_object_exists boolean;
BEGIN
  IF receipt_url IS NULL
    OR customer_id_value IS NULL
    OR order_id_value IS NULL THEN
    RETURN false;
  END IF;

  IF auth.role() <> 'service_role'
    AND customer_id_value IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;

  receipt_folders := storage.foldername(receipt_url);

  IF array_length(receipt_folders, 1) IS DISTINCT FROM 2
    OR receipt_folders[1] IS DISTINCT FROM customer_id_value::text
    OR receipt_folders[2] IS DISTINCT FROM order_id_value::text
    OR storage.filename(receipt_url) !~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$' THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.objects
    WHERE bucket_id = 'order-receipts'
      AND name = receipt_url
  )
  INTO receipt_object_exists;

  RETURN receipt_object_exists;
END;
$$;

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
    OR receipt_url_param !~* '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$' THEN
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
