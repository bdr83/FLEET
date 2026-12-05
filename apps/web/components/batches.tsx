'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { day, dt } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Badge, clean, Empty, ErrorBox, Kpi, Modal, useAction, useForm, useLoad } from '@/components/ui';

export interface Batch {
  id: string; legal_entity_id: string; product_id: string; sku: string; name: string; batch_no: string; produced_on: string | null; expiry_date: string;
  qty: string | null; status: 'active' | 'recalled'; recall_reason: string | null; recalled_at: string | null; notes: string | null; created_at: string; days_left: number;
}
interface ProductLite { id: string; legal_entity_id: string; sku: string; name: string; active: boolean; track_batches?: boolean }

/** Days left as a coloured badge: expired, a week or less, otherwise plain. */
export function DaysLeft({ b }: { b: Pick<Batch, 'days_left' | 'status'> }) {
  if (b.status === 'recalled') return <span className="badge t-danger">مسحوبة</span>;
  const d = Number(b.days_left);
  if (d < 0) return <span className="badge t-danger">منتهية منذ {-d} يوم</span>;
  if (d <= 7) return <span className="badge t-warning">{d} يوم</span>;
  return <span className="num">{d} يوم</span>;
}

/** Sector 29 batches: what is in the warehouse by batch and expiry, recall for good, and where a batch went. */
export function BatchesView() {
  const me = useMe();
  const writer = can(me, 'tasks:write');
  const [status, setStatus] = useState<'' | 'active' | 'recalled'>('active');
  const [within, setWithin] = useState('');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const q = new URLSearchParams(clean({ status, expiring_within: within }) as Record<string, string>).toString();
  const list = useLoad(() => api<{ data: Batch[] }>(`/distribution/batches${q ? `?${q}` : ''}`).then((r) => r.data), [q]);
  const rows = list.data ?? [];
  const soon = rows.filter((b) => b.status === 'active' && Number(b.days_left) <= 7).length;
  return (
    <div className="stack">
      <div className="grid g4">
        <Kpi label="دفعات معروضة" value={rows.length} />
        <Kpi label="تنتهي خلال 7 أيام" value={soon} tone={soon ? 'warning' : undefined} />
      </div>
      <section className="card stack">
        <div className="row">
          <label className="field">الحالة<select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="حالة الدفعة">
            <option value="active">سارية</option><option value="recalled">مسحوبة</option><option value="">الكل</option></select></label>
          <label className="field">تنتهي خلال<select value={within} onChange={(e) => setWithin(e.target.value)} aria-label="تنتهي خلال">
            <option value="">أي وقت</option><option value="0">اليوم أو منتهية</option><option value="7">7 أيام</option><option value="30">30 يومًا</option></select></label>
          {writer && <button className="primary" onClick={() => setAdding(true)}>+ دفعة</button>}
        </div>
        <ErrorBox error={list.error} />
        {list.data && (rows.length === 0 ? <Empty>لا توجد دفعات</Empty> : (
          <div className="tbl-wrap"><table data-testid="batches">
            <thead><tr><th>الصنف</th><th>الدفعة</th><th>الإنتاج</th><th>الصلاحية</th><th>المتبقي</th><th>الكمية</th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id}><td>{b.name} <span className="muted num">{b.sku}</span></td>
                <td><button type="button" className="link num" onClick={() => setOpen(b.id)}>{b.batch_no}</button></td>
                <td className="num">{b.produced_on ? day(b.produced_on) : '—'}</td><td className="num">{day(b.expiry_date)}</td><td><DaysLeft b={b} /></td><td className="num">{b.qty ?? '—'}</td></tr>
            ))}</tbody>
          </table></div>
        ))}
        <p className="muted" style={{ margin: 0 }}>الصنف المتتبَّع بالدفعات لا يُحمَّل إلا برقم دفعة، والصلاحية تؤخذ من الدفعة. الدفعة المسحوبة لا تُحمَّل أبدًا.</p>
      </section>
      {adding && <AddBatch onClose={() => setAdding(false)} onDone={async () => { setAdding(false); await list.reload(); }} />}
      {open && <BatchModal id={open} writer={writer} onClose={() => setOpen(null)} onChange={() => void list.reload()} />}
    </div>
  );
}

function AddBatch({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const products = useLoad(() => api<{ data: ProductLite[] }>('/distribution/products').then((r) => r.data.filter((p) => p.active)));
  const act = useAction();
  const { f, bind } = useForm({ product_id: '', batch_no: '', expiry_date: '', produced_on: '', qty: '', notes: '' });
  return (
    <Modal title="دفعة جديدة" onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => {
        await api('/distribution/batches', { method: 'POST', body: { product_id: f.product_id, batch_no: f.batch_no, expiry_date: f.expiry_date, ...clean({ produced_on: f.produced_on, qty: f.qty, notes: f.notes }) } });
        onDone();
      }); }}>
        <ErrorBox error={products.error ?? act.error} />
        <div className="form-2">
          <label className="field">الصنف<select {...bind('product_id')} required><option value="">اختر</option>
            {products.data?.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}){p.track_batches ? ' • متتبَّع' : ''}</option>)}</select></label>
          <label className="field">رقم الدفعة<input {...bind('batch_no')} className="num" required pattern="[A-Za-z0-9][A-Za-z0-9_.\-/]{0,39}" placeholder="L2412-07" /></label>
          <label className="field">تاريخ الصلاحية<input type="date" {...bind('expiry_date')} required /></label>
          <label className="field">تاريخ الإنتاج<input type="date" {...bind('produced_on')} /></label>
          <label className="field">الكمية<input {...bind('qty')} className="num" inputMode="decimal" placeholder="اختياري" /></label>
          <label className="field">ملاحظات<input {...bind('notes')} maxLength={500} /></label>
        </div>
        <div className="row"><button className="primary" disabled={act.busy}>حفظ</button><button type="button" onClick={onClose}>رجوع</button></div>
      </form>
    </Modal>
  );
}

interface TraceStop { route_id: string; route_ref: string; route_date: string; route_status: string; task_id: string; seq: number; name: string; customer_name: string | null; planned: string; delivered: string; done_at: string | null; closed_reason: string | null }
interface Trace { batch: Batch; delivered_total: number; customers: number; pending: number; stops: TraceStop[] }
function BatchModal({ id, writer, onClose, onChange }: { id: string; writer: boolean; onClose: () => void; onChange: () => void }) {
  const t = useLoad(() => api<Trace>(`/distribution/batches/${id}/trace`), [id]);
  const act = useAction();
  const [reason, setReason] = useState('');
  const b = t.data?.batch;
  return (
    <Modal title={b ? `الدفعة ${b.batch_no} • ${b.name}` : 'الدفعة'} onClose={onClose}>
      <ErrorBox error={t.error ?? act.error} />
      {t.data && b && (
        <div className="stack">
          <div className="row"><span>الصلاحية <b className="num">{day(b.expiry_date)}</b></span><DaysLeft b={b} />{b.status === 'recalled' && <Badge>سُحبت {b.recalled_at ? dt(b.recalled_at) : ''}: {b.recall_reason}</Badge>}</div>
          <div className="grid g4">
            <Kpi label="سُلِّم منها" value={t.data.delivered_total} />
            <Kpi label="عملاء استلموا" value={t.data.customers} />
            <Kpi label="توقفات لم تُخدم بعد" value={t.data.pending} tone={b.status === 'recalled' && t.data.pending ? 'danger' : undefined} />
          </div>
          <h3>أين ذهبت</h3>
          {t.data.stops.length === 0 ? <Empty>لم تُحمَّل في أي مسار</Empty> : (
            <div className="tbl-wrap"><table data-testid="batch-trace"><thead><tr><th>اليوم</th><th>المسار</th><th>الجهة</th><th>المخطط</th><th>المسلَّم</th><th>الحالة</th></tr></thead>
              <tbody>{t.data.stops.map((s) => <tr key={`${s.task_id}`}><td className="num">{s.route_date}</td><td className="num">{s.route_ref}-{s.seq}</td><td>{s.customer_name ?? s.name}</td>
                <td className="num">{s.planned}</td><td className="num">{s.delivered}</td><td>{s.done_at ? (s.closed_reason ? 'تعذّر' : 'تم') : 'لم يُخدم'}</td></tr>)}</tbody></table></div>
          )}
          {writer && b.status === 'active' && (
            <form className="form" onSubmit={(e) => { e.preventDefault(); void act.run(async () => { await api(`/distribution/batches/${id}/recall`, { method: 'POST', body: { reason } }); await t.reload(); onChange(); }); }}>
              <label className="field">سحب الدفعة نهائيًا: السبب<input value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={300} placeholder="مثال: ملاحظة من المورد" /></label>
              <p className="muted" style={{ margin: 0 }}>لا يمكن التراجع: لن تُحمَّل بعد الآن، والمسارات التي ما زالت تحملها تظهر في الاستثناءات.</p>
              <div className="row"><button className="danger" disabled={act.busy}>سحب الدفعة</button></div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
