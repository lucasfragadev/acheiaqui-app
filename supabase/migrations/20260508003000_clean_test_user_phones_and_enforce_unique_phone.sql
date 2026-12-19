-- Enforce phone uniqueness for future signups.
--
-- Note: the original migration also ran one-off UPDATEs to clean duplicate
-- phone numbers on known test accounts. Those data fixes were removed from
-- this public copy because they contained personal data.

CREATE UNIQUE INDEX IF NOT EXISTS usuarios_telefone_unique_when_not_blank
ON public.usuarios (telefone)
WHERE telefone IS NOT NULL AND telefone <> '';

COMMENT ON INDEX public.usuarios_telefone_unique_when_not_blank IS
  'Prevents multiple user profiles from using the same required phone number.';
