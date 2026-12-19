-- Add a policy to let admins delete any review
CREATE POLICY "Admins podem deletar qualquer review" ON "public"."reviews" 
FOR DELETE 
TO "authenticated" 
USING (
  -- Allows it if it is an active admin
  EXISTS (
    SELECT 1 
    FROM public.admins 
    WHERE user_id = auth.uid() 
    AND ativo = true
  )
  OR 
  -- Or if it is the user who created the review (existing policy)
  auth.uid() = user_id
);

-- Remove the old policy that only allowed deleting your own review
DROP POLICY IF EXISTS "Permitir deletar propria review" ON "public"."reviews";