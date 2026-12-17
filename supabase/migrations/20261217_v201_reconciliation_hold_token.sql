-- ============================================================================
-- v2.0.1 INCREMENTAL MIGRATION: HOLDER-SCOPED RECONCILIATION HOLD
-- Upgrades RC7 schema without modifying already-applied production migrations.
-- Adds hold_token ownership scoping, removes obsolete RPC overloads, and
-- enforces service_role-only execution.
-- ============================================================================

ALTER TABLE public.admin_reconciliation_holds
  ADD COLUMN IF NOT EXISTS hold_token text NOT NULL DEFAULT '';

-- Drop obsolete overloads from earlier phases/RCs
DROP FUNCTION IF EXISTS public.mark_admin_reconciliation_hold(text, text, uuid, text);
DROP FUNCTION IF EXISTS public.mark_admin_reconciliation_hold(text, text, uuid, text, integer);
DROP FUNCTION IF EXISTS public.clear_admin_reconciliation_hold(text);
DROP FUNCTION IF EXISTS public.clear_admin_reconciliation_hold(text, boolean);

CREATE OR REPLACE FUNCTION public.mark_admin_reconciliation_hold(
  p_lock_name text,
  p_action text,
  p_target_user_id uuid,
  p_reason text,
  p_cooldown_seconds integer DEFAULT 45,
  p_hold_token text DEFAULT ''
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.admin_reconciliation_holds (
    lock_name, hold_token, action, target_user_id, reason, min_reconcile_after, created_at
  )
  VALUES (
    p_lock_name,
    COALESCE(p_hold_token, ''),
    p_action,
    p_target_user_id,
    p_reason,
    now() + make_interval(secs => GREATEST(1, LEAST(COALESCE(p_cooldown_seconds, 45), 300))),
    now()
  )
  ON CONFLICT (lock_name) DO UPDATE
  SET
    hold_token = EXCLUDED.hold_token,
    action = EXCLUDED.action,
    target_user_id = EXCLUDED.target_user_id,
    reason = EXCLUDED.reason,
    min_reconcile_after = EXCLUDED.min_reconcile_after,
    created_at = now();
$$;

CREATE OR REPLACE FUNCTION public.clear_admin_reconciliation_hold(
  p_lock_name text,
  p_clean_finish boolean DEFAULT false,
  p_hold_token text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cleared boolean := false;
BEGIN
  IF p_clean_finish THEN
    -- Only the owning holder token may clear on clean in-process finish
    DELETE FROM public.admin_reconciliation_holds
    WHERE lock_name = p_lock_name
      AND p_hold_token IS NOT NULL
      AND hold_token = p_hold_token;
  ELSE
    DELETE FROM public.admin_reconciliation_holds
    WHERE lock_name = p_lock_name
      AND min_reconcile_after <= now();
  END IF;

  GET DIAGNOSTICS v_cleared = ROW_COUNT;
  RETURN v_cleared;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text, integer, text) FROM anon, authenticated, PUBLIC;
REVOKE ALL ON FUNCTION public.clear_admin_reconciliation_hold(text, boolean, text) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_admin_reconciliation_hold(text, text, uuid, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_admin_reconciliation_hold(text, boolean, text) TO service_role;
