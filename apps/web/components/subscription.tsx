'use client';
import { api } from '@/lib/api';
import { day, money } from '@/lib/format';
import { Badge, Empty, ErrorBox, Kpi, Tone, useLoad } from '@/components/ui';

export const SUB_STATUS: Record<string, { label: string; tone: string }> = {
  trial: { label: 'تجربة', tone: 'info' },
  active: { label: 'نشط', tone: 'success' },
  past_due: { label: 'فترة سماح', tone: 'warning' },
  suspended: { label: 'موقوف', tone: 'danger' },
  closed: { label: 'مغلق', tone: 'muted' },
};
export const SUB_EVENT: Record<string, string> = {
  'subscription.changed': 'تعديل الاشتراك',
  'subscription.payment_recorded': 'تسجيل دفعة',
  'subscription.past_due': 'بدأت فترة السماح',
  'subscription.suspended': 'أُوقف الدخول',
};
export const EVENT_REASON: Record<string, string> = { trial_ended: 'انتهت التجربة', period_ended: 'انتهت الفترة المدفوعة', grace_ended: 'انتهت فترة السماح' };
export const LIMITS: [key: 'assets' | 'workers' | 'users' | 'tasks_month', label: string][] = [
  ['assets', 'المركبات'], ['workers', 'السائقون'], ['users', 'المستخدمون'], ['tasks_month', 'المهام هذا الشهر'],
];

/** "3 / 10", or "3 / بلا حد"; turns orange near the limit and red at it. */
export function UsageCell({ used, max }: { used: number | string; max: number | null }) {
  const u = Number(used);
  if (max === null || max === undefined) return <span className="num">{u} <span className="muted">/ بلا حد</span></span>;
  const tone = u >= max ? 't-danger' : u >= max * 0.8 ? 't-warning' : '';
  return <span className={`num ${tone ? `badge ${tone}` : ''}`}>{u} / {max}</span>;
}

interface Plan { code: string; name: string; price_monthly: string | null; currency: string; max_assets: number | null; max_workers: number | null; max_users: number | null; max_tasks_month: number | null; packs_allowed: string[] | null }
interface Sub {
  status: string; plan_code: string; plan_name: string; trial_ends_at: string | null; current_period_end: string | null; grace_ends_at: string | null; grace_days: number;
  usage: Record<'assets' | 'workers' | 'users' | 'tasks_month', { used: number; max: number | null }>;
  plans: Plan[]; history: { action: string; reason: string | null; at: string; after: { status?: string; plan_code?: string } | null }[];
}
const lim = (n: number | null) => (n === null ? 'بلا حد' : String(n));

/** The company's own view of its plan: status, dates, usage against limits, the plans on offer and the history. */
export function SubscriptionView() {
  const s = useLoad(() => api<Sub>('/subscription'));
  const d = s.data;
  return (
    <div className="stack">
      <ErrorBox error={s.error} />
      {d && (
        <>
          <section className="card stack" data-testid="subscription">
            <div className="row"><h2 style={{ margin: 0 }}>خطة {d.plan_name}</h2><Tone map={SUB_STATUS} value={d.status} /></div>
            {d.status === 'trial' && d.trial_ends_at && <p style={{ margin: 0 }}>التجربة تنتهي في <b className="num">{day(d.trial_ends_at)}</b>، تليها فترة سماح {d.grace_days} يوم قبل إيقاف الدخول.</p>}
            {d.status === 'active' && d.current_period_end && <p style={{ margin: 0 }}>مدفوع حتى <b className="num">{day(d.current_period_end)}</b>.</p>}
            {d.status === 'past_due' && <div className="alert" role="alert">الاشتراك متأخر. فترة السماح تنتهي في <b className="num">{day(d.grace_ends_at)}</b>، وبعدها يتوقف الدخول (البيانات تبقى محفوظة).</div>}
            {d.status === 'trial' && !d.trial_ends_at && <p className="muted" style={{ margin: 0 }}>فترة تجريبية بلا تاريخ انتهاء محدد.</p>}
            <div className="grid g4">
              {LIMITS.map(([k, label]) => <Kpi key={k} label={label} value={<UsageCell used={d.usage[k].used} max={d.usage[k].max} />} />)}
            </div>
            <p className="muted" style={{ margin: 0 }}>الدفع الإلكتروني للاشتراك غير متاح بعد. لتغيير الخطة أو تجديدها تواصل مع إدارة المنصة.</p>
          </section>
          <section className="card stack">
            <h2>الخطط المتاحة</h2>
            <div className="tbl-wrap"><table data-testid="plans-offer">
              <thead><tr><th>الخطة</th><th>السعر الشهري</th><th>المركبات</th><th>السائقون</th><th>المستخدمون</th><th>المهام شهريًا</th><th>الأنشطة</th></tr></thead>
              <tbody>{d.plans.map((p) => (
                <tr key={p.code}><td>{p.name} {p.code === d.plan_code && <Badge tone="success">خطتك</Badge>}</td>
                  <td className="num">{p.price_monthly === null ? 'يُحدَّد عند الطلب' : money(p.price_monthly, p.currency)}</td>
                  <td className="num">{lim(p.max_assets)}</td><td className="num">{lim(p.max_workers)}</td><td className="num">{lim(p.max_users)}</td><td className="num">{lim(p.max_tasks_month)}</td>
                  <td>{p.packs_allowed ? <span className="num">{p.packs_allowed.length}</span> : 'كلها'}</td></tr>
              ))}</tbody>
            </table></div>
          </section>
          <section className="card stack">
            <h2>سجل الاشتراك</h2>
            {d.history.length === 0 ? <Empty>لا تغييرات بعد</Empty> : (
              <div className="tbl-wrap"><table><thead><tr><th>الوقت</th><th>الحدث</th><th>الحالة بعده</th><th>السبب</th></tr></thead>
                <tbody>{d.history.map((h, i) => <tr key={i}><td className="num">{day(h.at)}</td><td>{SUB_EVENT[h.action] ?? h.action}</td>
                  <td>{h.after?.status ? <Tone map={SUB_STATUS} value={h.after.status} /> : '—'}</td><td>{h.reason ? (EVENT_REASON[h.reason] ?? h.reason) : '—'}</td></tr>)}</tbody></table></div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
