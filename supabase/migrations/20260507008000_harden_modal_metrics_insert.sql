CREATE OR REPLACE FUNCTION public.current_request_headers()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(NULLIF(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
$$;

REVOKE EXECUTE ON FUNCTION public.current_request_headers() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_request_headers() FROM anon;
REVOKE EXECUTE ON FUNCTION public.current_request_headers() FROM authenticated;

CREATE OR REPLACE FUNCTION public.current_request_ip()
RETURNS inet
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  headers jsonb := public.current_request_headers();
  forwarded_for text;
  candidate_ip text;
BEGIN
  forwarded_for := COALESCE(
    headers->>'x-forwarded-for',
    headers->>'cf-connecting-ip',
    headers->>'x-real-ip',
    ''
  );

  candidate_ip := NULLIF(btrim(split_part(forwarded_for, ',', 1)), '');

  IF candidate_ip IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN candidate_ip::inet;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.current_request_ip() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_request_ip() FROM anon;
REVOKE EXECUTE ON FUNCTION public.current_request_ip() FROM authenticated;

CREATE OR REPLACE FUNCTION public.enforce_modal_metricas_insert_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid := auth.uid();
  request_headers jsonb := public.current_request_headers();
  request_user_agent text := NULLIF(btrim(COALESCE(request_headers->>'user-agent', '')), '');
  request_ip inet := public.current_request_ip();
  cooldown interval;
  recent_metric_exists boolean;
BEGIN
  IF NEW.modal_id IS NULL THEN
    RAISE EXCEPTION 'modal_id is required'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.tipo_evento NOT IN ('visualizacao', 'clique', 'fechamento') THEN
    RAISE EXCEPTION 'invalid modal metric event type'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.modais_publicitarios modal
    WHERE modal.id = NEW.modal_id
      AND modal.ativo = true
      AND modal.data_inicio <= now()
      AND (modal.data_fim IS NULL OR modal.data_fim >= now())
  ) THEN
    RAISE EXCEPTION 'modal is not active for metrics'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.dados_extras IS NOT NULL
    AND jsonb_typeof(NEW.dados_extras) <> 'object' THEN
    RAISE EXCEPTION 'modal metric extras must be a JSON object'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.dados_extras IS NOT NULL
    AND pg_column_size(NEW.dados_extras) > 4096 THEN
    RAISE EXCEPTION 'modal metric extras are too large'
      USING ERRCODE = '23514';
  END IF;

  -- SECURITY: all identity/audit fields are server controlled. The client can
  -- only choose modal_id, tipo_evento, and bounded JSON extras.
  NEW.usuario_id := actor_id;
  NEW.timestamp := now();
  NEW.ip_address := request_ip;
  NEW.user_agent := left(request_user_agent, 512);
  NEW.dados_extras := COALESCE(NEW.dados_extras, '{}'::jsonb);

  cooldown := CASE
    WHEN NEW.tipo_evento = 'visualizacao' THEN interval '30 minutes'
    ELSE interval '10 seconds'
  END;

  SELECT EXISTS (
    SELECT 1
    FROM public.modal_metricas metric
    WHERE metric.modal_id = NEW.modal_id
      AND metric.tipo_evento = NEW.tipo_evento
      AND metric.timestamp >= now() - cooldown
      AND (
        (actor_id IS NOT NULL AND metric.usuario_id = actor_id)
        OR (
          actor_id IS NULL
          AND request_ip IS NOT NULL
          AND metric.ip_address = request_ip
          AND COALESCE(metric.user_agent, '') = COALESCE(NEW.user_agent, '')
        )
      )
  )
  INTO recent_metric_exists;

  IF recent_metric_exists THEN
    RAISE EXCEPTION 'modal metric event rate limit exceeded'
      USING ERRCODE = '42900';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_modal_metricas_insert_scope() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_modal_metricas_insert_scope() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_modal_metricas_insert_scope() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_modal_metricas_insert_scope ON public.modal_metricas;
CREATE TRIGGER enforce_modal_metricas_insert_scope
BEFORE INSERT ON public.modal_metricas
FOR EACH ROW
EXECUTE FUNCTION public.enforce_modal_metricas_insert_scope();

DROP POLICY IF EXISTS "Inserir métricas com validação" ON public.modal_metricas;
CREATE POLICY "Inserir métricas com validação"
ON public.modal_metricas
FOR INSERT
TO anon, authenticated
WITH CHECK (
  modal_id IS NOT NULL
  AND tipo_evento IN ('visualizacao', 'clique', 'fechamento')
  AND EXISTS (
    SELECT 1
    FROM public.modais_publicitarios modal
    WHERE modal.id = modal_metricas.modal_id
      AND modal.ativo = true
      AND modal.data_inicio <= now()
      AND (modal.data_fim IS NULL OR modal.data_fim >= now())
  )
);
