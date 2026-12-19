CREATE TABLE IF NOT EXISTS public.security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  actor_id uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  subject_table text,
  subject_id uuid,
  ip_address inet,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT security_events_type_size CHECK (length(event_type) BETWEEN 1 AND 120),
  CONSTRAINT security_events_severity_allowed CHECK (severity IN ('info', 'warning', 'high', 'critical')),
  CONSTRAINT security_events_subject_table_size CHECK (subject_table IS NULL OR length(subject_table) <= 120),
  CONSTRAINT security_events_user_agent_size CHECK (user_agent IS NULL OR length(user_agent) <= 512),
  CONSTRAINT security_events_metadata_size CHECK (pg_column_size(metadata) <= 4096)
);

CREATE INDEX IF NOT EXISTS idx_security_events_type_created
ON public.security_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_events_actor_created
ON public.security_events (actor_id, created_at DESC);

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins podem ver eventos de seguranca" ON public.security_events;
CREATE POLICY "Admins podem ver eventos de seguranca"
ON public.security_events
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admins
    WHERE admins.user_id = (SELECT auth.uid())
      AND admins.ativo = true
  )
);

REVOKE ALL ON TABLE public.security_events FROM PUBLIC;
REVOKE ALL ON TABLE public.security_events FROM anon;
REVOKE ALL ON TABLE public.security_events FROM authenticated;
GRANT SELECT ON TABLE public.security_events TO authenticated;

CREATE OR REPLACE FUNCTION public.record_security_event(
  event_type_value text,
  severity_value text DEFAULT 'warning',
  actor_id_value uuid DEFAULT NULL,
  subject_table_value text DEFAULT NULL,
  subject_id_value uuid DEFAULT NULL,
  metadata_value jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  request_headers jsonb := public.current_request_headers();
BEGIN
  IF event_type_value IS NULL OR length(btrim(event_type_value)) = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.security_events (
    event_type,
    severity,
    actor_id,
    subject_table,
    subject_id,
    ip_address,
    user_agent,
    metadata
  )
  VALUES (
    left(btrim(event_type_value), 120),
    CASE
      WHEN severity_value IN ('info', 'warning', 'high', 'critical') THEN severity_value
      ELSE 'warning'
    END,
    actor_id_value,
    left(NULLIF(btrim(COALESCE(subject_table_value, '')), ''), 120),
    subject_id_value,
    public.current_request_ip(),
    left(NULLIF(btrim(COALESCE(request_headers->>'user-agent', '')), ''), 512),
    CASE
      WHEN metadata_value IS NULL THEN '{}'::jsonb
      WHEN pg_column_size(metadata_value) <= 4096 THEN metadata_value
      ELSE jsonb_build_object('truncated', true)
    END
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_security_event(text, text, uuid, text, uuid, jsonb)
FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_order_insert_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  recent_customer_orders integer;
  recent_business_orders integer;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS NULL THEN
    RAISE EXCEPTION 'customer_id is required'
      USING ERRCODE = '23514';
  END IF;

  SELECT count(*)
  INTO recent_customer_orders
  FROM public.orders ord
  WHERE ord.customer_id = NEW.customer_id
    AND ord.created_at >= now() - interval '5 minutes';

  IF recent_customer_orders >= 5 THEN
    PERFORM public.record_security_event(
      'order_rate_limit_customer',
      'high',
      NEW.customer_id,
      'orders',
      NEW.id,
      jsonb_build_object(
        'business_id', NEW.business_id,
        'window', '5 minutes',
        'count', recent_customer_orders
      )
    );

    RAISE EXCEPTION 'order rate limit exceeded for customer'
      USING ERRCODE = '42900';
  END IF;

  SELECT count(*)
  INTO recent_business_orders
  FROM public.orders ord
  WHERE ord.business_id = NEW.business_id
    AND ord.created_at >= now() - interval '1 minute';

  IF recent_business_orders >= 30 THEN
    PERFORM public.record_security_event(
      'order_rate_limit_business',
      'high',
      NEW.customer_id,
      'orders',
      NEW.id,
      jsonb_build_object(
        'business_id', NEW.business_id,
        'window', '1 minute',
        'count', recent_business_orders
      )
    );

    RAISE EXCEPTION 'order rate limit exceeded for business'
      USING ERRCODE = '42900';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_order_insert_rate_limit()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_order_insert_rate_limit ON public.orders;
CREATE TRIGGER enforce_order_insert_rate_limit
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.enforce_order_insert_rate_limit();

CREATE OR REPLACE FUNCTION public.enforce_review_insert_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  recent_user_reviews integer;
  recent_business_reviews integer;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    PERFORM public.record_security_event(
      'review_user_mismatch',
      'high',
      auth.uid(),
      'reviews',
      NEW.id,
      jsonb_build_object(
        'claimed_user_id', NEW.user_id,
        'business_id', NEW.comercio_id
      )
    );

    RAISE EXCEPTION 'review user mismatch'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)
  INTO recent_user_reviews
  FROM public.reviews review
  WHERE review.user_id = NEW.user_id
    AND review.created_at >= now() - interval '10 minutes';

  IF recent_user_reviews >= 3 THEN
    PERFORM public.record_security_event(
      'review_rate_limit_user',
      'warning',
      NEW.user_id,
      'reviews',
      NEW.id,
      jsonb_build_object(
        'business_id', NEW.comercio_id,
        'window', '10 minutes',
        'count', recent_user_reviews
      )
    );

    RAISE EXCEPTION 'review rate limit exceeded for user'
      USING ERRCODE = '42900';
  END IF;

  SELECT count(*)
  INTO recent_business_reviews
  FROM public.reviews review
  WHERE review.comercio_id = NEW.comercio_id
    AND review.created_at >= now() - interval '1 minute';

  IF recent_business_reviews >= 20 THEN
    PERFORM public.record_security_event(
      'review_rate_limit_business',
      'high',
      NEW.user_id,
      'reviews',
      NEW.id,
      jsonb_build_object(
        'business_id', NEW.comercio_id,
        'window', '1 minute',
        'count', recent_business_reviews
      )
    );

    RAISE EXCEPTION 'review rate limit exceeded for business'
      USING ERRCODE = '42900';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_review_insert_rate_limit()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_review_insert_rate_limit ON public.reviews;
CREATE TRIGGER enforce_review_insert_rate_limit
BEFORE INSERT ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.enforce_review_insert_rate_limit();
