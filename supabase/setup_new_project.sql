-- ============================================================================
-- JACK SPARROW ESPORTS - COMPLETE SUPABASE SETUP SCRIPT (NEW PROJECT)
-- Run this inside Supabase Dashboard -> SQL Editor AFTER creating Js.Suzie
-- in Authentication -> Users (email: js.suzie@ffscrims.app).
-- Safe & idempotent: can be re-run without duplicating rows or errors.
-- ============================================================================

-- 1. Create dynamic lobbies registry table
CREATE TABLE IF NOT EXISTS public.lobbies (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9_-]{1,31}$'),
  label text NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 32),
  default_title text NOT NULL DEFAULT '',
  db_tag text NOT NULL DEFAULT '' CHECK (char_length(trim(db_tag)) <= 12),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Create per-user lobby edit assignment table
CREATE TABLE IF NOT EXISTS public.lobby_assignments (
  lobby_id text NOT NULL REFERENCES public.lobbies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lobby_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_lobby_assignments_user_id ON public.lobby_assignments (user_id);
CREATE INDEX IF NOT EXISTS idx_lobby_assignments_assigned_by ON public.lobby_assignments (assigned_by);

-- 3. Create live tournament state sync table
CREATE TABLE IF NOT EXISTS public.lobby_states (
  lobby_id text PRIMARY KEY
    CHECK (lobby_id ~ '^[a-z0-9][a-z0-9_-]{1,31}$')
    REFERENCES public.lobbies(id) ON DELETE CASCADE,
  tournament_title text NOT NULL DEFAULT '',
  total_matches integer NOT NULL DEFAULT 3 CHECK (total_matches >= 1 AND total_matches <= 24),
  state_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by_username text NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lobby_states_updated_at ON public.lobby_states (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_lobby_states_updated_by ON public.lobby_states (updated_by);

-- 4. Seed default 3 lobbies
INSERT INTO public.lobbies (id, label, default_title, db_tag, sort_order)
VALUES
  ('lobby1', 'LOBBY 1', 'JACK SPARROW PAID SCRIMS - LOBBY 01', 'DB-01', 1),
  ('lobby2', 'LOBBY 2', 'JACK SPARROW PAID SCRIMS - LOBBY 02', 'DB-02', 2),
  ('lobby3', 'LOBBY 3', 'JACK SPARROW PAID SCRIMS - LOBBY 03', 'DB-03', 3)
ON CONFLICT (id) DO NOTHING;

-- 5. Least-privilege table grants (no anon access)
REVOKE ALL ON public.lobbies FROM anon, PUBLIC;
REVOKE ALL ON public.lobby_assignments FROM anon, PUBLIC;
REVOKE ALL ON public.lobby_states FROM anon, PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lobbies TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lobby_assignments TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lobby_states TO authenticated, service_role;

-- 6. Enable Row Level Security (RLS) on all tables
ALTER TABLE public.lobbies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lobby_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lobby_states ENABLE ROW LEVEL SECURITY;

-- 7. Policies on public.lobbies
DROP POLICY IF EXISTS "Authenticated read lobbies" ON public.lobbies;
CREATE POLICY "Authenticated read lobbies" ON public.lobbies
  FOR SELECT TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['SUPER_ADMIN', 'TOURNAMENT_ADMIN', 'SCOREKEEPER'])));

DROP POLICY IF EXISTS "Superadmin insert lobbies" ON public.lobbies;
CREATE POLICY "Superadmin insert lobbies" ON public.lobbies
  FOR INSERT TO authenticated
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

DROP POLICY IF EXISTS "Superadmin update lobbies" ON public.lobbies;
CREATE POLICY "Superadmin update lobbies" ON public.lobbies
  FOR UPDATE TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'))
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

DROP POLICY IF EXISTS "Superadmin delete lobbies" ON public.lobbies;
CREATE POLICY "Superadmin delete lobbies" ON public.lobbies
  FOR DELETE TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

-- 8. Policies on public.lobby_assignments
DROP POLICY IF EXISTS "Users read own lobby assignments" ON public.lobby_assignments;
CREATE POLICY "Users read own lobby assignments" ON public.lobby_assignments
  FOR SELECT TO authenticated
  USING (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN')
    OR (
      (SELECT auth.uid()) = user_id
      AND (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['TOURNAMENT_ADMIN', 'SCOREKEEPER']))
    )
  );

DROP POLICY IF EXISTS "Superadmin insert lobby assignments" ON public.lobby_assignments;
CREATE POLICY "Superadmin insert lobby assignments" ON public.lobby_assignments
  FOR INSERT TO authenticated
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

DROP POLICY IF EXISTS "Superadmin update lobby assignments" ON public.lobby_assignments;
CREATE POLICY "Superadmin update lobby assignments" ON public.lobby_assignments
  FOR UPDATE TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'))
  WITH CHECK ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

DROP POLICY IF EXISTS "Superadmin delete lobby assignments" ON public.lobby_assignments;
CREATE POLICY "Superadmin delete lobby assignments" ON public.lobby_assignments
  FOR DELETE TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

-- 9. Policies on public.lobby_states (everyone reads live; write restricted by assigned lobby)
DROP POLICY IF EXISTS "Authenticated read lobby_states" ON public.lobby_states;
CREATE POLICY "Authenticated read lobby_states" ON public.lobby_states
  FOR SELECT TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['SUPER_ADMIN', 'TOURNAMENT_ADMIN', 'SCOREKEEPER'])));

DROP POLICY IF EXISTS "Admins insert lobby_states" ON public.lobby_states;
CREATE POLICY "Admins insert lobby_states" ON public.lobby_states
  FOR INSERT TO authenticated
  WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN')
    OR (
      (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['TOURNAMENT_ADMIN', 'SCOREKEEPER']))
      AND EXISTS (
        SELECT 1 FROM public.lobby_assignments la
        WHERE la.lobby_id = lobby_states.lobby_id
          AND la.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Admins update lobby_states" ON public.lobby_states;
CREATE POLICY "Admins update lobby_states" ON public.lobby_states
  FOR UPDATE TO authenticated
  USING (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN')
    OR (
      (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['TOURNAMENT_ADMIN', 'SCOREKEEPER']))
      AND EXISTS (
        SELECT 1 FROM public.lobby_assignments la
        WHERE la.lobby_id = lobby_states.lobby_id
          AND la.user_id = (SELECT auth.uid())
      )
    )
  )
  WITH CHECK (
    (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN')
    OR (
      (((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = ANY (ARRAY['TOURNAMENT_ADMIN', 'SCOREKEEPER']))
      AND EXISTS (
        SELECT 1 FROM public.lobby_assignments la
        WHERE la.lobby_id = lobby_states.lobby_id
          AND la.user_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Superadmin delete lobby_states" ON public.lobby_states;
CREATE POLICY "Superadmin delete lobby_states" ON public.lobby_states
  FOR DELETE TO authenticated
  USING ((((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'SUPER_ADMIN'));

-- 10. Enable full replica identity + Realtime updates for all 3 tables
ALTER TABLE public.lobbies REPLICA IDENTITY FULL;
ALTER TABLE public.lobby_assignments REPLICA IDENTITY FULL;
ALTER TABLE public.lobby_states REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lobbies') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lobbies;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lobby_assignments') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lobby_assignments;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lobby_states') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lobby_states;
  END IF;
END $$;

-- 11. Set SUPER_ADMIN role & username on Js.Suzie (after adding js.suzie@ffscrims.app in Auth -> Users)
UPDATE auth.users
SET
  raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "SUPER_ADMIN", "username": "Js.Suzie"}'::jsonb,
  raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Js.Suzie"}'::jsonb,
  email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE lower(email) = 'js.suzie@ffscrims.app';

-- Promote & assign optional preset admins if already created in Auth -> Users
UPDATE auth.users
SET
  raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "TOURNAMENT_ADMIN", "username": "Js.Culprit"}'::jsonb,
  raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Js.Culprit"}'::jsonb,
  email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE lower(email) = 'js.culprit@ffscrims.app';

UPDATE auth.users
SET
  raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "TOURNAMENT_ADMIN", "username": "Js.Pokemon"}'::jsonb,
  raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Js.Pokemon"}'::jsonb,
  email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE lower(email) = 'js.pokemon@ffscrims.app';

UPDATE auth.users
SET
  raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "TOURNAMENT_ADMIN", "username": "Js.Alien"}'::jsonb,
  raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Js.Alien"}'::jsonb,
  email_confirmed_at = COALESCE(email_confirmed_at, now())
WHERE lower(email) = 'js.alien@ffscrims.app';

INSERT INTO public.lobby_assignments (lobby_id, user_id)
SELECT 'lobby1', id FROM auth.users WHERE raw_app_meta_data->>'username' = 'Js.Culprit'
ON CONFLICT DO NOTHING;

INSERT INTO public.lobby_assignments (lobby_id, user_id)
SELECT 'lobby2', id FROM auth.users WHERE raw_app_meta_data->>'username' = 'Js.Pokemon'
ON CONFLICT DO NOTHING;

INSERT INTO public.lobby_assignments (lobby_id, user_id)
SELECT 'lobby3', id FROM auth.users WHERE raw_app_meta_data->>'username' = 'Js.Alien'
ON CONFLICT DO NOTHING;
