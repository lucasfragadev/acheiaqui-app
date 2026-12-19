-- =============================================================================
-- Migration: fix_rls_auth_performance
-- Created: 2025-04-28
-- Description: Fixes "Auth RLS Initialization Plan" warnings by replacing
--              direct calls to auth.uid() with (SELECT auth.uid()) so that
--              PostgreSQL evaluates the function once per query, and not once
--              per row — improving performance at scale.
-- =============================================================================


-- ============ TABELA: admins ============

DROP POLICY IF EXISTS "Usuários podem ver próprio status admin" ON public.admins;
CREATE POLICY "Usuários podem ver próprio status admin" ON public.admins
  FOR SELECT USING ((SELECT auth.uid()) = user_id);


-- ============ TABELA: banners ============

DROP POLICY IF EXISTS "Admins podem atualizar banners" ON public.banners;
CREATE POLICY "Admins podem atualizar banners" ON public.banners
  FOR UPDATE USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "Admins podem deletar banners" ON public.banners;
CREATE POLICY "Admins podem deletar banners" ON public.banners
  FOR DELETE USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "Admins podem inserir banners" ON public.banners;
CREATE POLICY "Admins podem inserir banners" ON public.banners
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "Admins podem ver todos os banners" ON public.banners;
CREATE POLICY "Admins podem ver todos os banners" ON public.banners
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));


-- ============ TABELA: business_owners ============

DROP POLICY IF EXISTS "Apenas admins podem gerenciar proprietários" ON public.business_owners;
CREATE POLICY "Apenas admins podem gerenciar proprietários" ON public.business_owners
  FOR ALL USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "Proprietários podem ver próprios vínculos" ON public.business_owners;
CREATE POLICY "Proprietários podem ver próprios vínculos" ON public.business_owners
  FOR SELECT USING (user_id = (SELECT auth.uid()));


-- ============ TABELA: comercios ============

DROP POLICY IF EXISTS "Apenas admins podem atualizar comércios" ON public.comercios;
CREATE POLICY "Apenas admins podem atualizar comércios" ON public.comercios
  FOR UPDATE
  USING ((SELECT auth.uid()) IN (SELECT admins.user_id FROM admins WHERE admins.ativo = true))
  WITH CHECK ((SELECT auth.uid()) IN (SELECT admins.user_id FROM admins WHERE admins.ativo = true));

DROP POLICY IF EXISTS "Apenas admins podem deletar comércios" ON public.comercios;
CREATE POLICY "Apenas admins podem deletar comércios" ON public.comercios
  FOR DELETE USING ((SELECT auth.uid()) IN (
    SELECT admins.user_id FROM admins WHERE admins.ativo = true
  ));

DROP POLICY IF EXISTS "Apenas admins podem inserir comércios" ON public.comercios;
CREATE POLICY "Apenas admins podem inserir comércios" ON public.comercios
  FOR INSERT WITH CHECK ((SELECT auth.uid()) IN (
    SELECT admins.user_id FROM admins WHERE admins.ativo = true
  ));

DROP POLICY IF EXISTS "Qualquer pessoa pode visualizar comércios ativos" ON public.comercios;
CREATE POLICY "Qualquer pessoa pode visualizar comércios ativos" ON public.comercios
  FOR SELECT USING (
    ativo = true OR (SELECT auth.uid()) IN (
      SELECT admins.user_id FROM admins WHERE admins.ativo = true
    )
  );


-- ============ TABELA: favoritos ============

DROP POLICY IF EXISTS "Usuarios podem adicionar aos proprios favoritos" ON public.favoritos;
CREATE POLICY "Usuarios podem adicionar aos proprios favoritos" ON public.favoritos
  FOR INSERT WITH CHECK (
    (SELECT auth.uid()) = usuario_id
    AND comercio_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM comercios c
      WHERE c.id = favoritos.comercio_id AND c.ativo = true
    )
  );

DROP POLICY IF EXISTS "Usuarios podem remover dos proprios favoritos" ON public.favoritos;
CREATE POLICY "Usuarios podem remover dos proprios favoritos" ON public.favoritos
  FOR DELETE USING ((SELECT auth.uid()) = usuario_id);

DROP POLICY IF EXISTS "Usuarios podem visualizar proprios favoritos" ON public.favoritos;
CREATE POLICY "Usuarios podem visualizar proprios favoritos" ON public.favoritos
  FOR SELECT USING ((SELECT auth.uid()) = usuario_id);


-- ============ TABELA: menu_categories ============

DROP POLICY IF EXISTS "Proprietários podem gerenciar suas categorias" ON public.menu_categories;
CREATE POLICY "Proprietários podem gerenciar suas categorias" ON public.menu_categories
  FOR ALL USING (EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = menu_categories.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  ));


-- ============ TABELA: menu_items ============

DROP POLICY IF EXISTS "Proprietários podem gerenciar seus itens" ON public.menu_items;
CREATE POLICY "Proprietários podem gerenciar seus itens" ON public.menu_items
  FOR ALL USING (EXISTS (
    SELECT 1 FROM business_owners
    WHERE business_owners.business_id = menu_items.business_id
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  ));


-- ============ TABELA: modais_publicitarios ============

DROP POLICY IF EXISTS "delete_modais" ON public.modais_publicitarios;
CREATE POLICY "delete_modais" ON public.modais_publicitarios
  FOR DELETE USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "insert_modais" ON public.modais_publicitarios;
CREATE POLICY "insert_modais" ON public.modais_publicitarios
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "select_modais_admin" ON public.modais_publicitarios;
CREATE POLICY "select_modais_admin" ON public.modais_publicitarios
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "update_modais" ON public.modais_publicitarios;
CREATE POLICY "update_modais" ON public.modais_publicitarios
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));


-- ============ TABELA: modal_metricas ============

DROP POLICY IF EXISTS "Apenas admin pode deletar métricas" ON public.modal_metricas;
CREATE POLICY "Apenas admin pode deletar métricas" ON public.modal_metricas
  FOR DELETE USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));

DROP POLICY IF EXISTS "Apenas admins podem ver métricas" ON public.modal_metricas;
CREATE POLICY "Apenas admins podem ver métricas" ON public.modal_metricas
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
  ));


-- ============ TABELA: reviews ============

DROP POLICY IF EXISTS "Permitir adicionar review com user_id" ON public.reviews;
CREATE POLICY "Permitir adicionar review com user_id" ON public.reviews
  FOR INSERT WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND rating >= 1 AND rating <= 5
    AND comercio_id IS NOT NULL
    AND comentario IS NOT NULL
  );

DROP POLICY IF EXISTS "Permitir deletar review (própria ou admin)" ON public.reviews;
CREATE POLICY "Permitir deletar review (própria ou admin)" ON public.reviews
  FOR DELETE USING (
    (SELECT auth.uid()) = user_id
    OR EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );

DROP POLICY IF EXISTS "Permitir editar propria review" ON public.reviews;
CREATE POLICY "Permitir editar propria review" ON public.reviews
  FOR UPDATE
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id AND rating >= 1 AND rating <= 5);

DROP POLICY IF EXISTS "Proprietários podem responder reviews do seu comércio" ON public.reviews;
CREATE POLICY "Proprietários podem responder reviews do seu comércio" ON public.reviews
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM business_owners bo
    WHERE bo.user_id = (SELECT auth.uid())
      AND bo.business_id = reviews.comercio_id
      AND bo.is_active = true
  ))
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM business_owners bo
      WHERE bo.user_id = (SELECT auth.uid())
        AND bo.business_id = reviews.comercio_id
        AND bo.is_active = true
    )
    AND (
      (reply_text IS NOT NULL AND replied_by = (SELECT auth.uid()) AND is_business_reply = true)
      OR (reply_text IS NULL AND replied_by IS NULL AND is_business_reply = false)
    )
  );


-- ============ TABELA: usuarios ============

DROP POLICY IF EXISTS "Admins podem ver todos os usuários" ON public.usuarios;
CREATE POLICY "Admins podem ver todos os usuários" ON public.usuarios
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
    OR (SELECT auth.uid()) = id
  );

DROP POLICY IF EXISTS "Apenas sistema pode inserir usuários" ON public.usuarios;
CREATE POLICY "Apenas sistema pode inserir usuários" ON public.usuarios
  FOR INSERT WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Usuários podem atualizar próprio perfil" ON public.usuarios;
CREATE POLICY "Usuários podem atualizar próprio perfil" ON public.usuarios
  FOR UPDATE
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Usuários veem apenas seu próprio perfil" ON public.usuarios;
CREATE POLICY "Usuários veem apenas seu próprio perfil" ON public.usuarios
  FOR SELECT USING ((SELECT auth.uid()) = id);