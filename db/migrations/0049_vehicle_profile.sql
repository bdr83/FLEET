-- Vehicle 1: the vehicle's digital profile. General details on fleet.asset, ownership and lifecycle,
-- contracts (financing, lease, rental-in, insurance) and their paid installments.
-- New columns (all nullable or with a default) and new tables only: no existing row is changed.

ALTER TABLE fleet.asset
  ADD COLUMN chassis_no text CHECK (length(chassis_no) <= 30),
  ADD COLUMN color text CHECK (length(color) <= 30),
  ADD COLUMN fuel_type text CHECK (fuel_type IN ('petrol','diesel','hybrid','electric','lpg','cng','none')),
  ADD COLUMN ownership_type text NOT NULL DEFAULT 'owned' CHECK (ownership_type IN ('owned','financed','leased','rented','client_owned')),
  ADD COLUMN department text CHECK (length(department) <= 80),
  ADD COLUMN payload_kg integer CHECK (payload_kg BETWEEN 0 AND 200000),
  ADD COLUMN engine_hours numeric(10,1) CHECK (engine_hours >= 0),
  ADD COLUMN refrigerated boolean NOT NULL DEFAULT false,
  ADD COLUMN default_worker_id uuid,
  ADD FOREIGN KEY (tenant_id, default_worker_id) REFERENCES workforce.worker (tenant_id, id);

-- One row per vehicle: purchase, warranty, depreciation policy, replacement plan, disposal.
CREATE TABLE fleet.asset_lifecycle (
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  acquired_on date,
  in_service_on date,
  acquisition_cost numeric(18,3) CHECK (acquisition_cost >= 0),
  currency char(3) NOT NULL DEFAULT 'KWD' CHECK (currency ~ '^[A-Z]{3}$'),
  supplier text CHECK (length(supplier) <= 120),
  warranty_until date,
  warranty_km integer CHECK (warranty_km > 0),
  depreciation_method text NOT NULL DEFAULT 'straight_line' CHECK (depreciation_method IN ('none','straight_line','declining_balance')),
  useful_life_months smallint CHECK (useful_life_months BETWEEN 1 AND 600),
  residual_value numeric(18,3) NOT NULL DEFAULT 0 CHECK (residual_value >= 0),
  replace_at_km integer CHECK (replace_at_km > 0),
  replace_on date,
  disposed_on date,
  disposal_method text CHECK (disposal_method IN ('sold','scrapped','returned','written_off','transferred')),
  disposal_value numeric(18,3) CHECK (disposal_value >= 0),
  disposal_party text CHECK (length(disposal_party) <= 120),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  PRIMARY KEY (tenant_id, asset_id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  CHECK (acquisition_cost IS NULL OR residual_value <= acquisition_cost),
  CHECK (in_service_on IS NULL OR acquired_on IS NULL OR in_service_on >= acquired_on),
  CHECK ((disposed_on IS NULL) = (disposal_method IS NULL)),
  CHECK (disposed_on IS NOT NULL OR (disposal_value IS NULL AND disposal_party IS NULL))
);

-- Financing, lease, rental from a provider (rented in), insurance policy.
CREATE TABLE fleet.asset_contract (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('financing','lease','rental','insurance')),
  counterparty text NOT NULL CHECK (length(counterparty) BETWEEN 1 AND 120),
  ref_no text CHECK (length(ref_no) <= 60),
  starts_on date NOT NULL,
  ends_on date,
  currency char(3) NOT NULL DEFAULT 'KWD' CHECK (currency ~ '^[A-Z]{3}$'),
  principal numeric(18,3) CHECK (principal >= 0),
  down_payment numeric(18,3) CHECK (down_payment >= 0),
  periodic_amount numeric(18,3) CHECK (periodic_amount > 0),
  period text CHECK (period IN ('monthly','quarterly','yearly','once')),
  installments smallint CHECK (installments BETWEEN 1 AND 600),
  first_due_on date,
  coverage text CHECK (coverage IN ('third_party','comprehensive')),
  deductible numeric(18,3) CHECK (deductible >= 0),
  notes text CHECK (length(notes) <= 500),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended','canceled')),
  ended_on date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, asset_id) REFERENCES fleet.asset (tenant_id, id),
  CHECK (ends_on IS NULL OR ends_on >= starts_on),
  CHECK (coverage IS NULL OR kind = 'insurance'),
  CHECK ((installments IS NULL) OR (periodic_amount IS NOT NULL AND period IS NOT NULL)),
  CHECK ((status = 'active') = (ended_on IS NULL))
);
CREATE INDEX asset_contract_asset ON fleet.asset_contract (tenant_id, asset_id, starts_on DESC);
CREATE INDEX asset_contract_ending ON fleet.asset_contract (tenant_id, ends_on) WHERE status = 'active';

-- A paid installment. One row per installment number, so recording a payment twice is refused.
CREATE TABLE fleet.contract_payment (
  tenant_id uuid NOT NULL,
  contract_id uuid NOT NULL,
  installment_no smallint NOT NULL CHECK (installment_no BETWEEN 1 AND 600),
  paid_on date NOT NULL,
  amount numeric(18,3) NOT NULL CHECK (amount > 0),
  reference text CHECK (length(reference) <= 60),
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, contract_id, installment_no),
  FOREIGN KEY (tenant_id, contract_id) REFERENCES fleet.asset_contract (tenant_id, id)
);

GRANT SELECT, INSERT, UPDATE ON fleet.asset_lifecycle, fleet.asset_contract, fleet.contract_payment TO app_rw;
-- contracts are ended or canceled, not deleted: the financial history stays
REVOKE DELETE, TRUNCATE ON fleet.asset_lifecycle, fleet.asset_contract, fleet.contract_payment FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
