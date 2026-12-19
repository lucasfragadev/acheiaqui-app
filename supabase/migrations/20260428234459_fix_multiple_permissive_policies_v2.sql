-- =============================================================================
-- Migration: fix_multiple_permissive_policies_v2
-- Created: 2025-04-28
-- Description: Fixes the remaining warnings caused by FOR ALL policies that
--              include SELECT and conflict with the merged SELECT policy.
--              The solution is to replace FOR ALL with explicit
--              INSERT, UPDATE and DELETE policies, keeping only one SELECT policy.
-- =============================================================================


-- ============ TABLE: business_owners ============
-- Problem: manage_business_owners_admin (FOR ALL) includes SELECT
--           conflicting with select_business_owners

DROP POLICY IF EXISTS "manage_business_owners_admin" ON public.business_owners;

CREATE POLICY "insert_business_owners_admin" ON public.business_owners
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );

CREATE POLICY "update_business_owners_admin" ON public.business_owners
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );

CREATE POLICY "delete_business_owners_admin" ON public.business_owners
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );


-- ============ TABLE: menu_categories ============
-- Problem: manage_menu_categories_owner (FOR ALL) includes SELECT
--           conflicting with select_menu_categories

DROP POLICY IF EXISTS "manage_menu_categories_owner" ON public.menu_categories;

CREATE POLICY "insert_menu_categories_owner" ON public.menu_categories
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_categories.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

CREATE POLICY "update_menu_categories_owner" ON public.menu_categories
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_categories.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

CREATE POLICY "delete_menu_categories_owner" ON public.menu_categories
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_categories.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );


-- ============ TABLE: menu_items ============
-- Problem: manage_menu_items_owner (FOR ALL) includes SELECT
--           conflicting with select_menu_items

DROP POLICY IF EXISTS "manage_menu_items_owner" ON public.menu_items;

CREATE POLICY "insert_menu_items_owner" ON public.menu_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_items.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

CREATE POLICY "update_menu_items_owner" ON public.menu_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_items.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );

CREATE POLICY "delete_menu_items_owner" ON public.menu_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM business_owners
      WHERE business_owners.business_id = menu_items.business_id
        AND business_owners.user_id = (SELECT auth.uid())
        AND business_owners.is_active = true
    )
  );