'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { dt, km, money, todayKw } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Empty, ErrorBox, Kpi, Modal, Tone, useAction, useAssets, useForm, useLoad } from '@/components/ui';

export const KEY_STATUS: Record<string, { label: string; tone: string }> = {
  in_cabinet: { label: 'في الخزانة', tone: 'success' }, issued: { label: 'مع شخص', tone: 'warning' }, lost: { label: 'مفقود', tone: 'danger' }, retired: { label: 'خارج الخدمة', tone: 'muted' },
};
const MOVE: Record<string, string> = { issue: 'صرف', return: 'إرجاع', lost: 'فقدان', found: 'عُثر عليه', retire: 'إخراج من الخدمة' };

interface KeySet {
  id: string; asset_id: string; plate_no: string | null; label: string; tag: string | null; status: string; holder_name: string | null;
  request_id: string | null; request_ref: string | null; issued_at: string | null; due_back_at: string | null; overdue: boolean; notes: string | null;
}

/** Sector 21: the key cabinet. */
export function KeysView() {
  const me = useMe();
  const [status, setStatus] = useState('');
  const list = useLoad(() => api<{ data: KeySet[] }>(`/internal/keys${status ? `?status=${status}` : ''}`).then((r) => r.data), [status]);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<KeySet | null>(null);
  const rows = list.data ?? [];
  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi label="في الخزانة" value={rows.filter((k) => k.status === 'in_cabinet').length} />
        <Kpi label="مع أشخاص" value={rows.filter((k) => k.status === 'issued').length} />
        <Kpi label="متأخرة عن موعد الإرجاع" value={rows.filter((k) => k.overdue).length} tone={rows.some((k) => k.overdue) ? 'danger' : undefined} />
        <Kpi label="مفقودة" value={rows.filter((k) => k.status === 'lost').length} tone={rows.some((k) => k.status === 'lost') ? 'danger' : undefined} />
      </div>
      <div className="row">
        {can(me, 'fleet:write') && <button className="primary" onClick={() => setAdding(true)}>تسجيل مفتاح</button>}
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل المفاتيح</option>{Object.entries(KEY_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>
      <ErrorBox error={list.error} />
      {list.data && (rows.length === 0 ? <Empty>لا توجد مفاتيح مسجّلة. سجّل مفتاحًا أساسيًا واحتياطيًا لكل مركبة.</Empty> : (
        <div className="tbl-wrap"><table data-testid="keys">
          <thead><tr><th>المركبة</th><th>المفتاح</th><th>الحالة</th><th>مع</th><th>منذ</th><th>موعد الإرجاع</th></tr></thead>
          <tbody>{rows.map((k) => (
            <tr key={k.id}>
              <td className="num">{k.plate_no}</td>
              <td><button type="button" className="link" onClick={() => setOpen(k)}>{k.label}</button>{k.tag && <span className="muted num"> · {k.tag}</span>}</td>
              <td><Tone map={KEY_STATUS} value={k.status} /></td>
              <td>{k.holder_name ?? '—'}{k.request_ref && <span className="muted num"> · {k.request_ref}</span>}</td>
              <td className="num">{k.issued_at ? dt(k.issued_at) : '—'}</td>
              <td className="num" style={k.overdue ? { color: 'var(--danger)' } : undefined}>{k.due_back_at ? dt(k.due_back_at) : '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ))}
      <p className="muted" style={{ margin: 0 }}>المفتاح المصروف لمشوار يعود إلى الخزانة تلقائيًا عند تسجيل إرجاع المركبة.</p>
      {adding && <AddKey onClose={() => setAdding(false)} onDone={() => { setAdding(false); void list.reload(); }} />}
      {open && <KeyModal k={open} onClose={() => setOpen(null)} onChange={() => { setOpen(null); void list.reload(); }} />}
    </div>
  );
}

function AddKey({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const assets = useAssets();
  const { f, bind } = useForm({ asset_id: '', label: 'أساسي', tag: '', notes: '' });
  const act = useAction();
  return (
    <Modal title="تسجيل مفتاح" onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => { await api('/internal/keys', { method: 'POST', body: { asset_id: f.asset_id, label: f.label, ...(f.tag ? { tag: f.tag } : {}), ...(f.notes ? { notes: f.notes } : {}) } }); onDone(); }); }}>
        <ErrorBox error={act.error} />
        <label className="field">المركبة<select {...bind('asset_id')} required><option value="">اختر</option>{assets.data?.filter((a) => a.status !== 'retired').map((a) => <option key={a.id} value={a.id}>{a.plate_no}</option>)}</select></label>
        <div className="form-2">
          <label className="field">التسمية<input {...bind('label')} required maxLength={40} placeholder="أساسي، احتياطي" /></label>
          <label className="field">رقم الميدالية أو البطاقة<input {...bind('tag')} className="num" maxLength={60} /></label>
        </div>
        <label className="field">ملاحظات<input {...bind('notes')} maxLength={500} /></label>
        <div className="row"><button className="primary" disabled={act.busy}>تسجيل</button><button type="button" onClick={onClose}>رجوع</button></div>
      </form>
    </Modal>
  );
}

function KeyModal({ k, onClose, onChange }: { k: KeySet; onClose: () => void; onChange: () => void }) {
  const me = useMe();
  const log = useLoad(() => api<{ data: { action: string; holder_name: string | null; request_ref: string | null; at: string; by_name: string | null; note: string | null }[] }>(`/internal/keys/${k.id}/movements`).then((r) => r.data), [k.id]);
  const reqs = useLoad(() => api<{ data: { id: string; ref: string; status: string; asset_id: string | null; requester_name: string }[] }>('/internal/requests').then((r) => r.data.filter((x) => ['allocated', 'in_use'].includes(x.status) && x.asset_id === k.asset_id)));
  const act = useAction();
  const { f, bind } = useForm({ mode: 'request', request_id: '', holder_name: '', due_back_at: '', note: '' });
  const [step, setStep] = useState<'issue' | 'lost' | 'retire' | null>(null);
  const post = (path: string, body: Record<string, unknown>) => act.run(async () => { await api(`/internal/keys/${k.id}/${path}`, { method: 'POST', body }); onChange(); });
  const write = can(me, 'tasks:write');
  return (
    <Modal title={`${k.plate_no} · ${k.label}`} onClose={onClose}>
      <div className="stack">
        <ErrorBox error={act.error ?? log.error} />
        <div className="row spread"><Tone map={KEY_STATUS} value={k.status} />{k.holder_name && <span>مع {k.holder_name}</span>}</div>
        {write && !step && <div className="row">
          {k.status === 'in_cabinet' && <button className="primary" onClick={() => setStep('issue')}>صرف المفتاح</button>}
          {k.status === 'issued' && <button className="primary" disabled={act.busy} onClick={() => void post('return', {})}>استلام المفتاح</button>}
          {k.status === 'lost' && <button disabled={act.busy} onClick={() => void post('found', {})}>عُثر عليه</button>}
          {['issued', 'in_cabinet'].includes(k.status) && <button className="danger" onClick={() => setStep('lost')}>فُقد</button>}
          {['in_cabinet', 'lost'].includes(k.status) && can(me, 'fleet:write') && <button onClick={() => setStep('retire')}>إخراج من الخدمة</button>}
        </div>}
        {step === 'issue' && <form className="form" onSubmit={(e) => {
          e.preventDefault();
          const due = f.due_back_at ? { due_back_at: new Date(f.due_back_at).toISOString() } : {};
          void post('issue', f.mode === 'request' ? { request_id: f.request_id, ...due } : { holder_name: f.holder_name, ...due, ...(f.note ? { note: f.note } : {}) });
        }}>
          <label className="field">لمن<select {...bind('mode')}><option value="request">لمشوار مخصّص لهذه المركبة</option><option value="person">لشخص بالاسم</option></select></label>
          {f.mode === 'request'
            ? <label className="field">المشوار<select {...bind('request_id')} required><option value="">اختر</option>{reqs.data?.map((r) => <option key={r.id} value={r.id}>{r.ref} · {r.requester_name}</option>)}</select></label>
            : <label className="field">الاسم<input {...bind('holder_name')} required maxLength={120} /></label>}
          <label className="field">موعد الإرجاع {f.mode === 'request' && '(افتراضيًا نهاية الحجز)'}<input type="datetime-local" {...bind('due_back_at')} /></label>
          {f.mode === 'person' && <label className="field">ملاحظة<input {...bind('note')} maxLength={500} /></label>}
          <div className="row"><button className="primary" disabled={act.busy}>صرف</button><button type="button" onClick={() => setStep(null)}>رجوع</button></div>
        </form>}
        {(step === 'lost' || step === 'retire') && <form className="form" onSubmit={(e) => { e.preventDefault(); void post(step, { note: f.note }); }}>
          <label className="field">{step === 'lost' ? 'ماذا حدث؟' : 'السبب'}<input {...bind('note')} required maxLength={500} /></label>
          <div className="row"><button className="danger" disabled={act.busy}>تأكيد</button><button type="button" onClick={() => setStep(null)}>رجوع</button></div>
        </form>}
        <h3 style={{ margin: 0 }}>السجل</h3>
        {log.data?.length === 0 ? <Empty>لا حركات بعد</Empty> : (
          <div className="tbl-wrap"><table>
            <thead><tr><th>الوقت</th><th>الحركة</th><th>الحامل</th><th>بواسطة</th><th>ملاحظة</th></tr></thead>
            <tbody>{log.data?.map((m, i) => <tr key={i}><td className="num">{dt(m.at)}</td><td>{MOVE[m.action] ?? m.action}</td><td>{m.holder_name ?? '—'}{m.request_ref && <span className="muted num"> · {m.request_ref}</span>}</td><td>{m.by_name ?? '—'}</td><td>{m.note ?? ''}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </Modal>
  );
}

interface CbRow {
  department_id: string; department_name: string; cost_center: string | null; trips: number; km: number; hours: string; distance_cost: string; expenses: string; total: string;
  budget: string | null; variance: string | null; cost_per_km: string; driver_cost_per_hour: string; status: string; computed_at: string; approved_at: string | null; approved_by_name: string | null;
}
const CB_STATUS: Record<string, { label: string; tone: string }> = {
  none: { label: 'لم يُحسب', tone: 'muted' }, draft: { label: 'مسودة', tone: 'warning' }, partly_approved: { label: 'معتمد جزئيًا', tone: 'warning' }, approved: { label: 'معتمد ومقفل', tone: 'success' },
};

/** Sector 21: the monthly charge-back per department, against its budget, locked once approved. */
export function ChargebackView() {
  const me = useMe();
  const prev = (() => { const d = new Date(`${todayKw().slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  const [month, setMonth] = useState(prev);
  const cb = useLoad(() => api<{ status: string; total: string; from: string; to: string; data: CbRow[] }>(`/internal/chargebacks?month=${month}`), [month]);
  const act = useAction();
  const write = can(me, 'billing:write');
  const d = cb.data;
  const over = (r: CbRow) => r.variance !== null && Number(r.variance) > 0;
  return (
    <section className="card stack">
      <div className="row">
        <label className="field">الشهر<input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        {d && <Tone map={CB_STATUS} value={d.status} />}
        {write && d && d.status !== 'approved' && <button disabled={act.busy} onClick={() => void act.run(async () => { await api('/internal/chargebacks', { method: 'POST', body: { month } }); await cb.reload(); })}>{d.status === 'none' ? 'حساب الشهر' : 'إعادة الحساب'}</button>}
        {write && d && (d.status === 'draft' || d.status === 'partly_approved') && <button className="primary" disabled={act.busy} onClick={() => void act.run(async () => { await api('/internal/chargebacks/approve', { method: 'POST', body: { month } }); await cb.reload(); })}>اعتماد وقفل</button>}
      </div>
      <ErrorBox error={cb.error ?? act.error} />
      {d && (d.data.length === 0 ? <Empty>لم يُحسب هذا الشهر بعد</Empty> : (
        <div className="tbl-wrap"><table data-testid="chargebacks">
          <thead><tr><th>الإدارة</th><th>مركز التكلفة</th><th>المشاوير</th><th>المسافة</th><th>المسافة والسائق</th><th>المصروفات</th><th>الإجمالي</th><th>الميزانية</th><th>الفرق</th></tr></thead>
          <tbody>{d.data.map((r) => (
            <tr key={r.department_id}><td>{r.department_name}</td><td className="num">{r.cost_center ?? '—'}</td><td className="num">{r.trips}</td><td>{km(r.km)}</td>
              <td className="num">{money(r.distance_cost)}</td><td className="num">{money(r.expenses)}</td><td className="num"><strong>{money(r.total)}</strong></td>
              <td className="num">{r.budget ? money(r.budget) : '—'}</td>
              <td className="num" style={over(r) ? { color: 'var(--danger)' } : undefined}>{r.variance === null ? '—' : `${over(r) ? '+' : ''}${money(r.variance)}`}</td></tr>
          ))}</tbody>
          <tfoot><tr><th colSpan={6}>الإجمالي</th><th className="num">{money(d.total)}</th><th colSpan={2} /></tr></tfoot>
        </table></div>
      ))}
      <p className="muted" style={{ margin: 0 }}>يُحسب من المشاوير المُرجعة في الشهر بأسعار الإعدادات وقت الحساب (تُحفظ مع الكشف). لا يُعتمد قبل انتهاء الشهر، وبعد الاعتماد لا يتغيّر حتى لو عُدّلت المشاوير أو الأسعار.</p>
    </section>
  );
}
