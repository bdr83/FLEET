'use client';
import { api } from '@/lib/api';
import { ago, dt, time, VENDOR } from '@/lib/format';
import { Badge, useLoad } from '@/components/ui';

interface Trips {
  trips: { start: string; end: string; minutes: number; distance_km: number; max_kmh: number | null; idle_minutes: number; open: boolean }[];
  totals: { trips: number; distance_km: number; driving_minutes: number; idle_minutes: number };
}
interface VT {
  state: { recorded_at: string; fix_at: string | null; lat: number | null; lng: number | null; speed_kmh: number | null; ignition: boolean | null;
           odometer_km: string | null; engine_hours: string | null; ext_voltage: number | null; fuel_pct: number | null; temp1_c: number | null } | null;
  installations: { id: string; vendor: string; model: string | null; imei: string; is_primary: boolean; installed_at: string; removed_at: string | null }[];
}

/** The vehicle's tracker and its last known state (from the device, not the driver's phone). */
export function VehicleTelematics({ assetId }: { assetId: string }) {
  const r = useLoad(() => api<VT>(`/assets/${assetId}/telematics`), [assetId]);
  const today = useLoad(() => api<Trips>(`/assets/${assetId}/trips`), [assetId]);
  if (!r.data) return null;
  const cur = r.data.installations.filter((i) => !i.removed_at);
  const s = r.data.state;
  return (
    <div className="stack" style={{ marginTop: 16 }} data-testid="vehicle-telematics">
      <h3 style={{ margin: 0 }}>جهاز التتبع</h3>
      {cur.length === 0 ? <span className="muted">لا جهاز تتبع مركّب. أضفه من صفحة «أجهزة التتبع».</span> : cur.map((i) => (
        <span key={i.id} className="num">{VENDOR[i.vendor] ?? i.vendor} {i.model ?? ''} · {i.imei}{!i.is_primary && ' (إضافي)'} · منذ {dt(i.installed_at)}</span>
      ))}
      {s && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <Badge tone={Date.now() - new Date(s.recorded_at).getTime() < 600_000 ? 'success' : 'warning'}>آخر بيانات {ago(s.recorded_at)}</Badge>
          {s.ignition != null && <Badge tone={s.ignition ? 'success' : 'muted'}>المحرك {s.ignition ? 'يعمل' : 'مطفأ'}</Badge>}
          {s.speed_kmh != null && <span>{s.speed_kmh} كم/س</span>}
          {s.odometer_km != null && <span className="num">عداد الجهاز {Number(s.odometer_km).toLocaleString('en-US')} كم</span>}
          {s.fuel_pct != null && <span>الوقود {s.fuel_pct}%</span>}
          {s.temp1_c != null && <span>الحرارة {s.temp1_c}°</span>}
          {s.ext_voltage != null && <span className="num">{s.ext_voltage} V</span>}
          {s.lat == null && <span className="muted">لا موقع بعد</span>}
        </div>
      )}
      {today.data && today.data.trips.length > 0 && (
        <div className="stack" style={{ gap: 4 }} data-testid="trips-today">
          <strong>رحلات اليوم: {today.data.totals.trips} · {today.data.totals.distance_km} كم · قيادة {today.data.totals.driving_minutes} دقيقة{today.data.totals.idle_minutes > 0 && ` · توقف والمحرك يعمل ${today.data.totals.idle_minutes} دقيقة`}</strong>
          {today.data.trips.map((t) => (
            <span key={t.start} className="num muted">{time(t.start)}–{t.open ? 'الآن' : time(t.end)} · {t.distance_km} كم{t.max_kmh != null && ` · أقصى ${t.max_kmh} كم/س`}</span>
          ))}
        </div>
      )}
    </div>
  );
}
