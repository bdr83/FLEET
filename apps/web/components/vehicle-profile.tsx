'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { ago, day, dt, money, VENDOR } from '@/lib/format';
import { Badge, clean, Empty, ErrorBox, Kpi, useAction, useForm, useLoad } from '@/components/ui';

export const FUEL_TYPE: Record<string, string> = { petrol: 'بنزين', diesel: 'ديزل', hybrid: 'هجين', electric: 'كهربائي', lpg: 'غاز مسال', cng: 'غاز طبيعي', none: 'بلا وقود' };
export const OWNERSHIP: Record<string, string> = { owned: 'ملك', financed: 'ممولة', leased: 'تأجير تمويلي', rented: 'مستأجرة', client_owned: 'ملك العميل' };
const CONTRACT_KIND: Record<string, string> = { financing: 'تمويل', lease: 'تأجير', rental: 'استئجار', insurance: 'تأمين' };
const PERIOD: Record<string, string> = { monthly: 'شهري', quarterly: 'ربع سنوي', yearly: 'سنوي', once: 'دفعة واحدة' };
const DEPRECIATION: Record<string, string> = { straight_line: 'قسط ثابت', declining_balance: 'قسط متناقص', none: 'بلا إهلاك' };
const DISPOSAL: Record<string, string> = { sold: 'بيع', scrapped: 'تكهين', returned: 'إرجاع', written_off: 'شطب', transferred: 'نقل' };
const CATEGORY: Record<string, string> = { fuel: 'وقود', maintenance: 'صيانة', tires: 'إطارات', insurance: 'تأمين', registration: 'ترخيص', fines: 'مخالفات', tolls: 'رسوم طرق', parking: 'مواقف', washing: 'غسيل', other: 'أخرى' };
const ACTION: Record<string, string> = {
  'asset.created': 'إضافة المركبة', 'asset.updated': 'تعديل البيانات', 'asset.lifecycle_updated': 'تعديل الملكية والإهلاك', 'asset.disposed': 'التخلص من المركبة',
  'asset.contract_added': 'إضافة عقد', 'asset.contract_ended': 'إنهاء عقد', 'asset.contract_canceled': 'إلغاء عقد', 'asset.contract_updated': 'تعديل عقد', 'asset.installment_paid': 'تسجيل دفع قسط',
};

interface Profile {
  asset: { branch_name: string | null; default_worker_name: string | null; ownership_type: string; fuel_type: string | null; color: string | null; chassis_no: string | null;
           department: string | null; payload_kg: number | null; engine_hours: number | null; refrigerated: boolean; odometer_km: number | null; vin: string | null };
  device: { vendor: string; model: string | null; imei: string } | null;
  state: { recorded_at: string; speed_kmh: number | null; ignition: boolean | null; lat: number | null } | null;
  documents: { total: number; expiring: number; expired: number };
  maintenance: { open: number; out_of_service: boolean | null; last_done_at: string | null };
  alerts_open: number;
  defects: { open: number; critical: number };
  last_inspection: { performed_at: string; kind: string; passed: boolean; critical_failed: number } | null;
  costs_12m: { expenses: { category: string; amount: number }[]; repairs: number; total: number; fuel: { liters: number; amount: number; fills: number } };
  lifecycle: { warranty: { until: string | null; km: number | null; active: boolean } | null; replacement: { on: string | null; at_km: number | null; due: boolean; soon: boolean } | null;
               disposed: { on: string; method: string } | null; book_value?: number | null } | null;
  can_see_money: boolean;
}

/** Overview tab: the vehicle at a glance (device, documents, maintenance, alerts, 12-month costs, warranty and replacement). */
export function ProfileOverview({ assetId }: { assetId: string }) {
  const r = useLoad(() => api<Profile>(`/assets/${assetId}/profile`), [assetId]);
  if (r.error) return <ErrorBox error={r.error} />;
  const p = r.data;
  if (!p) return null;
  const lc = p.lifecycle;
  return (
    <div className="stack" data-testid="vehicle-overview">
      <div className="grid g4">
        <Kpi label="وثائق منتهية" value={p.documents.expired} tone={p.documents.expired ? 'danger' : undefined} />
        <Kpi label="تنتهي خلال 30 يومًا" value={p.documents.expiring} tone={p.documents.expiring ? 'warning' : undefined} />
        <Kpi label="أوامر صيانة مفتوحة" value={p.maintenance.open} />
        <Kpi label="تنبيهات مفتوحة" value={p.alerts_open} tone={p.alerts_open ? 'warning' : undefined} />
        <Kpi label="عيوب مفتوحة" value={p.defects.open} tone={p.defects.critical ? 'danger' : p.defects.open ? 'warning' : undefined} />
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <Badge>{OWNERSHIP[p.asset.ownership_type] ?? p.asset.ownership_type}</Badge>
        {p.asset.fuel_type && <Badge>{FUEL_TYPE[p.asset.fuel_type]}</Badge>}
        {p.asset.refrigerated && <Badge tone="info">مبردة</Badge>}
        {p.maintenance.out_of_service && <Badge tone="danger">متوقفة للصيانة</Badge>}
        {p.defects.critical > 0 && <Badge tone="danger">عيب حرج: خارج الخدمة</Badge>}
        {lc?.disposed && <Badge tone="muted">تم التخلص منها ({DISPOSAL[lc.disposed.method]}) {day(lc.disposed.on)}</Badge>}
        {lc?.replacement?.due ? <Badge tone="danger">حان موعد الاستبدال</Badge> : lc?.replacement?.soon ? <Badge tone="warning">الاستبدال قريب</Badge> : null}
        {lc?.warranty && <Badge tone={lc.warranty.active ? 'success' : 'muted'}>{lc.warranty.active ? 'ضمان ساري' : 'انتهى الضمان'}</Badge>}
      </div>
      <dl className="dl">
        <dt>السائق المعتاد</dt><dd>{p.asset.default_worker_name ?? '—'}</dd>
        <dt>الفرع / الإدارة</dt><dd>{[p.asset.branch_name, p.asset.department].filter(Boolean).join(' · ') || '—'}</dd>
        <dt>رقم الشاصي</dt><dd className="num">{p.asset.chassis_no ?? '—'}</dd>
        <dt>اللون</dt><dd>{p.asset.color ?? '—'}</dd>
        <dt>الحمولة</dt><dd className="num">{p.asset.payload_kg != null ? `${p.asset.payload_kg.toLocaleString('en-US')} كغ` : '—'}</dd>
        <dt>ساعات التشغيل</dt><dd className="num">{p.asset.engine_hours ?? '—'}</dd>
        <dt>جهاز التتبع</dt><dd className="num">{p.device ? `${VENDOR[p.device.vendor] ?? p.device.vendor} · ${p.device.imei}` : '—'}{p.state && <span className="muted"> · آخر بيانات {ago(p.state.recorded_at)}</span>}</dd>
        <dt>آخر فحص</dt><dd>{p.last_inspection ? <>{day(p.last_inspection.performed_at)} · {p.last_inspection.passed ? 'سليم' : p.last_inspection.critical_failed ? 'عيب حرج' : 'به عيوب'}</> : '—'}</dd>
        <dt>آخر صيانة منجزة</dt><dd>{p.maintenance.last_done_at ? day(p.maintenance.last_done_at) : '—'}</dd>
        {lc?.warranty && <><dt>الضمان</dt><dd className="num">{[lc.warranty.until && `حتى ${day(lc.warranty.until)}`, lc.warranty.km && `${lc.warranty.km.toLocaleString('en-US')} كم`].filter(Boolean).join(' أو ')}</dd></>}
        {lc?.replacement && <><dt>خطة الاستبدال</dt><dd className="num">{[lc.replacement.on && day(lc.replacement.on), lc.replacement.at_km && `${lc.replacement.at_km.toLocaleString('en-US')} كم`].filter(Boolean).join(' أو ')}</dd></>}
        {p.can_see_money && lc?.book_value != null && <><dt>القيمة الدفترية</dt><dd className="num">{money(lc.book_value)}</dd></>}
      </dl>
      <h3 style={{ margin: 0 }}>التكاليف خلال 12 شهرًا</h3>
      {p.costs_12m.total === 0 ? <span className="muted">لا مصروفات معتمدة ولا أوامر صيانة منجزة.</span> : (
        <div className="tbl-wrap"><table>
          <tbody>
            {p.costs_12m.expenses.map((e) => <tr key={e.category}><td>{CATEGORY[e.category] ?? e.category}</td><td className="num">{money(e.amount)}</td></tr>)}
            {p.costs_12m.repairs > 0 && <tr><td>أوامر الصيانة</td><td className="num">{money(p.costs_12m.repairs)}</td></tr>}
            <tr><td><strong>الإجمالي</strong></td><td className="num"><strong>{money(p.costs_12m.total)}</strong></td></tr>
          </tbody>
        </table></div>
      )}
      {p.costs_12m.fuel.fills > 0 && <span className="muted num">الوقود: {p.costs_12m.fuel.liters.toLocaleString('en-US')} لتر في {p.costs_12m.fuel.fills} تعبئة</span>}
    </div>
  );
}

interface Lifecycle {
  acquired_on: string | null; in_service_on: string | null; acquisition_cost: number | null; currency: string; supplier: string | null;
  warranty_until: string | null; warranty_km: number | null; depreciation_method: string; useful_life_months: number | null; residual_value: number;
  replace_at_km: number | null; replace_on: string | null; disposed_on: string | null; disposal_method: string | null; disposal_value: number | null; disposal_party: string | null;
}
interface Dep { months_elapsed: number; monthly: number | null; accumulated: number; book_value: number; fully_depreciated: boolean; gain_loss: number | null }
interface Sched { total: number; paid_count: number; paid_amount: number; remaining_amount: number; overdue_count: number;
  next_due: { no: number; due_on: string; amount: number } | null;
  rows?: { no: number; due_on: string; amount: number; status: 'paid' | 'overdue' | 'due'; paid_on: string | null }[] }
interface Contract {
  id: string; kind: string; counterparty: string; ref_no: string | null; starts_on: string; ends_on: string | null; currency: string;
  principal: number | null; down_payment: number | null; periodic_amount: number | null; period: string | null; installments: number | null;
  coverage: string | null; status: string; schedule: Sched | null;
}

const s = (n: number | null | undefined) => (n == null ? '' : String(n));

/** Ownership and finance tab (billing:read): purchase, depreciation, warranty, replacement, disposal, contracts and installments. */
export function OwnershipTab({ assetId, write }: { assetId: string; write: boolean }) {
  const lc = useLoad(() => api<{ lifecycle: Lifecycle | null; depreciation: Dep | null }>(`/assets/${assetId}/lifecycle`), [assetId]);
  const ct = useLoad(() => api<{ data: Contract[] }>(`/assets/${assetId}/contracts`).then((r) => r.data), [assetId]);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (lc.error) return <ErrorBox error={lc.error} />;
  if (!lc.data) return null;
  return (
    <div className="stack" data-testid="vehicle-ownership">
      <LifecycleForm key={JSON.stringify(lc.data.lifecycle)} assetId={assetId} l={lc.data.lifecycle} write={write} onDone={() => void lc.reload()} />
      {lc.data.depreciation && (
        <div className="grid g4">
          <Kpi label="القيمة الدفترية" value={money(lc.data.depreciation.book_value)} />
          <Kpi label="الإهلاك المتراكم" value={money(lc.data.depreciation.accumulated)} />
          {lc.data.depreciation.monthly != null && <Kpi label="الإهلاك الشهري" value={money(lc.data.depreciation.monthly)} />}
          {lc.data.depreciation.gain_loss != null && <Kpi label={lc.data.depreciation.gain_loss >= 0 ? 'ربح البيع' : 'خسارة البيع'} value={money(Math.abs(lc.data.depreciation.gain_loss))} tone={lc.data.depreciation.gain_loss >= 0 ? 'success' : 'danger'} />}
        </div>
      )}
      <div className="row spread">
        <h3 style={{ margin: 0 }}>العقود</h3>
        {write && !adding && <button className="small" onClick={() => setAdding(true)}>إضافة عقد</button>}
      </div>
      {adding && <ContractForm assetId={assetId} onClose={() => setAdding(false)} onDone={() => { setAdding(false); void ct.reload(); }} />}
      <ErrorBox error={ct.error} />
      {ct.data?.length === 0 ? <Empty>لا عقود تمويل أو تأجير أو تأمين</Empty> : (
        <div className="tbl-wrap"><table>
          <thead><tr><th>النوع</th><th>الجهة</th><th>الفترة</th><th>الأقساط</th><th>الحالة</th></tr></thead>
          <tbody>
            {ct.data?.map((k) => (
              <tr key={k.id} onClick={() => setOpen(open === k.id ? null : k.id)} style={{ cursor: 'pointer' }}>
                <td>{CONTRACT_KIND[k.kind]}{k.coverage && <span className="muted"> ({k.coverage === 'comprehensive' ? 'شامل' : 'ضد الغير'})</span>}</td>
                <td>{k.counterparty}{k.ref_no && <span className="muted num"> · {k.ref_no}</span>}</td>
                <td className="num">{day(k.starts_on)}{k.ends_on && ` – ${day(k.ends_on)}`}</td>
                <td className="num">{k.schedule ? <>{k.schedule.paid_count}/{k.installments ?? 1} · {money(k.periodic_amount, k.currency)}{k.schedule.overdue_count > 0 && <> <Badge tone="danger">{k.schedule.overdue_count} متأخر</Badge></>}</> : '—'}</td>
                <td>{k.status === 'active' ? (k.ends_on && k.ends_on < new Date().toISOString().slice(0, 10) ? <Badge tone="danger">منتهٍ</Badge> : <Badge tone="success">ساري</Badge>) : <Badge tone="muted">{k.status === 'ended' ? 'أُنهي' : 'أُلغي'}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {open && <ContractDetail key={open} id={open} write={write} onChanged={() => void ct.reload()} />}
    </div>
  );
}

function LifecycleForm({ assetId, l, write, onDone }: { assetId: string; l: Lifecycle | null; write: boolean; onDone: () => void }) {
  const { f, bind } = useForm({
    acquired_on: l?.acquired_on ?? '', in_service_on: l?.in_service_on ?? '', acquisition_cost: s(l?.acquisition_cost), supplier: l?.supplier ?? '',
    warranty_until: l?.warranty_until ?? '', warranty_km: s(l?.warranty_km), depreciation_method: l?.depreciation_method ?? 'straight_line',
    useful_life_months: s(l?.useful_life_months), residual_value: s(l?.residual_value), replace_at_km: s(l?.replace_at_km), replace_on: l?.replace_on ?? '',
    disposed_on: l?.disposed_on ?? '', disposal_method: l?.disposal_method ?? '', disposal_value: s(l?.disposal_value), disposal_party: l?.disposal_party ?? '',
  });
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const num = (x: string) => (x ? Number(x) : '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api(`/assets/${assetId}/lifecycle`, { method: 'PUT', body: clean({
        ...f, warranty_km: num(f.warranty_km), useful_life_months: num(f.useful_life_months), replace_at_km: num(f.replace_at_km),
      }) });
      setSaved(true); onDone();
    });
  };
  return (
    <form className="form" onSubmit={submit}>
      <ErrorBox error={error} />
      <fieldset disabled={!write} style={{ border: 0, padding: 0, margin: 0 }} className="form-2">
        <label className="field">تاريخ الشراء<input type="date" {...bind('acquired_on')} /></label>
        <label className="field">بداية التشغيل<input type="date" {...bind('in_service_on')} /></label>
        <label className="field">تكلفة الشراء (د.ك)<input {...bind('acquisition_cost')} className="num" inputMode="decimal" /></label>
        <label className="field">المورد<input {...bind('supplier')} maxLength={120} /></label>
        <label className="field">طريقة الإهلاك<select {...bind('depreciation_method')}>{Object.entries(DEPRECIATION).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
        <label className="field">العمر الإنتاجي (شهر)<input {...bind('useful_life_months')} className="num" type="number" min={1} max={600} /></label>
        <label className="field">القيمة المتبقية (د.ك)<input {...bind('residual_value')} className="num" inputMode="decimal" /></label>
        <label className="field">الضمان حتى<input type="date" {...bind('warranty_until')} /></label>
        <label className="field">الضمان حتى (كم)<input {...bind('warranty_km')} className="num" type="number" min={1} /></label>
        <label className="field">الاستبدال في<input type="date" {...bind('replace_on')} /></label>
        <label className="field">الاستبدال عند (كم)<input {...bind('replace_at_km')} className="num" type="number" min={1} /></label>
        <label className="field">تاريخ التخلص<input type="date" {...bind('disposed_on')} /></label>
        <label className="field">طريقة التخلص<select {...bind('disposal_method')}><option value="">—</option>{Object.entries(DISPOSAL).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
        <label className="field">قيمة البيع (د.ك)<input {...bind('disposal_value')} className="num" inputMode="decimal" /></label>
        <label className="field">المشتري / الجهة<input {...bind('disposal_party')} maxLength={120} /></label>
      </fieldset>
      {write && <div className="row"><button className="primary" disabled={busy}>حفظ الملكية</button>{saved && <span className="muted">حُفظ</span>}</div>}
    </form>
  );
}

function ContractForm({ assetId, onClose, onDone }: { assetId: string; onClose: () => void; onDone: () => void }) {
  const { f, bind } = useForm({ kind: 'financing', counterparty: '', ref_no: '', starts_on: '', ends_on: '', principal: '', down_payment: '',
    periodic_amount: '', period: 'monthly', installments: '', first_due_on: '', coverage: '', deductible: '' });
  const { busy, error, run } = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const hasPlan = !!f.periodic_amount;
      await api(`/assets/${assetId}/contracts`, { method: 'POST', body: clean({
        ...f, period: hasPlan ? f.period : '', installments: hasPlan ? (f.period === 'once' ? 1 : Number(f.installments) || '') : '',
        coverage: f.kind === 'insurance' ? f.coverage : '', deductible: f.kind === 'insurance' ? f.deductible : '',
      }) });
      onDone();
    });
  };
  return (
    <form className="form card" onSubmit={submit} style={{ padding: 12 }}>
      <ErrorBox error={error} />
      <div className="form-2">
        <label className="field">النوع<select {...bind('kind')}>{Object.entries(CONTRACT_KIND).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
        <label className="field">الجهة<input {...bind('counterparty')} required maxLength={120} /></label>
        <label className="field">رقم العقد / الوثيقة<input {...bind('ref_no')} className="num" maxLength={60} /></label>
        <label className="field">البداية<input type="date" {...bind('starts_on')} required /></label>
        <label className="field">النهاية<input type="date" {...bind('ends_on')} /></label>
        {f.kind === 'financing' && <label className="field">مبلغ التمويل<input {...bind('principal')} className="num" inputMode="decimal" /></label>}
        {f.kind !== 'insurance' && <label className="field">الدفعة الأولى<input {...bind('down_payment')} className="num" inputMode="decimal" /></label>}
        {f.kind === 'insurance' && <label className="field">التغطية<select {...bind('coverage')}><option value="">—</option><option value="comprehensive">شامل</option><option value="third_party">ضد الغير</option></select></label>}
        {f.kind === 'insurance' && <label className="field">نسبة التحمل (د.ك)<input {...bind('deductible')} className="num" inputMode="decimal" /></label>}
        <label className="field">{f.kind === 'insurance' ? 'القسط' : 'القسط الدوري'}<input {...bind('periodic_amount')} className="num" inputMode="decimal" /></label>
        <label className="field">الدورية<select {...bind('period')}>{Object.entries(PERIOD).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
        {f.period !== 'once' && <label className="field">عدد الأقساط<input {...bind('installments')} className="num" type="number" min={1} max={600} required={!!f.periodic_amount} /></label>}
        <label className="field">أول استحقاق<input type="date" {...bind('first_due_on')} /></label>
      </div>
      <div className="row"><button className="primary" disabled={busy}>حفظ العقد</button><button type="button" onClick={onClose}>إلغاء</button></div>
    </form>
  );
}

function ContractDetail({ id, write, onChanged }: { id: string; write: boolean; onChanged: () => void }) {
  const r = useLoad(() => api<Contract & { schedule: Sched | null }>(`/asset-contracts/${id}`), [id]);
  const { busy, error, run } = useAction();
  const k = r.data;
  if (!k) return <ErrorBox error={r.error} />;
  const pay = (no: number) => void run(async () => { await api(`/asset-contracts/${id}/payments`, { method: 'POST', body: { installment_no: no } }); await r.reload(); onChanged(); });
  const close = (status: 'ended' | 'canceled') => void run(async () => { await api(`/asset-contracts/${id}`, { method: 'PATCH', body: { status } }); await r.reload(); onChanged(); });
  return (
    <div className="card stack" style={{ padding: 12 }} data-testid="contract-detail">
      <ErrorBox error={error} />
      <div className="row spread">
        <strong>{CONTRACT_KIND[k.kind]} · {k.counterparty}</strong>
        {write && k.status === 'active' && <div className="row"><button className="small" disabled={busy} onClick={() => close('ended')}>إنهاء العقد</button><button className="small" disabled={busy} onClick={() => close('canceled')}>إلغاء</button></div>}
      </div>
      {k.schedule && (
        <>
          <span className="num">مدفوع {money(k.schedule.paid_amount, k.currency)} من {money(k.schedule.total, k.currency)} · المتبقي {money(k.schedule.remaining_amount, k.currency)}</span>
          <div className="tbl-wrap" style={{ maxHeight: 260 }}><table>
            <thead><tr><th>#</th><th>الاستحقاق</th><th>المبلغ</th><th>الحالة</th><th /></tr></thead>
            <tbody>
              {k.schedule.rows?.map((x) => (
                <tr key={x.no}>
                  <td className="num">{x.no}</td><td className="num">{day(x.due_on)}</td><td className="num">{money(x.amount, k.currency)}</td>
                  <td>{x.status === 'paid' ? <Badge tone="success">دُفع {x.paid_on && day(x.paid_on)}</Badge> : x.status === 'overdue' ? <Badge tone="danger">متأخر</Badge> : <Badge>مستحق</Badge>}</td>
                  <td>{write && x.status !== 'paid' && k.status !== 'canceled' && <button className="small" disabled={busy} onClick={() => pay(x.no)}>تسجيل الدفع</button>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </div>
  );
}

/** Activity tab: who changed what, newest first. Values are not shown, only which fields changed. */
export function ActivityTab({ assetId }: { assetId: string }) {
  const r = useLoad(() => api<{ data: { id: string; action: string; at: string; actor_name: string | null; actor_type: string; fields: string[] }[] }>(`/assets/${assetId}/activity`).then((x) => x.data), [assetId]);
  if (r.error) return <ErrorBox error={r.error} />;
  if (!r.data) return null;
  if (r.data.length === 0) return <Empty>لا نشاط مسجل</Empty>;
  return (
    <ul className="timeline" data-testid="vehicle-activity">
      {r.data.map((x) => (
        <li key={x.id}>
          <strong>{ACTION[x.action] ?? x.action}</strong> <span className="muted">· {x.actor_name ?? (x.actor_type === 'user' ? 'مستخدم' : 'النظام')} · {dt(x.at)}</span>
          {x.fields.length > 0 && x.action !== 'asset.created' && <div className="muted" style={{ fontSize: 12 }}>{x.fields.join('، ')}</div>}
        </li>
      ))}
    </ul>
  );
}
