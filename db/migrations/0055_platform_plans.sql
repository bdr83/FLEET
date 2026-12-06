-- 0055: الدفعة 12 (SaaS): خطط الاشتراك وحدودها مفروضة في قاعدة البيانات، اشتراك لكل شركة بفترة تجربة وفترة سماح،
--       ومشرفو المنصة (مالك المنصة) وسجل لكل ما يفعلونه. لا تُحذف بيانات أي شركة: الإيقاف يمنع الدخول فقط.
--       بوابة الدفع للاشتراكات غير متاحة بعد، فالدفعات تُسجَّل يدويًا من لوحة المالك.
CREATE SCHEMA IF NOT EXISTS platform;
GRANT USAGE ON SCHEMA platform TO app_rw;

-- 1) الخطط: حد فارغ = بلا حد. السعر للعرض فقط ويحدده مالك المنصة (لا أسعار افتراضية).
CREATE TABLE platform.plan (
  code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  price_monthly numeric(12,3) CHECK (price_monthly >= 0),
  currency char(3) NOT NULL DEFAULT 'KWD',
  max_assets integer CHECK (max_assets >= 0),
  max_workers integer CHECK (max_workers >= 0),
  max_users integer CHECK (max_users >= 0),
  max_tasks_month integer CHECK (max_tasks_month >= 0),
  packs_allowed text[],                                      -- فارغ = كل الحزم
  trial_days integer NOT NULL DEFAULT 14 CHECK (trial_days BETWEEN 0 AND 365),
  grace_days integer NOT NULL DEFAULT 7 CHECK (grace_days BETWEEN 0 AND 90),
  public boolean NOT NULL DEFAULT true,                      -- يظهر للشركات؛ خطة pilot مخفية
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO platform.plan (code, name, max_assets, max_workers, max_users, max_tasks_month, trial_days, grace_days, public, sort) VALUES
 ('trial',      'تجربة',             NULL, NULL, NULL, NULL, 14, 7, true,  0),
 ('basic',      'أساسية',            10,   15,   5,    2000, 14, 7, true,  1),
 ('pro',        'احترافية',          50,   75,   20,   NULL, 14, 7, true,  2),
 ('enterprise', 'مؤسسات',            NULL, NULL, NULL, NULL, 14, 14, true, 3),
 ('pilot',      'برنامج تجريبي',     NULL, NULL, NULL, NULL, 0,  14, false, 9);
GRANT SELECT, UPDATE, INSERT ON platform.plan TO app_rw;

-- 2) مشرفو المنصة: يُضافون من قاعدة البيانات فقط (db/platform-admin.sql)، والتطبيق يقرأ.
CREATE TABLE platform.admin (
  user_id uuid PRIMARY KEY REFERENCES org.app_user(id),
  added_at timestamptz NOT NULL DEFAULT now(),
  note text,
  revoked_at timestamptz
);

-- 3) اشتراك كل شركة. الحالة نفسها في org.tenant.status (trial/active/past_due/suspended/closed) حتى يبقى الحارس كما هو.
CREATE TABLE platform.subscription (
  tenant_id uuid PRIMARY KEY REFERENCES org.tenant(id),
  plan_code text NOT NULL REFERENCES platform.plan(code),
  trial_ends_at timestamptz,          -- فارغ = تجربة بلا نهاية محددة (الشركات القائمة قبل هذه الدفعة)
  current_period_end timestamptz,     -- آخر يوم مدفوع للاشتراك النشط
  grace_ends_at timestamptz,          -- يُضبط عند الدخول في past_due
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE platform.subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.subscription FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON platform.subscription
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
GRANT SELECT, UPDATE ON platform.subscription TO app_rw;

-- 4) سجل المنصة: كل تغيير على خطة أو حالة أو دفعة، إضافة فقط.
CREATE TABLE platform.event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES org.tenant(id),
  actor_user_id uuid,                 -- فارغ = المهمة التلقائية
  action text NOT NULL,
  before jsonb, after jsonb,
  reason text,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON platform.event (tenant_id, at DESC);
ALTER TABLE platform.event ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON platform.event
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
GRANT SELECT, INSERT ON platform.event TO app_rw;
GRANT USAGE ON SEQUENCE platform.event_id_seq TO app_rw;

-- الشركات القائمة: خطة pilot بلا حدود وبلا تاريخ انتهاء، فلا تتغير حالتها ولا تُقفل بعد النشر. مالك المنصة يقرر لاحقًا.
INSERT INTO platform.subscription (tenant_id, plan_code) SELECT id, 'pilot' FROM org.tenant;

-- كل شركة جديدة تبدأ بخطة التجربة وتاريخ نهايتها من الخطة
CREATE FUNCTION platform.tenant_subscribe() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, platform AS $$
BEGIN
  INSERT INTO platform.subscription (tenant_id, plan_code, trial_ends_at)
  SELECT NEW.id, p.code, CASE WHEN NEW.status = 'trial' AND p.trial_days > 0 THEN now() + make_interval(days => p.trial_days) END
    FROM platform.plan p WHERE p.code = 'trial';
  RETURN NEW;
END $$;
CREATE TRIGGER tenant_subscribe AFTER INSERT ON org.tenant FOR EACH ROW EXECUTE FUNCTION platform.tenant_subscribe();

-- 5) الحدود: تُفحص عند الإضافة داخل قاعدة البيانات، فلا يتجاوزها أي مسار في التطبيق (قطاع أو مهمة خلفية).
--    العدّ على كل صفوف الشركة (لا على نطاق المستخدم)، وقفل لكل شركة ونوع حتى لا تتجاوز إضافتان متزامنتان الحد.
CREATE FUNCTION platform.usage(p_tenant uuid)
RETURNS TABLE (assets bigint, workers bigint, users bigint, tasks_month bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT (SELECT count(*) FROM fleet.asset a WHERE a.tenant_id = p_tenant AND a.status <> 'retired'),
         (SELECT count(*) FROM workforce.worker w WHERE w.tenant_id = p_tenant AND w.status <> 'left'),
         (SELECT count(*) FROM org.membership m JOIN org.role r ON r.id = m.role_id
           WHERE m.tenant_id = p_tenant AND m.revoked_at IS NULL AND (m.valid_until IS NULL OR m.valid_until > now())
             AND m.customer_id IS NULL AND r.code NOT IN ('driver','customer','employee')),
         (SELECT count(*) FROM ops.task t WHERE t.tenant_id = p_tenant
             AND t.created_at >= (date_trunc('month', now() AT TIME ZONE 'Asia/Kuwait') AT TIME ZONE 'Asia/Kuwait'))
$$;
REVOKE ALL ON FUNCTION platform.usage(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.usage(uuid) TO app_rw;

CREATE FUNCTION platform.enforce_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE kind text := TG_ARGV[0]; lim integer; used bigint;
BEGIN
  -- صف لا يُحسب في الحد (مركبة مستبعدة، سائق موقوف، عضوية سائق أو عميل) لا يُفحص
  -- (كل شرط في IF منفصل: plpgsql يرفض حقلًا غير موجود في جدول آخر حتى لو لم يُقيَّم)
  IF kind = 'assets' THEN
    IF NEW.status = 'retired' THEN RETURN NEW; END IF;
  ELSIF kind = 'workers' THEN
    IF NEW.status = 'left' THEN RETURN NEW; END IF;
  ELSIF kind = 'users' THEN
    IF NEW.customer_id IS NOT NULL OR NEW.revoked_at IS NOT NULL
       OR EXISTS (SELECT 1 FROM org.role r WHERE r.id = NEW.role_id AND r.code IN ('driver','customer','employee')) THEN RETURN NEW; END IF;
  END IF;
  SELECT CASE kind WHEN 'assets' THEN p.max_assets WHEN 'workers' THEN p.max_workers WHEN 'users' THEN p.max_users ELSE p.max_tasks_month END
    INTO lim FROM platform.subscription s JOIN platform.plan p ON p.code = s.plan_code WHERE s.tenant_id = NEW.tenant_id;
  IF lim IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('plan_limit:' || kind), hashtext(NEW.tenant_id::text));
  SELECT CASE kind WHEN 'assets' THEN u.assets WHEN 'workers' THEN u.workers WHEN 'users' THEN u.users ELSE u.tasks_month END
    INTO used FROM platform.usage(NEW.tenant_id) u;
  IF used >= lim THEN
    RAISE EXCEPTION 'plan_limit:%', kind USING ERRCODE = 'P0001', DETAIL = format('%s of %s', used, lim);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plan_limit BEFORE INSERT ON fleet.asset FOR EACH ROW EXECUTE FUNCTION platform.enforce_limit('assets');
CREATE TRIGGER plan_limit BEFORE INSERT ON workforce.worker FOR EACH ROW EXECUTE FUNCTION platform.enforce_limit('workers');
CREATE TRIGGER plan_limit BEFORE INSERT ON org.membership FOR EACH ROW EXECUTE FUNCTION platform.enforce_limit('users');
CREATE TRIGGER plan_limit BEFORE INSERT ON ops.task FOR EACH ROW EXECUTE FUNCTION platform.enforce_limit('tasks');
-- إعادة تفعيل مركبة مستبعدة أو سائق موقوف تُحسب إضافة
CREATE TRIGGER plan_limit_reactivate BEFORE UPDATE OF status ON fleet.asset FOR EACH ROW
  WHEN (OLD.status = 'retired' AND NEW.status <> 'retired') EXECUTE FUNCTION platform.enforce_limit('assets');
CREATE TRIGGER plan_limit_reactivate BEFORE UPDATE OF status ON workforce.worker FOR EACH ROW
  WHEN (OLD.status = 'left' AND NEW.status <> 'left') EXECUTE FUNCTION platform.enforce_limit('workers');

-- الحزم المسموحة في الخطة: لا تُفعَّل حزمة خارجها
CREATE FUNCTION platform.enforce_packs() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE allowed text[];
BEGIN
  SELECT p.packs_allowed INTO allowed FROM platform.subscription s JOIN platform.plan p ON p.code = s.plan_code WHERE s.tenant_id = NEW.id;
  IF allowed IS NOT NULL AND NOT (NEW.packs <@ allowed) THEN
    RAISE EXCEPTION 'plan_limit:packs' USING ERRCODE = 'P0001', DETAIL = array_to_string(ARRAY(SELECT unnest(NEW.packs) EXCEPT SELECT unnest(allowed)), ',');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plan_packs BEFORE UPDATE OF packs ON org.tenant FOR EACH ROW WHEN (NEW.packs IS DISTINCT FROM OLD.packs) EXECUTE FUNCTION platform.enforce_packs();

-- 6) مشرف المنصة: عضو فعّال في المنصة، وجلسته (إن وُجدت) لم تنتهِ
CREATE FUNCTION platform.is_admin(p_user uuid, p_session uuid DEFAULT NULL) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT 1 FROM platform.admin a WHERE a.user_id = p_user AND a.revoked_at IS NULL)
     AND (p_session IS NULL OR NOT EXISTS (SELECT 1 FROM org.session s WHERE s.family_id = p_session AND s.user_id = p_user AND s.ended_at IS NOT NULL))
$$;
REVOKE ALL ON FUNCTION platform.is_admin(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.is_admin(uuid, uuid) TO app_rw;

-- 7) نظرة المالك على كل الشركات: لا تعيد شيئًا لغير مشرف المنصة. أرقام وحالة فقط، ورقم مالك الشركة للتواصل.
CREATE FUNCTION platform.tenants_overview(p_actor uuid)
RETURNS TABLE (id uuid, name text, status text, packs text[], created_at timestamptz, plan_code text, plan_name text,
               trial_ends_at timestamptz, current_period_end timestamptz, grace_ends_at timestamptz,
               assets bigint, workers bigint, users bigint, tasks_month bigint,
               max_assets integer, max_workers integer, max_users integer, max_tasks_month integer,
               owner_name text, owner_phone text, last_activity timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT t.id, t.name, t.status, t.packs, t.created_at, s.plan_code, p.name, s.trial_ends_at, s.current_period_end, s.grace_ends_at,
         u.assets, u.workers, u.users, u.tasks_month, p.max_assets, p.max_workers, p.max_users, p.max_tasks_month,
         o.display_name, o.phone,
         (SELECT max(se.created_at) FROM org.session se WHERE se.tenant_id = t.id)
    FROM org.tenant t
    JOIN platform.subscription s ON s.tenant_id = t.id
    JOIN platform.plan p ON p.code = s.plan_code
    CROSS JOIN LATERAL platform.usage(t.id) u
    LEFT JOIN LATERAL (SELECT au.display_name, au.phone FROM org.membership m JOIN org.app_user au ON au.id = m.user_id
                        WHERE m.tenant_id = t.id AND m.role_id = '00000000-0000-4000-8000-000000000001' AND m.revoked_at IS NULL
                        ORDER BY m.created_at LIMIT 1) o ON true
   WHERE platform.is_admin(p_actor)
   ORDER BY t.created_at DESC
$$;
REVOKE ALL ON FUNCTION platform.tenants_overview(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.tenants_overview(uuid) TO app_rw;

-- آخر أحداث المنصة عبر الشركات، للمشرف فقط
CREATE FUNCTION platform.recent_events(p_actor uuid, p_limit integer)
RETURNS TABLE (id bigint, tenant_id uuid, tenant_name text, actor_user_id uuid, actor_name text, action text, before jsonb, after jsonb, reason text, at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT e.id, e.tenant_id, t.name, e.actor_user_id, COALESCE(u.display_name, u.phone), e.action, e.before, e.after, e.reason, e.at
    FROM platform.event e JOIN org.tenant t ON t.id = e.tenant_id LEFT JOIN org.app_user u ON u.id = e.actor_user_id
   WHERE platform.is_admin(p_actor)
   ORDER BY e.at DESC, e.id DESC LIMIT least(greatest(p_limit, 1), 500)
$$;
REVOKE ALL ON FUNCTION platform.recent_events(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.recent_events(uuid, integer) TO app_rw;

-- 8) المهمة الدورية: تجربة أو فترة مدفوعة انتهت ← past_due مع فترة سماح من الخطة؛ سماح انتهى ← suspended.
--    لا شيء يُحذف، والشركات بلا تواريخ (pilot) لا تتأثر. تعيد ما تغيّر.
CREATE FUNCTION platform.advance_subscriptions()
RETURNS TABLE (tenant_id uuid, from_status text, to_status text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT t.id, t.status, s.trial_ends_at, s.current_period_end, s.grace_ends_at, p.grace_days
      FROM org.tenant t JOIN platform.subscription s ON s.tenant_id = t.id JOIN platform.plan p ON p.code = s.plan_code
     WHERE (t.status = 'trial' AND s.trial_ends_at < now())
        OR (t.status = 'active' AND s.current_period_end < now())
        OR (t.status = 'past_due' AND s.grace_ends_at < now())
     FOR UPDATE OF t, s
  LOOP
    IF r.status = 'past_due' THEN
      UPDATE org.tenant SET status = 'suspended' WHERE id = r.id;
      INSERT INTO platform.event (tenant_id, action, before, after, reason)
        VALUES (r.id, 'subscription.suspended', jsonb_build_object('status', r.status), jsonb_build_object('status', 'suspended'), 'grace_ended');
      tenant_id := r.id; from_status := r.status; to_status := 'suspended'; RETURN NEXT;
    ELSE
      UPDATE org.tenant SET status = 'past_due' WHERE id = r.id;
      UPDATE platform.subscription SET grace_ends_at = COALESCE(CASE WHEN r.status = 'trial' THEN r.trial_ends_at ELSE r.current_period_end END, now())
                                                       + make_interval(days => r.grace_days), updated_at = now()
       WHERE platform.subscription.tenant_id = r.id;
      INSERT INTO platform.event (tenant_id, action, before, after, reason)
        VALUES (r.id, 'subscription.past_due', jsonb_build_object('status', r.status), jsonb_build_object('status', 'past_due'),
                CASE WHEN r.status = 'trial' THEN 'trial_ended' ELSE 'period_ended' END);
      tenant_id := r.id; from_status := r.status; to_status := 'past_due'; RETURN NEXT;
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION platform.advance_subscriptions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.advance_subscriptions() TO app_rw;

-- 9) قرارات المالك على شركة أخرى تُنفَّذ داخل سياق تلك الشركة (RLS)، لكن org.tenant لا يقبل تغيير الحالة من التطبيق إلا هنا:
--    الشركة نفسها لا تستطيع رفع حالتها من suspended إلى active.
CREATE FUNCTION platform.guard_tenant_status() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF current_setting('platform.actor', true) IS NULL OR current_setting('platform.actor', true) = '' THEN
    RAISE EXCEPTION 'tenant_status_platform_only' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
-- المهمة الدورية تعمل بصلاحية المالك (SECURITY DEFINER) فتُستثنى بدورها
CREATE TRIGGER tenant_status_guard BEFORE UPDATE OF status ON org.tenant FOR EACH ROW
  WHEN (NEW.status IS DISTINCT FROM OLD.status AND current_user = 'app_rw') EXECUTE FUNCTION platform.guard_tenant_status();
-- وكذلك الاشتراك نفسه: لا تغيّره الشركة من التطبيق، فقط لوحة مالك المنصة أو المهمة الدورية
CREATE TRIGGER subscription_guard BEFORE UPDATE ON platform.subscription FOR EACH ROW
  WHEN (current_user = 'app_rw') EXECUTE FUNCTION platform.guard_tenant_status();
