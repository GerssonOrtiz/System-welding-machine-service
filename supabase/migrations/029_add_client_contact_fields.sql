-- 029_add_client_contact_fields.sql
-- Crea la tabla dedicada public.clients, migra los clientes existentes desde equipment_records,
-- vincula equipment_records.client_id y actualiza get_distinct_clients().

CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  document TEXT,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Habilitar RLS en public.clients
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read clients" ON public.clients;
CREATE POLICY "Authenticated users can read clients"
  ON public.clients
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert clients" ON public.clients;
CREATE POLICY "Authenticated users can insert clients"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can update clients" ON public.clients;
CREATE POLICY "Authenticated users can update clients"
  ON public.clients
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Migrar clientes existentes desde equipment_records
INSERT INTO public.clients (name)
SELECT DISTINCT UPPER(TRIM(er.client_name))
FROM public.equipment_records er
WHERE er.client_name IS NOT NULL AND TRIM(er.client_name) <> ''
ON CONFLICT (name) DO NOTHING;

-- Agregar referencia client_id en equipment_records (manteniendo client_name por compatibilidad)
ALTER TABLE public.equipment_records
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_equipment_records_client_id
  ON public.equipment_records(client_id);

-- Vincular registros existentes con su cliente correspondiente
UPDATE public.equipment_records er
SET client_id = c.id
FROM public.clients c
WHERE er.client_id IS NULL
  AND er.client_name IS NOT NULL
  AND UPPER(TRIM(er.client_name)) = c.name;

-- Actualizar get_distinct_clients() para consultar public.clients
DROP FUNCTION IF EXISTS public.get_distinct_clients();

CREATE OR REPLACE FUNCTION public.get_distinct_clients()
RETURNS TABLE (
  client_name TEXT,
  client_document TEXT,
  client_email TEXT,
  client_phone TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT
    c.name AS client_name,
    c.document AS client_document,
    c.email AS client_email,
    c.phone AS client_phone
  FROM public.clients c
  ORDER BY c.name ASC;
$$;
