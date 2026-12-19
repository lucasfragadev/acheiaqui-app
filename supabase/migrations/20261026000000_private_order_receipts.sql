-- Private bucket dedicated to Pix receipts (PII: name, CPF, bank details).
-- Object path: <customer_id>/<order_id>/<uuid>.<ext>
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'order-receipts',
  'order-receipts',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Clientes enviam comprovantes privados" ON storage.objects;
CREATE POLICY "Clientes enviam comprovantes privados"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'order-receipts'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  AND storage.filename(name) ~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$'
);

-- No UPDATE/DELETE policy: the receipt is proof of payment and cannot be replaced once sent.
DROP POLICY IF EXISTS "Cliente e lojista leem comprovantes privados" ON storage.objects;
CREATE POLICY "Cliente e lojista leem comprovantes privados"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'order-receipts'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (
      SELECT 1
      FROM public.orders ord
      WHERE ord.id::text = (storage.foldername(name))[2]
        AND public.is_business_owner(ord.business_id)
    )
  )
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
  receipt_bucket text;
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

  IF receipt_url ~ '^https://' THEN
    -- Legacy format (public bucket). Removed after migrating the old receipts.
    receipt_bucket := 'acheiaqui-db';
    receipt_path := substring(
      receipt_url
      FROM '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/(payment-receipts/[^?#]+)$'
    );

    IF receipt_path IS NULL THEN
      RETURN false;
    END IF;

    receipt_folders := storage.foldername(receipt_path);

    IF receipt_folders[1] IS DISTINCT FROM 'payment-receipts' THEN
      RETURN false;
    END IF;

    receipt_folders := receipt_folders[2:3];
  ELSE
    receipt_bucket := 'order-receipts';
    receipt_path := receipt_url;
    receipt_folders := storage.foldername(receipt_path);
  END IF;

  IF array_length(receipt_folders, 1) IS DISTINCT FROM 2
    OR receipt_folders[1] IS DISTINCT FROM customer_id_value::text
    OR receipt_folders[2] IS DISTINCT FROM order_id_value::text
    OR storage.filename(receipt_path) !~* '^[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$' THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM storage.objects
    WHERE bucket_id = receipt_bucket
      AND name = receipt_path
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

  -- Accepts the path in the private bucket and, until the old receipts are migrated, the legacy public URL.
  IF receipt_url_param IS NULL
    OR length(receipt_url_param) > 512
    OR (
      receipt_url_param !~* '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]+\.(jpg|jpeg|png|webp|avif|gif)$'
      AND receipt_url_param !~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/acheiaqui-db/payment-receipts/[^?#]+$'
    ) THEN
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
