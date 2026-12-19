-- Population of each city, for the number on the Anuncie page.
-- Araçás: the "11k" the page already showed. Conde: 2022 Census (23,654),
-- provided by the owner. Without the number, the page does not show this data.

ALTER TABLE public.cidades
  ADD COLUMN habitantes integer CHECK (habitantes IS NULL OR habitantes > 0);

UPDATE public.cidades SET habitantes = 11000 WHERE slug = 'aracas';
UPDATE public.cidades SET habitantes = 23654 WHERE slug = 'conde';
