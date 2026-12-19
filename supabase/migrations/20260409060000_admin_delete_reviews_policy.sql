-- Policy to let admins delete any review
-- Keeps the existing behavior for regular users deleting their own reviews

-- First, drop the existing policy
DROP POLICY IF EXISTS "Permitir deletar propria review" ON "public"."reviews";

-- Create a new policy that lets both users delete their own reviews
-- and admins delete any review
CREATE POLICY "Permitir deletar review (própria ou admin)" ON "public"."reviews" 
FOR DELETE 
TO "authenticated" 
USING (
  -- Allows it if it is the user who created the review
  auth.uid() = user_id
  OR 
  -- Or if it is an active admin
  EXISTS (
    SELECT 1 
    FROM public.admins 
    WHERE user_id = auth.uid() 
    AND ativo = true
  )
);