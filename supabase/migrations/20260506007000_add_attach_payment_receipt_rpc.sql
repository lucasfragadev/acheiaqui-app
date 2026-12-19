CREATE OR REPLACE FUNCTION attach_payment_receipt(
  order_id_param uuid,
  access_token_param text,
  receipt_url_param text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authenticated customer is required';
  END IF;

  IF access_token_param IS NULL OR access_token_param = '' THEN
    RAISE EXCEPTION 'access_token is required';
  END IF;

  IF receipt_url_param IS NULL OR receipt_url_param = '' THEN
    RAISE EXCEPTION 'receipt_url is required';
  END IF;

  UPDATE orders
  SET
    payment_receipt_url = receipt_url_param,
    payment_status = 'receipt_sent',
    payment_receipt_uploaded_at = now(),
    payment_rejected_at = NULL,
    payment_rejection_reason = NULL,
    payment_reviewed_by = NULL,
    updated_at = now()
  WHERE id = order_id_param
    AND access_token = access_token_param
    AND customer_id = (SELECT auth.uid())
    AND payment_method = 'pix'
    AND payment_status IN ('pending', 'rejected')
    AND status <> 'canceled'
  RETURNING json_build_object(
    'order_id', id,
    'payment_status', payment_status,
    'payment_receipt_url', payment_receipt_url,
    'payment_receipt_uploaded_at', payment_receipt_uploaded_at
  )
  INTO result;

  IF result IS NULL THEN
    RAISE EXCEPTION 'order is not available for receipt attachment';
  END IF;

  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION attach_payment_receipt(uuid, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION attach_payment_receipt(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION attach_payment_receipt(uuid, text, text) TO authenticated;
