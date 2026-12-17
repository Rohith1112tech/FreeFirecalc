-- ============================================================================
-- PHASE 8E: DISTRIBUTED GUARD LOCK LEASE RENEWAL
-- Allows healthy in-flight Edge Function workers to renew their own lease
-- atomically only while holder_token matches and expires_at > now().
-- ============================================================================

CREATE OR REPLACE FUNCTION public.renew_admin_guard_lock(
  p_lock_name text,
  p_holder_token text,
  p_ttl_seconds integer DEFAULT 30
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_renewed boolean := false;
BEGIN
  UPDATE public.admin_operation_locks
  SET expires_at = now() + make_interval(secs => GREATEST(1, LEAST(COALESCE(p_ttl_seconds, 30), 60)))
  WHERE lock_name = p_lock_name
    AND holder_token = p_holder_token
    AND expires_at > now();

  GET DIAGNOSTICS v_renewed = ROW_COUNT;
  RETURN v_renewed;
END;
$$;

REVOKE ALL ON FUNCTION public.renew_admin_guard_lock(text, text, integer) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.renew_admin_guard_lock(text, text, integer) TO service_role;
