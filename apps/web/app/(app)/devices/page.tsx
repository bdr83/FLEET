'use client';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { ago, dt, VENDOR } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Badge, clean, Empty, ErrorBox, Modal, useAction, useAssets, useForm, useLoad } from '@/components/ui';

interface Device {
  id: string; vendor: string; model: string | null; imei: string; serial_no: string | null; firmware: string | null;
  sim_iccid: string | null; sim_msisdn: string | null; sim_carrier: string | null; status: string; has_key: boolean;
  key_rotated_at: string | null; last_seen_at: string | null; notes: string | null; created_at: string;
  installation: { installation_id: string; asset_id: string; plate_no: string | null; is_primary: boolean; installed_at: string } | null;
}
interface DeviceDetail extends Device {
  installations: { id: string; asset_id: string; plate_no: string | null; is_primary: boolean; installed_at: string; removed_at: string | null; removal_reason: string | null }[];
  last_point: { recorded_at: string; lat: number | null; lng: number | null; speed_kmh: number | null; ignition: boolean | null; ext_voltage: number | null } | null;
}

const STATUS: Record<string, { label: string; tone: string }> = {
  in_stock: { label: 'في المخزن', tone: 'info' }, installed: { label: 'مركّب', tone: 'success' },
  faulty: { label: 'معطّل', tone: 'danger' }, retired: { label: 'مستبعد', tone: 'muted' },
};
const CONFLICT: Record<string, string> = {
  imei_registered: 'هذا الـ IMEI مسجّل لجهاز فعّال',
  device_installed: 'الجهاز مركّب على مركبة، انزعه أولًا',
  vehicle_has_primary_device: 'على المركبة جهاز تتبع رئيسي، أضف هذا كجهاز إضافي أو انزع الآخر',
  overlaps_previous_installation: 'وقت التركيب يتداخل مع تركيب سابق لهذا الجهاز',
  device_not_installed: 'الجهاز غير مركّب',
  device_faulty: 'الجهاز معطّل', device_retired: 'الجهاز مستبعد', asset_retired: 'المركبة مستبعدة',
  'remove the device from its vehicle first': 'انزع الجهاز من المركبة أولًا',
  'imei must be 15 digits with a valid check digit': 'رقم IMEI غير صحيح: 15 رقمًا آخرها رقم تحقق',
  'sim_msisdn must be +country number': 'رقم الشريحة يبدأ بـ + ورمز الدولة',
  'sim_iccid must be 18-22 digits': 'ICCID من 18 إلى 22 رقمًا',
};
/** Calls the API and turns its conflict codes into Arabic. */
async function call<T>(path: string, init?: Parameters<typeof api>[1]): Promise<T> {
  try { return await api<T>(path, init); }
  catch (e) {
    const code = e instanceof ApiError ? (e.body as { message?: string } | undefined)?.message : undefined;
    if (e instanceof ApiError && code && CONFLICT[code]) throw new ApiError(e.status, CONFLICT[code], e.body);
    throw e;
  }
}

/** Tracking devices fitted to vehicles, their SIMs and installation history. */
export default function DevicesPage() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const [status, setStatus] = useState('');
  const list = useLoad(() => api<{ data: Device[] }>(`/telematics/devices${status ? `?status=${status}` : ''}`).then((r) => r.data), [status]);
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const [key, setKey] = useState<{ imei: string; key: string } | null>(null);
  return (
    <div className="page stack">
      <div className="page-head">
        <h1>أجهزة التتبع</h1>
        {write && <button className="primary" onClick={() => setOpen('new')}>إضافة جهاز</button>}
      </div>
      <p className="muted" style={{ margin: 0 }}>أجهزة GPS المركّبة على المركبات تُرسل موقعها وحالتها حتى بلا سائق وبلا هاتف. كل جهاز له مفتاح إرسال خاص يظهر مرة واحدة عند الإضافة.</p>
      <div className="row">
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }}>
          <option value="">كل الحالات</option>
          {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>
      {key && <KeyBox imei={key.imei} deviceKey={key.key} onClose={() => setKey(null)} />}
      <ErrorBox error={list.error} />
      {list.data?.length === 0 ? <Empty>لا توجد أجهزة تتبع بعد</Empty> : (
        <div className="tbl-wrap"><table data-testid="devices">
          <thead><tr><th>IMEI</th><th>الجهاز</th><th>الشريحة</th><th>المركبة</th><th>آخر اتصال</th><th>الحالة</th></tr></thead>
          <tbody>
            {list.data?.map((d) => (
              <tr key={d.id} onClick={() => setOpen(d.id)} style={{ cursor: 'pointer' }}>
                <td className="num"><strong>{d.imei}</strong></td>
                <td>{VENDOR[d.vendor] ?? d.vendor}{d.model && ` ${d.model}`}</td>
                <td className="num">{d.sim_msisdn ?? '—'}{d.sim_carrier && <span className="muted"> · {d.sim_carrier}</span>}</td>
                <td className="num">{d.installation ? <>{d.installation.plate_no}{!d.installation.is_primary && <span className="muted"> (إضافي)</span>}</> : '—'}</td>
                <td>{d.last_seen_at ? ago(d.last_seen_at) : <span className="muted">لم يتصل بعد</span>}</td>
                <td><Badge tone={STATUS[d.status]?.tone}>{STATUS[d.status]?.label ?? d.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {open === 'new' && <NewDevice onClose={() => setOpen(null)} onDone={(d) => { setOpen(null); setKey({ imei: d.imei, key: d.device_key }); void list.reload(); }} />}
      {open && open !== 'new' && <DeviceModal id={open} write={write} onClose={() => setOpen(null)} onChanged={() => void list.reload()} onKey={(k) => setKey(k)} />}
    </div>
  );
}

function KeyBox({ imei, deviceKey, onClose }: { imei: string; deviceKey: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="card stack" role="status" style={{ borderColor: 'var(--warning)' }}>
      <strong>مفتاح الإرسال للجهاز {imei}</strong>
      <span className="muted">انسخه الآن وضعه في إعدادات الجهاز أو بوابة المزوّد. لن يظهر مرة أخرى؛ إن فقدته أنشئ مفتاحًا جديدًا.</span>
      <code className="num" data-testid="device-key" style={{ wordBreak: 'break-all', direction: 'ltr', textAlign: 'left' }}>{deviceKey}</code>
      <div className="row">
        <button onClick={() => { void navigator.clipboard?.writeText(deviceKey).then(() => setCopied(true)); }}>{copied ? 'تم النسخ' : 'نسخ'}</button>
        <button onClick={onClose}>تم</button>
      </div>
    </div>
  );
}

function simFields(f: Record<string, string | boolean>) {
  return clean({ sim_iccid: f.sim_iccid as string, sim_msisdn: f.sim_msisdn as string, sim_carrier: f.sim_carrier as string });
}

function NewDevice({ onClose, onDone }: { onClose: () => void; onDone: (d: Device & { device_key: string }) => void }) {
  const { f, bind } = useForm({ vendor: 'teltonika', model: '', imei: '', serial_no: '', sim_iccid: '', sim_msisdn: '', sim_carrier: '', notes: '' });
  const { busy, error, run } = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => onDone(await call<Device & { device_key: string }>('/telematics/devices', {
      method: 'POST', body: { vendor: f.vendor, imei: f.imei.trim(), ...clean({ model: f.model, serial_no: f.serial_no, notes: f.notes }), ...simFields(f) },
    })));
  };
  return (
    <Modal title="إضافة جهاز تتبع" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <div className="form-2">
          <label className="field">المصنّع<select {...bind('vendor')}>{Object.entries(VENDOR).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="field">الطراز<input {...bind('model')} maxLength={60} placeholder="FMC130" /></label>
          <label className="field">IMEI (15 رقمًا)<input {...bind('imei')} className="num" inputMode="numeric" pattern="[0-9]{15}" required /></label>
          <label className="field">الرقم التسلسلي<input {...bind('serial_no')} className="num" maxLength={60} /></label>
          <label className="field">رقم الشريحة<input {...bind('sim_msisdn')} className="num" placeholder="+965…" maxLength={16} /></label>
          <label className="field">مشغّل الشريحة<input {...bind('sim_carrier')} maxLength={40} placeholder="Zain / Ooredoo / stc" /></label>
          <label className="field">ICCID<input {...bind('sim_iccid')} className="num" maxLength={23} /></label>
        </div>
        <label className="field">ملاحظات<textarea {...bind('notes')} rows={2} maxLength={500} /></label>
        <div className="row"><button className="primary" disabled={busy}>إضافة</button><button type="button" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

function DeviceModal({ id, write, onClose, onChanged, onKey }: { id: string; write: boolean; onClose: () => void; onChanged: () => void; onKey: (k: { imei: string; key: string }) => void }) {
  const d = useLoad(() => api<DeviceDetail>(`/telematics/devices/${id}`), [id]);
  const assets = useAssets();
  const { busy, error, run } = useAction();
  const [assetId, setAssetId] = useState('');
  const [secondary, setSecondary] = useState(false);
  const [reason, setReason] = useState('');
  const [faulty, setFaulty] = useState(false);
  const act = (fn: () => Promise<unknown>) => void run(async () => { await fn(); await d.reload(); onChanged(); });
  const x = d.data;
  return (
    <Modal title={x ? `الجهاز ${x.imei}` : 'الجهاز'} onClose={onClose}>
      <div className="stack">
        <ErrorBox error={d.error ?? error} />
        {x && <>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Badge tone={STATUS[x.status]?.tone}>{STATUS[x.status]?.label}</Badge>
            <span>{VENDOR[x.vendor] ?? x.vendor}{x.model && ` ${x.model}`}</span>
            {x.sim_msisdn && <span className="num">{x.sim_msisdn}{x.sim_carrier && ` · ${x.sim_carrier}`}</span>}
          </div>
          <div className="muted">آخر اتصال: {x.last_seen_at ? `${ago(x.last_seen_at)} (${dt(x.last_seen_at)})` : 'لم يتصل بعد'}
            {x.last_point && <> · {x.last_point.lat != null ? 'بموقع' : 'بلا إشارة GPS'}{x.last_point.speed_kmh != null && ` · ${x.last_point.speed_kmh} كم/س`}{x.last_point.ignition != null && ` · المحرك ${x.last_point.ignition ? 'يعمل' : 'مطفأ'}`}</>}
          </div>

          {write && x.status !== 'retired' && (x.installation ? (
            <div className="card stack" style={{ background: 'var(--surface-2)' }}>
              <strong>مركّب على {x.installation.plate_no} منذ {dt(x.installation.installed_at)}</strong>
              <label className="field">سبب النزع<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} /></label>
              <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={faulty} onChange={(e) => setFaulty(e.target.checked)} style={{ width: 'auto' }} />الجهاز معطّل</label>
              <div><button disabled={busy} onClick={() => act(() => call(`/telematics/devices/${id}/remove`, { method: 'POST', body: clean({ reason, faulty: faulty || undefined }) }))}>نزع من المركبة</button></div>
            </div>
          ) : x.status === 'in_stock' && (
            <div className="card stack" style={{ background: 'var(--surface-2)' }}>
              <strong>تركيب على مركبة</strong>
              <select aria-label="المركبة" value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                <option value="">اختر المركبة</option>
                {assets.data?.filter((a) => a.status !== 'retired').map((a) => <option key={a.id} value={a.id}>{a.plate_no ?? a.id.slice(0, 8)}</option>)}
              </select>
              <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={secondary} onChange={(e) => setSecondary(e.target.checked)} style={{ width: 'auto' }} />جهاز إضافي (حساس حرارة أو كاميرا)، لا يحرّك موقع المركبة على الخريطة</label>
              <div><button className="primary" disabled={busy || !assetId} onClick={() => act(() => call(`/telematics/devices/${id}/install`, { method: 'POST', body: { asset_id: assetId, is_primary: !secondary } }))}>تركيب</button></div>
            </div>
          ))}

          {write && x.status !== 'retired' && (
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <button disabled={busy} onClick={() => void run(async () => { const r = await call<{ device_key: string }>(`/telematics/devices/${id}/key`, { method: 'POST' }); onKey({ imei: x.imei, key: r.device_key }); onClose(); })}>مفتاح إرسال جديد</button>
              {x.status === 'faulty' && <button disabled={busy} onClick={() => act(() => call(`/telematics/devices/${id}`, { method: 'PATCH', body: { status: 'in_stock' } }))}>أُصلح، أعده للمخزن</button>}
              {!x.installation && <button disabled={busy} onClick={() => act(() => call(`/telematics/devices/${id}`, { method: 'PATCH', body: { status: 'retired' } }))}>استبعاد الجهاز</button>}
            </div>
          )}

          <h3 style={{ margin: '8px 0 0' }}>سجل التركيب</h3>
          {x.installations.length === 0 ? <Empty>لم يُركّب بعد</Empty> : (
            <div className="tbl-wrap"><table>
              <thead><tr><th>المركبة</th><th>من</th><th>إلى</th><th>السبب</th></tr></thead>
              <tbody>{x.installations.map((i) => (
                <tr key={i.id}><td className="num">{i.plate_no}{!i.is_primary && <span className="muted"> (إضافي)</span>}</td><td className="num">{dt(i.installed_at)}</td>
                  <td className="num">{i.removed_at ? dt(i.removed_at) : <Badge tone="success">الآن</Badge>}</td><td>{i.removal_reason ?? '—'}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </>}
      </div>
    </Modal>
  );
}
