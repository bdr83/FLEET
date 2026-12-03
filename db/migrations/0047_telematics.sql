-- Telematics 1: vehicle tracking devices, independent of the driver's phone.
-- Device and SIM register, installation history on vehicles, one telemetry model for every vendor,
-- the last known state of each vehicle, and a key per device for ingestion.
-- New tables and functions only: no existing row is changed.

-- Devices (a physical tracker reports to one company at a time: its IMEI is unique among devices not retired)
CREATE TABLE fleet.telematics_device (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES org.tenant (id),
  vendor text NOT NULL CHECK (vendor IN ('teltonika','jimi','tracksolid','queclink','ruptela','generic','other')),
  model text CHECK (length(model) <= 60),
  imei text NOT NULL CHECK (imei ~ '^[0-9]{15}$'),
  serial_no text CHECK (length(serial_no) <= 60),
  firmware text CHECK (length(firmware) <= 60),
  sim_iccid text CHECK (sim_iccid ~ '^[0-9]{18,22}F?$'),
  sim_msisdn text CHECK (sim_msisdn ~ '^\+[0-9]{8,15}$'),
  sim_carrier text CHECK (length(sim_carrier) <= 40),
  status text NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock','installed','faulty','retired')),
  key_prefix text UNIQUE CHECK (key_prefix ~ '^[a-z0-9]{10}$'),
  key_hash text,
  key_rotated_at timestamptz,
  last_seen_at timestamptz,
  notes text CHECK (length(notes) <= 500),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX telematics_device_imei_live ON fleet.telematics_device (imei) WHERE status <> 'retired';
CREATE INDEX telematics_device_tenant ON fleet.telematics_device (tenant_id, status);

-- Which device was on which vehicle, and when. One open installation per device; one primary (position) device per vehicle at a time.
CREATE TABLE fleet.device_installation (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  device_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  installed_at timestamptz NOT NULL,
  removed_at timestamptz,
  installed_by uuid,
  removed_by uuid,
  removal_reason text CHECK (length(removal_reason) <= 200),
  notes text CHECK (length(notes) <= 500),
  FOREIGN KEY (tenant_id, device_id) REFERENCES fleet.telematics_device (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  CHECK (removed_at IS NULL OR removed_at > installed_at),
  CONSTRAINT device_once EXCLUDE USING gist (tenant_id WITH =, device_id WITH =, tstzrange(installed_at, removed_at) WITH &&),
  CONSTRAINT asset_primary_once EXCLUDE USING gist (tenant_id WITH =, asset_id WITH =, tstzrange(installed_at, removed_at) WITH &&) WHERE (is_primary)
);
CREATE INDEX device_installation_asset ON fleet.device_installation (tenant_id, asset_id, installed_at DESC);

-- Telemetry points, vendor neutral. position is null when the device had no GPS fix.
CREATE TABLE geo.telemetry_point (
  tenant_id uuid NOT NULL,
  device_id uuid NOT NULL,
  asset_id uuid,                          -- the vehicle the device was installed on at recorded_at (null: not installed)
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  position geography(Point,4326),
  speed_kmh real CHECK (speed_kmh BETWEEN 0 AND 400),
  heading real CHECK (heading BETWEEN 0 AND 360),
  altitude_m real,
  satellites smallint CHECK (satellites BETWEEN 0 AND 64),
  hdop real,
  ignition boolean,
  movement boolean,
  odometer_km numeric(12,3) CHECK (odometer_km >= 0),
  engine_hours numeric(10,2) CHECK (engine_hours >= 0),
  ext_voltage real,
  battery_voltage real,
  fuel_pct real CHECK (fuel_pct BETWEEN 0 AND 100),
  fuel_l real CHECK (fuel_l >= 0),
  temp1_c real,
  temp2_c real,
  event text CHECK (length(event) <= 40),
  io jsonb,                               -- raw vendor values kept for diagnosis (bounded by the API)
  PRIMARY KEY (tenant_id, device_id, recorded_at)
) PARTITION BY RANGE (recorded_at);
-- points outside the daily partitions; the API refuses what is outside [now - 7 days, now + 5 minutes]
CREATE TABLE geo.telemetry_point_default PARTITION OF geo.telemetry_point DEFAULT;
CREATE INDEX telemetry_point_asset ON geo.telemetry_point (tenant_id, asset_id, recorded_at);

-- Last known state of each vehicle (from its primary device). The live map reads this, not the points.
CREATE TABLE geo.vehicle_state (
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  device_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  fix_at timestamptz,
  position geography(Point,4326),
  speed_kmh real, heading real, ignition boolean, movement boolean,
  odometer_km numeric(12,3), engine_hours numeric(10,2),
  ext_voltage real, battery_voltage real, fuel_pct real, fuel_l real, temp1_c real, temp2_c real,
  PRIMARY KEY (tenant_id, asset_id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id)
);

GRANT SELECT, INSERT, UPDATE ON fleet.telematics_device, fleet.device_installation, geo.vehicle_state TO app_rw;
GRANT SELECT, INSERT, UPDATE ON geo.telemetry_point TO app_rw;  -- UPDATE: asset_id when an installation is recorded late
-- history is never deleted by the application (retention drops whole partitions through the definer function)
REVOKE DELETE, TRUNCATE ON fleet.telematics_device, fleet.device_installation, geo.telemetry_point, geo.vehicle_state FROM app_rw;
-- partitions are reached through the parent only (its RLS policy applies there)
REVOKE ALL ON geo.telemetry_point_default FROM app_rw;

-- Ingestion: find a device by its key prefix across companies (the secret is checked in the API by its hash).
CREATE FUNCTION fleet.telematics_key_lookup(p_prefix text)
RETURNS TABLE (device_id uuid, tenant_id uuid, key_hash text, device_status text, tenant_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, fleet, org AS $$
  SELECT d.id, d.tenant_id, d.key_hash, d.status, t.status
    FROM fleet.telematics_device d JOIN org.tenant t ON t.id = d.tenant_id
   WHERE d.key_prefix = p_prefix
$$;
REVOKE ALL ON FUNCTION fleet.telematics_key_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fleet.telematics_key_lookup(text) TO app_rw;

-- TCP gateways (Teltonika): the device introduces itself by IMEI only. Live devices of that IMEI, never the key.
CREATE FUNCTION fleet.telematics_imei_lookup(p_imei text)
RETURNS TABLE (device_id uuid, tenant_id uuid, vendor text, device_status text, tenant_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, fleet, org AS $$
  SELECT d.id, d.tenant_id, d.vendor, d.status, t.status
    FROM fleet.telematics_device d JOIN org.tenant t ON t.id = d.tenant_id
   WHERE d.imei = p_imei AND d.status <> 'retired'
$$;
REVOKE ALL ON FUNCTION fleet.telematics_imei_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fleet.telematics_imei_lookup(text) TO app_rw;

-- Registering a device: is this IMEI already live in any company? (yes/no only, never which company)
CREATE FUNCTION fleet.telematics_imei_taken(p_imei text, p_except uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, fleet AS $$
  SELECT EXISTS (SELECT 1 FROM fleet.telematics_device WHERE imei = p_imei AND status <> 'retired' AND (p_except IS NULL OR id <> p_except))
$$;
REVOKE ALL ON FUNCTION fleet.telematics_imei_taken(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fleet.telematics_imei_taken(text, uuid) TO app_rw;

-- Daily partitions and retention, like the phone locations (D6: 90 days). Also clears old rows that landed in the default partition.
CREATE FUNCTION geo.maintain_telemetry_partitions(days_ahead int DEFAULT 7, retention_days int DEFAULT 90)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, geo AS $$
DECLARE d date; r record; part text;
BEGIN
  IF days_ahead NOT BETWEEN 0 AND 60 OR retention_days NOT BETWEEN 1 AND 3650 THEN
    RAISE EXCEPTION 'invalid arguments';
  END IF;
  FOR i IN -1..days_ahead LOOP
    d := (now() AT TIME ZONE 'UTC')::date + i;
    part := 'telemetry_point_' || to_char(d, 'YYYYMMDD');
    IF to_regclass('geo.' || part) IS NULL
       AND NOT EXISTS (SELECT 1 FROM geo.telemetry_point_default WHERE recorded_at >= d::timestamptz AND recorded_at < (d + 1)::timestamptz) THEN
      EXECUTE format('CREATE TABLE geo.%I PARTITION OF geo.telemetry_point FOR VALUES FROM (%L) TO (%L)',
                     part, d::timestamptz, (d + 1)::timestamptz);
      EXECUTE format('REVOKE ALL ON geo.%I FROM app_rw', part);
    END IF;
  END LOOP;
  FOR r IN SELECT c.relname FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
           WHERE i.inhparent = 'geo.telemetry_point'::regclass
             AND c.relname ~ '^telemetry_point_[0-9]{8}$'
             AND to_date(substr(c.relname, 17), 'YYYYMMDD') < (now() AT TIME ZONE 'UTC')::date - retention_days
  LOOP
    EXECUTE format('DROP TABLE geo.%I', r.relname);
  END LOOP;
  DELETE FROM geo.telemetry_point_default WHERE recorded_at < now() - make_interval(days => retention_days);
END $$;
REVOKE ALL ON FUNCTION geo.maintain_telemetry_partitions(int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION geo.maintain_telemetry_partitions(int, int) TO app_rw;
DO $$ BEGIN PERFORM geo.maintain_telemetry_partitions(); END $$;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
