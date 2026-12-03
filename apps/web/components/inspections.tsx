'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { day, dt } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Badge, Empty, ErrorBox, Modal, useAction, useAssets, useForm, useLoad } from '@/components/ui';

export const SEVERITY: Record<string, { label: string; tone: string }> = { critical: { label: 'حرج', tone: 'danger' }, major: { label: 'متوسط', tone: 'warning' }, minor: { label: 'بسيط', tone: 'muted' } };
const DEFECT_STATUS: Record<string, { label: string; tone: string }> = {
  open: { label: 'بلاغ جديد', tone: 'danger' }, assessed: { label: 'تم التقييم', tone: 'warning' }, approved: { label: 'قيد الإصلاح', tone: 'info' },
  repaired: { label: 'بانتظار فحص الجودة', tone: 'info' }, resolved: { label: 'تم الإصلاح', tone: 'success' }, deferred: { label: 'مؤجل', tone: 'muted' }, dismissed: { label: 'مستبعد', tone: 'muted' },
};
const KIND: Record<string, string> = { pre_trip: 'قبل الرحلة', post_trip: 'بعد الرحلة', periodic: 'دوري' };

interface Defect {
  id: string; asset_id: string; plate_no: string | null; asset_status: string; inspection_id: string | null; description: string; severity: string; status: string;
  reported_at: string; reported_by_name: string | null; estimate_cost: string | null; work_order_id: string | null; work_order_number: string | null; work_order_status: string | null;
  qc_note: string | null; close_reason: string | null; deferred_until: string | null;
}
interface Item { code: string; label: string; severity: string }
interface Inspection {
  id: string; asset_id: string; plate_no: string | null; kind: string; worker_name: string | null; signed_name: string; passed: boolean; critical_failed: number; failed_count: number;
  odometer_km: number | null; performed_at: string; reviewed_at: string | null; review_note: string | null; results: (Item & { ok: boolean; note: string | null })[];
}

const Tone2 = ({ map, v }: { map: Record<string, { label: string; tone: string }>; v: string }) => <Badge tone={map[v]?.tone ?? 'muted'}>{map[v]?.label ?? v}</Badge>;

/** Defects and the corrective workflow: assess, approve (work order), quality check after repair, defer or dismiss. */
export function DefectsTab() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const admin = can(me, 'org:write');
  const [status, setStatus] = useState<'open' | 'closed' | 'all'>('open');
  const list = useLoad(() => api<{ data: Defect[] }>(`/defects?status=${status}`).then((r) => r.data), [status]);
  const [act, setAct] = useState<Defect | null>(null);
  const [reporting, setReporting] = useState(false);
  return (
    <div className="stack" data-testid="defects">
      <div className="row spread">
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value as 'open')} style={{ width: 'auto' }}>
          <option value="open">المفتوحة</option><option value="closed">المغلقة</option><option value="all">الكل</option>
        </select>
        {write && <button className="small" onClick={() => setReporting(true)}>بلاغ عطل</button>}
      </div>
      <ErrorBox error={list.error} />
      {list.data?.length === 0 ? <Empty>{status === 'open' ? 'لا عيوب مفتوحة' : 'لا شيء'}</Empty> : (
        <div className="tbl-wrap"><table>
          <thead><tr><th>المركبة</th><th>العيب</th><th>الخطورة</th><th>الحالة</th><th>أمر العمل</th><th>البلاغ</th></tr></thead>
          <tbody>{list.data?.map((d) => (
            <tr key={d.id} onClick={() => setAct(d)} style={{ cursor: 'pointer' }}>
              <td className="num"><strong>{d.plate_no ?? '—'}</strong>{d.asset_status === 'out_of_service' && <> <Badge tone="danger">متوقفة</Badge></>}</td>
              <td>{d.description}</td>
              <td><Tone2 map={SEVERITY} v={d.severity} /></td>
              <td><Tone2 map={DEFECT_STATUS} v={d.status} /></td>
              <td className="num">{d.work_order_id ? <Link href={`/maintenance/${d.work_order_id}`} onClick={(e) => e.stopPropagation()}>{d.work_order_number}</Link> : '—'}</td>
              <td className="num">{day(d.reported_at)}{d.reported_by_name && <span className="muted"> · {d.reported_by_name}</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {act && <DefectModal d={act} write={write} admin={admin} onClose={() => setAct(null)} onDone={() => { setAct(null); void list.reload(); }} />}
      {reporting && <ReportDefect onClose={() => setReporting(false)} onDone={() => { setReporting(false); void list.reload(); }} />}
    </div>
  );
}

function DefectModal({ d, write, admin, onClose, onDone }: { d: Defect; write: boolean; admin: boolean; onClose: () => void; onDone: () => void }) {
  const { f, bind } = useForm({ severity: d.severity, estimate_cost: d.estimate_cost ?? '', note: '', vendor: '', until: '', reason: '' });
  const { busy, error, run } = useAction();
  const post = (path: string, body: object) => void run(async () => { await api(`/defects/${d.id}/${path}`, { method: 'POST', body }); onDone(); });
  const canAct = write && ['open', 'assessed', 'repaired'].includes(d.status);
  return (
    <Modal title={`عيب · ${d.plate_no ?? ''}`} onClose={onClose}>
      <div className="stack">
        <ErrorBox error={error} />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><Tone2 map={SEVERITY} v={d.severity} /><Tone2 map={DEFECT_STATUS} v={d.status} /></div>
        <p style={{ margin: 0 }}>{d.description}</p>
        {d.qc_note && <span className="muted">فحص الجودة: {d.qc_note}</span>}
        {d.close_reason && <span className="muted">السبب: {d.close_reason}{d.deferred_until && ` · حتى ${day(d.deferred_until)}`}</span>}
        {d.severity === 'critical' && ['open', 'assessed', 'approved', 'repaired'].includes(d.status) && <div className="alert">المركبة خارج الخدمة حتى يُغلق هذا العيب. لا يمكن إسنادها في أي قطاع.</div>}
        {canAct && ['open', 'assessed'].includes(d.status) && (
          <>
            <div className="form-2">
              <label className="field">الخطورة<select {...bind('severity')} disabled={d.severity === 'critical' && !admin}>{Object.entries(SEVERITY).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
              <label className="field">التكلفة التقديرية<input {...bind('estimate_cost')} className="num" inputMode="decimal" /></label>
            </div>
            <label className="field">ملاحظة {d.severity === 'critical' && f.severity !== 'critical' && '(مطلوبة لتخفيض عيب حرج)'}<input {...bind('note')} maxLength={300} /></label>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <button disabled={busy} onClick={() => post('assess', { severity: f.severity, ...(f.estimate_cost ? { estimate_cost: f.estimate_cost } : {}), ...(f.note ? { note: f.note } : {}) })}>حفظ التقييم</button>
            </div>
            <label className="field">الورشة (اختياري)<input {...bind('vendor')} maxLength={200} /></label>
            <div className="row"><button className="primary" disabled={busy} onClick={() => post('approve', f.vendor ? { vendor: f.vendor } : {})}>اعتماد الإصلاح (فتح أمر عمل)</button></div>
            <details>
              <summary>تأجيل أو استبعاد</summary>
              <div className="form-2" style={{ marginTop: 8 }}>
                {d.severity !== 'critical' && <label className="field">تأجيل حتى<input type="date" {...bind('until')} /></label>}
                <label className="field">السبب<input {...bind('reason')} maxLength={300} /></label>
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                {d.severity !== 'critical' && <button disabled={busy || !f.until || !f.reason} onClick={() => post('defer', { until: f.until, reason: f.reason })}>تأجيل</button>}
                {(d.severity !== 'critical' || admin) && <button disabled={busy || !f.reason} onClick={() => post('dismiss', { reason: f.reason })}>ليس عيبًا (استبعاد)</button>}
              </div>
              {d.severity === 'critical' && !admin && <span className="muted">العيب الحرج لا يؤجل، واستبعاده للمدير فقط.</span>}
            </details>
          </>
        )}
        {canAct && d.status === 'repaired' && (
          <>
            <label className="field">ملاحظة فحص الجودة<input {...bind('note')} maxLength={300} /></label>
            <div className="row">
              <button className="primary" disabled={busy} onClick={() => post('verify', { passed: true, ...(f.note ? { note: f.note } : {}) })}>الإصلاح سليم (إعادة للخدمة)</button>
              <button disabled={busy || !f.note} onClick={() => post('verify', { passed: false, note: f.note })}>لم يُصلح</button>
            </div>
          </>
        )}
        {d.status === 'approved' && <span className="muted">يكتمل بإغلاق أمر العمل {d.work_order_number}، ثم فحص الجودة.</span>}
      </div>
    </Modal>
  );
}

function ReportDefect({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const assets = useAssets();
  const { f, bind } = useForm({ asset_id: '', description: '', severity: 'major' });
  const { busy, error, run } = useAction();
  const submit = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { await api('/defects', { method: 'POST', body: f }); onDone(); }); };
  return (
    <Modal title="بلاغ عطل" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <label className="field">المركبة<select {...bind('asset_id')} required><option value="">—</option>{assets.data?.filter((x) => x.status !== 'retired').map((x) => <option key={x.id} value={x.id}>{x.plate_no ?? x.id.slice(0, 8)}</option>)}</select></label>
        <label className="field">العطل<textarea {...bind('description')} rows={2} maxLength={500} required /></label>
        <label className="field">الخطورة<select {...bind('severity')}>{Object.entries(SEVERITY).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
        {f.severity === 'critical' && <div className="alert">العيب الحرج يوقف المركبة فورًا حتى يُصلح.</div>}
        <div className="row"><button className="primary" disabled={busy}>إرسال</button><button type="button" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

/** Inspections done (by drivers and staff), with the failed items, the review, and the pre-trip requirement setting. */
export function InspectionsTab() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const [failed, setFailed] = useState(false);
  const list = useLoad(() => api<{ data: Inspection[] }>(`/inspections${failed ? '?failed=true' : ''}`).then((r) => r.data), [failed]);
  const [open, setOpen] = useState<Inspection | null>(null);
  const [recording, setRecording] = useState(false);
  return (
    <div className="stack" data-testid="inspections">
      <PreTripSetting />
      <div className="row spread">
        <label className="row" style={{ gap: 6, alignItems: 'center' }}><input type="checkbox" checked={failed} onChange={(e) => setFailed(e.target.checked)} style={{ width: 'auto' }} /> الراسبة فقط</label>
        {write && <button className="small" onClick={() => setRecording(true)}>تسجيل فحص</button>}
      </div>
      <ErrorBox error={list.error} />
      {list.data?.length === 0 ? <Empty>لا فحوصات بعد. يجريها السائق من التطبيق قبل بدء الوردية.</Empty> : (
        <div className="tbl-wrap"><table>
          <thead><tr><th>الوقت</th><th>المركبة</th><th>النوع</th><th>بواسطة</th><th>النتيجة</th><th>المراجعة</th></tr></thead>
          <tbody>{list.data?.map((i) => (
            <tr key={i.id} onClick={() => setOpen(i)} style={{ cursor: 'pointer' }}>
              <td className="num">{dt(i.performed_at)}</td><td className="num">{i.plate_no ?? '—'}</td><td>{KIND[i.kind]}</td><td>{i.signed_name}</td>
              <td>{i.passed ? <Badge tone="success">سليم</Badge> : <Badge tone={i.critical_failed ? 'danger' : 'warning'}>{i.failed_count} عيب{i.critical_failed ? ` (${i.critical_failed} حرج)` : ''}</Badge>}</td>
              <td>{i.reviewed_at ? <Badge tone="success">تمت</Badge> : '—'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {open && <InspectionModal i={open} write={write} onClose={() => setOpen(null)} onDone={() => { setOpen(null); void list.reload(); }} />}
      {recording && <RecordInspection onClose={() => setRecording(false)} onDone={() => { setRecording(false); void list.reload(); }} />}
    </div>
  );
}

function PreTripSetting() {
  const me = useMe();
  const s = useLoad(() => api<{ require_pre_trip: boolean; pre_trip_valid_hours: number }>('/fleet-settings'), []);
  const { busy, error, run } = useAction();
  if (!s.data) return null;
  const admin = can(me, 'org:write');
  const toggle = () => void run(async () => { await api('/fleet-settings', { method: 'PUT', body: { require_pre_trip: !s.data!.require_pre_trip } }); await s.reload(); });
  return (
    <div className="card row spread" style={{ padding: 12 }}>
      <ErrorBox error={error} />
      <span>{s.data.require_pre_trip ? `الفحص قبل الرحلة إلزامي: لا تبدأ وردية بمركبة دون فحص سليم خلال ${s.data.pre_trip_valid_hours} ساعة.` : 'الفحص قبل الرحلة اختياري حاليًا.'}</span>
      {admin && <button className="small" disabled={busy} onClick={toggle}>{s.data.require_pre_trip ? 'جعله اختياريًا' : 'جعله إلزاميًا'}</button>}
    </div>
  );
}

function InspectionModal({ i, write, onClose, onDone }: { i: Inspection; write: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Modal title={`فحص ${KIND[i.kind]} · ${i.plate_no ?? ''}`} onClose={onClose}>
      <div className="stack">
        <ErrorBox error={error} />
        <span className="muted num">{dt(i.performed_at)} · {i.signed_name}{i.odometer_km != null && ` · ${i.odometer_km.toLocaleString('en-US')} كم`}</span>
        <ul className="timeline">
          {i.results.map((r) => (
            <li key={r.code}>{r.ok ? '✓' : '✕'} {r.label} {!r.ok && <Tone2 map={SEVERITY} v={r.severity} />}{r.note && <span className="muted"> · {r.note}</span>}</li>
          ))}
        </ul>
        {i.reviewed_at ? <span className="muted">روجع {dt(i.reviewed_at)}{i.review_note && `: ${i.review_note}`}</span> : write && (
          <div className="row">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة المراجعة (اختياري)" maxLength={300} />
            <button disabled={busy} onClick={() => void run(async () => { await api(`/inspections/${i.id}/review`, { method: 'POST', body: note ? { note } : {} }); onDone(); })}>اعتماد المراجعة</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function RecordInspection({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const assets = useAssets();
  const [asset, setAsset] = useState('');
  const [kind, setKind] = useState('periodic');
  const cl = useLoad(() => (asset ? api<{ items: Item[]; name: string }>(`/inspection-checklist?asset_id=${asset}&kind=${kind}`) : Promise.resolve(null)), [asset, kind]);
  const [ans, setAns] = useState<Record<string, { ok: boolean; note: string }>>({});
  const [signed, setSigned] = useState('');
  const { busy, error, run } = useAction();
  const items = cl.data?.items ?? [];
  const complete = items.length > 0 && items.every((it) => ans[it.code]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/inspections', { method: 'POST', body: { asset_id: asset, kind, signed_name: signed, results: items.map((it) => ({ code: it.code, ok: ans[it.code].ok, ...(ans[it.code].note ? { note: ans[it.code].note } : {}) })) } });
      onDone();
    });
  };
  return (
    <Modal title="تسجيل فحص" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error ?? cl.error} />
        <div className="form-2">
          <label className="field">المركبة<select value={asset} onChange={(e) => { setAsset(e.target.value); setAns({}); }} required><option value="">—</option>{assets.data?.filter((x) => x.status !== 'retired').map((x) => <option key={x.id} value={x.id}>{x.plate_no ?? x.id.slice(0, 8)}</option>)}</select></label>
          <label className="field">النوع<select value={kind} onChange={(e) => { setKind(e.target.value); setAns({}); }}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        {items.map((it) => (
          <div key={it.code} className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span>{it.label} {it.severity === 'critical' && <Tone2 map={SEVERITY} v="critical" />}</span>
            <span className="row" style={{ gap: 4 }}>
              <button type="button" className={`small${ans[it.code]?.ok === true ? ' primary' : ''}`} onClick={() => setAns((p) => ({ ...p, [it.code]: { ok: true, note: '' } }))}>سليم</button>
              <button type="button" className={`small${ans[it.code]?.ok === false ? ' danger' : ''}`} onClick={() => setAns((p) => ({ ...p, [it.code]: { ok: false, note: p[it.code]?.note ?? '' } }))}>عيب</button>
            </span>
            {ans[it.code]?.ok === false && <input placeholder="ما العيب؟" value={ans[it.code].note} maxLength={300} onChange={(e) => setAns((p) => ({ ...p, [it.code]: { ok: false, note: e.target.value } }))} />}
          </div>
        ))}
        {items.length > 0 && <label className="field">الاسم (توقيع)<input value={signed} onChange={(e) => setSigned(e.target.value)} required maxLength={120} /></label>}
        <div className="row"><button className="primary" disabled={busy || !complete}>حفظ الفحص</button><button type="button" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}
