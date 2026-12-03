'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { dt } from '@/lib/format';
import { can, useMe } from '@/components/me';
import { Badge, Empty, ErrorBox, Modal, Tabs, useAction, useAssets, useForm, useLoad } from '@/components/ui';

interface Alert {
  id: string; kind: string; rule_name: string; asset_id: string; plate_no: string | null; occurred_at: string; value: number | null;
  details: Record<string, unknown> | null; lat: number | null; lng: number | null; acknowledged_at: string | null; note: string | null; acknowledged_by_name: string | null;
}
interface Rule { id: string; name: string; kind: string; threshold: number | null; geofence_id: string | null; geofence_name: string | null; asset_ids: string[] | null; params: { from?: string; to?: string }; cooldown_min: number; active: boolean }
interface Zone { id: string; name: string; kind: string; radius_m: number | null; lat: number | null; lng: number | null; area_m2: number; active: boolean }

const ALERT_KIND: Record<string, { label: string; tone: string; unit?: string; needs?: 'threshold' | 'zone' | 'hours' }> = {
  overspeed: { label: 'تجاوز السرعة', tone: 'danger', unit: 'كم/س', needs: 'threshold' },
  geofence_enter: { label: 'دخول منطقة', tone: 'info', needs: 'zone' },
  geofence_exit: { label: 'خروج من منطقة', tone: 'warning', needs: 'zone' },
  device_offline: { label: 'انقطاع الجهاز', tone: 'warning', unit: 'دقيقة', needs: 'threshold' },
  low_voltage: { label: 'انخفاض جهد البطارية', tone: 'warning', unit: 'فولت', needs: 'threshold' },
  unplug: { label: 'فصل الجهاز عن الكهرباء', tone: 'danger' },
  after_hours: { label: 'تشغيل خارج الدوام', tone: 'warning', needs: 'hours' },
};
const valueText = (a: Alert) => a.value == null ? '' : a.kind === 'overspeed' ? `${a.value} كم/س` : a.kind === 'low_voltage' ? `${a.value} V` : a.kind === 'device_offline' ? `صامت ${a.value} دقيقة` : String(a.value);

type Tab = 'alerts' | 'rules' | 'zones';

/** Alerts from vehicle trackers, the rules that raise them, and the zones they watch. */
export default function AlertsPage() {
  const [tab, setTab] = useState<Tab>('alerts');
  return (
    <div className="page stack">
      <div className="page-head"><h1>تنبيهات المركبات</h1></div>
      <Tabs<Tab> tabs={[['alerts', 'التنبيهات'], ['rules', 'القواعد'], ['zones', 'المناطق الجغرافية']]} value={tab} onChange={setTab} />
      {tab === 'alerts' && <AlertList />}
      {tab === 'rules' && <Rules />}
      {tab === 'zones' && <Zones />}
    </div>
  );
}

function AlertList() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const [status, setStatus] = useState('open');
  const [kind, setKind] = useState('');
  const [more, setMore] = useState<Alert[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const list = useLoad(async () => {
    const r = await api<{ data: Alert[]; next_cursor: string | null; open: number }>(`/alerts?status=${status}${kind ? `&kind=${kind}` : ''}`);
    setMore([]); setCursor(r.next_cursor);
    return r;
  }, [status, kind]);
  const { busy, error, run } = useAction();
  const loadMore = () => void run(async () => {
    const r = await api<{ data: Alert[]; next_cursor: string | null }>(`/alerts?status=${status}${kind ? `&kind=${kind}` : ''}&before=${encodeURIComponent(cursor!)}`);
    setMore((m) => [...m, ...r.data]); setCursor(r.next_cursor);
  });
  const ack = (a: Alert) => void run(async () => { await api(`/alerts/${a.id}/ack`, { method: 'POST', body: {} }); await list.reload(); });
  const rows = [...(list.data?.data ?? []), ...more];
  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <select aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }}>
          <option value="open">مفتوحة{list.data ? ` (${list.data.open})` : ''}</option><option value="acknowledged">تمت مراجعتها</option><option value="all">الكل</option>
        </select>
        <select aria-label="النوع" value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: 'auto' }}>
          <option value="">كل الأنواع</option>
          {Object.entries(ALERT_KIND).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}
        </select>
      </div>
      <ErrorBox error={list.error ?? error} />
      {list.data && rows.length === 0 ? <Empty>لا توجد تنبيهات {status === 'open' ? 'مفتوحة' : ''}</Empty> : (
        <div className="tbl-wrap"><table data-testid="alerts">
          <thead><tr><th>الوقت</th><th>المركبة</th><th>التنبيه</th><th>القيمة</th><th>القاعدة</th><th></th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.id}>
              <td className="num">{dt(a.occurred_at)}</td>
              <td className="num"><strong>{a.plate_no}</strong></td>
              <td><Badge tone={ALERT_KIND[a.kind]?.tone}>{ALERT_KIND[a.kind]?.label ?? a.kind}</Badge></td>
              <td>{valueText(a)}</td>
              <td>{a.rule_name}</td>
              <td>{a.acknowledged_at ? <span className="muted">رُوجع {dt(a.acknowledged_at)}{a.note && ` · ${a.note}`}</span>
                : write && <button className="small" disabled={busy} onClick={() => ack(a)}>تمت المراجعة</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {cursor && <div><button disabled={busy} onClick={loadMore}>عرض المزيد</button></div>}
    </div>
  );
}

function Rules() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const list = useLoad(() => api<{ data: Rule[] }>('/alert-rules').then((r) => r.data));
  const [adding, setAdding] = useState(false);
  const { busy, error, run } = useAction();
  const toggle = (r: Rule) => void run(async () => { await api(`/alert-rules/${r.id}`, { method: 'PATCH', body: { active: !r.active } }); await list.reload(); });
  return (
    <div className="stack">
      {write && <div><button className="primary" onClick={() => setAdding(true)}>قاعدة جديدة</button></div>}
      <ErrorBox error={list.error ?? error} />
      {list.data?.length === 0 ? <Empty>لا توجد قواعد بعد. أضف قاعدة مثل «تجاوز 100 كم/س» أو «خروج من الساحة».</Empty> : (
        <div className="tbl-wrap"><table data-testid="rules">
          <thead><tr><th>القاعدة</th><th>النوع</th><th>الشرط</th><th>المركبات</th><th>الحالة</th></tr></thead>
          <tbody>{list.data?.map((r) => (
            <tr key={r.id}>
              <td>{r.name}</td>
              <td>{ALERT_KIND[r.kind]?.label}</td>
              <td>{r.threshold != null && `${r.threshold} ${ALERT_KIND[r.kind]?.unit ?? ''}`}{r.geofence_name && ` ${r.geofence_name}`}{r.params?.from && `الدوام ${r.params.from}–${r.params.to}`}</td>
              <td>{r.asset_ids ? `${r.asset_ids.length} مركبة` : 'كل المركبات'}</td>
              <td>{write ? <button className="small" disabled={busy} onClick={() => toggle(r)}>{r.active ? 'مفعّلة · إيقاف' : 'موقوفة · تفعيل'}</button> : r.active ? 'مفعّلة' : 'موقوفة'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {adding && <NewRule onClose={() => setAdding(false)} onDone={() => { setAdding(false); void list.reload(); }} />}
    </div>
  );
}

function NewRule({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const zones = useLoad(() => api<{ data: Zone[] }>('/geofences').then((r) => r.data.filter((z) => z.active)));
  const assets = useAssets();
  const { f, bind } = useForm({ name: '', kind: 'overspeed', threshold: '100', geofence_id: '', asset_id: '', from: '06:00', to: '18:00', cooldown_min: '10' });
  const { busy, error, run } = useAction();
  const k = ALERT_KIND[f.kind];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/alert-rules', { method: 'POST', body: {
        name: f.name, kind: f.kind, cooldown_min: Number(f.cooldown_min),
        ...(k.needs === 'threshold' ? { threshold: Number(f.threshold) } : {}),
        ...(k.needs === 'zone' || (f.kind === 'overspeed' && f.geofence_id) ? { geofence_id: f.geofence_id } : {}),
        ...(k.needs === 'hours' ? { params: { from: f.from, to: f.to } } : {}),
        ...(f.asset_id ? { asset_ids: [f.asset_id] } : {}),
      } });
      onDone();
    });
  };
  return (
    <Modal title="قاعدة تنبيه جديدة" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <label className="field">الاسم<input {...bind('name')} required maxLength={80} placeholder="مثال: تجاوز 100 على الطرق السريعة" /></label>
        <label className="field">النوع<select {...bind('kind')}>{Object.entries(ALERT_KIND).map(([key, x]) => <option key={key} value={key}>{x.label}</option>)}</select></label>
        {k.needs === 'threshold' && <label className="field">الحد ({k.unit})<input {...bind('threshold')} type="number" step="0.1" min={0} required className="num" /></label>}
        {(k.needs === 'zone' || f.kind === 'overspeed') && (
          <label className="field">{f.kind === 'overspeed' ? 'داخل منطقة فقط (اختياري)' : 'المنطقة'}
            <select {...bind('geofence_id')} required={k.needs === 'zone'}>
              <option value="">{f.kind === 'overspeed' ? 'في كل مكان' : 'اختر المنطقة'}</option>
              {zones.data?.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </label>
        )}
        {k.needs === 'hours' && (
          <div className="form-2">
            <label className="field">بداية الدوام<input {...bind('from')} type="time" required /></label>
            <label className="field">نهاية الدوام<input {...bind('to')} type="time" required /></label>
          </div>
        )}
        <label className="field">المركبة<select {...bind('asset_id')}>
          <option value="">كل المركبات</option>
          {assets.data?.map((a) => <option key={a.id} value={a.id}>{a.plate_no ?? a.id.slice(0, 8)}</option>)}
        </select></label>
        <label className="field">لا تكرر التنبيه نفسه للمركبة قبل (دقيقة)<input {...bind('cooldown_min')} type="number" min={0} max={1440} className="num" /></label>
        <div className="row"><button className="primary" disabled={busy}>حفظ</button><button type="button" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

function Zones() {
  const me = useMe();
  const write = can(me, 'fleet:write');
  const list = useLoad(() => api<{ data: Zone[] }>('/geofences').then((r) => r.data));
  const [adding, setAdding] = useState(false);
  const { busy, error, run } = useAction();
  const toggle = (z: Zone) => void run(async () => { await api(`/geofences/${z.id}`, { method: 'PATCH', body: { active: !z.active } }); await list.reload(); });
  return (
    <div className="stack">
      {write && <div><button className="primary" onClick={() => setAdding(true)}>منطقة جديدة</button></div>}
      <ErrorBox error={list.error ?? error} />
      {list.data?.length === 0 ? <Empty>لا توجد مناطق. أضف الساحة أو المصنع أو مواقع العملاء لتعرف دخول المركبات وخروجها.</Empty> : (
        <div className="tbl-wrap"><table data-testid="zones">
          <thead><tr><th>المنطقة</th><th>الشكل</th><th>المساحة</th><th>الحالة</th></tr></thead>
          <tbody>{list.data?.map((z) => (
            <tr key={z.id}>
              <td>{z.name}</td>
              <td>{z.kind === 'circle' ? `دائرة ${z.radius_m} م حول ${z.lat?.toFixed(5)}، ${z.lng?.toFixed(5)}` : 'مضلّع'}</td>
              <td className="num">{(Number(z.area_m2) / 10_000).toLocaleString('en-US', { maximumFractionDigits: 1 })} هكتار</td>
              <td>{write ? <button className="small" disabled={busy} onClick={() => toggle(z)}>{z.active ? 'مفعّلة · إيقاف' : 'موقوفة · تفعيل'}</button> : z.active ? 'مفعّلة' : 'موقوفة'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {adding && <NewZone onClose={() => setAdding(false)} onDone={() => { setAdding(false); void list.reload(); }} />}
    </div>
  );
}

/** "29.37, 47.97" per line → [[lat, lng], ...] */
function parseCorners(text: string): [number, number][] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,\s،]+/).map(Number) as [number, number]);
}

function NewZone({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { f, bind } = useForm({ name: '', kind: 'circle', lat: '', lng: '', radius_m: '300', corners: '' });
  const { busy, error, run } = useAction();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/geofences', { method: 'POST', body: f.kind === 'circle'
        ? { name: f.name, kind: 'circle', center: [Number(f.lat), Number(f.lng)], radius_m: Number(f.radius_m) }
        : { name: f.name, kind: 'polygon', points: parseCorners(f.corners) } });
      onDone();
    });
  };
  return (
    <Modal title="منطقة جغرافية جديدة" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ErrorBox error={error} />
        <label className="field">الاسم<input {...bind('name')} required maxLength={80} placeholder="ساحة الشويخ" /></label>
        <label className="field">الشكل<select {...bind('kind')}><option value="circle">دائرة حول نقطة</option><option value="polygon">مضلّع بزوايا</option></select></label>
        {f.kind === 'circle' ? (
          <div className="form-2">
            <label className="field">خط العرض<input {...bind('lat')} required className="num" inputMode="decimal" placeholder="29.3500" /></label>
            <label className="field">خط الطول<input {...bind('lng')} required className="num" inputMode="decimal" placeholder="47.9300" /></label>
            <label className="field">نصف القطر (متر)<input {...bind('radius_m')} type="number" min={20} max={50000} required className="num" /></label>
          </div>
        ) : (
          <label className="field">الزوايا: سطر لكل زاوية «خط العرض، خط الطول» (3 زوايا على الأقل)
            <textarea {...bind('corners')} rows={5} required className="num" style={{ direction: 'ltr' }} placeholder={'29.30, 47.90\n29.30, 47.95\n29.33, 47.95\n29.33, 47.90'} />
          </label>
        )}
        <span className="muted">انسخ الإحداثيات من خرائط Google: اضغط مطولًا على الموقع وانسخ الرقمين.</span>
        <div className="row"><button className="primary" disabled={busy}>حفظ</button><button type="button" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}
