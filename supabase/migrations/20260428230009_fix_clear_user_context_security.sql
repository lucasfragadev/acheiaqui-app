-- Fix: clear_user_context must not be executable by unauthenticated users
-- It is an internal session-control function

-- Revoga acesso do role anon
REVOKE EXECUTE ON FUNCTION public.clear_user_context() FROM anon;

-- Ensures only authenticated and service_role can call it
GRANT EXECUTE ON FUNCTION public.clear_user_context() TO authenticated;
GRANT EXECUTE ON FUNCTION public.clear_user_context() TO service_role;