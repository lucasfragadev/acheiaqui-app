-- SECURITY: internal trigger/helper functions must not be callable through
-- PostgREST RPC. Trigger execution does not require anon/authenticated EXECUTE.

REVOKE EXECUTE ON FUNCTION public.enforce_banners_url_scope()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_comercios_public_url_scope()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_modais_publicitarios_url_scope()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.is_safe_public_image_url(text, text)
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.is_valid_payment_receipt_url(text, uuid, uuid)
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.is_valid_profile_image_url(text, uuid)
FROM PUBLIC, anon, authenticated;
