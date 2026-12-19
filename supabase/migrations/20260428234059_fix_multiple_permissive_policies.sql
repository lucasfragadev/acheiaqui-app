-- =============================================================================
-- Migration: fix_multiple_permissive_policies
-- Created: 2025-04-28
-- Description: Merges duplicated permissive RLS policies on the same table/action.
--              Multiple permissive policies for the same role+action make
--              PostgreSQL run all of them on every query, even if the first one
--              has already allowed access. The solution is to merge the conditions into a
--              single policy with OR.
-- =============================================================================


-- ============ TABLE: banners (SELECT) ============
-- Merges: "Todos podem visualizar banners ativos" + "Admins podem ver todos os banners"

DROP POLICY IF EXISTS "Todos podem visualizar banners ativos" ON public.banners;
DROP POLICY IF EXISTS "Admins podem ver todos os banners" ON public.banners;

CREATE POLICY "select_banners" ON public.banners
  FOR SELECT USING (
    -- Public: active banners within their validity period
    (ativo = true AND (data_fim IS NULL OR data_fim >= CURRENT_DATE))
    OR
    -- Admins: see everything
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );


-- ============ TABLE: business_owners (SELECT) ============
-- Merges: "Proprietários podem ver próprios vínculos" + "Apenas admins podem gerenciar proprietários"

DROP POLICY IF EXISTS "Proprietários podem ver próprios vínculos" ON public.business_owners;
DROP POLICY IF EXISTS "Apenas admins podem gerenciar proprietários" ON public.business_owners;

CREATE POLICY "select_business_owners" ON public.business_owners
  FOR SELECT USING (
    -- The owner sees their own links
    user_id = (SELECT auth.uid())
    OR
    -- Admins see everything
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );

-- Recreate the ALL policy for admins without the SELECT (which is now merged)
DROP POLICY IF EXISTS "Apenas admins podem gerenciar proprietários" ON public.business_owners;

CREATE POLICY "manage_business_owners_admin" ON public.business_owners
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );


-- ============ TABLE: menu_categories (SELECT) ============
-- Merges: "Qualquer um pode ver categorias ativas" + "Proprietários podem gerenciar suas categorias"

DROP POLICY IF EXISTS "Qualquer um pode ver categorias ativas" ON public.menu_categories;
DROP POLICY IF EXISTS "Proprietários podem gerenciar suas categorias" ON public.menu_categories;

CREATE POLICY "select_menu_categories" ON public.menu_categories
  FOR SELECT USING (
    -- Public: active categories
    is_active = true
    OR
    -- Owners see their own (including inactive)
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_categories.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

-- Recreate the ALL policy for owners without the SELECT (which is now merged)
CREATE POLICY "manage_menu_categories_owner" ON public.menu_categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_categories.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );


-- ============ TABLE: menu_items (SELECT) ============
-- Merges: "Qualquer um pode ver itens disponíveis" + "Proprietários podem gerenciar seus itens"

DROP POLICY IF EXISTS "Qualquer um pode ver itens disponíveis" ON public.menu_items;
DROP POLICY IF EXISTS "Proprietários podem gerenciar seus itens" ON public.menu_items;

CREATE POLICY "select_menu_items" ON public.menu_items
  FOR SELECT USING (
    -- Public: available items
    is_available = true
    OR
    -- Owners see their own (including unavailable)
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_items.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

-- Recreate the ALL policy for owners without the SELECT (which is now merged)
CREATE POLICY "manage_menu_items_owner" ON public.menu_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_items.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );


-- ============ TABELA: modais_publicitarios (SELECT) ============
-- Unifica: "select_modais" (ativo = true) + "select_modais_admin"

DROP POLICY IF EXISTS "select_modais" ON public.modais_publicitarios;
DROP POLICY IF EXISTS "select_modais_admin" ON public.modais_publicitarios;

CREATE POLICY "select_modais" ON public.modais_publicitarios
  FOR SELECT USING (
    -- Public: active modals
    ativo = true
    OR
    -- Admins see everything
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );


-- ============ TABLE: reviews (UPDATE) ============
-- Merges: "Permitir editar propria review" + "Proprietários podem responder reviews do seu comércio"

DROP POLICY IF EXISTS "Permitir editar propria review" ON public.reviews;
DROP POLICY IF EXISTS "Proprietários podem responder reviews do seu comércio" ON public.reviews;

CREATE POLICY "update_reviews" ON public.reviews
  FOR UPDATE
  USING (
    -- The author edits their own review
    (SELECT auth.uid()) = user_id
    OR
    -- The business owner replies to reviews of their business
    EXISTS (
      SELECT 1 FROM business_owners bo
      WHERE bo.user_id = (SELECT auth.uid())
        AND bo.business_id = reviews.comercio_id
        AND bo.is_active = true
    )
  )
  WITH CHECK (
    -- The author edits the review content
    (
      (SELECT auth.uid()) = user_id
      AND rating >= 1 AND rating <= 5
    )
    OR
    -- The owner can only change the reply fields
    (
      EXISTS (
        SELECT 1 FROM business_owners bo
        WHERE bo.user_id = (SELECT auth.uid())
          AND bo.business_id = reviews.comercio_id
          AND bo.is_active = true
      )
      AND (
        (reply_text IS NOT NULL AND replied_by = (SELECT auth.uid()) AND is_business_reply = true)
        OR
        (reply_text IS NULL AND replied_by IS NULL AND is_business_reply = false)
      )
    )
  );


-- ============ TABLE: usuarios (SELECT) ============
-- Merges: "Usuários veem apenas seu próprio perfil" + "Admins podem ver todos os usuários"

DROP POLICY IF EXISTS "Usuários veem apenas seu próprio perfil" ON public.usuarios;
DROP POLICY IF EXISTS "Admins podem ver todos os usuários" ON public.usuarios;

CREATE POLICY "select_usuarios" ON public.usuarios
  FOR SELECT USING (
    -- The user sees their own profile
    (SELECT auth.uid()) = id
    OR
    -- Admins see everything
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );