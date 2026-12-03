-- Enterprise identity (Phase 1, batch C): two-step login (TOTP), recovery codes, invitation links,
-- and a forced change of a first password set by an administrator.

-- TOTP secret is stored encrypted (AES-256-GCM, key from MFA_SECRET_KEY or AUTH_JWT_SECRET), never in clear.
ALTER TABLE org.app_user ADD COLUMN IF NOT EXISTS mfa_secret_enc text;
ALTER TABLE org.app_user ADD COLUMN IF NOT EXISTS mfa_pending_enc text;
ALTER TABLE org.app_user ADD COLUMN IF NOT EXISTS mfa_enabled_at timestamptz;
-- Last accepted 30-second step: a code can be used once (no replay inside its window).
ALTER TABLE org.app_user ADD COLUMN IF NOT EXISTS mfa_last_step bigint;
-- Set when an administrator chose the first password; the user must replace it before doing anything else.
ALTER TABLE org.app_user ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS auth.recovery_code (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES org.app_user(id),
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recovery_code_user ON auth.recovery_code (user_id) WHERE used_at IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth.recovery_code TO app_rw;

-- Invitation to join a company. Token "<tenant_id>.<secret>"; only its hash is kept. Single use, expires.
CREATE TABLE IF NOT EXISTS org.invitation (
  id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES org.tenant(id),
  email text NOT NULL CHECK (email = lower(email)),
  role_id uuid NOT NULL,
  scope_legal_entity_ids uuid[],
  scope_branch_ids uuid[],
  customer_id uuid,
  department_id uuid,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES org.app_user(id),
  revoked_at timestamptz,
  created_by uuid REFERENCES org.app_user(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  FOREIGN KEY (role_id) REFERENCES org.role (id)
);
CREATE INDEX IF NOT EXISTS invitation_open ON org.invitation (tenant_id, created_at DESC) WHERE accepted_at IS NULL AND revoked_at IS NULL;
ALTER TABLE org.invitation ENABLE ROW LEVEL SECURITY;
ALTER TABLE org.invitation FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON org.invitation
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
GRANT SELECT, INSERT, UPDATE ON org.invitation TO app_rw;
