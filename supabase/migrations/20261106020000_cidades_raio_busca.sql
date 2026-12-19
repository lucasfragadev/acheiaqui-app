-- Search area of each city: a square with this radius from the center.
-- The checkout only searches Google addresses and only accepts map points inside
-- it, so as not to spend queries or accept delivery outside the city.
-- Radii defined by the owner on 2026-11-06.

ALTER TABLE public.cidades ADD COLUMN raio_busca_km numeric;

UPDATE public.cidades SET raio_busca_km = 5 WHERE slug = 'aracas';
UPDATE public.cidades SET raio_busca_km = 10 WHERE slug = 'conde';

ALTER TABLE public.cidades
  ALTER COLUMN raio_busca_km SET NOT NULL,
  ADD CONSTRAINT cidades_raio_busca_km_check
    CHECK (raio_busca_km > 0 AND raio_busca_km <= 100);
