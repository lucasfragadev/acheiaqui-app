CREATE TABLE IF NOT EXISTS public.order_payment_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  receipt_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_payment_receipts_order_created
ON public.order_payment_receipts (order_id, created_at DESC);

ALTER TABLE public.order_payment_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clientes podem registrar comprovantes" ON public.order_payment_receipts;
CREATE POLICY "Clientes podem registrar comprovantes"
ON public.order_payment_receipts
FOR INSERT
TO authenticated
WITH CHECK (
  customer_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.orders ord
    WHERE ord.id = order_payment_receipts.order_id
      AND ord.customer_id = (SELECT auth.uid())
      AND ord.payment_method = 'pix'
      AND ord.payment_status IN ('pending', 'rejected')
      AND ord.status <> 'canceled'
  )
);

DROP POLICY IF EXISTS "Clientes podem ver seus comprovantes registrados" ON public.order_payment_receipts;
CREATE POLICY "Clientes podem ver seus comprovantes registrados"
ON public.order_payment_receipts
FOR SELECT
TO authenticated
USING (customer_id = (SELECT auth.uid()));

GRANT SELECT, INSERT ON public.order_payment_receipts TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_payment_receipt_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.orders
  SET
    payment_receipt_url = NEW.receipt_url,
    payment_status = 'receipt_sent',
    payment_receipt_uploaded_at = NEW.created_at,
    payment_rejected_at = NULL,
    payment_rejection_reason = NULL,
    payment_reviewed_by = NULL,
    updated_at = now()
  WHERE id = NEW.order_id
    AND customer_id = NEW.customer_id
    AND payment_method = 'pix'
    AND payment_status IN ('pending', 'rejected')
    AND status <> 'canceled';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order is not available for receipt attachment';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.apply_payment_receipt_submission() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.apply_payment_receipt_submission() FROM anon;
REVOKE EXECUTE ON FUNCTION public.apply_payment_receipt_submission() FROM authenticated;

DROP TRIGGER IF EXISTS trigger_apply_payment_receipt_submission
ON public.order_payment_receipts;

CREATE TRIGGER trigger_apply_payment_receipt_submission
AFTER INSERT ON public.order_payment_receipts
FOR EACH ROW
EXECUTE FUNCTION public.apply_payment_receipt_submission();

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

  IF access_token_param IS NULL OR access_token_param = '' THEN
    RAISE EXCEPTION 'access_token is required';
  END IF;

  IF receipt_url_param IS NULL OR receipt_url_param = '' THEN
    RAISE EXCEPTION 'receipt_url is required';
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
