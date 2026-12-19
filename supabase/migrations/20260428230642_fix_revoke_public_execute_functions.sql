-- Revoke from PUBLIC (which automatically covers anon + authenticated)
REVOKE EXECUTE ON FUNCTION public.clear_user_context() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_current_user_id(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_user_context(text, boolean) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_business_reply() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_businesses(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_business_owner(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) FROM PUBLIC;

-- Re-grant only to those who should have access
GRANT EXECUTE ON FUNCTION public.get_user_businesses(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_business_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.relatorio_modal_metricas(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.clear_user_context() TO service_role;
GRANT EXECUTE ON FUNCTION public.set_current_user_id(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_user_context(text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_business_reply() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;