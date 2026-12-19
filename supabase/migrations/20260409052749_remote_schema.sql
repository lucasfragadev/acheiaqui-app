drop trigger if exists "update_usuarios_updated_at" on "public"."usuarios";

drop policy "Todos podem visualizar banners ativos" on "public"."banners";

drop policy "Permitir adicionar review com user_id" on "public"."reviews";

drop policy "Usuários podem ver próprio status admin" on "public"."admins";

drop policy "Apenas admins podem atualizar comércios" on "public"."comercios";

drop policy "Apenas admins podem deletar comércios" on "public"."comercios";

drop policy "Apenas admins podem inserir comércios" on "public"."comercios";

drop policy "Apenas admin pode deletar métricas" on "public"."modal_metricas";

drop policy "Métricas são imutáveis" on "public"."modal_metricas";

drop policy "Usuários autenticados podem ver métricas" on "public"."modal_metricas";

drop policy "Usuários podem atualizar próprio perfil" on "public"."usuarios";

alter table "public"."favoritos" drop constraint "favoritos_usuario_id_comercio_id_key";

alter table "public"."modais_publicitarios" drop constraint "modais_publicitarios_comercio_id_fkey";

alter table "public"."modal_metricas" drop constraint "modal_metricas_usuario_id_fkey";

alter table "public"."admins" drop constraint "admins_user_id_fkey";

drop function if exists "public"."clear_user_context"();

drop function if exists "public"."is_admin"();

drop function if exists "public"."relatorio_modal_metricas"(modal_id_param uuid);

drop function if exists "public"."set_current_user_id"(user_id text);

drop function if exists "public"."set_user_context"(user_id text, allow_update boolean);

drop function if exists "public"."update_updated_at_column"();

drop index if exists "public"."favoritos_usuario_id_comercio_id_key";

drop index if exists "public"."idx_comercios_categoria";

drop index if exists "public"."idx_comercios_destaque";

drop index if exists "public"."idx_comercios_location";

drop index if exists "public"."idx_comercios_tags";

drop index if exists "public"."idx_favoritos_comercio";

drop index if exists "public"."idx_favoritos_usuario";

drop index if exists "public"."idx_favoritos_usuario_comercio";

drop index if exists "public"."idx_modal_metricas_modal_id";

drop index if exists "public"."idx_modal_metricas_timestamp";

drop index if exists "public"."idx_modal_metricas_tipo_evento";

drop index if exists "public"."idx_modal_metricas_usuario_id";

drop index if exists "public"."idx_reviews_comercio_id";

drop index if exists "public"."idx_reviews_comercio_rating";

drop index if exists "public"."idx_reviews_created_at";

drop index if exists "public"."idx_reviews_user_comercio";

drop index if exists "public"."idx_reviews_user_id";

drop index if exists "public"."idx_usuarios_cpf";

drop index if exists "public"."idx_usuarios_email";

alter table "public"."admins" alter column "user_id" set not null;

alter table "public"."banners" alter column "data_inicio" drop default;

alter table "public"."banners" alter column "imagem" drop default;

alter table "public"."banners" alter column "imagem_fundo" drop default;

alter table "public"."banners" alter column "link" drop default;

alter table "public"."banners" alter column "ordem" set default 1;

alter table "public"."banners" alter column "subtitulo" drop default;

alter table "public"."comercios" alter column "bairro" drop default;

alter table "public"."comercios" alter column "descricao" drop default;

alter table "public"."comercios" alter column "diretorio_google" drop default;

alter table "public"."comercios" alter column "horario" drop default;

alter table "public"."comercios" alter column "imagem_url" drop default;

alter table "public"."comercios" alter column "instagram" drop default;

alter table "public"."comercios" alter column "latitude" set data type numeric using "latitude"::numeric;

alter table "public"."comercios" alter column "longitude" set data type numeric using "longitude"::numeric;

alter table "public"."comercios" alter column "rating_media" set data type numeric using "rating_media"::numeric;

alter table "public"."comercios" alter column "tags" drop default;

alter table "public"."comercios" alter column "telefone" drop default;

alter table "public"."comercios" alter column "tipo_destaque" drop default;

alter table "public"."comercios" alter column "website" drop default;

alter table "public"."comercios" alter column "whatsapp" drop default;

alter table "public"."modais_publicitarios" alter column "cor_fundo" drop default;

alter table "public"."modais_publicitarios" alter column "cor_texto" drop default;

alter table "public"."modais_publicitarios" alter column "data_inicio" drop default;

alter table "public"."modais_publicitarios" alter column "ordem" set default 1;

alter table "public"."reviews" alter column "comentario" drop default;

alter table "public"."reviews" alter column "nome_usuario" drop default;

CREATE UNIQUE INDEX favoritos_usuario_comercio_key ON public.favoritos USING btree (usuario_id, comercio_id);

alter table "public"."favoritos" add constraint "favoritos_usuario_comercio_key" UNIQUE using index "favoritos_usuario_comercio_key";

alter table "public"."modais_publicitarios" add constraint "modais_comercio_id_fkey" FOREIGN KEY (comercio_id) REFERENCES public.comercios(id) ON DELETE SET NULL not valid;

alter table "public"."modais_publicitarios" validate constraint "modais_comercio_id_fkey";

alter table "public"."modal_metricas" add constraint "modal_metricas_tipo_check" CHECK ((tipo_evento = ANY (ARRAY['visualizacao'::text, 'clique'::text, 'fechamento'::text]))) not valid;

alter table "public"."modal_metricas" validate constraint "modal_metricas_tipo_check";

alter table "public"."admins" add constraint "admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."admins" validate constraint "admins_user_id_fkey";


  create policy "Banners são públicos para leitura"
  on "public"."banners"
  as permissive
  for select
  to public
using (true);



  create policy "Permitir adicionar review"
  on "public"."reviews"
  as permissive
  for insert
  to public
with check (((user_id IS NOT NULL) AND (rating >= 1) AND (rating <= 5) AND (comercio_id IS NOT NULL) AND (comentario IS NOT NULL)));



  create policy "Usuários podem ver próprio status admin"
  on "public"."admins"
  as permissive
  for select
  to public
using ((auth.uid() = user_id));



  create policy "Apenas admins podem atualizar comércios"
  on "public"."comercios"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE (admins.user_id = auth.uid()))));



  create policy "Apenas admins podem deletar comércios"
  on "public"."comercios"
  as permissive
  for delete
  to public
using ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE (admins.user_id = auth.uid()))));



  create policy "Apenas admins podem inserir comércios"
  on "public"."comercios"
  as permissive
  for insert
  to public
with check ((EXISTS ( SELECT 1
   FROM public.admins
  WHERE (admins.user_id = auth.uid()))));



  create policy "Apenas admin pode deletar métricas"
  on "public"."modal_metricas"
  as permissive
  for delete
  to public
using (("timestamp" < (now() - '1 year'::interval)));



  create policy "Métricas são imutáveis"
  on "public"."modal_metricas"
  as permissive
  for update
  to public
using (false);



  create policy "Usuários autenticados podem ver métricas"
  on "public"."modal_metricas"
  as permissive
  for select
  to public
using (true);



  create policy "Usuários podem atualizar próprio perfil"
  on "public"."usuarios"
  as permissive
  for update
  to public
using ((auth.uid() = id))
with check ((auth.uid() = id));


drop policy "Permitir upload de imagem de perfil" on "storage"."objects";

drop policy "Usuários podem deletar suas imagens" on "storage"."objects";


