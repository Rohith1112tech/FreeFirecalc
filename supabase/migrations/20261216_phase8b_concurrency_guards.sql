-- ============================================================================
-- PHASE 8B: CONCURRENCY-SAFE SUPER ADMIN & LAST-LOBBY DATABASE GUARDS
-- Prepared locally for staging verification first. Do NOT run on production
-- without owner review.
-- ============================================================================

-- 1. Atomic distributed mutex table (service_role only) for Edge Function
--    serialization around Super Admin demotion/deletion and lobby deletion.
CREATE TABLE IF NOT EXISTS public.admin_operation_locks (
  lock_name text PRIMARY KEY,
  holder_token text NOT NULL,
  expires_at timestamptz NOT NULL
);

REVOKE ALL ON public.admin_operation_locks FROM anon, authenticated, PUBLIC;
GRANT ALL ON public.admin_operation_locks TO service_role;
ALTER TABLE public.admin_operation_locks ENABLE ROW LEVEL SECURITY;

-- 2. Atomic lease acquisition (returns TRUE if lock acquired, FALSE if held)
CREATE OR REPLACE FUNCTION public.acquire_admin_guard_lock(
  p_lock_name text,
  p_holder_token text,
  p_ttl_seconds integer DEFAULT 15
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acquired boolean := false;
BEGIN
  INSERT INTO public.admin_operation_locks (lock_name, holder_token, expires_at)
  VALUES (
    p_lock_name,
    p_holder_token,
    now() + make_interval(secs => GREATEST(1, LEAST(COALESCE(p_ttl_seconds, 15), 60)))
  )
  ON CONFLICT (lock_name) DO UPDATE
  SET
    holder_token = EXCLUDED.holder_token,
    expires_at = EXCLUDED.expires_at
  WHERE public.admin_operation_locks.expires_at < now();

  GET DIAGNOSTICS v_acquired = ROW_COUNT;
  RETURN v_acquired;
END;
$$;

-- 3. Lease release (only owner token can release)
CREATE OR REPLACE FUNCTION public.release_admin_guard_lock(
  p_lock_name text,
  p_holder_token text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.admin_operation_locks
  WHERE lock_name = p_lock_name
    AND holder_token = p_holder_token;
$$;

REVOKE ALL ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.release_admin_guard_lock(text, text) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_admin_guard_lock(text, text) TO service_role;

-- 4. Database-level invariant: prevent deleting the last remaining lobby
CREATE OR REPLACE FUNCTION public.prevent_last_lobby_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_remaining integer;
BEGIN
  -- Lock lobbies table rows in transaction to serialize concurrent deletes
  PERFORM 1 FROM public.lobbies FOR UPDATE;
  SELECT count(*) INTO v_remaining FROM public.lobbies;
  IF v_remaining <= 1 THEN
    RAISE EXCEPTION 'Cannot delete the last remaining lobby. At least 1 lobby is required.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_lobby_delete ON public.lobbies;
CREATE TRIGGER trg_prevent_last_lobby_delete
  BEFORE DELETE ON public.lobbies
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_last_lobby_delete();
