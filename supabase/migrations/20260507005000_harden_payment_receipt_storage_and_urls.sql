DROP POLICY IF EXISTS "Clientes podem anexar comprovantes de pagamento" ON storage.objects;

CREATE POLICY "Clientes podem anexar comprovantes de pagamento"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'payment-receipts'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
  AND (storage.foldername(name))[3] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  AND storage.filename(name) ~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$'
);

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
  receipt_path text;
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

  receipt_path := substring(
    receipt_url
    FROM '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/(payment-receipts/[^?#]+)$'
  );

  IF receipt_path IS NULL THEN
    RETURN false;
  END IF;

  receipt_folders := storage.foldername(receipt_path);

  IF receipt_folders[1] IS DISTINCT FROM 'payment-receipts'
    OR receipt_folders[2] IS DISTINCT FROM customer_id_value::text
    OR receipt_folders[3] IS DISTINCT FROM order_id_value::text
    OR storage.filename(receipt_path) !~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$' THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.objects
    WHERE bucket_id = 'acheiaqui-db'
      AND name = receipt_path
  )
  INTO receipt_object_exists;

  RETURN receipt_object_exists;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_valid_payment_receipt_url(text, uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_valid_payment_receipt_url(text, uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_valid_payment_receipt_url(text, uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_order_payment_receipt_url_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.payment_receipt_url IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.payment_method <> 'pix' THEN
    RAISE EXCEPTION 'payment receipt URL is only allowed for Pix orders'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_valid_payment_receipt_url(
    NEW.payment_receipt_url,
    NEW.customer_id,
    NEW.id
  ) THEN
    RAISE EXCEPTION 'invalid payment receipt URL'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_url_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_url_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_url_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_order_payment_receipt_url_scope ON public.orders;
DROP TRIGGER IF EXISTS enforce_order_payment_receipt_url_insert_scope ON public.orders;
CREATE TRIGGER enforce_order_payment_receipt_url_insert_scope
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.enforce_order_payment_receipt_url_scope();

DROP TRIGGER IF EXISTS enforce_order_payment_receipt_url_update_scope ON public.orders;
CREATE TRIGGER enforce_order_payment_receipt_url_update_scope
BEFORE UPDATE OF payment_receipt_url ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.enforce_order_payment_receipt_url_scope();

CREATE OR REPLACE FUNCTION public.enforce_order_payment_receipt_insert_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_payment_receipt_url(
    NEW.receipt_url,
    NEW.customer_id,
    NEW.order_id
  ) THEN
    RAISE EXCEPTION 'invalid payment receipt URL'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_insert_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_insert_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_order_payment_receipt_insert_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_order_payment_receipt_insert_scope ON public.order_payment_receipts;
CREATE TRIGGER enforce_order_payment_receipt_insert_scope
BEFORE INSERT ON public.order_payment_receipts
FOR EACH ROW
EXECUTE FUNCTION public.enforce_order_payment_receipt_insert_scope();
