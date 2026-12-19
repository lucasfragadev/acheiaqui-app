-- Keep signup low-friction while preventing duplicate user identities.
-- E-mail remains the Supabase Auth login identifier; phone is mandatory in
-- handle_new_user(); CPF is optional but unique when present.

CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_lower_unique
ON public.usuarios (lower(email));

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.usuarios
    WHERE telefone IS NOT NULL AND telefone <> ''
    GROUP BY telefone
    HAVING count(*) > 1
  ) THEN
    RAISE NOTICE
      'usuarios_telefone_unique_when_not_blank was not created because duplicate phone numbers exist.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS usuarios_telefone_unique_when_not_blank
    ON public.usuarios (telefone)
    WHERE telefone IS NOT NULL AND telefone <> '';
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'usuarios'
      AND indexname IN (
        'usuarios_cpf_unique_when_not_null',
        'usuarios_cpf_unique_when_not_blank'
      )
  ) THEN
    CREATE UNIQUE INDEX usuarios_cpf_unique_when_not_blank
    ON public.usuarios (cpf)
    WHERE cpf IS NOT NULL AND cpf <> '';
  END IF;
END;
$$;

COMMENT ON INDEX public.usuarios_email_lower_unique IS
  'Prevents duplicate user profile e-mails regardless of casing.';

DO $$
BEGIN
  IF to_regclass('public.usuarios_telefone_unique_when_not_blank') IS NOT NULL THEN
    COMMENT ON INDEX public.usuarios_telefone_unique_when_not_blank IS
      'Prevents multiple user profiles from using the same required phone number.';
  END IF;
END;
$$;
