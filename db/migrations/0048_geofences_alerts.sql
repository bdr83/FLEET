-- Telematics 3: geofences, alert rules and alerts from vehicle telemetry.
-- New tables and functions only: no existing row is changed.

-- Zones on the map: a circle (centre + radius, stored also as its polygon) or a polygon.
CREATE TABLE fleet.geofence (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES org.tenant (id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('circle','polygon')),
  center geography(Point,4326),
  radius_m integer CHECK (radius_m BETWEEN 20 AND 50000),
  area geography(Polygon,4326) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, name),
  CHECK (kind <> 'circle' OR (center IS NOT NULL AND radius_m IS NOT NULL))
);
CREATE INDEX geofence_area ON fleet.geofence USING gist (area);

-- What to watch. threshold: km/h (overspeed), volts (low_voltage), minutes (device_offline); unused otherwise.
-- asset_ids NULL = every vehicle. geofence_id: the zone of enter/exit, or limits an overspeed rule to inside that zone.
-- params: after_hours {"from":"HH:MM","to":"HH:MM"} working hours in Kuwait time.
CREATE TABLE fleet.alert_rule (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES org.tenant (id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  kind text NOT NULL CHECK (kind IN ('overspeed','geofence_enter','geofence_exit','device_offline','low_voltage','unplug','after_hours')),
  threshold numeric(8,2),
  geofence_id uuid,
  asset_ids uuid[] CHECK (asset_ids IS NULL OR cardinality(asset_ids) BETWEEN 1 AND 500),
  params jsonb NOT NULL DEFAULT '{}' CHECK (length(params::text) <= 500),
  cooldown_min smallint NOT NULL DEFAULT 10 CHECK (cooldown_min BETWEEN 0 AND 1440),
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, geofence_id) REFERENCES fleet.geofence (tenant_id, id),
  CHECK (kind NOT IN ('geofence_enter','geofence_exit') OR geofence_id IS NOT NULL),
  CHECK (kind NOT IN ('overspeed','low_voltage','device_offline') OR threshold > 0)
);

-- Alerts raised. One per rule, vehicle and moment, so re-sent telemetry never raises it twice.
CREATE TABLE fleet.alert (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  rule_id uuid NOT NULL,
  kind text NOT NULL,
  asset_id uuid NOT NULL,
  device_id uuid,
  occurred_at timestamptz NOT NULL,
  position geography(Point,4326),
  value numeric(10,2),
  details jsonb,
  acknowledged_at timestamptz,
  acknowledged_by uuid,
  note text CHECK (length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, rule_id) REFERENCES fleet.alert_rule (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id)
);
CREATE UNIQUE INDEX alert_once ON fleet.alert (tenant_id, rule_id, asset_id, occurred_at);
CREATE INDEX alert_recent ON fleet.alert (tenant_id, occurred_at DESC, id DESC);
CREATE INDEX alert_open ON fleet.alert (tenant_id, occurred_at DESC) WHERE acknowledged_at IS NULL;

-- Whether each vehicle is inside each zone, to detect entering and leaving.
CREATE TABLE geo.vehicle_zone (
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  geofence_id uuid NOT NULL,
  inside boolean NOT NULL,
  changed_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, asset_id, geofence_id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  FOREIGN KEY (tenant_id, geofence_id) REFERENCES fleet.geofence (tenant_id, id)
);

GRANT SELECT, INSERT, UPDATE ON fleet.geofence, fleet.alert_rule, fleet.alert, geo.vehicle_zone TO app_rw;
-- zones and rules are switched off, alerts acknowledged: nothing is deleted, so the history stays
REVOKE DELETE, TRUNCATE ON fleet.geofence, fleet.alert_rule, fleet.alert, geo.vehicle_zone FROM app_rw;

-- The offline sweep runs without a company context: which companies have an active offline rule (ids only).
CREATE FUNCTION fleet.offline_rule_tenants() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, fleet, org AS $$
  SELECT DISTINCT r.tenant_id FROM fleet.alert_rule r JOIN org.tenant t ON t.id = r.tenant_id
   WHERE r.kind = 'device_offline' AND r.active AND t.status IN ('trial','active','past_due')
$$;
REVOKE ALL ON FUNCTION fleet.offline_rule_tenants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fleet.offline_rule_tenants() TO app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
