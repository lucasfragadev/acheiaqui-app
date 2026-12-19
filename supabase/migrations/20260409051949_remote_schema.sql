


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."clear_user_context"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$BEGIN
  PERFORM set_config('app.current_user_id', '', true);
  PERFORM set_config('app.allow_user_update', 'false', true);
END;$$;


ALTER FUNCTION "public"."clear_user_context"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.usuarios (id, nome, email, cpf, telefone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'cpf',
    NEW.raw_user_meta_data->>'telefone'
  );
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
      and ativo = true
  );
$$;


ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."relatorio_modal_metricas"("modal_id_param" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$DECLARE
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
END;$$;


ALTER FUNCTION "public"."relatorio_modal_metricas"("modal_id_param" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_current_user_id"("user_id" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$BEGIN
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
END;$_$;


ALTER FUNCTION "public"."set_current_user_id"("user_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_user_context"("user_id" "text", "allow_update" boolean DEFAULT false) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$BEGIN
  -- Validate UUID format
  IF user_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid user ID format';
  END IF;
  
  -- Set configurations
  PERFORM set_config('app.current_user_id', user_id, true);
  PERFORM set_config('app.allow_user_update', allow_update::text, true);
END;$_$;


ALTER FUNCTION "public"."set_user_context"("user_id" "text", "allow_update" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."admins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "email" "text" NOT NULL,
    "nome" "text" NOT NULL,
    "cargo" "text" DEFAULT 'admin'::"text",
    "ativo" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."admins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."banners" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "titulo" "text",
    "subtitulo" "text" DEFAULT ''::"text",
    "imagem" "text" DEFAULT ''::"text",
    "link" "text" DEFAULT ''::"text",
    "cor_fundo" "text" DEFAULT '#3B82F6'::"text",
    "cor_texto" "text" DEFAULT '#FFFFFF'::"text",
    "ordem" integer DEFAULT 0,
    "ativo" boolean DEFAULT true,
    "data_inicio" "date" DEFAULT CURRENT_DATE,
    "data_fim" "date",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "imagem_fundo" "text" DEFAULT ''::"text",
    "link_url" "text"
);


ALTER TABLE "public"."banners" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."comercios" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nome" "text" NOT NULL,
    "categoria" "text" NOT NULL,
    "descricao" "text" DEFAULT ''::"text",
    "endereco" "text" NOT NULL,
    "bairro" "text" DEFAULT ''::"text",
    "telefone" "text" DEFAULT ''::"text",
    "whatsapp" "text" DEFAULT ''::"text",
    "horario" "text" DEFAULT ''::"text",
    "imagem_url" "text" DEFAULT ''::"text",
    "latitude" numeric(10,8),
    "longitude" numeric(11,8),
    "ativo" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "rating_media" numeric(3,2) DEFAULT 0,
    "total_avaliacoes" integer DEFAULT 0,
    "website" "text" DEFAULT ''::"text",
    "instagram" "text" DEFAULT ''::"text",
    "diretorio_google" "text" DEFAULT ''::"text",
    "destaque" boolean DEFAULT false,
    "tipo_destaque" "text" DEFAULT 'nenhum'::"text",
    "destaque_expira_em" "date",
    "tags" "text" DEFAULT ''::"text",
    "imagens_extras" "text"
);


ALTER TABLE "public"."comercios" OWNER TO "postgres";


COMMENT ON COLUMN "public"."comercios"."destaque" IS 'Se o comércio está em destaque (pago)';



COMMENT ON COLUMN "public"."comercios"."tipo_destaque" IS 'Tipo: nenhum, categoria, geral, premium';



COMMENT ON COLUMN "public"."comercios"."destaque_expira_em" IS 'Data de expiração do destaque';



COMMENT ON COLUMN "public"."comercios"."tags" IS 'Palavras-chave para busca: produtos, serviços, ingredientes';



CREATE TABLE IF NOT EXISTS "public"."favoritos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "usuario_id" "uuid" NOT NULL,
    "comercio_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."favoritos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."modais_publicitarios" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "comercio_id" "uuid",
    "titulo" "text" NOT NULL,
    "subtitulo" "text",
    "descricao" "text",
    "imagem_url" "text",
    "link_destino" "text",
    "cor_fundo" "text" DEFAULT '#3B82F6'::"text",
    "cor_texto" "text" DEFAULT '#FFFFFF'::"text",
    "data_inicio" timestamp with time zone DEFAULT "now"(),
    "data_fim" timestamp with time zone,
    "ativo" boolean DEFAULT true,
    "prioridade" integer DEFAULT 1,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "frequencia_exibicao" integer DEFAULT 1,
    "delay_exibicao" integer DEFAULT 3000,
    "ordem" integer DEFAULT 0
);


ALTER TABLE "public"."modais_publicitarios" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."modal_metricas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "modal_id" "uuid",
    "tipo_evento" "text" NOT NULL,
    "user_agent" "text",
    "ip_address" "inet",
    "usuario_id" "uuid",
    "timestamp" timestamp with time zone DEFAULT "now"(),
    "dados_extras" "jsonb"
);


ALTER TABLE "public"."modal_metricas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reviews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "comercio_id" "uuid" NOT NULL,
    "rating" integer NOT NULL,
    "comentario" "text" DEFAULT ''::"text",
    "nome_usuario" "text" DEFAULT 'Anônimo'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    CONSTRAINT "reviews_rating_check" CHECK ((("rating" >= 1) AND ("rating" <= 5)))
);


ALTER TABLE "public"."reviews" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."usuarios" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nome" "text" NOT NULL,
    "email" "text" NOT NULL,
    "cpf" "text",
    "telefone" "text",
    "data_nascimento" "date",
    "genero" "text",
    "endereco" "text" DEFAULT ''::"text",
    "bairro" "text" DEFAULT ''::"text",
    "cep" "text" DEFAULT ''::"text",
    "profissao" "text" DEFAULT ''::"text",
    "bio" "text" DEFAULT ''::"text",
    "foto_perfil" "text" DEFAULT ''::"text",
    "preferencias_notificacao" boolean DEFAULT true,
    "aceita_promocoes" boolean DEFAULT true,
    "ativo" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."usuarios" OWNER TO "postgres";


ALTER TABLE ONLY "public"."admins"
    ADD CONSTRAINT "admins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."banners"
    ADD CONSTRAINT "banners_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."comercios"
    ADD CONSTRAINT "comercios_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."favoritos"
    ADD CONSTRAINT "favoritos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."favoritos"
    ADD CONSTRAINT "favoritos_usuario_id_comercio_id_key" UNIQUE ("usuario_id", "comercio_id");



ALTER TABLE ONLY "public"."modais_publicitarios"
    ADD CONSTRAINT "modais_publicitarios_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."modal_metricas"
    ADD CONSTRAINT "modal_metricas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_cpf_key" UNIQUE ("cpf");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_comercios_categoria" ON "public"."comercios" USING "btree" ("categoria") WHERE ("ativo" = true);



CREATE INDEX "idx_comercios_destaque" ON "public"."comercios" USING "btree" ("destaque", "tipo_destaque") WHERE ("ativo" = true);



CREATE INDEX "idx_comercios_location" ON "public"."comercios" USING "btree" ("latitude", "longitude") WHERE ("ativo" = true);



CREATE INDEX "idx_comercios_tags" ON "public"."comercios" USING "gin" ("to_tsvector"('"portuguese"'::"regconfig", "tags"));



CREATE INDEX "idx_favoritos_comercio" ON "public"."favoritos" USING "btree" ("comercio_id");



CREATE INDEX "idx_favoritos_usuario" ON "public"."favoritos" USING "btree" ("usuario_id");



CREATE INDEX "idx_favoritos_usuario_comercio" ON "public"."favoritos" USING "btree" ("usuario_id", "comercio_id");



CREATE INDEX "idx_modal_metricas_modal_id" ON "public"."modal_metricas" USING "btree" ("modal_id");



CREATE INDEX "idx_modal_metricas_timestamp" ON "public"."modal_metricas" USING "btree" ("timestamp");



CREATE INDEX "idx_modal_metricas_tipo_evento" ON "public"."modal_metricas" USING "btree" ("tipo_evento");



CREATE INDEX "idx_modal_metricas_usuario_id" ON "public"."modal_metricas" USING "btree" ("usuario_id");



CREATE INDEX "idx_reviews_comercio_id" ON "public"."reviews" USING "btree" ("comercio_id");



CREATE INDEX "idx_reviews_comercio_rating" ON "public"."reviews" USING "btree" ("comercio_id", "rating");



CREATE INDEX "idx_reviews_created_at" ON "public"."reviews" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_reviews_user_comercio" ON "public"."reviews" USING "btree" ("user_id", "comercio_id");



CREATE INDEX "idx_reviews_user_id" ON "public"."reviews" USING "btree" ("user_id");



CREATE INDEX "idx_usuarios_cpf" ON "public"."usuarios" USING "btree" ("cpf");



CREATE INDEX "idx_usuarios_email" ON "public"."usuarios" USING "btree" ("email");



CREATE OR REPLACE TRIGGER "update_usuarios_updated_at" BEFORE UPDATE ON "public"."usuarios" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."admins"
    ADD CONSTRAINT "admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."usuarios"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."favoritos"
    ADD CONSTRAINT "favoritos_comercio_id_fkey" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."favoritos"
    ADD CONSTRAINT "favoritos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."modais_publicitarios"
    ADD CONSTRAINT "modais_publicitarios_comercio_id_fkey" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id");



ALTER TABLE ONLY "public"."modal_metricas"
    ADD CONSTRAINT "modal_metricas_modal_id_fkey" FOREIGN KEY ("modal_id") REFERENCES "public"."modais_publicitarios"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."modal_metricas"
    ADD CONSTRAINT "modal_metricas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id");



ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_comercio_id_fkey" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercios"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Apenas admin pode deletar métricas" ON "public"."modal_metricas" FOR DELETE TO "authenticated" USING (("timestamp" < ("now"() - '1 year'::interval)));



CREATE POLICY "Apenas admins podem atualizar comércios" ON "public"."comercios" FOR UPDATE USING ("public"."is_admin"());



CREATE POLICY "Apenas admins podem deletar comércios" ON "public"."comercios" FOR DELETE USING ("public"."is_admin"());



CREATE POLICY "Apenas admins podem inserir comércios" ON "public"."comercios" FOR INSERT WITH CHECK ("public"."is_admin"());



CREATE POLICY "Apenas sistema pode inserir usuários" ON "public"."usuarios" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Inserir métricas com validação" ON "public"."modal_metricas" FOR INSERT WITH CHECK ((("modal_id" IS NOT NULL) AND ("tipo_evento" = ANY (ARRAY['visualizacao'::"text", 'clique'::"text", 'fechamento'::"text"])) AND (EXISTS ( SELECT 1
   FROM "public"."modais_publicitarios"
  WHERE (("modais_publicitarios"."id" = "modal_metricas"."modal_id") AND ("modais_publicitarios"."ativo" = true))))));



CREATE POLICY "Métricas são imutáveis" ON "public"."modal_metricas" FOR UPDATE TO "authenticated" USING (false);



CREATE POLICY "Permitir adicionar review com user_id" ON "public"."reviews" FOR INSERT WITH CHECK ((("user_id" IS NOT NULL) AND ("rating" >= 1) AND ("rating" <= 5) AND ("comercio_id" IS NOT NULL) AND ("comentario" IS NOT NULL)));



CREATE POLICY "Permitir deletar propria review" ON "public"."reviews" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Permitir editar propria review" ON "public"."reviews" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK ((("auth"."uid"() = "user_id") AND ("rating" >= 1) AND ("rating" <= 5)));



CREATE POLICY "Qualquer pessoa pode visualizar comércios ativos" ON "public"."comercios" FOR SELECT USING (("ativo" = true));



CREATE POLICY "Qualquer um pode ler reviews" ON "public"."reviews" FOR SELECT USING (true);



CREATE POLICY "Todos podem ver modais ativos" ON "public"."modais_publicitarios" FOR SELECT USING (("ativo" = true));



CREATE POLICY "Todos podem visualizar banners ativos" ON "public"."banners" FOR SELECT USING ((("ativo" = true) AND (("data_fim" IS NULL) OR ("data_fim" >= CURRENT_DATE))));



CREATE POLICY "Usuarios podem adicionar aos proprios favoritos" ON "public"."favoritos" FOR INSERT WITH CHECK ((("auth"."uid"() = "usuario_id") AND ("comercio_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."comercios" "c"
  WHERE (("c"."id" = "favoritos"."comercio_id") AND ("c"."ativo" = true))))));



CREATE POLICY "Usuarios podem remover dos proprios favoritos" ON "public"."favoritos" FOR DELETE USING (("auth"."uid"() = "usuario_id"));



CREATE POLICY "Usuarios podem visualizar proprios favoritos" ON "public"."favoritos" FOR SELECT USING (("auth"."uid"() = "usuario_id"));



CREATE POLICY "Usuários autenticados podem ver métricas" ON "public"."modal_metricas" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Usuários podem atualizar próprio perfil" ON "public"."usuarios" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Usuários podem ver próprio status admin" ON "public"."admins" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Usuários podem visualizar perfis ativos" ON "public"."usuarios" FOR SELECT USING (("ativo" = true));



ALTER TABLE "public"."admins" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."banners" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."comercios" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."favoritos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."modais_publicitarios" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."modal_metricas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reviews" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."usuarios" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."clear_user_context"() TO "anon";
GRANT ALL ON FUNCTION "public"."clear_user_context"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."clear_user_context"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."relatorio_modal_metricas"("modal_id_param" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."relatorio_modal_metricas"("modal_id_param" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."relatorio_modal_metricas"("modal_id_param" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_current_user_id"("user_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."set_current_user_id"("user_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_current_user_id"("user_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_user_context"("user_id" "text", "allow_update" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."set_user_context"("user_id" "text", "allow_update" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_user_context"("user_id" "text", "allow_update" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";


















GRANT ALL ON TABLE "public"."admins" TO "anon";
GRANT ALL ON TABLE "public"."admins" TO "authenticated";
GRANT ALL ON TABLE "public"."admins" TO "service_role";



GRANT ALL ON TABLE "public"."banners" TO "anon";
GRANT ALL ON TABLE "public"."banners" TO "authenticated";
GRANT ALL ON TABLE "public"."banners" TO "service_role";



GRANT ALL ON TABLE "public"."comercios" TO "anon";
GRANT ALL ON TABLE "public"."comercios" TO "authenticated";
GRANT ALL ON TABLE "public"."comercios" TO "service_role";



GRANT ALL ON TABLE "public"."favoritos" TO "anon";
GRANT ALL ON TABLE "public"."favoritos" TO "authenticated";
GRANT ALL ON TABLE "public"."favoritos" TO "service_role";



GRANT ALL ON TABLE "public"."modais_publicitarios" TO "anon";
GRANT ALL ON TABLE "public"."modais_publicitarios" TO "authenticated";
GRANT ALL ON TABLE "public"."modais_publicitarios" TO "service_role";



GRANT ALL ON TABLE "public"."modal_metricas" TO "anon";
GRANT ALL ON TABLE "public"."modal_metricas" TO "authenticated";
GRANT ALL ON TABLE "public"."modal_metricas" TO "service_role";



GRANT ALL ON TABLE "public"."reviews" TO "anon";
GRANT ALL ON TABLE "public"."reviews" TO "authenticated";
GRANT ALL ON TABLE "public"."reviews" TO "service_role";



GRANT ALL ON TABLE "public"."usuarios" TO "anon";
GRANT ALL ON TABLE "public"."usuarios" TO "authenticated";
GRANT ALL ON TABLE "public"."usuarios" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";



































drop extension if exists "pg_net";

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


  create policy "Permitir upload de imagem de perfil"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'acheiaqui-db'::text) AND ((storage.foldername(name))[1] = 'perfis'::text)));



  create policy "Usuários podem deletar suas imagens"
  on "storage"."objects"
  as permissive
  for delete
  to public
using (((bucket_id = 'acheiaqui-db'::text) AND (auth.role() = 'authenticated'::text)));



