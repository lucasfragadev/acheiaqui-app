DROP POLICY IF EXISTS "Permitir upload de imagem de perfil" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem deletar suas imagens" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem fazer upload de foto de perfil" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem atualizar própria foto" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem deletar própria foto" ON storage.objects;

CREATE POLICY "Usuários podem fazer upload de foto de perfil"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  -- Profile images must use perfis/{auth.uid()}/filename.
  -- Do not allow user-controlled writes directly under perfis/.
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'perfis'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

CREATE POLICY "Usuários podem atualizar própria foto"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'perfis'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
)
WITH CHECK (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'perfis'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);

CREATE POLICY "Usuários podem deletar própria foto"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'acheiaqui-db'
  AND (storage.foldername(name))[1] = 'perfis'
  AND (storage.foldername(name))[2] = (SELECT auth.uid())::text
);
