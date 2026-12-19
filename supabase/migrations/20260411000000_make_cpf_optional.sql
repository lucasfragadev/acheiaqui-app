-- Migration to make CPF optional and allow multiple NULL values
-- Date: 2024-01-11
-- Description: Removes the UNIQUE constraint on CPF and creates a new one that allows multiple NULLs

-- 1. Remover a constraint UNIQUE atual do CPF
ALTER TABLE "public"."usuarios" DROP CONSTRAINT IF EXISTS "usuarios_cpf_key";

-- 2. Create a partial UNIQUE constraint that only applies when CPF is not NULL
-- This allows multiple NULL values but guarantees uniqueness for filled-in CPFs
CREATE UNIQUE INDEX "usuarios_cpf_unique_when_not_null" 
ON "public"."usuarios" ("cpf") 
WHERE "cpf" IS NOT NULL AND "cpf" != '';

-- 3. Add an explanatory comment
COMMENT ON INDEX "usuarios_cpf_unique_when_not_null" IS 'Garante unicidade do CPF apenas quando preenchido, permitindo múltiplos valores NULL';

-- 4. Update the handle_new_user function to handle optional CPF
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
    CASE 
      WHEN NEW.raw_user_meta_data->>'cpf' IS NOT NULL 
           AND NEW.raw_user_meta_data->>'cpf' != '' 
      THEN NEW.raw_user_meta_data->>'cpf'
      ELSE NULL
    END,
    NEW.raw_user_meta_data->>'telefone'
  );
  RETURN NEW;
END;
$$;

-- 5. Add a comment on the function
COMMENT ON FUNCTION "public"."handle_new_user"() IS 'Trigger para criar usuário após registro no auth. CPF é opcional.';