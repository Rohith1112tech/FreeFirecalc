-- ============================================================================
-- PHASE 8E (RC6): UNCERTAIN EXTERNAL AUTH MUTATION RECONCILIATION HOLD
-- Blocks conflicting Super Admin demotions/deletions after an uncertain or
-- timed-out external Auth Admin mutation until reconciled against live Auth.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_reconciliation_holds (
  lock_name text PRIMARY KEY,
  action text NOT NULL,
  target_user_id uuid,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.admin_reconciliation_holds FROM anon, authenticated, PUBLIC;
GRANT ALL ON public.admin_reconciliation_holds TO service_role;
ALTER TABLE public.admin_reconciliation_holds ENABLE ROW LEVEL SECURITY;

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
  IF EXISTS (
    SELECT 1 FROM public.admin_reconciliation_holds
    WHERE lock_name = p_lock_name
  ) THEN
    RETURN false;
  END IF;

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

CREATE OR REPLACE FUNCTION public.mark_admin_reconciliation_hold(
  p_lock_name text,
  p_action text,
  p_target_user_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.admin_reconciliation_holds (lock_name, action, target_user_id, reason, created_at)
  VALUES (p_lock_name, p_action, p_target_user_id, p_reason, now())
  ON CONFLICT (lock_name) DO UPDATE
  SET
    action = EXCLUDED.action,
    target_user_id = EXCLUDED.target_user_id,
    reason = EXCLUDED.reason,
    created_at = now();
$$;

CREATE OR REPLACE FUNCTION public.clear_admin_reconciliation_hold(
  p_lock_name text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.admin_reconciliation_holds
  WHERE lock_name = p_lock_name;
$$;

REVOKE ALL ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.clear_admin_reconciliation_hold(text) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_admin_reconciliation_hold(text) TO service_role;
