-- Session and device management (Phase 1 security).
-- family_id: every refresh rotation keeps the family of the login it came from, so one device = one family.
-- ended_at: the family was ended on purpose (logout, device revoked, password changed, stolen-token reuse).
-- Access tokens carry the family id (sid); the guard refuses them as soon as the family is ended, not 15 minutes later.
-- Rotation alone sets revoked_at + replaced_by and never ended_at, so concurrent requests during a refresh keep working.
ALTER TABLE org.session ADD COLUMN IF NOT EXISTS family_id uuid;
ALTER TABLE org.session ADD COLUMN IF NOT EXISTS ended_at timestamptz;
ALTER TABLE org.session ADD COLUMN IF NOT EXISTS end_reason text
  CHECK (end_reason IS NULL OR end_reason IN ('logout','revoked','password_changed','password_reset','reuse_detected','member_removed'));
ALTER TABLE org.session ADD COLUMN IF NOT EXISTS ip inet;
CREATE INDEX IF NOT EXISTS session_family_idx ON org.session (tenant_id, family_id);
CREATE INDEX IF NOT EXISTS session_user_live_idx ON org.session (tenant_id, user_id) WHERE revoked_at IS NULL;

-- Ends every session of one user in every company (password change or reset), except one family to keep.
-- Crosses companies by nature, so it lives with the other auth.* functions owned by app_auth.
GRANT SELECT, UPDATE ON org.session TO app_auth;
CREATE OR REPLACE FUNCTION auth.end_user_sessions(p_user uuid, p_keep uuid, p_reason text)
RETURNS integer LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH e AS (
    UPDATE org.session SET revoked_at = COALESCE(revoked_at, now()), ended_at = now(), end_reason = p_reason
     WHERE user_id = p_user AND ended_at IS NULL
       AND (p_keep IS NULL OR COALESCE(family_id, id) <> p_keep)
    RETURNING 1)
  SELECT count(*)::int FROM e
$$;
ALTER FUNCTION auth.end_user_sessions(uuid, uuid, text) OWNER TO app_auth;
REVOKE ALL ON FUNCTION auth.end_user_sessions(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.end_user_sessions(uuid, uuid, text) TO app_rw;

-- Audit log search: newest first per company, filtered by action / target / actor.
CREATE INDEX IF NOT EXISTS audit_log_tenant_at_idx ON core.audit_log (tenant_id, at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_log_tenant_target_idx ON core.audit_log (tenant_id, target_type, target_id);
CREATE INDEX IF NOT EXISTS audit_log_tenant_actor_idx ON core.audit_log (tenant_id, actor_id, at DESC);
