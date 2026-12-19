-- Cities, PR 1: the cities table and the city of each business, banner and modal.
-- Everything that already exists becomes Araçás's. Conde enters deactivated; the city choice
-- on the site and the field in the admin come in the next PRs.
-- The business slug remains unique across the whole site, so the links do not change.

CREATE TABLE public.cidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nome text NOT NULL CHECK (btrim(nome) <> ''),
  uf char(2) NOT NULL CHECK (uf ~ '^[A-Z]{2}$'),
  -- Map center of the city
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  ativa boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cidades ENABLE ROW LEVEL SECURITY;

-- Explicit grants: the site only reads.
REVOKE ALL ON TABLE public.cidades FROM anon, authenticated;
GRANT SELECT ON TABLE public.cidades TO anon, authenticated;
GRANT ALL ON TABLE public.cidades TO service_role;

-- Read: the public sees the active cities; the admin sees all of them.
-- No write policies: cities enter through migrations.
CREATE POLICY "select_cidades" ON public.cidades
  FOR SELECT USING (
    ativa = true
    OR EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = (SELECT auth.uid()) AND admins.ativo = true
    )
  );

-- Araçás's id is fixed because it is the default value of the columns below and is in
-- src/config/city.ts. The map centers: Araçás, the same as the app's map
-- picker; Conde, the one agreed with the owner.
INSERT INTO public.cidades (id, slug, nome, uf, latitude, longitude, ativa) VALUES
  ('945e9bd6-06ea-4591-9ddb-b43f2c7191ea', 'aracas', 'Araçás', 'BA', -12.2138, -38.2042, true),
  ('f282e771-bbb7-429b-8430-97c1fbc5aeca', 'conde', 'Conde', 'BA', -11.813707146169818, -37.611393987981046, false);

-- Every business, banner and modal belongs to a city. Until the admin gets the
-- city field (PR 2), whatever is created without a city stays in Araçás.
-- ADD COLUMN with a constant DEFAULT already fills the existing rows.
-- The merchant does not change the city: the enforce_comercios_owner_update_scope trigger
-- only lets the merchant change has_menu.
ALTER TABLE public.comercios
  ADD COLUMN cidade_id uuid NOT NULL
    DEFAULT '945e9bd6-06ea-4591-9ddb-b43f2c7191ea'
    REFERENCES public.cidades (id) ON DELETE RESTRICT;

ALTER TABLE public.banners
  ADD COLUMN cidade_id uuid NOT NULL
    DEFAULT '945e9bd6-06ea-4591-9ddb-b43f2c7191ea'
    REFERENCES public.cidades (id) ON DELETE RESTRICT;

ALTER TABLE public.modais_publicitarios
  ADD COLUMN cidade_id uuid NOT NULL
    DEFAULT '945e9bd6-06ea-4591-9ddb-b43f2c7191ea'
    REFERENCES public.cidades (id) ON DELETE RESTRICT;

CREATE INDEX comercios_cidade_id_idx ON public.comercios (cidade_id);
CREATE INDEX banners_cidade_id_idx ON public.banners (cidade_id);
CREATE INDEX modais_publicitarios_cidade_id_idx ON public.modais_publicitarios (cidade_id);
