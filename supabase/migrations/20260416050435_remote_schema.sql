drop policy "Banners são públicos para leitura" on "public"."banners";

drop policy "Todos podem ver modais ativos" on "public"."modais_publicitarios";

drop policy "Admins podem deletar qualquer review" on "public"."reviews";

drop policy "Permitir adicionar review" on "public"."reviews";

drop policy "Usuários podem visualizar perfis ativos" on "public"."usuarios";

drop policy "Usuários podem ver próprio status admin" on "public"."admins";

drop policy "Apenas admins podem atualizar comércios" on "public"."comercios";

drop policy "Apenas admins podem deletar comércios" on "public"."comercios";

drop policy "Apenas admins podem inserir comércios" on "public"."comercios";

drop policy "Apenas admin pode deletar métricas" on "public"."modal_metricas";

drop policy "Métricas são imutáveis" on "public"."modal_metricas";

drop policy "Usuários autenticados podem ver métricas" on "public"."modal_metricas";

drop policy "Permitir editar propria review" on "public"."reviews";

drop policy "Usuários podem atualizar próprio perfil" on "public"."usuarios";

alter table "public"."favoritos" drop constraint "favoritos_usuario_comercio_key";

alter table "public"."modais_publicitarios" drop constraint "modais_comercio_id_fkey";

alter table "public"."modal_metricas" drop constraint "modal_metricas_tipo_check";

alter table "public"."admins" drop constraint "admins_user_id_fkey";

drop function if exists "public"."business_has_menu"(business_id_param uuid);

drop function if exists "public"."get_business_menu"(business_id_param uuid);

drop index if exists "public"."favoritos_usuario_comercio_key";

drop index if exists "public"."idx_menu_categories_order";

drop index if exists "public"."idx_menu_items_order";

alter table "public"."admins" alter column "user_id" drop not null;

alter table "public"."banners" alter column "data_inicio" set default CURRENT_DATE;

alter table "public"."banners" alter column "imagem" set default ''::text;

alter table "public"."banners" alter column "imagem_fundo" set default ''::text;

alter table "public"."banners" alter column "link" set default ''::text;

alter table "public"."banners" alter column "ordem" set default 0;

alter table "public"."banners" alter column "subtitulo" set default ''::text;

alter table "public"."comercios" alter column "bairro" set default ''::text;

alter table "public"."comercios" alter column "descricao" set default ''::text;

alter table "public"."comercios" alter column "diretorio_google" set default ''::text;

alter table "public"."comercios" alter column "horario" set default ''::text;

alter table "public"."comercios" alter column "imagem_url" set default ''::text;

alter table "public"."comercios" alter column "instagram" set default ''::text;

alter table "public"."comercios" alter column "latitude" set data type numeric(10,8) using "latitude"::numeric(10,8);

alter table "public"."comercios" alter column "longitude" set data type numeric(11,8) using "longitude"::numeric(11,8);

alter table "public"."comercios" alter column "rating_media" set data type numeric(3,2) using "rating_media"::numeric(3,2);

alter table "public"."comercios" alter column "tags" set default ''::text;

alter table "public"."comercios" alter column "telefone" set default ''::text;

alter table "public"."comercios" alter column "tipo_destaque" set default 'nenhum'::text;

alter table "public"."comercios" alter column "website" set default ''::text;

alter table "public"."comercios" alter column "whatsapp" set default ''::text;

alter table "public"."modais_publicitarios" alter column "cor_fundo" set default '#3B82F6'::text;

alter table "public"."modais_publicitarios" alter column "cor_texto" set default '#FFFFFF'::text;

alter table "public"."modais_publicitarios" alter column "data_inicio" set default now();

alter table "public"."modais_publicitarios" alter column "ordem" set default 0;

alter table "public"."reviews" add column "foto_usuario" text default ''::text;

alter table "public"."reviews" add column "is_business_reply" boolean default false;

alter table "public"."reviews" add column "replied_at" timestamp with time zone;

alter table "public"."reviews" add column "replied_by" uuid;

alter table "public"."reviews" add column "reply_text" text;

alter table "public"."reviews" alter column "comentario" set default ''::text;

alter table "public"."reviews" alter column "nome_usuario" set default 'Anônimo'::text;

CREATE UNIQUE INDEX favoritos_usuario_id_comercio_id_key ON public.favoritos USING btree (usuario_id, comercio_id);

CREATE INDEX idx_comercios_categoria ON public.comercios USING btree (categoria) WHERE (ativo = true);

CREATE INDEX idx_comercios_destaque ON public.comercios USING btree (destaque, tipo_destaque) WHERE (ativo = true);

CREATE INDEX idx_comercios_location ON public.comercios USING btree (latitude, longitude) WHERE (ativo = true);

CREATE INDEX idx_comercios_tags ON public.comercios USING gin (to_tsvector('portuguese'::regconfig, tags));

CREATE INDEX idx_favoritos_comercio ON public.favoritos USING btree (comercio_id);

CREATE INDEX idx_favoritos_usuario ON public.favoritos USING btree (usuario_id);

CREATE INDEX idx_favoritos_usuario_comercio ON public.favoritos USING btree (usuario_id, comercio_id);

CREATE INDEX idx_modal_metricas_modal_id ON public.modal_metricas USING btree (modal_id);

CREATE INDEX idx_modal_metricas_timestamp ON public.modal_metricas USING btree ("timestamp");

CREATE INDEX idx_modal_metricas_tipo_evento ON public.modal_metricas USING btree (tipo_evento);

CREATE INDEX idx_modal_metricas_usuario_id ON public.modal_metricas USING btree (usuario_id);

CREATE INDEX idx_reviews_business_reply ON public.reviews USING btree (is_business_reply) WHERE (is_business_reply = true);

CREATE INDEX idx_reviews_comercio_id ON public.reviews USING btree (comercio_id);

CREATE INDEX idx_reviews_comercio_rating ON public.reviews USING btree (comercio_id, rating);

CREATE INDEX idx_reviews_created_at ON public.reviews USING btree (created_at DESC);

CREATE INDEX idx_reviews_pending_reply ON public.reviews USING btree (comercio_id) WHERE (reply_text IS NULL);

CREATE INDEX idx_reviews_replied_by ON public.reviews USING btree (replied_by);

CREATE INDEX idx_reviews_user_comercio ON public.reviews USING btree (user_id, comercio_id);

CREATE INDEX idx_reviews_user_id ON public.reviews USING btree (user_id);

CREATE INDEX idx_usuarios_cpf ON public.usuarios USING btree (cpf);

CREATE INDEX idx_usuarios_email ON public.usuarios USING btree (email);

alter table "public"."business_owners" add constraint "business_owners_linked_by_fkey" FOREIGN KEY (linked_by) REFERENCES public.usuarios(id) not valid;

alter table "public"."business_owners" validate constraint "business_owners_linked_by_fkey";

alter table "public"."business_owners" add constraint "business_owners_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.usuarios(id) ON DELETE CASCADE not valid;

alter table "public"."business_owners" validate constraint "business_owners_user_id_fkey";

alter table "public"."favoritos" add constraint "favoritos_usuario_id_comercio_id_key" UNIQUE using index "favoritos_usuario_id_comercio_id_key";

alter table "public"."modais_publicitarios" add constraint "modais_publicitarios_comercio_id_fkey" FOREIGN KEY (comercio_id) REFERENCES public.comercios(id) not valid;

alter table "public"."modais_publicitarios" validate constraint "modais_publicitarios_comercio_id_fkey";

alter table "public"."modal_metricas" add constraint "modal_metricas_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) not valid;

alter table "public"."modal_metricas" validate constraint "modal_metricas_usuario_id_fkey";

alter table "public"."reviews" add constraint "reviews_replied_by_fkey" FOREIGN KEY (replied_by) REFERENCES public.usuarios(id) not valid;

alter table "public"."reviews" validate constraint "reviews_replied_by_fkey";

alter table "public"."admins" add constraint "admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.usuarios(id) ON DELETE CASCADE not valid;

alter table "public"."admins" validate constraint "admins_user_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.clear_user_context()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$BEGIN
  PERFORM set_config('app.current_user_id', '', true);
  PERFORM set_config('app.allow_user_update', 'false', true);
END;$function$
;

CREATE OR REPLACE FUNCTION public.get_user_businesses(user_id_param uuid DEFAULT NULL::uuid)
 RETURNS TABLE(business_id uuid, business_name text, pending_reviews_count bigint, total_reviews_count bigint, average_rating numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$  SELECT 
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
  ORDER BY c.nome;$function$
;

CREATE OR REPLACE FUNCTION public.handle_business_reply()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$BEGIN
  -- If a reply is being added
  IF NEW.reply_text IS NOT NULL AND OLD.reply_text IS NULL THEN
    NEW.replied_by = auth.uid();
    NEW.replied_at = now();
    NEW.is_business_reply = true;
  END IF;
  
  -- If a reply is being removed
  IF NEW.reply_text IS NULL AND OLD.reply_text IS NOT NULL THEN
    NEW.replied_by = NULL;
    NEW.replied_at = NULL;
    NEW.is_business_reply = false;
  END IF;
  
  RETURN NEW;
END;$function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
      and ativo = true
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_business_owner(business_id_param uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$  SELECT EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE user_id = auth.uid()
      AND business_id = business_id_param
      AND is_active = true
  );$function$
;

create or replace view "public"."perfis_publicos" as  SELECT id,
    nome,
    foto_perfil
   FROM public.usuarios
  WHERE (ativo = true);


CREATE OR REPLACE FUNCTION public.relatorio_modal_metricas(modal_id_param uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$DECLARE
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
          EXTRACT(HOUR FROM timestamp) as hora,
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
END;$function$
;

CREATE OR REPLACE FUNCTION public.set_current_user_id(user_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$BEGIN
  -- Validate that user_id is a valid UUID
  IF user_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid user ID format';
  END IF;
  
  -- Check that the user exists and is active
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios 
    WHERE id::text = user_id AND ativo = true
  ) THEN
    RAISE EXCEPTION 'User not found or inactive';
  END IF;
  
  -- Set the configuration only if the validations passed
  PERFORM set_config('app.current_user_id', user_id, true);
END;$function$
;

CREATE OR REPLACE FUNCTION public.set_user_context(user_id text, allow_update boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$BEGIN
  -- Validate UUID format
  IF user_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid user ID format';
  END IF;
  
  -- Set configurations
  PERFORM set_config('app.current_user_id', user_id, true);
  PERFORM set_config('app.allow_user_update', allow_update::text, true);
END;$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$BEGIN
  BEGIN
    INSERT INTO public.usuarios (id, nome, email, cpf, telefone)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'nome', split_part(NEW.email, '@', 1)),
      NEW.email,
      CASE 
        WHEN NEW.raw_user_meta_data->>'cpf' IS NOT NULL 
             AND NEW.raw_user_meta_data->>'cpf' != '' 
        THEN NEW.raw_user_meta_data->>'cpf'
        ELSE NULL
      END,
      NEW.raw_user_meta_data->>'telefone'
    );
    
  EXCEPTION 
    WHEN unique_violation THEN
      -- If the user already exists, do nothing (avoids errors on retries)
      NULL;
    WHEN OTHERS THEN
      -- Re-raise other errors so as not to fail silently
      RAISE;
  END;
  
  RETURN NEW;
END;$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$function$
;


  create policy "Admins podem atualizar banners"
  on "public"."banners"
  as permissive
  for update
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "Admins podem deletar banners"
  on "public"."banners"
  as permissive
  for delete
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "Admins podem inserir banners"
  on "public"."banners"
  as permissive
  for insert
  to authenticated
with check ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "Admins podem ver todos os banners"
  on "public"."banners"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "Todos podem visualizar banners ativos"
  on "public"."banners"
  as permissive
  for select
  to public
using (((ativo = true) AND ((data_fim IS NULL) OR (data_fim >= CURRENT_DATE))));



  create policy "delete_modais"
  on "public"."modais_publicitarios"
  as permissive
  for delete
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "insert_modais"
  on "public"."modais_publicitarios"
  as permissive
  for insert
  to authenticated
with check ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "select_modais"
  on "public"."modais_publicitarios"
  as permissive
  for select
  to public
using ((ativo = true));



  create policy "select_modais_admin"
  on "public"."modais_publicitarios"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "update_modais"
  on "public"."modais_publicitarios"
  as permissive
  for update
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))))
with check ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))));



  create policy "Permitir adicionar review com user_id"
  on "public"."reviews"
  as permissive
  for insert
  to authenticated
with check (((auth.uid() = user_id) AND (rating >= 1) AND (rating <= 5) AND (comercio_id IS NOT NULL) AND (comentario IS NOT NULL)));



  create policy "Proprietários podem responder reviews do seu comércio"
  on "public"."reviews"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.business_owners bo
  WHERE ((bo.user_id = auth.uid()) AND (bo.business_id = reviews.comercio_id) AND (bo.is_active = true)))))
with check (((EXISTS ( SELECT 1
   FROM public.business_owners bo
  WHERE ((bo.user_id = auth.uid()) AND (bo.business_id = reviews.comercio_id) AND (bo.is_active = true)))) AND (((reply_text IS NOT NULL) AND (replied_by = auth.uid()) AND (is_business_reply = true)) OR ((reply_text IS NULL) AND (replied_by IS NULL) AND (is_business_reply = false)))));



  create policy "Admins podem ver todos os usuários"
  on "public"."usuarios"
  as permissive
  for select
  to authenticated
using (((EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true)))) OR (auth.uid() = id)));



  create policy "Usuários veem apenas seu próprio perfil"
  on "public"."usuarios"
  as permissive
  for select
  to public
using ((auth.uid() = id));



  create policy "Usuários podem ver próprio status admin"
  on "public"."admins"
  as permissive
  for select
  to authenticated
using ((auth.uid() = user_id));



  create policy "Apenas admins podem atualizar comércios"
  on "public"."comercios"
  as permissive
  for update
  to authenticated
using (public.is_admin());



  create policy "Apenas admins podem deletar comércios"
  on "public"."comercios"
  as permissive
  for delete
  to authenticated
using (public.is_admin());



  create policy "Apenas admins podem inserir comércios"
  on "public"."comercios"
  as permissive
  for insert
  to authenticated
with check (public.is_admin());



  create policy "Apenas admin pode deletar métricas"
  on "public"."modal_metricas"
  as permissive
  for delete
  to authenticated
using (("timestamp" < (now() - '1 year'::interval)));



  create policy "Métricas são imutáveis"
  on "public"."modal_metricas"
  as permissive
  for update
  to authenticated
using (false);



  create policy "Usuários autenticados podem ver métricas"
  on "public"."modal_metricas"
  as permissive
  for select
  to authenticated
using (true);



  create policy "Permitir editar propria review"
  on "public"."reviews"
  as permissive
  for update
  to authenticated
using ((auth.uid() = user_id))
with check (((auth.uid() = user_id) AND (rating >= 1) AND (rating <= 5)));



  create policy "Usuários podem atualizar próprio perfil"
  on "public"."usuarios"
  as permissive
  for update
  to authenticated
using ((auth.uid() = id))
with check ((auth.uid() = id));


CREATE TRIGGER trigger_handle_business_reply BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.handle_business_reply();

CREATE TRIGGER update_usuarios_updated_at BEFORE UPDATE ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


  create policy "Permitir delete apenas admins"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'acheiaqui-db'::text) AND (EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true))))));



  create policy "Permitir update apenas admins"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'acheiaqui-db'::text) AND (EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true))))));



  create policy "Permitir upload apenas admins"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'acheiaqui-db'::text) AND (EXISTS ( SELECT 1
   FROM public.admins
  WHERE ((admins.user_id = auth.uid()) AND (admins.ativo = true))))));



  create policy "Usuários podem atualizar própria foto"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'acheiaqui-db'::text) AND ((storage.foldername(name))[1] = 'perfis'::text)));



  create policy "Usuários podem deletar própria foto"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'acheiaqui-db'::text) AND ((storage.foldername(name))[1] = 'perfis'::text)));



  create policy "Usuários podem fazer upload de foto de perfil"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'acheiaqui-db'::text) AND ((storage.foldername(name))[1] = 'perfis'::text)));



