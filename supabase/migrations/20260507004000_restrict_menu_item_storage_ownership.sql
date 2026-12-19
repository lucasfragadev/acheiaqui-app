DROP POLICY IF EXISTS "Allow authenticated users to upload menu images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete menu images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update menu images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public access to menu images" ON storage.objects;
DROP POLICY IF EXISTS "Proprietarios podem enviar imagens do menu" ON storage.objects;
DROP POLICY IF EXISTS "Proprietarios podem atualizar imagens do menu" ON storage.objects;
DROP POLICY IF EXISTS "Proprietarios podem deletar imagens do menu" ON storage.objects;
DROP POLICY IF EXISTS "Publico pode ver imagens do menu" ON storage.objects;

CREATE POLICY "Publico pode ver imagens do menu"
ON storage.objects
FOR SELECT
TO public
USING (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'menu-items'
);

CREATE POLICY "Proprietarios podem enviar imagens do menu"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  -- Menu item images must use menu-items/{business_id}/{filename}.
  -- The business_id folder is matched against business_owners.
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'menu-items'
  AND EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id::text = (storage.foldername(name))[2]
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Proprietarios podem atualizar imagens do menu"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'menu-items'
  AND EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id::text = (storage.foldername(name))[2]
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
)
WITH CHECK (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'menu-items'
  AND EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id::text = (storage.foldername(name))[2]
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);

CREATE POLICY "Proprietarios podem deletar imagens do menu"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'menu-items'
  AND EXISTS (
    SELECT 1
    FROM public.business_owners
    WHERE business_owners.business_id::text = (storage.foldername(name))[2]
      AND business_owners.user_id = (SELECT auth.uid())
      AND business_owners.is_active = true
  )
);
