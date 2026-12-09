const API = 'http://localhost:3000';
async function call(method, path, body, token) {
  const r = await fetch(`${API}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${JSON.stringify(d).slice(0, 200)}`); return d;
}
for (const role of ['dispatcher','accountant','branch_supervisor','expert','customer','employee']) {
  try {
    const l = await call('POST', '/v1/auth/login', { email: `${role}@demo.q8hub.com`, password: process.env.TEMP_PASSWORD });
    const ms = await call('GET', '/v1/auth/memberships', null, l.user_token); const list = ms.memberships;
    const t = await call('POST', '/v1/auth/token', { tenant_id: list[0].tenant_id }, l.user_token);
    await call('POST', '/v1/auth/password/change', { current_password: process.env.TEMP_PASSWORD, new_password: process.env.ROLE_PASSWORD }, t.access_token);
    console.log('ok', role);
  } catch (e) { console.log(role, e.message); }
}
