-- =============================================
-- GROUP 1: Internal session functions
-- Nobody should call them through the REST API
-- =============================================
REVOKE EXECUTE ON FUNCTION public.clear_user_context() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_current_user_id(text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_user_context(text, boolean) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated;

-- Only service_role can call it internally
GRANT EXECUTE ON FUNCTION public.clear_user_context() TO service_role;
GRANT EXECUTE ON FUNCTION public.set_current_user_id(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_user_context(text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO service_role;

-- =============================================
-- GROUP 2: Trigger functions
-- Only the system calls them, never through the REST API
-- =============================================
REVOKE EXECUTE ON FUNCTION public.handle_business_reply() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.handle_business_reply() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- =============================================
-- GROUP 3: Business functions
-- Only authenticated users can call them
-- =============================================
REVOKE EXECUTE ON FUNCTION public.get_user_businesses(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_business_owner(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) FROM anon;

GRANT EXECUTE ON FUNCTION public.get_user_businesses(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_business_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) TO authenticated;