-- Migration: Create Menu System
-- Adds an integrated digital menu system

-- 1. Add the has_menu field to the comercios table
ALTER TABLE comercios 
ADD COLUMN has_menu boolean DEFAULT false;

-- 2. Criar tabela menu_categories
CREATE TABLE menu_categories (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  display_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 3. Criar tabela menu_items
CREATE TABLE menu_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  category_id uuid REFERENCES menu_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text DEFAULT '',
  price decimal(10,2),
  image_url text DEFAULT '',
  is_available boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 4. Create indexes for performance
CREATE INDEX idx_menu_categories_business ON menu_categories(business_id);
CREATE INDEX idx_menu_categories_active ON menu_categories(business_id, is_active);
CREATE INDEX idx_menu_categories_order ON menu_categories(business_id, display_order);

CREATE INDEX idx_menu_items_business ON menu_items(business_id);
CREATE INDEX idx_menu_items_category ON menu_items(category_id);
CREATE INDEX idx_menu_items_available ON menu_items(business_id, is_available);
CREATE INDEX idx_menu_items_order ON menu_items(category_id, display_order);

-- 5. Habilitar RLS
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;

-- 6. RLS policies for menu_categories
CREATE POLICY "Qualquer um pode ver categorias ativas" 
ON menu_categories FOR SELECT 
USING (is_active = true);

CREATE POLICY "Proprietários podem gerenciar suas categorias" 
ON menu_categories FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM business_owners 
    WHERE business_id = menu_categories.business_id 
    AND user_id = auth.uid() 
    AND is_active = true
  )
);

-- 7. RLS policies for menu_items
CREATE POLICY "Qualquer um pode ver itens disponíveis" 
ON menu_items FOR SELECT 
USING (is_available = true);

CREATE POLICY "Proprietários podem gerenciar seus itens" 
ON menu_items FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM business_owners 
    WHERE business_id = menu_items.business_id 
    AND user_id = auth.uid() 
    AND is_active = true
  )
);

-- 8. Function to update updated_at (if it does not exist)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 9. Triggers for updated_at
CREATE TRIGGER update_menu_categories_updated_at 
BEFORE UPDATE ON menu_categories 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_menu_items_updated_at 
BEFORE UPDATE ON menu_items 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 10. Function to fetch the full menu (optimized)
CREATE OR REPLACE FUNCTION get_business_menu(business_id_param uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  result json;
BEGIN
  SELECT json_build_object(
    'business_id', business_id_param,
    'has_menu', c.has_menu,
    'categories', COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', cat.id,
            'name', cat.name,
            'description', cat.description,
            'display_order', cat.display_order,
            'items', COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', item.id,
                    'name', item.name,
                    'description', item.description,
                    'price', item.price,
                    'image_url', item.image_url,
                    'display_order', item.display_order
                  )
                  ORDER BY item.display_order, item.name
                )
                FROM menu_items item
                WHERE item.category_id = cat.id 
                AND item.is_available = true
              ), '[]'::json
            )
          )
          ORDER BY cat.display_order, cat.name
        )
        FROM menu_categories cat
        WHERE cat.business_id = business_id_param 
        AND cat.is_active = true
      ), '[]'::json
    )
  ) INTO result
  FROM comercios c
  WHERE c.id = business_id_param;
  
  RETURN result;
END;
$$;

-- 11. Function to check whether a business has a menu
CREATE OR REPLACE FUNCTION business_has_menu(business_id_param uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT COALESCE(has_menu, false) 
  FROM comercios 
  WHERE id = business_id_param AND ativo = true;
$$;

-- 12. Comments for documentation
COMMENT ON TABLE menu_categories IS 'Categorias do cardápio digital por negócio';
COMMENT ON TABLE menu_items IS 'Itens/produtos do cardápio digital';
COMMENT ON COLUMN comercios.has_menu IS 'Indica se o negócio tem cardápio digital ativo';
COMMENT ON FUNCTION get_business_menu IS 'Retorna cardápio completo de um negócio';
COMMENT ON FUNCTION business_has_menu IS 'Verifica se negócio tem cardápio ativo';