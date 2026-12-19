-- Migration: Create business_owners table
-- Tabela criada manualmente no painel, agora versionada

CREATE TABLE business_owners (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  is_active boolean DEFAULT true,
  linked_by uuid NOT NULL,
  linked_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE (business_id, user_id)
);

-- Indexes
CREATE INDEX idx_business_owners_user_id ON business_owners(user_id);
CREATE INDEX idx_business_owners_business_id ON business_owners(business_id);
CREATE INDEX idx_business_owners_active ON business_owners(is_active) WHERE is_active = true;

-- RLS
ALTER TABLE business_owners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Apenas admins podem gerenciar proprietários"
ON business_owners FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM admins
    WHERE admins.user_id = auth.uid()
    AND admins.ativo = true
  )
);

CREATE POLICY "Proprietários podem ver próprios vínculos"
ON business_owners FOR SELECT
USING (user_id = auth.uid());
