import { detectTrips, haversineKm, TripPoint } from './trips';

const T0 = Date.UTC(2026, 11, 3, 5, 0, 0); // 08:00 Kuwait
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
// heading east along latitude 29.37: 0.01° of longitude ≈ 0.97 km
const p = (min: number, lngStep: number | null, speed: number | null, ignition: boolean | null, odo?: number): TripPoint => ({
  recorded_at: at(min), lat: lngStep === null ? null : 29.37, lng: lngStep === null ? null : 47.9 + lngStep * 0.01, speed_kmh: speed, ignition, odometer_km: odo,
});

describe('trips and stops', () => {
  it('haversine is right to a few metres', () => {
    expect(haversineKm({ lat: 29.37, lng: 47.9 }, { lat: 29.37, lng: 47.91 })).toBeCloseTo(0.97, 2);
  });

  it('splits trips on ignition, measures distance, idling and the stop between them', () => {
    const pts = [
      p(0, 0, 0, false),
      p(1, 0, 0, true, 1000), p(2, 1, 50, true), p(3, 2, 60, true), p(4, 2, 0, true), p(8, 2, 0, true), p(9, 3, 40, true), p(10, 3, 0, false, 1003.1),
      p(30, 3, 0, false),
      p(40, 3, 0, true), p(41, 4, 30, true), p(42, 5, 30, true), p(43, 5, 0, false),
    ];
    const { trips, stops } = detectTrips(pts.reverse(), T0 + 60 * 60_000);
    expect(trips).toHaveLength(2);
    expect(trips[0]).toMatchObject({ start: at(1), end: at(10), minutes: 9, max_kmh: 60, idle_minutes: 6, odometer_km: 3.1, open: false });
    expect(trips[0].distance_km).toBeCloseTo(2.91, 1);
    expect(trips[1]).toMatchObject({ start: at(40), end: at(43), open: false });
    expect(stops[0]).toMatchObject({ start: at(10), end: at(40), minutes: 30 });
    expect(stops[1]).toMatchObject({ start: at(43), end: null, minutes: 17 });
  });

  it('a trip still running is open until now; one with no data for 30 minutes is closed at its last point', () => {
    const running = detectTrips([p(0, 0, 0, true), p(5, 1, 50, true)], T0 + 10 * 60_000);
    expect(running.trips[0]).toMatchObject({ open: true, minutes: 10 });
    expect(running.stops).toHaveLength(0);
    const lost = detectTrips([p(0, 0, 0, true), p(5, 1, 50, true)], T0 + 90 * 60_000);
    expect(lost.trips[0]).toMatchObject({ open: false, end: at(5) });
  });

  it('without ignition, movement starts a trip and standing still 5 minutes ends it where it stopped', () => {
    const pts = [p(0, 0, 0, null), p(1, 1, 40, null), p(2, 2, 45, null), p(3, 2, 0, null), p(6, 2, 0, null), p(9, 2, 0, null), p(20, 2, 0, null)];
    const { trips } = detectTrips(pts, T0 + 30 * 60_000);
    expect(trips).toHaveLength(1);
    expect(trips[0]).toMatchObject({ start: at(1), end: at(3), open: false });
  });

  it('a GPS jump does not add distance; points without a fix still count for time', () => {
    const pts = [p(0, 0, 0, true), p(1, 1, 50, true), { ...p(2, 1, 50, true), lat: 24.0 }, p(3, 2, 50, true), p(4, null, 0, true), p(5, 2, 0, false)];
    const { trips } = detectTrips(pts, T0 + 3600e3);
    expect(trips[0].distance_km).toBeLessThan(3);
    expect(trips[0].minutes).toBe(5);
  });
});
