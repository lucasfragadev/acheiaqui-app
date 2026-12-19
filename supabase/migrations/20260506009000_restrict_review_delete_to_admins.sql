DROP POLICY IF EXISTS "Permitir deletar propria review" ON public.reviews;
DROP POLICY IF EXISTS "Permitir deletar review (própria ou admin)" ON public.reviews;
DROP POLICY IF EXISTS "Permitir deletar review (propria ou admin)" ON public.reviews;
DROP POLICY IF EXISTS "Admins podem deletar qualquer review" ON public.reviews;
DROP POLICY IF EXISTS "Admins podem deletar reviews" ON public.reviews;

CREATE POLICY "Admins podem deletar reviews"
ON public.reviews
FOR DELETE
TO authenticated
USING (
  (SELECT auth.uid()) IN (
    SELECT admins.user_id
    FROM public.admins
    WHERE admins.ativo = true
  )
);
