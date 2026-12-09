// Creates role accounts in the demo delivery company (local docs environment only).
const API = 'http://localhost:3000';
async function call(method, path, body, token) {
  const r = await fetch(`${API}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${JSON.stringify(d).slice(0, 300)}`);
  return d;
}
const login = async (email, password) => (await call('POST', '/v1/auth/login', { email, password }));
const own = await login('owner@demo.q8hub.com', process.env.OWNER_PASSWORD);
const ms = (await call('GET', '/v1/auth/memberships', null, own.user_token));
const list = ms.data ?? ms.memberships ?? ms;
const byName = (s) => list.find((m) => (m.tenant_name ?? m.name ?? '').includes(s));
const out = { tenants: Object.fromEntries(list.map((m) => [m.tenant_name ?? m.name, m.tenant_id])) };
const tok = async (tid) => (await call('POST', '/v1/auth/token', { tenant_id: tid }, own.user_token)).access_token;
const del = byName('التوصيل'); const T = await tok(del.tenant_id);
const custs = await call('GET', '/v1/customers', null, T);
const cust = (custs.data ?? custs)[0];
const roles = [['dispatcher', 'موزّع العرض'], ['accountant', 'محاسب العرض'], ['branch_supervisor', 'مشرف فرع العرض'], ['expert', 'خبير فني العرض'], ['admin', 'مدير العرض'], ['customer', 'عميل العرض']];
for (const [role, name] of roles) {
  const email = `${role}@demo.q8hub.com`;
  try { await call('POST', '/v1/members', { email, password: process.env.TEMP_PASSWORD, role_code: role, display_name: name, ...(role === 'customer' ? { customer_id: cust.id } : {}) }, T); }
  catch (e) { console.log('member', role, e.message); }
  if (role !== 'admin') { // admin keeps the forced password-change state for the screenshot
    try { const l = await login(email, process.env.TEMP_PASSWORD); await call('POST', '/v1/auth/password/change', { current_password: process.env.TEMP_PASSWORD, new_password: process.env.ROLE_PASSWORD }, l.user_token); } catch (e) { console.log('pw', role, e.message); }
  }
}
// employee in internal company
const intl = byName('الداخلي'); const TI = await tok(intl.tenant_id);
try { await call('POST', '/v1/members', { email: 'employee@demo.q8hub.com', password: process.env.TEMP_PASSWORD, role_code: 'employee', display_name: 'موظفة العرض' }, TI); } catch (e) { console.log('emp', e.message); }
try { const l = await login('employee@demo.q8hub.com', process.env.TEMP_PASSWORD); await call('POST', '/v1/auth/password/change', { current_password: process.env.TEMP_PASSWORD, new_password: process.env.ROLE_PASSWORD }, l.user_token); } catch (e) { console.log('pw emp', e.message); }
// invitation
try { const inv = await call('POST', '/v1/members/invitations', { email: 'invitee@demo.q8hub.com', role_code: 'dispatcher' }, T); out.invite = inv; } catch (e) { console.log('inv', e.message); }
// platform admin account
try { await call('POST', '/v1/auth/register', { email: 'platform@demo.q8hub.com', password: process.env.PLATFORM_PASSWORD, display_name: 'مشرف المنصة' }); } catch (e) { console.log('reg', e.message); }
console.log(JSON.stringify(out, null, 1));
