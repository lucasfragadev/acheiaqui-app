-- P1: Database constraints.
-- Constraints are added NOT VALID to avoid blocking deploys on legacy rows,
-- while still enforcing the rule for future INSERT/UPDATE operations.

ALTER TABLE public.business_order_settings
  ADD CONSTRAINT business_order_settings_delivery_fee_nonnegative
  CHECK (delivery_fee >= 0) NOT VALID,
  ADD CONSTRAINT business_order_settings_minimum_order_nonnegative
  CHECK (minimum_order >= 0) NOT VALID,
  ADD CONSTRAINT business_order_settings_average_delivery_bounds
  CHECK (average_delivery_minutes IS NULL OR average_delivery_minutes BETWEEN 1 AND 1440) NOT VALID,
  ADD CONSTRAINT business_order_settings_payment_methods_allowed
  CHECK (
    payment_methods <@ ARRAY['money', 'card_on_delivery', 'pix']::text[]
    AND COALESCE(array_length(payment_methods, 1), 0) BETWEEN 1 AND 3
  ) NOT VALID,
  ADD CONSTRAINT business_order_settings_pix_key_size
  CHECK (pix_key IS NULL OR length(pix_key) <= 180) NOT VALID,
  ADD CONSTRAINT business_order_settings_pickup_address_size
  CHECK (pickup_address IS NULL OR length(pickup_address) <= 200) NOT VALID;

ALTER TABLE public.menu_categories
  ADD CONSTRAINT menu_categories_name_size
  CHECK (length(btrim(name)) BETWEEN 1 AND 80) NOT VALID,
  ADD CONSTRAINT menu_categories_description_size
  CHECK (description IS NULL OR length(description) <= 300) NOT VALID;

ALTER TABLE public.menu_items
  ADD CONSTRAINT menu_items_name_size
  CHECK (length(btrim(name)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT menu_items_description_size
  CHECK (description IS NULL OR length(description) <= 500) NOT VALID,
  ADD CONSTRAINT menu_items_price_nonnegative
  CHECK (price IS NULL OR price >= 0) NOT VALID,
  ADD CONSTRAINT menu_items_image_url_size
  CHECK (image_url IS NULL OR length(image_url) <= 512) NOT VALID;

ALTER TABLE public.menu_option_groups
  ADD CONSTRAINT menu_option_groups_name_size
  CHECK (length(btrim(name)) BETWEEN 1 AND 100) NOT VALID,
  ADD CONSTRAINT menu_option_groups_description_size
  CHECK (description IS NULL OR length(description) <= 300) NOT VALID;

ALTER TABLE public.menu_options
  ADD CONSTRAINT menu_options_name_size
  CHECK (length(btrim(name)) BETWEEN 1 AND 100) NOT VALID,
  ADD CONSTRAINT menu_options_description_size
  CHECK (description IS NULL OR length(description) <= 300) NOT VALID,
  ADD CONSTRAINT menu_options_price_delta_bounds
  CHECK (price_delta >= 0 AND price_delta <= 9999.99) NOT VALID;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_access_token_uuid_format
  CHECK (access_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') NOT VALID,
  ADD CONSTRAINT orders_order_code_format
  CHECK (order_code ~ '^[A-Z0-9]{6,20}$') NOT VALID,
  ADD CONSTRAINT orders_customer_name_size
  CHECK (length(btrim(customer_name)) BETWEEN 2 AND 120) NOT VALID,
  ADD CONSTRAINT orders_customer_phone_format
  CHECK (customer_phone ~ '^\+?[0-9(). -]{10,20}$') NOT VALID,
  ADD CONSTRAINT orders_delivery_address_size
  CHECK (delivery_address IS NULL OR length(delivery_address) <= 200) NOT VALID,
  ADD CONSTRAINT orders_delivery_neighborhood_size
  CHECK (delivery_neighborhood IS NULL OR length(delivery_neighborhood) <= 100) NOT VALID,
  ADD CONSTRAINT orders_delivery_reference_size
  CHECK (delivery_reference IS NULL OR length(delivery_reference) <= 200) NOT VALID,
  ADD CONSTRAINT orders_notes_size
  CHECK (notes IS NULL OR length(notes) <= 500) NOT VALID,
  ADD CONSTRAINT orders_money_values_nonnegative
  CHECK (
    subtotal >= 0
    AND delivery_fee >= 0
    AND discount >= 0
    AND total >= 0
    AND (change_for IS NULL OR change_for >= 0)
  ) NOT VALID,
  ADD CONSTRAINT orders_total_consistency
  CHECK (total = subtotal + delivery_fee - discount) NOT VALID,
  ADD CONSTRAINT orders_payment_receipt_url_size
  CHECK (payment_receipt_url IS NULL OR length(payment_receipt_url) <= 512) NOT VALID,
  ADD CONSTRAINT orders_payment_status_allowed
  CHECK (payment_status IN ('not_required', 'pending', 'receipt_sent', 'confirmed', 'rejected')) NOT VALID,
  ADD CONSTRAINT orders_delivery_coordinates_range
  CHECK (
    (delivery_latitude IS NULL OR delivery_latitude BETWEEN -90 AND 90)
    AND (delivery_longitude IS NULL OR delivery_longitude BETWEEN -180 AND 180)
  ) NOT VALID;

ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_name_size
  CHECK (length(btrim(item_name)) BETWEEN 1 AND 120) NOT VALID,
  ADD CONSTRAINT order_items_description_size
  CHECK (item_description IS NULL OR length(item_description) <= 500) NOT VALID,
  ADD CONSTRAINT order_items_notes_size
  CHECK (notes IS NULL OR length(notes) <= 300) NOT VALID,
  ADD CONSTRAINT order_items_money_values_nonnegative
  CHECK (unit_price >= 0 AND options_total >= 0 AND total >= 0) NOT VALID,
  ADD CONSTRAINT order_items_total_consistency
  CHECK (total = (unit_price + options_total) * quantity) NOT VALID;

ALTER TABLE public.order_item_options
  ADD CONSTRAINT order_item_options_group_name_size
  CHECK (length(btrim(option_group_name)) BETWEEN 1 AND 100) NOT VALID,
  ADD CONSTRAINT order_item_options_option_name_size
  CHECK (length(btrim(option_name)) BETWEEN 1 AND 100) NOT VALID,
  ADD CONSTRAINT order_item_options_price_delta_nonnegative
  CHECK (price_delta >= 0) NOT VALID;

ALTER TABLE public.order_status_history
  ADD CONSTRAINT order_status_history_status_allowed
  CHECK (status IN ('created', 'received', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'canceled')) NOT VALID,
  ADD CONSTRAINT order_status_history_note_size
  CHECK (note IS NULL OR length(note) <= 300) NOT VALID;

ALTER TABLE public.reviews
  ADD CONSTRAINT reviews_comment_size
  CHECK (comentario IS NOT NULL AND length(btrim(comentario)) BETWEEN 1 AND 1000) NOT VALID,
  ADD CONSTRAINT reviews_nome_usuario_size
  CHECK (nome_usuario IS NULL OR length(nome_usuario) <= 120) NOT VALID,
  ADD CONSTRAINT reviews_reply_text_size
  CHECK (reply_text IS NULL OR length(reply_text) <= 1000) NOT VALID;

ALTER TABLE public.modal_metricas
  ADD CONSTRAINT modal_metricas_tipo_evento_allowed
  CHECK (tipo_evento IN ('visualizacao', 'clique', 'fechamento')) NOT VALID,
  ADD CONSTRAINT modal_metricas_user_agent_size
  CHECK (user_agent IS NULL OR length(user_agent) <= 512) NOT VALID,
  ADD CONSTRAINT modal_metricas_dados_extras_size
  CHECK (dados_extras IS NULL OR pg_column_size(dados_extras) <= 4096) NOT VALID;

ALTER TABLE public.usuarios
  ADD CONSTRAINT usuarios_nome_size
  CHECK (length(btrim(nome)) BETWEEN 2 AND 120) NOT VALID,
  ADD CONSTRAINT usuarios_email_size
  CHECK (length(email) <= 254 AND email ~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$') NOT VALID,
  ADD CONSTRAINT usuarios_cpf_format
  CHECK (cpf IS NULL OR cpf = '' OR cpf ~ '^[0-9]{11}$') NOT VALID,
  ADD CONSTRAINT usuarios_telefone_format
  CHECK (telefone IS NULL OR telefone = '' OR telefone ~ '^[0-9]{10,11}$') NOT VALID,
  ADD CONSTRAINT usuarios_cep_format
  CHECK (cep IS NULL OR cep = '' OR cep ~ '^[0-9]{5}-?[0-9]{3}$') NOT VALID,
  ADD CONSTRAINT usuarios_profile_text_sizes
  CHECK (
    (endereco IS NULL OR length(endereco) <= 200)
    AND (bairro IS NULL OR length(bairro) <= 100)
    AND (profissao IS NULL OR length(profissao) <= 120)
    AND (bio IS NULL OR length(bio) <= 500)
    AND (foto_perfil IS NULL OR length(foto_perfil) <= 512)
  ) NOT VALID;

ALTER TABLE public.comercios
  ADD CONSTRAINT comercios_nome_size
  CHECK (length(btrim(nome)) BETWEEN 2 AND 120) NOT VALID,
  ADD CONSTRAINT comercios_categoria_size
  CHECK (length(btrim(categoria)) BETWEEN 1 AND 80) NOT VALID,
  ADD CONSTRAINT comercios_public_text_sizes
  CHECK (
    length(COALESCE(descricao, '')) <= 1000
    AND length(COALESCE(endereco, '')) <= 200
    AND length(COALESCE(bairro, '')) <= 100
    AND length(COALESCE(telefone, '')) <= 20
    AND length(COALESCE(whatsapp, '')) <= 20
    AND length(COALESCE(horario, '')) <= 500
    AND length(COALESCE(imagem_url, '')) <= 512
    AND length(COALESCE(website, '')) <= 512
    AND length(COALESCE(instagram, '')) <= 80
    AND length(COALESCE(diretorio_google, '')) <= 512
    AND length(COALESCE(tags, '')) <= 300
    AND length(COALESCE(imagens_extras, '')) <= 2000
  ) NOT VALID,
  ADD CONSTRAINT comercios_coordinates_range
  CHECK (
    (latitude IS NULL OR latitude BETWEEN -90 AND 90)
    AND (longitude IS NULL OR longitude BETWEEN -180 AND 180)
  ) NOT VALID,
  ADD CONSTRAINT comercios_rating_bounds
  CHECK (
    rating_media IS NULL OR rating_media BETWEEN 0 AND 5
  ) NOT VALID,
  ADD CONSTRAINT comercios_total_avaliacoes_nonnegative
  CHECK (total_avaliacoes IS NULL OR total_avaliacoes >= 0) NOT VALID;

-- P2: Anti-abuse rate limits.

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
    RAISE EXCEPTION 'order rate limit exceeded for customer'
      USING ERRCODE = '42900';
  END IF;

  SELECT count(*)
  INTO recent_business_orders
  FROM public.orders ord
  WHERE ord.business_id = NEW.business_id
    AND ord.created_at >= now() - interval '1 minute';

  IF recent_business_orders >= 30 THEN
    RAISE EXCEPTION 'order rate limit exceeded for business'
      USING ERRCODE = '42900';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_order_insert_rate_limit() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_order_insert_rate_limit() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_order_insert_rate_limit() FROM authenticated;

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
    RAISE EXCEPTION 'review user mismatch'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)
  INTO recent_user_reviews
  FROM public.reviews review
  WHERE review.user_id = NEW.user_id
    AND review.created_at >= now() - interval '10 minutes';

  IF recent_user_reviews >= 3 THEN
    RAISE EXCEPTION 'review rate limit exceeded for user'
      USING ERRCODE = '42900';
  END IF;

  SELECT count(*)
  INTO recent_business_reviews
  FROM public.reviews review
  WHERE review.comercio_id = NEW.comercio_id
    AND review.created_at >= now() - interval '1 minute';

  IF recent_business_reviews >= 20 THEN
    RAISE EXCEPTION 'review rate limit exceeded for business'
      USING ERRCODE = '42900';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_review_insert_rate_limit() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_review_insert_rate_limit() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_review_insert_rate_limit() FROM authenticated;

DROP TRIGGER IF EXISTS enforce_review_insert_rate_limit ON public.reviews;
CREATE TRIGGER enforce_review_insert_rate_limit
BEFORE INSERT ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.enforce_review_insert_rate_limit();
