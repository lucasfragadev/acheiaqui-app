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
  expected_status text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF current_setting('app.order_receipt_submission', true) = 'true' THEN
    -- Internal path used by apply_payment_receipt_submission() after a validated
    -- insert into order_payment_receipts. This is not an owner-controlled update.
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

  -- SECURITY: business owners may only move order workflow status or review Pix
  -- payment. Monetary, customer, receipt URL, token, business, and audit creation
  -- fields must never be accepted from owner-controlled update payloads.
  -- Owner-editable columns today:
  --   status
  --   payment_status
  --   payment_reviewed_by (overwritten with auth.uid())
  --   payment_confirmed_at (overwritten with now())
  --   payment_rejected_at (overwritten with now() for rejection, NULL for confirmation)
  --   payment_rejection_reason
  --   updated_at (maintained by trigger)
  -- To add more owner-editable columns, update both this immutable comparison
  -- and the validation branches below.
  IF (
    to_jsonb(NEW)
    - 'status'
    - 'payment_status'
    - 'payment_reviewed_by'
    - 'payment_confirmed_at'
    - 'payment_rejected_at'
    - 'payment_rejection_reason'
    - 'updated_at'
  ) IS DISTINCT FROM (
    to_jsonb(OLD)
    - 'status'
    - 'payment_status'
    - 'payment_reviewed_by'
    - 'payment_confirmed_at'
    - 'payment_rejected_at'
    - 'payment_rejection_reason'
    - 'updated_at'
  ) THEN
    RAISE EXCEPTION 'business owners cannot update protected order fields'
      USING ERRCODE = '42501';
  END IF;

  status_changed := NEW.status IS DISTINCT FROM OLD.status;
  payment_changed :=
    NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.payment_reviewed_by IS DISTINCT FROM OLD.payment_reviewed_by
    OR NEW.payment_confirmed_at IS DISTINCT FROM OLD.payment_confirmed_at
    OR NEW.payment_rejected_at IS DISTINCT FROM OLD.payment_rejected_at
    OR NEW.payment_rejection_reason IS DISTINCT FROM OLD.payment_rejection_reason;

  IF NOT status_changed AND NOT payment_changed THEN
    RETURN NEW;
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

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_orders_owner_update_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_orders_owner_update_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_orders_owner_update_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_orders_owner_update_scope ON public.orders;
CREATE TRIGGER enforce_orders_owner_update_scope
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.enforce_orders_owner_update_scope();

CREATE OR REPLACE FUNCTION public.apply_payment_receipt_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.order_receipt_submission', 'true', true);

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
