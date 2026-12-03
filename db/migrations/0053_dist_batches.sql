-- 0053: التوزيع الذاتي (القطاع 29): الدُفعات (Lot/Batch) وتواريخ الصلاحية والاستدعاء.
-- كل دفعة لصنف بتاريخ صلاحية؛ المسار لا يحمّل دفعة منتهية أو مستدعاة أو أقصر صلاحية من حدّ الصنف،
-- ويمكن تتبّع أين سُلّمت أي دفعة (للاستدعاء).

ALTER TABLE ops.dist_product
  ADD COLUMN track_batches boolean NOT NULL DEFAULT false,                         -- يجب ذكر الدفعة عند التحميل
  ADD COLUMN min_shelf_days smallint CHECK (min_shelf_days BETWEEN 0 AND 3650);    -- أقل صلاحية متبقية مقبولة يوم التوزيع

CREATE TABLE ops.dist_batch (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legal_entity_id uuid NOT NULL,
  product_id uuid NOT NULL,
  batch_no text NOT NULL CHECK (batch_no ~ '^[A-Za-z0-9][A-Za-z0-9_./-]{0,39}$'),
  produced_on date,
  expiry_date date NOT NULL,
  qty numeric(12,3) CHECK (qty >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','recalled')),
  recall_reason text CHECK (length(recall_reason) <= 300),
  recalled_by uuid,
  recalled_at timestamptz,
  notes text CHECK (length(notes) <= 500),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, product_id, batch_no),
  CHECK (produced_on IS NULL OR produced_on <= expiry_date),
  CHECK ((status = 'recalled') = (recall_reason IS NOT NULL AND recalled_at IS NOT NULL)),
  FOREIGN KEY (tenant_id, legal_entity_id) REFERENCES org.legal_entity (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES ops.dist_product (tenant_id, id)
);
CREATE INDEX dist_batch_expiry ON ops.dist_batch (tenant_id, expiry_date) WHERE status = 'active';

-- الاستدعاء لا يُلغى: لا عودة من recalled إلى active
CREATE FUNCTION ops.dist_batch_recall_final() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'recalled' AND NEW.status <> 'recalled' THEN RAISE EXCEPTION 'batch_recalled' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER dist_batch_recall_final BEFORE UPDATE OF status ON ops.dist_batch FOR EACH ROW EXECUTE FUNCTION ops.dist_batch_recall_final();

GRANT SELECT, INSERT, UPDATE ON ops.dist_batch TO app_rw;
REVOKE DELETE, TRUNCATE ON ops.dist_batch FROM app_rw;

DO $$ BEGIN PERFORM core.apply_tenant_rls(); END $$;
