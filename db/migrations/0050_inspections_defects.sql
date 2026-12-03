-- Vehicle 2: digital inspections (pre-trip, post-trip, periodic), defects and the corrective maintenance workflow.
-- A critical defect takes the vehicle off the road in the database itself, so every sector's dispatch check
-- (which refuses out_of_service vehicles) holds it, and nothing can put it back until the defect is closed.
-- New tables, functions and triggers only: no existing row is changed.

CREATE TABLE maint.fleet_settings (
  tenant_id uuid PRIMARY KEY,
  require_pre_trip boolean NOT NULL DEFAULT false,      -- a driver cannot start a shift with a vehicle without a recent inspection
  pre_trip_valid_hours smallint NOT NULL DEFAULT 12 CHECK (pre_trip_valid_hours BETWEEN 1 AND 72),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

-- A company's own checklist. Without one the built-in checklist applies.
-- items: [{"code":"brakes","label":"الفرامل","severity":"critical|major|minor"}]
CREATE TABLE maint.inspection_template (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('pre_trip','post_trip','periodic')),
  asset_types text[] CHECK (asset_types IS NULL OR cardinality(asset_types) BETWEEN 1 AND 30),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) BETWEEN 1 AND 80 AND length(items::text) <= 20000),
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);

-- One inspection as done. The results are never edited; a supervisor review is added once.
CREATE TABLE maint.inspection (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('pre_trip','post_trip','periodic')),
  template_id uuid,
  worker_id uuid,
  shift_id uuid,
  results jsonb NOT NULL CHECK (jsonb_typeof(results) = 'array' AND length(results::text) <= 40000),
  passed boolean NOT NULL,                  -- no item failed
  critical_failed smallint NOT NULL DEFAULT 0 CHECK (critical_failed >= 0),
  failed_count smallint NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  odometer_km integer CHECK (odometer_km >= 0),
  signed_name text NOT NULL CHECK (length(signed_name) BETWEEN 1 AND 120),
  photo_ids uuid[] CHECK (photo_ids IS NULL OR cardinality(photo_ids) <= 10),
  note text CHECK (length(note) <= 500),
  performed_by uuid NOT NULL,
  performed_at timestamptz NOT NULL,
  client_op_id uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text CHECK (length(review_note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES maint.inspection_template (tenant_id, id),
  FOREIGN KEY (tenant_id, worker_id) REFERENCES workforce.worker (tenant_id, id),
  FOREIGN KEY (tenant_id, shift_id) REFERENCES shift.shift (tenant_id, id),
  CHECK (passed = (failed_count = 0)),
  CHECK (critical_failed <= failed_count),
  CHECK ((reviewed_at IS NULL) = (reviewed_by IS NULL))
);
CREATE UNIQUE INDEX inspection_client_op ON maint.inspection (tenant_id, client_op_id) WHERE client_op_id IS NOT NULL;
CREATE INDEX inspection_asset ON maint.inspection (tenant_id, asset_id, performed_at DESC);

-- Fault report -> assessment -> approval (corrective work order) -> repair -> quality check -> back in service.
CREATE TABLE maint.defect (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  inspection_id uuid,
  item_code text CHECK (item_code ~ '^[a-z0-9_]{1,40}$'),
  description text NOT NULL CHECK (length(description) BETWEEN 1 AND 500),
  severity text NOT NULL CHECK (severity IN ('critical','major','minor')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','assessed','approved','repaired','resolved','deferred','dismissed')),
  reported_by uuid NOT NULL,
  reported_at timestamptz NOT NULL DEFAULT now(),
  assessed_by uuid, assessed_at timestamptz,
  estimate_cost numeric(18,3) CHECK (estimate_cost >= 0),
  approved_by uuid, approved_at timestamptz,
  work_order_id uuid,
  qc_by uuid, qc_at timestamptz, qc_note text CHECK (length(qc_note) <= 300),
  closed_by uuid, closed_at timestamptz,
  close_reason text CHECK (length(close_reason) <= 300),
  deferred_until date,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  FOREIGN KEY (tenant_id, inspection_id) REFERENCES maint.inspection (tenant_id, id),
  FOREIGN KEY (tenant_id, work_order_id) REFERENCES maint.work_order (tenant_id, id),
  CHECK ((status IN ('resolved','dismissed','deferred')) = (closed_at IS NOT NULL)),
  CHECK (status <> 'deferred' OR (severity <> 'critical' AND deferred_until IS NOT NULL AND close_reason IS NOT NULL)),
  CHECK (status <> 'dismissed' OR close_reason IS NOT NULL),
  CHECK (status NOT IN ('approved','repaired') OR work_order_id IS NOT NULL)
);
CREATE INDEX defect_asset_open ON maint.defect (tenant_id, asset_id) WHERE status IN ('open','assessed','approved','repaired');
CREATE INDEX defect_work_order ON maint.defect (tenant_id, work_order_id) WHERE work_order_id IS NOT NULL;

-- An open critical defect takes the vehicle off the road (unless it is retired).
CREATE FUNCTION maint.defect_holds_vehicle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.severity = 'critical' AND NEW.status IN ('open','assessed','approved','repaired') THEN
    UPDATE fleet.asset SET status = 'out_of_service' WHERE id = NEW.asset_id AND status NOT IN ('out_of_service','retired');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER defect_holds_vehicle AFTER INSERT OR UPDATE OF severity, status ON maint.defect
  FOR EACH ROW EXECUTE FUNCTION maint.defect_holds_vehicle();

-- Nothing (a screen, a sector, a script) puts a vehicle back on the road while a critical defect is open.
CREATE FUNCTION fleet.asset_release_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM maint.defect d WHERE d.tenant_id = NEW.tenant_id AND d.asset_id = NEW.id
              AND d.severity = 'critical' AND d.status IN ('open','assessed','approved','repaired')) THEN
    RAISE EXCEPTION 'vehicle_has_critical_defect' USING ERRCODE = 'P0001', HINT = 'close the critical defect first';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER asset_release_guard BEFORE UPDATE OF status ON fleet.asset
  FOR EACH ROW WHEN (OLD.status = 'out_of_service' AND NEW.status IN ('available','in_use'))
  EXECUTE FUNCTION fleet.asset_release_guard();

GRANT SELECT, INSERT, UPDATE ON maint.fleet_settings, maint.inspection_template, maint.defect TO app_rw;
GRANT SELECT, INSERT ON maint.inspection TO app_rw;
-- inspections are a record: only the review can be added afterwards
REVOKE UPDATE ON maint.inspection FROM app_rw;
GRANT UPDATE (reviewed_by, reviewed_at, review_note) ON maint.inspection TO app_rw;
REVOKE DELETE, TRUNCATE ON maint.fleet_settings, maint.inspection_template, maint.inspection, maint.defect FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
