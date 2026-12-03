-- 0052: الأسطول الداخلي (القطاع 21): سجل عهدة المفاتيح، وكشف تحميل التكلفة الشهري على الإدارات مع ميزانية لكل إدارة.

-- مجموعة مفاتيح لكل مركبة (أساسي، احتياطي…). الحالة الحالية هنا والحركات في السجل أدناه.
CREATE TABLE ops.key_set (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legal_entity_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 40),
  tag text CHECK (length(tag) <= 60),                               -- رقم الميدالية أو بطاقة RFID إن وُجدت
  status text NOT NULL DEFAULT 'in_cabinet' CHECK (status IN ('in_cabinet','issued','lost','retired')),
  holder_name text CHECK (length(holder_name) <= 120),
  holder_user_id uuid,
  holder_worker_id uuid,
  request_id uuid,
  issued_at timestamptz,
  due_back_at timestamptz,
  notes text CHECK (length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, asset_id, label),
  CHECK ((status = 'issued') = (holder_name IS NOT NULL AND issued_at IS NOT NULL)),
  CHECK (due_back_at IS NULL OR status = 'issued'),
  FOREIGN KEY (tenant_id, legal_entity_id) REFERENCES org.legal_entity (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  FOREIGN KEY (holder_user_id) REFERENCES org.app_user (id),
  FOREIGN KEY (tenant_id, holder_worker_id) REFERENCES workforce.worker (tenant_id, id),
  FOREIGN KEY (tenant_id, request_id) REFERENCES ops.vehicle_request (tenant_id, id)
);

-- سجل الحركات: إضافة فقط (لا تعديل ولا حذف)
CREATE TABLE ops.key_movement (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  key_set_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('issue','return','lost','found','retire')),
  holder_name text CHECK (length(holder_name) <= 120),
  holder_user_id uuid,
  holder_worker_id uuid,
  request_id uuid,
  at timestamptz NOT NULL DEFAULT now(),
  by_user_id uuid,
  note text CHECK (length(note) <= 500),
  FOREIGN KEY (tenant_id, key_set_id) REFERENCES ops.key_set (tenant_id, id)
);
CREATE INDEX key_movement_set ON ops.key_movement (tenant_id, key_set_id, at DESC);

-- ميزانية شهرية اختيارية لكل إدارة (للمقارنة في كشف التحميل)
ALTER TABLE ops.department ADD COLUMN monthly_budget numeric(14,3) CHECK (monthly_budget >= 0);

-- كشف تحميل التكلفة: لقطة شهرية لكل إدارة؛ تُعاد حسابها ما دامت مسودة، وتُقفل عند الاعتماد
CREATE TABLE ops.department_chargeback (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legal_entity_id uuid NOT NULL,
  department_id uuid NOT NULL,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  trips integer NOT NULL DEFAULT 0 CHECK (trips >= 0),
  km integer NOT NULL DEFAULT 0 CHECK (km >= 0),
  hours numeric(10,2) NOT NULL DEFAULT 0 CHECK (hours >= 0),
  distance_cost numeric(14,3) NOT NULL DEFAULT 0,
  expenses numeric(14,3) NOT NULL DEFAULT 0,
  total numeric(14,3) NOT NULL DEFAULT 0,
  budget numeric(14,3),
  cost_per_km numeric(8,3) NOT NULL,
  driver_cost_per_hour numeric(8,3) NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved')),
  computed_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid,
  approved_at timestamptz,
  UNIQUE (tenant_id, department_id, month),
  CHECK (status = 'draft' OR approved_at IS NOT NULL),
  FOREIGN KEY (tenant_id, legal_entity_id) REFERENCES org.legal_entity (tenant_id, id),
  FOREIGN KEY (tenant_id, department_id) REFERENCES ops.department (tenant_id, id)
);

-- الكشف المعتمد لا يتغيّر
CREATE FUNCTION ops.chargeback_locked() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'approved' THEN RAISE EXCEPTION 'chargeback_approved' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER chargeback_locked BEFORE UPDATE ON ops.department_chargeback FOR EACH ROW EXECUTE FUNCTION ops.chargeback_locked();

GRANT SELECT, INSERT, UPDATE ON ops.key_set, ops.department_chargeback TO app_rw;
GRANT SELECT, INSERT ON ops.key_movement TO app_rw;
REVOKE UPDATE, DELETE, TRUNCATE ON ops.key_movement FROM app_rw;
REVOKE DELETE, TRUNCATE ON ops.key_set, ops.department_chargeback FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
