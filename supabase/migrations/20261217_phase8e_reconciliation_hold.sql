-- ============================================================================
-- PHASE 8E (RC7): DURABLE WRITE-AHEAD RECONCILIATION HOLD
-- Blocks conflicting Super Admin demotions/deletions before external Auth
-- mutations begin (surviving process crashes & lease expiry) and prevents
-- clearing until the remote-execution cooldown expires and Auth is reconciled.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_reconciliation_holds (
  lock_name text PRIMARY KEY,
  action text NOT NULL,
  target_user_id uuid,
  reason text NOT NULL,
  min_reconcile_after timestamptz NOT NULL DEFAULT (now() + interval '45 seconds'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_reconciliation_holds
  ADD COLUMN IF NOT EXISTS min_reconcile_after timestamptz NOT NULL DEFAULT (now() + interval '45 seconds');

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
  p_reason text,
  p_cooldown_seconds integer DEFAULT 45
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.admin_reconciliation_holds (
    lock_name, action, target_user_id, reason, min_reconcile_after, created_at
  )
  VALUES (
    p_lock_name,
    p_action,
    p_target_user_id,
    p_reason,
    now() + make_interval(secs => GREATEST(1, LEAST(COALESCE(p_cooldown_seconds, 45), 300))),
    now()
  )
  ON CONFLICT (lock_name) DO UPDATE
  SET
    action = EXCLUDED.action,
    target_user_id = EXCLUDED.target_user_id,
    reason = EXCLUDED.reason,
    min_reconcile_after = EXCLUDED.min_reconcile_after,
    created_at = now();
$$;

CREATE OR REPLACE FUNCTION public.clear_admin_reconciliation_hold(
  p_lock_name text,
  p_clean_finish boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cleared boolean := false;
BEGIN
  DELETE FROM public.admin_reconciliation_holds
  WHERE lock_name = p_lock_name
    AND (p_clean_finish OR min_reconcile_after <= now());

  GET DIAGNOSTICS v_cleared = ROW_COUNT;
  RETURN v_cleared;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text, integer) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.clear_admin_reconciliation_hold(text, boolean) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.acquire_admin_guard_lock(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_admin_reconciliation_hold(text, boolean) TO service_role;
