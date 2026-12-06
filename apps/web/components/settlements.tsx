'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { day, dt, money, todayKw } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Badge, Empty, ErrorBox, Modal, Tone, useAction, useForm, useLoad } from '@/components/ui';

export const SETTLEMENT_STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: 'مسودة', tone: 'muted' }, confirmed: { label: 'معتمد، بانتظار التحويل', tone: 'warning' },
  paid: { label: 'محوَّل', tone: 'success' }, void: { label: 'ملغى', tone: 'danger' },
};

export interface Settlement {
  id: string; number: string | null; customer_id: string; customer_name: string; period_from: string | null; period_to: string; currency: string;
  cod_total: string; offset_total: string; net: string; status: string; payout_reference: string | null; paid_on: string | null; notes: string | null; void_reason: string | null;
  created_at: string; confirmed_at: string | null; paid_at: string | null; line_count: number;
}
interface Detail extends Settlement {
  lines: { cod_collection_id: string; task_id: string; ref: string | null; amount: string; collected_at: string }[];
  offsets: { invoice_id: string; number: string; amount: string }[];
}
interface Preview { currency: string; cod_total: string; offset_total: string; net: string; owed_now: string; lines: Detail['lines']; offsets: { invoice_id: string; number: string; due: string; amount: string }[] }

/** Sector 1: merchant COD statements in the receivables page. */
export function SettlementsView() {
  const me = useMe();
  const [status, setStatus] = useState('');
  const list = useLoad(() => api<{ data: Settlement[] }>(`/merchant-settlements${status ? `?status=${status}` : ''}`).then((r) => r.data), [status]);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const write = can(me, 'billing:write');
  return <>
    <p className="muted" style={{ margin: 0 }}>كشف لكل تاجر بمبالغ التحصيل عند الاستلام في فترة، ناقص فواتيره المفتوحة، والصافي يُحوَّل له من حساب الشركة. رسوم التوصيل تبقى في الفواتير فلا تُحسب مرتين.</p>
    <div className="row">
      {write && <button className="primary" onClick={() => setCreating(true)}>كشف جديد</button>}
      <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">كل الحالات</option>{Object.entries(SETTLEMENT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
      </select>
    </div>
    <ErrorBox error={list.error} />
    {list.data?.length === 0 ? <Empty>لا توجد كشوف</Empty> : (
      <div className="tbl-wrap"><table data-testid="settlements">
        <thead><tr><th>الرقم</th><th>التاجر</th><th>حتى</th><th>COD</th><th>مقاصّة</th><th>الصافي</th><th>الحالة</th></tr></thead>
        <tbody>{list.data?.map((s) => (
          <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(s.id)}>
            <td className="num">{s.number ?? '—'}</td><td>{s.customer_name}</td><td className="num">{day(s.period_to)}</td>
            <td className="num">{money(s.cod_total, s.currency)}</td><td className="num">{Number(s.offset_total) ? money(s.offset_total, s.currency) : '—'}</td>
            <td className="num"><strong>{money(s.net, s.currency)}</strong></td><td><Tone map={SETTLEMENT_STATUS} value={s.status} /></td>
          </tr>
        ))}</tbody>
      </table></div>
    )}
    {creating && <NewSettlement onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); setOpen(id); void list.reload(); }} />}
    {open && <SettlementModal id={open} onClose={() => setOpen(null)} onChange={() => void list.reload()} />}
  </>;
}

function NewSettlement({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const customers = useLoad(() => api<{ data: { id: string; name: string }[] }>('/customers').then((r) => r.data));
  const { f, bind, check } = useForm({ customer_id: '', period_from: '', period_to: todayKw(), offset_invoices: true, notes: '' });
  const q = `customer_id=${f.customer_id}&period_to=${f.period_to}${f.period_from ? `&period_from=${f.period_from}` : ''}&offset_invoices=${f.offset_invoices}`;
  const preview = useLoad(() => (f.customer_id && f.period_to ? api<Preview>(`/merchant-settlements/preview?${q}`) : Promise.resolve(null)), [q]);
  const act = useAction();
  const p = preview.data;
  return (
    <Modal title="كشف تسوية جديد" onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        void act.run(async () => {
          const r = await api<Detail>('/merchant-settlements', { method: 'POST', body: { customer_id: f.customer_id, period_to: f.period_to, offset_invoices: f.offset_invoices, ...(f.period_from ? { period_from: f.period_from } : {}), ...(f.notes ? { notes: f.notes } : {}) } });
          onDone(r.id);
        });
      }}>
        <ErrorBox error={act.error ?? preview.error} />
        <label className="field">التاجر<select {...bind('customer_id')} required><option value="">اختر</option>{customers.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="form-2">
          <label className="field">من (اختياري)<input type="date" {...bind('period_from')} /></label>
          <label className="field">حتى<input type="date" {...bind('period_to')} required /></label>
        </div>
        <label className="row"><input {...check('offset_invoices')} /> مقاصّة الفواتير المفتوحة من مبلغ COD</label>
        {p && <div className="card stack" data-testid="settlement-preview">
          <div className="row spread"><span>تحصيلات COD ({p.lines.length})</span><span className="num">{money(p.cod_total, p.currency)}</span></div>
          {p.offsets.map((o) => <div key={o.invoice_id} className="row spread muted"><span>مقاصّة فاتورة {o.number}</span><span className="num">−{money(o.amount, p.currency)}</span></div>)}
          <div className="row spread"><strong>الصافي للتحويل</strong><strong className="num">{money(p.net, p.currency)}</strong></div>
          <div className="muted">المحتجز للتاجر الآن: <span className="num">{money(p.owed_now, p.currency)}</span></div>
          {p.lines.length === 0 && <div className="alert warn">لا توجد تحصيلات غير مسوّاة في هذه الفترة.</div>}
        </div>}
        <label className="field">ملاحظات<input {...bind('notes')} maxLength={1000} /></label>
        <div className="row"><button className="primary" disabled={act.busy || !p?.lines.length}>حفظ كمسودة</button><button type="button" onClick={onClose}>رجوع</button></div>
      </form>
    </Modal>
  );
}

function SettlementModal({ id, onClose, onChange }: { id: string; onClose: () => void; onChange: () => void }) {
  const me = useMe();
  const s = useLoad(() => api<Detail>(`/merchant-settlements/${id}`), [id]);
  const act = useAction();
  const [mode, setMode] = useState<'pay' | 'void' | null>(null);
  const [ref, setRef] = useState('');
  const [paidOn, setPaidOn] = useState(todayKw());
  const [reason, setReason] = useState('');
  const write = can(me, 'billing:write');
  const go = (path: string, body: Record<string, unknown> = {}) => act.run(async () => { s.setData(await api<Detail>(`/merchant-settlements/${id}/${path}`, { method: 'POST', body })); setMode(null); onChange(); });
  const d = s.data;
  return (
    <Modal title={d?.number ? `كشف ${d.number}` : 'مسودة كشف تسوية'} onClose={onClose}>
      <ErrorBox error={s.error ?? act.error} />
      {d && <div className="stack">
        <div className="row spread"><strong>{d.customer_name}</strong><Tone map={SETTLEMENT_STATUS} value={d.status} /></div>
        <div className="muted">الفترة: <span className="num">{d.period_from ? `${day(d.period_from)} – ` : 'حتى '}{day(d.period_to)}</span></div>
        <div className="tbl-wrap"><table>
          <thead><tr><th>المهمة</th><th>وقت التحصيل</th><th>المبلغ</th></tr></thead>
          <tbody>{d.lines.map((l) => <tr key={l.cod_collection_id}><td className="num">{l.ref ?? l.task_id.slice(0, 8)}</td><td className="num">{dt(l.collected_at)}</td><td className="num">{money(l.amount, d.currency)}</td></tr>)}</tbody>
        </table></div>
        <div className="card stack">
          <div className="row spread"><span>إجمالي COD</span><span className="num">{money(d.cod_total, d.currency)}</span></div>
          {d.offsets.map((o) => <div key={o.invoice_id} className="row spread muted"><span>مقاصّة فاتورة {o.number}</span><span className="num">−{money(o.amount, d.currency)}</span></div>)}
          <div className="row spread"><strong>الصافي</strong><strong className="num">{money(d.net, d.currency)}</strong></div>
        </div>
        {d.status === 'paid' && <div className="muted">حُوِّل في <span className="num">{day(d.paid_on)}</span> بالمرجع <span className="num">{d.payout_reference}</span></div>}
        {d.status === 'void' && <div className="muted">ملغى: {d.void_reason}</div>}
        {d.notes && <div className="muted">{d.notes}</div>}
        {write && d.status === 'draft' && !mode && <div className="row">
          <button className="primary" disabled={act.busy} onClick={() => void go('confirm')}>اعتماد وترقيم</button>
          <button className="danger" onClick={() => setMode('void')}>إلغاء المسودة</button>
        </div>}
        {write && d.status === 'draft' && <p className="muted" style={{ margin: 0 }}>الاعتماد يرحّل المقاصّة دفعةً من مبالغ COD على الفواتير، ولا يُلغى بعدها.</p>}
        {write && d.status === 'confirmed' && !mode && <div className="row"><button className="primary" onClick={() => setMode('pay')}>تسجيل التحويل</button></div>}
        {mode === 'pay' && <form className="form" onSubmit={(e) => { e.preventDefault(); void go('pay', { reference: ref, paid_on: paidOn }); }}>
          <div className="form-2">
            <label className="field">مرجع التحويل<input value={ref} onChange={(e) => setRef(e.target.value)} className="num" required maxLength={100} /></label>
            <label className="field">تاريخ التحويل<input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} required /></label>
          </div>
          <div className="row"><button className="primary" disabled={act.busy}>تسجيل</button><button type="button" onClick={() => setMode(null)}>رجوع</button></div>
        </form>}
        {mode === 'void' && <form className="form" onSubmit={(e) => { e.preventDefault(); void go('void', { reason }); }}>
          <label className="field">السبب<input value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={300} /></label>
          <div className="row"><button className="danger" disabled={act.busy}>إلغاء المسودة</button><button type="button" onClick={() => setMode(null)}>رجوع</button></div>
        </form>}
      </div>}
    </Modal>
  );
}

/** The merchant's own confirmed statements in the customer portal. */
export function PortalSettlements() {
  const list = useLoad(() => api<{ data: Settlement[] }>('/portal/settlements').then((r) => r.data));
  const [open, setOpen] = useState<string | null>(null);
  const one = useLoad(() => (open ? api<Detail>(`/portal/settlements/${open}`) : Promise.resolve(null)), [open]);
  if (list.data && list.data.length === 0) return null;
  return (
    <section className="card stack">
      <h2 style={{ margin: 0 }}>كشوف التسوية</h2>
      <ErrorBox error={list.error} />
      <div className="tbl-wrap"><table data-testid="portal-settlements">
        <thead><tr><th>الرقم</th><th>حتى</th><th>COD</th><th>مقاصّة</th><th>الصافي</th><th>الحالة</th></tr></thead>
        <tbody>{list.data?.map((s) => (
          <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(s.id)}>
            <td className="num">{s.number}</td><td className="num">{day(s.period_to)}</td><td className="num">{money(s.cod_total, s.currency)}</td>
            <td className="num">{money(s.offset_total, s.currency)}</td><td className="num"><strong>{money(s.net, s.currency)}</strong></td>
            <td>{s.status === 'paid' ? <Badge tone="success">محوَّل {s.payout_reference ? `(${s.payout_reference})` : ''}</Badge> : <Badge tone="warning">بانتظار التحويل</Badge>}</td>
          </tr>
        ))}</tbody>
      </table></div>
      {open && one.data && <Modal title={`كشف ${one.data.number}`} onClose={() => setOpen(null)}>
        <div className="tbl-wrap"><table>
          <thead><tr><th>الطلب</th><th>وقت التحصيل</th><th>المبلغ</th></tr></thead>
          <tbody>{one.data.lines.map((l) => <tr key={l.cod_collection_id}><td className="num">{l.ref ?? '—'}</td><td className="num">{dt(l.collected_at)}</td><td className="num">{money(l.amount, one.data!.currency)}</td></tr>)}</tbody>
        </table></div>
        {one.data.offsets.map((o) => <div key={o.invoice_id} className="row spread muted"><span>مقاصّة فاتورة {o.number}</span><span className="num">−{money(o.amount, one.data!.currency)}</span></div>)}
        <div className="row spread"><strong>الصافي</strong><strong className="num">{money(one.data.net, one.data.currency)}</strong></div>
      </Modal>}
    </section>
  );
}
