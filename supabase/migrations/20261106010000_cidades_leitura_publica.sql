-- Cities, PR 2: any visitor reads all the cities.
-- The checkout restricts the Google address search to the store's city, and the
-- menu of a store opens through the link even before its city appears
-- in the city choice. The data (name, state and map center) is public;
-- `ativa` now decides only which cities appear in the city choice.
-- Writing stays closed: cities enter through migrations.

DROP POLICY IF EXISTS "select_cidades" ON public.cidades;

CREATE POLICY "select_cidades" ON public.cidades
  FOR SELECT USING (true);
