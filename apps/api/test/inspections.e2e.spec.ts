import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { auth, createApp, hasDb, joinAs, newPhone, onboard } from './helpers';

const d = hasDb ? describe : describe.skip;

const allOk = (items: { code: string }[]) => items.map((i) => ({ code: i.code, ok: true }));

/** Batch 9: inspections, defects that hold the vehicle in the database, and the corrective maintenance workflow. */
d('inspections, defects and corrective maintenance', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let A: Awaited<ReturnType<typeof onboard>>, B: Awaited<ReturnType<typeof onboard>>;
  let T: Record<string, string>, D: Record<string, string>, van: string, items: { code: string; severity: string }[];

  async function newVan() {
    return (await http().post('/v1/assets').set(T).send({ legal_entity_id: A.legal_entity_id, asset_type: 'van', plate_no: `IN-${Math.floor(Math.random() * 1e6)}`, odometer_km: 1000 }).expect(201)).body.id as string;
  }
  const status = async (id: string) => (await http().get(`/v1/assets/${id}`).set(T).expect(200)).body.status as string;

  beforeAll(async () => {
    app = await createApp();
    A = await onboard(app, 'شركة الفحص');
    B = await onboard(app, 'شركة أخرى');
    T = auth(A.access_token);
    const phone = newPhone();
    await http().post('/v1/workers').set(T).send({ legal_entity_id: A.legal_entity_id, kind: 'driver', display_name: 'خالد', phone }).expect(201);
    D = auth((await joinAs(app, A.tenant.id, phone)).access_token);
    van = await newVan();
    items = (await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(D).expect(200)).body.items;
  });
  afterAll(async () => { await app.close(); });

  it('the driver gets the built-in checklist; a clean inspection is signed with the driver name and is idempotent', async () => {
    const cl = (await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(D).expect(200)).body;
    expect(cl).toMatchObject({ template_id: null, required: false, recent_ok: false, last: null });
    expect(items.length).toBeGreaterThan(10);
    const op = randomUUID();
    const body = { client_op_id: op, asset_id: van, kind: 'pre_trip', results: allOk(items), odometer_km: 1010, confirmed: true };
    await http().post('/v1/driver/inspections').set(D).send({ ...body, confirmed: false }).expect(400);
    const r = (await http().post('/v1/driver/inspections').set(D).send(body).expect(201)).body;
    expect(r).toMatchObject({ passed: true, critical_failed: 0, signed_name: 'خالد', worker_name: 'خالد', defects: [] });
    expect((await http().post('/v1/driver/inspections').set(D).send(body).expect(201)).body.id).toBe(r.id);
    await http().post('/v1/driver/inspections').set(D).send({ ...body, client_op_id: randomUUID(), results: allOk(items).slice(1) }).expect(400);
    expect((await http().get(`/v1/assets/${van}`).set(T).expect(200)).body.odometer_km).toBe(1010);
  });

  it('a company requiring pre-trip checks: no shift without a recent clean inspection', async () => {
    await http().put('/v1/fleet-settings').set(D).send({ require_pre_trip: true }).expect(403);
    expect((await http().put('/v1/fleet-settings').set(T).send({ require_pre_trip: true, pre_trip_valid_hours: 8 }).expect(200)).body).toEqual({ require_pre_trip: true, pre_trip_valid_hours: 8 });
    const other = await newVan();
    const r = await http().post('/v1/driver/shifts').set(D).send({ client_op_id: randomUUID(), asset_id: other }).expect(409);
    expect(r.body.message).toBe('pre_trip_inspection_required');
    expect((await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(D).expect(200)).body).toMatchObject({ required: true, recent_ok: true });
    const s = (await http().post('/v1/driver/shifts').set(D).send({ client_op_id: randomUUID(), asset_id: van }).expect(201)).body;
    await http().post(`/v1/driver/shifts/${s.id}/end`).set(D).send({}).expect(200);
    await http().put('/v1/fleet-settings').set(T).send({ require_pre_trip: false }).expect(200);
  });

  it('a failed critical item takes the vehicle off the road in the database; nothing can put it back until the defect is closed', async () => {
    const res = allOk(items).map((x) => (x.code === 'brakes' ? { ...x, ok: false, note: 'الفرامل ضعيفة' } : x.code === 'horn' ? { ...x, ok: false } : x));
    const r = (await http().post('/v1/driver/inspections').set(D).send({ client_op_id: randomUUID(), asset_id: van, results: res, confirmed: true }).expect(201)).body;
    expect(r).toMatchObject({ passed: false, critical_failed: 1, failed_count: 2 });
    expect(r.defects.map((x: { severity: string }) => x.severity).sort()).toEqual(['critical', 'minor']);
    expect(await status(van)).toBe('out_of_service');
    // the office cannot just switch it back, and no driver can take it
    expect((await http().patch(`/v1/assets/${van}`).set(T).send({ status: 'available' }).expect(409)).body.message).toBe('vehicle_has_critical_defect');
    await http().post('/v1/driver/shifts').set(D).send({ client_op_id: randomUUID(), asset_id: van }).expect(409);
    // nor any sector screen that assigns vehicles (they refuse out_of_service)
    const p = (await http().get(`/v1/assets/${van}/profile`).set(T).expect(200)).body;
    expect(p.defects).toEqual({ open: 2, critical: 1 });
    expect(p.last_inspection).toMatchObject({ passed: false, critical_failed: 1 });
  });

  it('corrective workflow: assess, approve (work order), repair, quality check, back in service', async () => {
    const crit = (await http().get(`/v1/defects?asset_id=${van}`).set(T).expect(200)).body.data.find((x: { severity: string }) => x.severity === 'critical');
    // a supervisor cannot lower a critical defect or dismiss it; deferring a critical one is refused
    const sup = newPhone();
    await http().post('/v1/members').set(T).send({ phone: sup, role_code: 'dispatcher' }).expect(201);
    const S = auth((await joinAs(app, A.tenant.id, sup)).access_token);
    await http().post(`/v1/defects/${crit.id}/assess`).set(S).send({ severity: 'minor' }).expect(403);
    await http().post(`/v1/defects/${crit.id}/defer`).set(T).send({ until: '2027-01-01', reason: 'لاحقًا' }).expect(409);
    const as = (await http().post(`/v1/defects/${crit.id}/assess`).set(T).send({ estimate_cost: '45' }).expect(200)).body;
    expect(as).toMatchObject({ status: 'assessed', severity: 'critical', estimate_cost: '45.000' });
    const ap = (await http().post(`/v1/defects/${crit.id}/approve`).set(T).send({ vendor: 'ورشة الشويخ' }).expect(200)).body;
    expect(ap).toMatchObject({ status: 'approved', work_order_status: 'open' });
    expect(ap.work_order_number).toMatch(/^WO-/);
    const wo = (await http().get(`/v1/work-orders/${ap.work_order_id}`).set(T).expect(200)).body;
    expect(wo).toMatchObject({ kind: 'corrective', out_of_service: true, vendor: 'ورشة الشويخ' });
    await http().post(`/v1/defects/${crit.id}/verify`).set(T).send({ passed: true }).expect(409); // not repaired yet
    await http().post(`/v1/work-orders/${ap.work_order_id}/lines`).set(T).send({ kind: 'part', description: 'فحمات', qty: 1, unit_cost: '40' }).expect(201);
    await http().post(`/v1/work-orders/${ap.work_order_id}/complete`).set(T).send({}).expect(200);
    // repaired but not checked: still off the road
    expect((await http().get(`/v1/defects/${crit.id}`).set(T).expect(200)).body.status).toBe('repaired');
    expect(await status(van)).toBe('out_of_service');
    // the check fails: back to assessment, still off the road
    await http().post(`/v1/defects/${crit.id}/verify`).set(T).send({ passed: false }).expect(400);
    expect((await http().post(`/v1/defects/${crit.id}/verify`).set(T).send({ passed: false, note: 'ما زال الصرير' }).expect(200)).body.status).toBe('assessed');
    const ap2 = (await http().post(`/v1/defects/${crit.id}/approve`).set(T).send({}).expect(200)).body;
    await http().post(`/v1/work-orders/${ap2.work_order_id}/complete`).set(T).send({}).expect(200);
    const ok = (await http().post(`/v1/defects/${crit.id}/verify`).set(T).send({ passed: true, note: 'سليم' }).expect(200)).body;
    expect(ok).toMatchObject({ status: 'resolved', qc_note: 'سليم' });
    expect(await status(van)).toBe('available');
    // the minor defect is deferred with a reason; it never held the vehicle
    const minor = (await http().get(`/v1/defects?asset_id=${van}`).set(T).expect(200)).body.data[0];
    expect(minor.severity).toBe('minor');
    await http().post(`/v1/defects/${minor.id}/defer`).set(T).send({ until: '2027-01-15' }).expect(400);
    expect((await http().post(`/v1/defects/${minor.id}/defer`).set(T).send({ until: '2027-01-15', reason: 'مع الصيانة الدورية' }).expect(200)).body.status).toBe('deferred');
    expect((await http().get(`/v1/defects?asset_id=${van}`).set(T).expect(200)).body.data).toHaveLength(0);
    const act = (await http().get(`/v1/assets/${van}/activity`).set(T).expect(200)).body.data.map((x: { action: string }) => x.action);
    expect(act).toEqual(expect.arrayContaining(['inspection.failed_critical', 'defect.assessed', 'defect.approved', 'defect.qc_failed', 'defect.resolved', 'defect.deferred']));
  });

  it('an administrator may dismiss a critical defect with a reason (authorised path); a cancelled order sends the defect back', async () => {
    const v2 = await newVan();
    const d1 = (await http().post('/v1/defects').set(T).send({ asset_id: v2, description: 'دخان من المحرك', severity: 'critical' }).expect(201)).body;
    expect(await status(v2)).toBe('out_of_service');
    const ap = (await http().post(`/v1/defects/${d1.id}/approve`).set(T).send({}).expect(200)).body;
    await http().post(`/v1/work-orders/${ap.work_order_id}/cancel`).set(T).expect(200);
    expect((await http().get(`/v1/defects/${d1.id}`).set(T).expect(200)).body.status).toBe('assessed');
    expect(await status(v2)).toBe('out_of_service');
    await http().post(`/v1/defects/${d1.id}/dismiss`).set(T).send({}).expect(400);
    expect((await http().post(`/v1/defects/${d1.id}/dismiss`).set(T).send({ reason: 'بخار ماء بعد الغسيل، تحقق الفني' }).expect(200)).body.status).toBe('dismissed');
    expect(await status(v2)).toBe('available');
  });

  it('company checklists: per vehicle type, validated; past inspections keep their items; review once', async () => {
    const t = (await http().post('/v1/inspection-templates').set(T).send({
      name: 'فحص الفان', kind: 'pre_trip', asset_types: ['van'], items: [{ code: 'tires', label: 'الإطارات', severity: 'critical' }, { code: 'cargo_door', label: 'باب الحمولة' }],
    }).expect(201)).body;
    await http().post('/v1/inspection-templates').set(T).send({ name: 'x', items: [{ code: 'A B', label: 'x' }] }).expect(400);
    const cl = (await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(D).expect(200)).body;
    expect(cl).toMatchObject({ template_id: t.id, name: 'فحص الفان' });
    const r = (await http().post('/v1/inspections').set(T).send({ asset_id: van, kind: 'pre_trip', signed_name: 'المشرف', results: allOk(cl.items) }).expect(201)).body;
    expect(r.template_id).toBe(t.id);
    await http().patch(`/v1/inspection-templates/${t.id}`).set(T).send({ active: false }).expect(200);
    expect((await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(D).expect(200)).body.template_id).toBeNull();
    expect((await http().get(`/v1/inspections/${r.id}`).set(T).expect(200)).body.results).toHaveLength(2);
    expect((await http().post(`/v1/inspections/${r.id}/review`).set(T).send({ note: 'تمت المراجعة' }).expect(200)).body.review_note).toBe('تمت المراجعة');
    await http().post(`/v1/inspections/${r.id}/review`).set(T).send({}).expect(409);
    expect((await http().get(`/v1/inspections?asset_id=${van}&failed=true`).set(T).expect(200)).body.data.every((x: { passed: boolean }) => !x.passed)).toBe(true);
  });

  it('another company sees nothing and cannot act', async () => {
    const X = auth(B.access_token);
    await http().get(`/v1/driver/inspection-checklist?asset_id=${van}`).set(X).expect(404);
    await http().post('/v1/inspections').set(X).send({ asset_id: van, signed_name: 'x', results: [] }).expect(404);
    expect((await http().get('/v1/defects?status=all').set(X).expect(200)).body.data).toHaveLength(0);
    const any = (await http().get(`/v1/defects?status=all&asset_id=${van}`).set(T).expect(200)).body.data[0];
    await http().post(`/v1/defects/${any.id}/dismiss`).set(X).send({ reason: 'x' }).expect(404);
    expect((await http().get('/v1/inspections').set(X).expect(200)).body.data).toHaveLength(0);
  });
});
