-- Cities, PR 3: cidade_id no longer has Araçás as its default value.
-- Since #94 the admin always sends the city; without the default, a signup without a
-- city errors out instead of silently falling into Araçás.

ALTER TABLE public.comercios ALTER COLUMN cidade_id DROP DEFAULT;
ALTER TABLE public.banners ALTER COLUMN cidade_id DROP DEFAULT;
ALTER TABLE public.modais_publicitarios ALTER COLUMN cidade_id DROP DEFAULT;
