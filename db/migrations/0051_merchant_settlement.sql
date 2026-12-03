-- 0051: تسوية مستحقات التجّار (القطاع 1: التوصيل)
-- كشف دوري لكل تاجر: مبالغ COD المحصّلة في الفترة، ناقص ما يُقاصّ من فواتيره المفتوحة، والصافي يُحوَّل له.
-- رسوم التوصيل لا تُحسب هنا: تبقى في الفواتير (أسعار العقد) حتى لا تُفوتر مرتين؛ الكشف يقاصّها من COD فقط.
-- المنصة لا تمسك أموالًا: الكشف يسجّل ما حوّلته الشركة نفسها من حسابها.

-- مفتاح مركّب للمفتاح الأجنبي من أسطر الكشف (المعرّف أصلًا فريد، فلا يتغيّر شيء في البيانات)
ALTER TABLE billing.cod_collection ADD CONSTRAINT cod_collection_tenant_id_key UNIQUE (tenant_id, id);

CREATE TABLE billing.merchant_settlement (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legal_entity_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  number text,                                   -- يُعطى عند الاعتماد: MS-YYYY-#####
  period_from date,
  period_to date NOT NULL,
  currency char(3) NOT NULL,
  cod_total numeric(18,3) NOT NULL DEFAULT 0 CHECK (cod_total >= 0),
  offset_total numeric(18,3) NOT NULL DEFAULT 0 CHECK (offset_total >= 0),
  net numeric(18,3) GENERATED ALWAYS AS (cod_total - offset_total) STORED,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed','paid','void')),
  offset_payment_id uuid,
  payout_reference text CHECK (length(payout_reference) <= 100),
  paid_on date,
  notes text CHECK (length(notes) <= 1000),
  void_reason text CHECK (length(void_reason) <= 300),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by uuid,
  confirmed_at timestamptz,
  paid_by uuid,
  paid_at timestamptz,
  UNIQUE (tenant_id, id),
  CHECK (offset_total <= cod_total),
  CHECK (period_from IS NULL OR period_from <= period_to),
  CHECK ((status = 'draft') = (number IS NULL) OR status = 'void'),
  CHECK (status <> 'paid' OR paid_on IS NOT NULL),
  CHECK (status <> 'void' OR void_reason IS NOT NULL),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customer (tenant_id, id),
  FOREIGN KEY (tenant_id, legal_entity_id) REFERENCES org.legal_entity (tenant_id, id),
  FOREIGN KEY (tenant_id, offset_payment_id) REFERENCES billing.payment (tenant_id, id)
);
CREATE UNIQUE INDEX merchant_settlement_number ON billing.merchant_settlement (tenant_id, legal_entity_id, number) WHERE number IS NOT NULL;
CREATE INDEX merchant_settlement_customer ON billing.merchant_settlement (tenant_id, customer_id, created_at DESC);

-- سطر لكل تحصيل COD؛ التحصيل لا يدخل كشفين ما دام السطر فعّالًا (إلغاء المسودة يحرّره)
CREATE TABLE billing.merchant_settlement_line (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  settlement_id uuid NOT NULL,
  cod_collection_id uuid NOT NULL,
  task_id uuid NOT NULL,
  amount numeric(18,3) NOT NULL CHECK (amount > 0),
  active boolean NOT NULL DEFAULT true,
  FOREIGN KEY (tenant_id, settlement_id) REFERENCES billing.merchant_settlement (tenant_id, id),
  FOREIGN KEY (tenant_id, cod_collection_id) REFERENCES billing.cod_collection (tenant_id, id),
  FOREIGN KEY (tenant_id, task_id) REFERENCES ops.task (tenant_id, id)
);
CREATE UNIQUE INDEX merchant_settlement_line_once ON billing.merchant_settlement_line (tenant_id, cod_collection_id) WHERE active;
CREATE INDEX merchant_settlement_line_settlement ON billing.merchant_settlement_line (tenant_id, settlement_id);

-- الفواتير المقترح مقاصّتها (تُثبَّت كدفعة cod_offset عند الاعتماد)
CREATE TABLE billing.merchant_settlement_offset (
  tenant_id uuid NOT NULL,
  settlement_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  amount numeric(18,3) NOT NULL CHECK (amount > 0),
  PRIMARY KEY (tenant_id, settlement_id, invoice_id),
  FOREIGN KEY (tenant_id, settlement_id) REFERENCES billing.merchant_settlement (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES billing.invoice (tenant_id, id)
);

GRANT SELECT, INSERT, UPDATE ON billing.merchant_settlement, billing.merchant_settlement_line TO app_rw;
GRANT SELECT, INSERT, DELETE ON billing.merchant_settlement_offset TO app_rw;  -- المسودة تُعاد حساب مقاصّتها
REVOKE DELETE, TRUNCATE ON billing.merchant_settlement, billing.merchant_settlement_line FROM app_rw;
REVOKE TRUNCATE ON billing.merchant_settlement_offset FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
