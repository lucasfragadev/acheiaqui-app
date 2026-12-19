-- Fix: Replace SECURITY DEFINER with SECURITY INVOKER on the business functions
-- These functions use auth.uid() and RLS already protects the data, so they do not need elevated privileges

CREATE OR REPLACE FUNCTION public.get_user_businesses(user_id_param uuid DEFAULT NULL::uuid)
RETURNS TABLE(business_id uuid, business_name text, pending_reviews_count bigint, total_reviews_count bigint, average_rating numeric)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT 
    c.id as business_id,
    c.nome as business_name,
    COUNT(r.id) FILTER (WHERE r.reply_text IS NULL) as pending_reviews_count,
    COUNT(r.id) as total_reviews_count,
    COALESCE(AVG(r.rating), 0) as average_rating
  FROM public.business_owners bo
  JOIN public.comercios c ON c.id = bo.business_id
  LEFT JOIN public.reviews r ON r.comercio_id = c.id
  WHERE bo.user_id = COALESCE(user_id_param, auth.uid())
    AND bo.is_active = true
    AND c.ativo = true
  GROUP BY c.id, c.nome
  ORDER BY c.nome;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE user_id = auth.uid()
      AND ativo = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_owner(business_id_param uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE user_id = auth.uid()
      AND business_id = business_id_param
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.relatorio_modal_metricas(modal_id_param uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  resultado JSON;
BEGIN
  SELECT json_build_object(
    'total_visualizacoes', (
      SELECT COUNT(*) FROM public.modal_metricas 
      WHERE modal_id = modal_id_param AND tipo_evento = 'visualizacao'
    ),
    'total_cliques', (
      SELECT COUNT(*) FROM public.modal_metricas 
      WHERE modal_id = modal_id_param AND tipo_evento = 'clique'
    ),
    'total_fechamentos', (
      SELECT COUNT(*) FROM public.modal_metricas 
      WHERE modal_id = modal_id_param AND tipo_evento = 'fechamento'
    ),
    'taxa_clique', (
      CASE 
        WHEN (SELECT COUNT(*) FROM public.modal_metricas WHERE modal_id = modal_id_param AND tipo_evento = 'visualizacao') > 0
        THEN ROUND(
          (SELECT COUNT(*) FROM public.modal_metricas WHERE modal_id = modal_id_param AND tipo_evento = 'clique')::NUMERIC / 
          (SELECT COUNT(*) FROM public.modal_metricas WHERE modal_id = modal_id_param AND tipo_evento = 'visualizacao')::NUMERIC * 100, 2
        )
        ELSE 0
      END
    ),
    'usuarios_unicos', (
      SELECT COUNT(DISTINCT usuario_id) FROM public.modal_metricas 
      WHERE modal_id = modal_id_param AND usuario_id IS NOT NULL
    ),
    'dispositivos_mais_usados', (
      SELECT json_agg(json_build_object('dispositivo', dispositivo, 'count', count))
      FROM (
        SELECT 
          CASE 
            WHEN user_agent ILIKE '%mobile%' THEN 'Mobile'
            WHEN user_agent ILIKE '%tablet%' THEN 'Tablet'
            ELSE 'Desktop'
          END as dispositivo,
          COUNT(*) as count
        FROM public.modal_metricas 
        WHERE modal_id = modal_id_param
        GROUP BY dispositivo
        ORDER BY count DESC
        LIMIT 3
      ) sub
    ),
    'horarios_pico', (
      SELECT json_agg(json_build_object('hora', hora, 'count', count))
      FROM (
        SELECT 
          EXTRACT(HOUR FROM "timestamp") as hora,
          COUNT(*) as count
        FROM public.modal_metricas 
        WHERE modal_id = modal_id_param AND tipo_evento = 'clique'
        GROUP BY hora
        ORDER BY count DESC
        LIMIT 5
      ) sub
    )
  ) INTO resultado;
  
  RETURN resultado;
END;
$$;