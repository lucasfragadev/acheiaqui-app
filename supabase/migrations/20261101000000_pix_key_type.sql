-- Sprint 4, ticket 02: Pix key type.
-- The app now builds the Pix code from the type, instead of guessing.
-- A key without a type does not appear at checkout until the merchant chooses the type.

ALTER TABLE public.business_order_settings
  ADD COLUMN IF NOT EXISTS pix_key_type text;

ALTER TABLE public.business_order_settings
  ADD CONSTRAINT business_order_settings_pix_key_type_allowed
  CHECK (
    pix_key_type IS NULL
    OR pix_key_type IN ('cpf', 'cnpj', 'phone', 'email', 'random')
  );

-- Keys already registered: saves the type the app was already assuming when generating the Pix.
-- Digits only: 11 digits with the 3rd digit 9 is a mobile number; other 11 digits, CPF;
-- 14 digits, CNPJ. The rest (for example, 12 digits) is left without a type, so the
-- merchant can fix it in the dashboard.
UPDATE public.business_order_settings
SET pix_key_type = CASE
  WHEN btrim(pix_key) ~ '^[0-9]{2}9[0-9]{8}$' THEN 'phone'
  WHEN btrim(pix_key) ~ '^[0-9]{11}$' THEN 'cpf'
  WHEN btrim(pix_key) ~ '^[0-9]{14}$' THEN 'cnpj'
END
WHERE pix_key IS NOT NULL
  AND pix_key_type IS NULL;
