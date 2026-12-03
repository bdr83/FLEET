-- 0054: القطاع 14 (توريد السائقين): تمديد أفق المناوبات تلقائيًا للتعيينات الطويلة.
--       القطاع 20 (الخرسانة): آلية اعتماد الثوابت من خبير (اقتراح ← اعتماد بشخص آخر)، بلا قيم جديدة.

-- 1) مهمة الخلفية تعمل بلا سياق شركة: أي الشركات لديها تعيينات توريد سارية (المعرّفات فقط)
CREATE FUNCTION ops.staffing_horizon_tenants() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, ops, org AS $$
  SELECT DISTINCT p.tenant_id FROM ops.placement p JOIN ops.supply_request r ON r.id = p.request_id JOIN org.tenant t ON t.id = p.tenant_id
   WHERE p.active AND r.canceled_at IS NULL AND p.ends_on >= current_date AND t.status IN ('trial','active','past_due')
$$;
REVOKE ALL ON FUNCTION ops.staffing_horizon_tenants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ops.staffing_horizon_tenants() TO app_rw;

-- 2) دور «خبير فني»: يعتمد الثوابت ويقرأ فقط
INSERT INTO org.role (id, tenant_id, code, permissions) VALUES
 ('00000000-0000-4000-8000-000000000009', NULL, 'expert', ARRAY['constants:approve','tasks:read','org:read']);

-- 3) اقتراح تغيير ثوابت نشاط: القيم كاملة، السبب، ومن اقترح؛ يعتمده شخص آخر يملك constants:approve ويُسجَّل اسم الخبير
CREATE TABLE ops.settings_proposal (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legal_entity_id uuid NOT NULL,
  pack text NOT NULL CHECK (pack IN ('concrete')),
  proposed jsonb NOT NULL CHECK (jsonb_typeof(proposed) = 'object'),
  previous jsonb NOT NULL CHECK (jsonb_typeof(previous) = 'object'),
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','withdrawn')),
  proposed_by uuid NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  decided_by uuid,
  decided_at timestamptz,
  expert_name text CHECK (length(expert_name) <= 120),
  decision_note text CHECK (length(decision_note) <= 1000),
  UNIQUE (tenant_id, id),
  CHECK (status = 'pending' OR decided_at IS NOT NULL),
  CHECK (status <> 'approved' OR (expert_name IS NOT NULL AND decided_by IS NOT NULL)),
  CHECK (decided_by IS NULL OR status = 'withdrawn' OR decided_by <> proposed_by),     -- أربع عيون: لا يعتمد المقترح اقتراحه
  FOREIGN KEY (tenant_id, legal_entity_id) REFERENCES org.legal_entity (tenant_id, id),
  FOREIGN KEY (proposed_by) REFERENCES org.app_user (id),
  FOREIGN KEY (decided_by) REFERENCES org.app_user (id)
);
CREATE UNIQUE INDEX settings_proposal_one_pending ON ops.settings_proposal (tenant_id, legal_entity_id, pack) WHERE status = 'pending';

-- 4) الإعدادات تحمل حالة اعتمادها
ALTER TABLE ops.concrete_settings
  ADD COLUMN approved_by uuid REFERENCES org.app_user (id),
  ADD COLUMN approved_at timestamptz,
  ADD COLUMN expert_name text CHECK (length(expert_name) <= 120),
  ADD COLUMN proposal_id uuid,
  ADD CONSTRAINT concrete_settings_proposal_fk FOREIGN KEY (tenant_id, proposal_id) REFERENCES ops.settings_proposal (tenant_id, id),
  ADD CONSTRAINT concrete_settings_approval CHECK ((approved_at IS NULL) = (expert_name IS NULL));

GRANT SELECT, INSERT, UPDATE ON ops.settings_proposal TO app_rw;
REVOKE DELETE, TRUNCATE ON ops.settings_proposal FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
