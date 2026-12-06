'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { day, dt, money, PACK_INFO } from '@/lib/format';
import { Empty, ErrorBox, Kpi, Modal, Tabs, Tone, useAction, useLoad } from '@/components/ui';
import { EVENT_REASON, LIMITS, SUB_EVENT, SUB_STATUS, UsageCell } from '@/components/subscription';

interface Company {
  id: string; name: string; status: string; packs: string[]; created_at: string; plan_code: string; plan_name: string;
  trial_ends_at: string | null; current_period_end: string | null; grace_ends_at: string | null;
  assets: string; workers: string; users: string; tasks_month: string;
  max_assets: number | null; max_workers: number | null; max_users: number | null; max_tasks_month: number | null;
  owner_name: string | null; owner_phone: string | null; last_activity: string | null;
}
interface Plan {
  code: string; name: string; price_monthly: string | null; currency: string; max_assets: number | null; max_workers: number | null; max_users: number | null;
  max_tasks_month: number | null; packs_allowed: string[] | null; trial_days: number; grace_days: number; public: boolean; active: boolean; sort: number;
}
interface PEvent { id: number; tenant_id?: string; tenant_name?: string; actor_name: string | null; action: string; reason: string | null; at: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null }

const packName = (c: string) => PACK_INFO.find((p) => p.code === c)?.label ?? c;
/** The date a company's status hinges on: trial end, paid-until, or grace end. */
function keyDate(c: Pick<Company, 'status' | 'trial_ends_at' | 'current_period_end' | 'grace_ends_at'>) {
  if (c.status === 'trial') return c.trial_ends_at ? `تنتهي التجربة ${day(c.trial_ends_at)}` : 'بلا تاريخ';
  if (c.status === 'active') return c.current_period_end ? `مدفوع حتى ${day(c.current_period_end)}` : '—';
  if (c.status === 'past_due') return `السماح حتى ${day(c.grace_ends_at)}`;
  return '—';
}

/** Batch 12: the platform owner's panel. Shown only to platform administrators (the API refuses everyone else). */
export function PlatformView() {
  const [tab, setTab] = useState<'companies' | 'plans' | 'events' | 'system'>('companies');
  return (
    <div className="page stack">
      <div className="page-head"><h1>لوحة المنصة</h1></div>
      <p className="muted" style={{ margin: 0 }}>إدارة اشتراكات الشركات. بوابة دفع الاشتراكات غير مفعّلة بعد، فالدفعات تُسجَّل يدويًا. الإيقاف يمنع الدخول فقط ولا يحذف أي بيانات.</p>
      <Tabs tabs={[['companies', 'الشركات'], ['plans', 'الخطط والحدود'], ['events', 'سجل المنصة'], ['system', 'حالة النظام']]} value={tab} onChange={setTab} />
      {tab === 'companies' && <Companies />}
      {tab === 'plans' && <Plans />}
      {tab === 'events' && <Events />}
      {tab === 'system' && <SystemHealth />}
    </div>
  );
}

function Companies() {
  const list = useLoad(() => api<{ data: Company[]; counts: Record<string, number> }>('/platform/tenants'));
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const rows = (list.data?.data ?? []).filter((c) => (!status || c.status === status) && (!q || c.name.includes(q) || (c.owner_phone ?? '').includes(q)));
  const n = (s: string) => list.data?.counts[s] ?? 0;
  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi label="كل الشركات" value={list.data?.data.length ?? '—'} />
        <Kpi label="نشطة" value={n('active')} />
        <Kpi label="تجربة" value={n('trial')} />
        <Kpi label="فترة سماح" value={n('past_due')} tone={n('past_due') ? 'warning' : undefined} />
        <Kpi label="موقوفة" value={n('suspended')} tone={n('suspended') ? 'danger' : undefined} />
      </div>
      <section className="card stack">
        <div className="row">
          <label className="field">بحث<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم الشركة أو رقم المالك" /></label>
          <label className="field">الحالة<select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="حالة الاشتراك">
            <option value="">الكل</option>{Object.entries(SUB_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
        </div>
        <ErrorBox error={list.error} />
        {list.data && (rows.length === 0 ? <Empty>لا توجد شركات</Empty> : (
          <div className="tbl-wrap"><table data-testid="companies">
            <thead><tr><th>الشركة</th><th>الخطة</th><th>الحالة</th><th>التاريخ المهم</th><th>المركبات</th><th>السائقون</th><th>المستخدمون</th><th>مهام الشهر</th><th>المالك</th><th>آخر نشاط</th></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id}><td><button type="button" className="link" onClick={() => setOpen(c.id)}>{c.name}</button></td>
                <td>{c.plan_name}</td><td><Tone map={SUB_STATUS} value={c.status} /></td><td className="num">{keyDate(c)}</td>
                <td><UsageCell used={c.assets} max={c.max_assets} /></td><td><UsageCell used={c.workers} max={c.max_workers} /></td>
                <td><UsageCell used={c.users} max={c.max_users} /></td><td><UsageCell used={c.tasks_month} max={c.max_tasks_month} /></td>
                <td>{c.owner_name ?? '—'} <span className="muted num">{c.owner_phone}</span></td><td className="num">{c.last_activity ? day(c.last_activity) : '—'}</td></tr>
            ))}</tbody>
          </table></div>
        ))}
      </section>
      {open && <CompanyModal id={open} onClose={() => setOpen(null)} onChange={() => void list.reload()} />}
    </div>
  );
}

function CompanyModal({ id, onClose, onChange }: { id: string; onClose: () => void; onChange: () => void }) {
  const c = useLoad(() => api<Company & { notes: string | null; events: PEvent[] }>(`/platform/tenants/${id}`), [id]);
  const plans = useLoad(() => api<{ data: Plan[] }>('/platform/plans').then((r) => r.data.filter((p) => p.active)));
  const act = useAction();
  const [mode, setMode] = useState<'change' | 'payment'>('change');
  const [f, setF] = useState({ plan_code: '', status: '', trial_ends_on: '', period_ends_on: '', notes: '', reason: '' });
  const [p, setP] = useState({ period_ends_on: '', amount: '', reference: '' });
  const d = c.data;
  const done = async () => { await c.reload(); onChange(); };
  return (
    <Modal title={d ? d.name : 'الشركة'} onClose={onClose}>
      <ErrorBox error={c.error ?? plans.error ?? act.error} />
      {d && (
        <div className="stack">
          <div className="row"><Tone map={SUB_STATUS} value={d.status} /><span>خطة <b>{d.plan_name}</b></span><span className="muted num">{keyDate(d)}</span></div>
          <div className="grid g4">
            {LIMITS.map(([k, label]) => <Kpi key={k} label={label} value={<UsageCell used={d[k]} max={d[`max_${k}` as 'max_assets']} />} />)}
          </div>
          <p className="muted" style={{ margin: 0 }} title={d.packs.map(packName).join('، ')}>الأنشطة المفعّلة: <span className="num">{d.packs.length}</span> · أُنشئت {day(d.created_at)}</p>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={mode === 'change'} className={mode === 'change' ? 'on' : ''} onClick={() => setMode('change')}>تعديل الاشتراك</button>
            <button role="tab" aria-selected={mode === 'payment'} className={mode === 'payment' ? 'on' : ''} onClick={() => setMode('payment')}>تسجيل دفعة</button>
          </div>
          {mode === 'change' ? (
            <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => {
              const body: Record<string, string> = { reason: f.reason };
              for (const k of ['plan_code', 'status', 'trial_ends_on', 'period_ends_on'] as const) if (f[k]) body[k] = f[k];
              if (f.notes) body.notes = f.notes;
              await api(`/platform/tenants/${id}/subscription`, { method: 'PUT', body });
              setF({ plan_code: '', status: '', trial_ends_on: '', period_ends_on: '', notes: '', reason: '' });
              await done();
            }); }}>
              <div className="form-2">
                <label className="field">الخطة<select value={f.plan_code} onChange={(e) => setF({ ...f, plan_code: e.target.value })} aria-label="الخطة الجديدة">
                  <option value="">بلا تغيير</option>{plans.data?.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
                <label className="field">الحالة<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="الحالة الجديدة">
                  <option value="">بلا تغيير</option>{Object.entries(SUB_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
                <label className="field">نهاية التجربة<input type="date" value={f.trial_ends_on} onChange={(e) => setF({ ...f, trial_ends_on: e.target.value })} /></label>
                <label className="field">مدفوع حتى<input type="date" value={f.period_ends_on} onChange={(e) => setF({ ...f, period_ends_on: e.target.value })} /></label>
                <label className="field">ملاحظات داخلية<input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder={d.notes ?? ''} maxLength={1000} /></label>
                <label className="field">السبب<input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} required maxLength={500} /></label>
              </div>
              <div className="row"><button className="primary" disabled={act.busy}>حفظ التعديل</button></div>
            </form>
          ) : (
            <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => {
              await api(`/platform/tenants/${id}/payments`, { method: 'POST', body: { period_ends_on: p.period_ends_on, reference: p.reference, ...(p.amount ? { amount: p.amount } : {}) } });
              setP({ period_ends_on: '', amount: '', reference: '' });
              await done();
            }); }}>
              <p className="muted" style={{ margin: 0 }}>دفعة استُلمت خارج المنصة (تحويل أو شيك أو نقدًا): تصبح الشركة نشطة حتى التاريخ المدخل.</p>
              <div className="form-2">
                <label className="field">مدفوع حتى<input type="date" value={p.period_ends_on} onChange={(e) => setP({ ...p, period_ends_on: e.target.value })} required /></label>
                <label className="field">المبلغ<input value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} className="num" inputMode="decimal" placeholder="اختياري" /></label>
                <label className="field">المرجع<input value={p.reference} onChange={(e) => setP({ ...p, reference: e.target.value })} required maxLength={120} placeholder="رقم التحويل" /></label>
              </div>
              <div className="row"><button className="primary" disabled={act.busy}>تسجيل الدفعة</button></div>
            </form>
          )}
          <h3>السجل</h3>
          <EventsTable events={d.events} />
        </div>
      )}
    </Modal>
  );
}

function EventsTable({ events, withCompany = false }: { events: PEvent[]; withCompany?: boolean }) {
  if (!events.length) return <Empty>لا أحداث بعد</Empty>;
  return (
    <div className="tbl-wrap"><table data-testid="platform-events">
      <thead><tr><th>الوقت</th>{withCompany && <th>الشركة</th>}<th>الحدث</th><th>من</th><th>الحالة بعده</th><th>السبب</th></tr></thead>
      <tbody>{events.map((e) => (
        <tr key={e.id}><td className="num">{dt(e.at)}</td>{withCompany && <td>{e.tenant_name}</td>}<td>{SUB_EVENT[e.action] ?? e.action}</td>
          <td>{e.actor_name ?? 'تلقائي'}</td><td>{typeof e.after?.status === 'string' ? <Tone map={SUB_STATUS} value={e.after.status} /> : '—'}</td>
          <td>{e.reason ? (EVENT_REASON[e.reason] ?? e.reason) : '—'}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

function Events() {
  const ev = useLoad(() => api<{ data: PEvent[] }>('/platform/events?limit=200').then((r) => r.data));
  const act = useAction();
  return (
    <section className="card stack">
      <div className="row">
        <button onClick={() => void act.run(async () => { await api('/platform/advance', { method: 'POST', body: {} }); await ev.reload(); })} disabled={act.busy}>تشغيل فحص المواعيد الآن</button>
        <span className="muted">يعمل تلقائيًا كل ساعة: تجربة أو فترة مدفوعة انتهت ← فترة سماح، وسماح انتهى ← إيقاف.</span>
      </div>
      <ErrorBox error={ev.error ?? act.error} />
      {ev.data && <EventsTable events={ev.data} withCompany />}
    </section>
  );
}

type PlanForm = Record<'name' | 'price_monthly' | 'max_assets' | 'max_workers' | 'max_users' | 'max_tasks_month' | 'trial_days' | 'grace_days', string> & { public: boolean; active: boolean };
const toForm = (p?: Plan): PlanForm => ({
  name: p?.name ?? '', price_monthly: p?.price_monthly ?? '', max_assets: p?.max_assets?.toString() ?? '', max_workers: p?.max_workers?.toString() ?? '',
  max_users: p?.max_users?.toString() ?? '', max_tasks_month: p?.max_tasks_month?.toString() ?? '', trial_days: String(p?.trial_days ?? 14), grace_days: String(p?.grace_days ?? 7),
  public: p?.public ?? true, active: p?.active ?? true,
});
const fromForm = (f: PlanForm) => {
  const n = (s: string) => (s.trim() === '' ? null : Number(s));
  return { name: f.name, price_monthly: f.price_monthly.trim() === '' ? null : f.price_monthly, max_assets: n(f.max_assets), max_workers: n(f.max_workers), max_users: n(f.max_users),
    max_tasks_month: n(f.max_tasks_month), trial_days: Number(f.trial_days), grace_days: Number(f.grace_days), public: f.public, active: f.active };
};

function Plans() {
  const list = useLoad(() => api<{ data: Plan[] }>('/platform/plans').then((r) => r.data));
  const [edit, setEdit] = useState<Plan | 'new' | null>(null);
  const lim = (x: number | null) => (x === null ? 'بلا حد' : x);
  return (
    <section className="card stack">
      <div className="row"><button className="primary" onClick={() => setEdit('new')}>+ خطة</button>
        <span className="muted">الحقل الفارغ يعني بلا حد. خفض الحد لا يحذف شيئًا: يمنع الإضافة الجديدة فقط.</span></div>
      <ErrorBox error={list.error} />
      {list.data && (
        <div className="tbl-wrap"><table data-testid="plans">
          <thead><tr><th>الخطة</th><th>الرمز</th><th>السعر الشهري</th><th>المركبات</th><th>السائقون</th><th>المستخدمون</th><th>المهام شهريًا</th><th>التجربة</th><th>السماح</th><th>الحالة</th></tr></thead>
          <tbody>{list.data.map((p) => (
            <tr key={p.code}><td><button type="button" className="link" onClick={() => setEdit(p)}>{p.name}</button></td><td className="num">{p.code}</td>
              <td className="num">{p.price_monthly === null ? '—' : money(p.price_monthly, p.currency)}</td>
              <td className="num">{lim(p.max_assets)}</td><td className="num">{lim(p.max_workers)}</td><td className="num">{lim(p.max_users)}</td><td className="num">{lim(p.max_tasks_month)}</td>
              <td className="num">{p.trial_days} يوم</td><td className="num">{p.grace_days} يوم</td>
              <td>{!p.active ? 'موقوفة' : p.public ? 'معروضة' : 'مخفية'}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {edit && <PlanModal plan={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onDone={async () => { setEdit(null); await list.reload(); }} />}
    </section>
  );
}

function PlanModal({ plan, onClose, onDone }: { plan?: Plan; onClose: () => void; onDone: () => void }) {
  const act = useAction();
  const [code, setCode] = useState('');
  const [f, setF] = useState<PlanForm>(toForm(plan));
  const num = (k: keyof PlanForm, label: string) => (
    <label className="field">{label}<input value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="num" inputMode="numeric" placeholder="بلا حد" /></label>
  );
  return (
    <Modal title={plan ? `خطة ${plan.name}` : 'خطة جديدة'} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => {
        if (plan) await api(`/platform/plans/${plan.code}`, { method: 'PUT', body: fromForm(f) });
        else await api('/platform/plans', { method: 'POST', body: { code, ...fromForm(f) } });
        onDone();
      }); }}>
        <ErrorBox error={act.error} />
        <div className="form-2">
          {!plan && <label className="field">الرمز<input value={code} onChange={(e) => setCode(e.target.value)} className="num" required pattern="[a-z][a-z0-9_]{1,30}" placeholder="gold" /></label>}
          <label className="field">الاسم<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={80} /></label>
          <label className="field">السعر الشهري<input value={f.price_monthly} onChange={(e) => setF({ ...f, price_monthly: e.target.value })} className="num" inputMode="decimal" placeholder="غير محدد" /></label>
          {num('max_assets', 'حد المركبات')}{num('max_workers', 'حد السائقين')}{num('max_users', 'حد المستخدمين')}{num('max_tasks_month', 'حد المهام شهريًا')}
          <label className="field">أيام التجربة<input value={f.trial_days} onChange={(e) => setF({ ...f, trial_days: e.target.value })} className="num" inputMode="numeric" required /></label>
          <label className="field">أيام السماح<input value={f.grace_days} onChange={(e) => setF({ ...f, grace_days: e.target.value })} className="num" inputMode="numeric" required /></label>
          <label className="field">تظهر للشركات<select value={f.public ? '1' : '0'} onChange={(e) => setF({ ...f, public: e.target.value === '1' })}><option value="1">نعم</option><option value="0">لا</option></select></label>
          <label className="field">متاحة<select value={f.active ? '1' : '0'} onChange={(e) => setF({ ...f, active: e.target.value === '1' })}><option value="1">نعم</option><option value="0">لا</option></select></label>
        </div>
        <div className="row"><button className="primary" disabled={act.busy}>حفظ</button><button type="button" onClick={onClose}>رجوع</button></div>
      </form>
    </Modal>
  );
}

interface System {
  version: string; environment: string; uptime_s: number; memory_mb: number; pool: { total: number; idle: number; waiting: number };
  database: { size_mb: number; time: string }; jobs: { name: string; last_run: string | null; last_ok: string | null; failures: number; last_error: string | null }[];
  errors: Record<string, number>; metrics_enabled: boolean; error_tracking: 'sentry' | 'logs_only';
}
const JOB_NAME: Record<string, string> = {
  subscriptions: 'مواعيد الاشتراكات', staffing_horizon: 'أفق ورديات التوريد', location_partitions: 'أقسام بيانات المواقع', offline_alerts: 'تنبيهات انقطاع الأجهزة',
};
const upFor = (s: number) => (s >= 86400 ? `${Math.floor(s / 86400)} يوم` : s >= 3600 ? `${Math.floor(s / 3600)} ساعة` : `${Math.floor(s / 60)} دقيقة`);

/** Batch 13: is the API healthy, are its background jobs running, and is monitoring switched on. */
function SystemHealth() {
  const s = useLoad(() => api<System>('/platform/system'));
  const d = s.data;
  const errs = d ? Object.values(d.errors).reduce((a, b) => a + b, 0) : 0;
  return (
    <section className="card stack" data-testid="system">
      <ErrorBox error={s.error} />
      {d && (
        <>
          <div className="grid g4">
            <Kpi label="الإصدار" value={<span className="num">{d.version}</span>} />
            <Kpi label="يعمل منذ" value={upFor(d.uptime_s)} />
            <Kpi label="أخطاء الخادم منذ التشغيل" value={errs} tone={errs ? 'danger' : undefined} />
            <Kpi label="حجم قاعدة البيانات" value={<span className="num">{d.database.size_mb} MB</span>} />
          </div>
          <p className="muted" style={{ margin: 0 }}>
            الذاكرة <span className="num">{d.memory_mb} MB</span> · اتصالات قاعدة البيانات <span className="num">{d.pool.total}</span> (المنتظرة <span className="num">{d.pool.waiting}</span>) ·
            المقاييس {d.metrics_enabled ? 'مفعّلة' : 'غير مفعّلة'} · تتبع الأخطاء {d.error_tracking === 'sentry' ? 'مفعّل' : 'في السجل فقط (لا DSN)'}
          </p>
          <h3>المهام الخلفية</h3>
          {d.jobs.length === 0 ? <Empty>لم تعمل أي مهمة منذ التشغيل</Empty> : (
            <div className="tbl-wrap"><table data-testid="jobs"><thead><tr><th>المهمة</th><th>آخر تشغيل</th><th>آخر نجاح</th><th>مرات الفشل</th><th>آخر خطأ</th></tr></thead>
              <tbody>{d.jobs.map((j) => <tr key={j.name}><td>{JOB_NAME[j.name] ?? j.name}</td><td className="num">{j.last_run ? dt(j.last_run) : '—'}</td>
                <td className="num">{j.last_ok ? dt(j.last_ok) : '—'}</td><td className="num">{j.failures ? <span className="badge t-danger">{j.failures}</span> : 0}</td>
                <td className="num" translate="no">{j.last_error ?? '—'}</td></tr>)}</tbody></table></div>
          )}
          <p className="muted" style={{ margin: 0 }}>النسخ الاحتياطي وتجربة الاستعادة تعملان على الخادم نفسه وتُسجَّلان في backups/backup.log و backups/restore-drill.log.</p>
        </>
      )}
    </section>
  );
}
