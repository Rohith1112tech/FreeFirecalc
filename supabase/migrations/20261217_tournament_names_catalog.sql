-- ============================================================================
-- CENTRALIZED TOURNAMENT NAMES CATALOG
-- Incremental migration: 20261217_tournament_names_catalog.sql
-- Apply and verify in staging (rlppzxcftjpsejwlvrkk) first.
-- Do NOT apply to production without explicit owner authorization.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tournament_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enforce case-insensitive & trimmed uniqueness at the database level
CREATE UNIQUE INDEX IF NOT EXISTS tournament_names_unique_normalized_idx
  ON public.tournament_names (lower(btrim(name)));

-- Normalize surrounding whitespace and maintain updated_at automatically
CREATE OR REPLACE FUNCTION public.normalize_tournament_name_row()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.name := btrim(COALESCE(NEW.name, ''));
  IF char_length(NEW.name) < 1 OR char_length(NEW.name) > 120 THEN
    RAISE EXCEPTION 'Tournament name must be between 1 and 120 characters.';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, now());
    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_tournament_name_row ON public.tournament_names;
CREATE TRIGGER trg_normalize_tournament_name_row
  BEFORE INSERT OR UPDATE ON public.tournament_names
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_tournament_name_row();

ALTER TABLE public.tournament_names ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tournament_names FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE ON public.tournament_names TO authenticated;
GRANT ALL ON public.tournament_names TO service_role;

DROP POLICY IF EXISTS "Authenticated read tournament names" ON public.tournament_names;
CREATE POLICY "Authenticated read tournament names" ON public.tournament_names
  FOR SELECT
  USING (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN')
    OR (
      is_active = true
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['TOURNAMENT_ADMIN', 'SCOREKEEPER']))
    )
  );

DROP POLICY IF EXISTS "Superadmin insert tournament names" ON public.tournament_names;
CREATE POLICY "Superadmin insert tournament names" ON public.tournament_names
  FOR INSERT
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

DROP POLICY IF EXISTS "Superadmin update tournament names" ON public.tournament_names;
CREATE POLICY "Superadmin update tournament names" ON public.tournament_names
  FOR UPDATE
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'))
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

-- Permanent deletion via client API is disabled; use archive (is_active = false) / restore instead.
DROP POLICY IF EXISTS "Superadmin delete tournament names" ON public.tournament_names;

-- Enable Realtime updates on tournament_names if publication exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'tournament_names'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_names;
    END IF;
  END IF;
END $$;
