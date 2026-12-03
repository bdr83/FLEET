import { NextRequest, NextResponse } from 'next/server';
import { callApi as rawCallApi, clearCookie, clientHeaders, COOKIE, csrfOk, setCookie, setSession, setUserToken } from '@/lib/server/session';

/**
 * Login flow without exposing tokens to the browser:
 * login / register / reset (email + password) or request + verify (phone OTP) → user token kept in a cookie, returns the companies
 * → select or onboard (session cookies) → logout.
 */
const MFA_COOKIE = 'fp_mt';

/** After a password, phone code or invitation: either ask for the authenticator code, or keep the user token. */
function firstFactorDone(data: { user_token?: string; memberships?: unknown[]; mfa_required?: boolean; mfa_token?: string;
  password_change_required?: boolean; recovery_code_used?: boolean }) {
  if (data.mfa_required && data.mfa_token) {
    const res = NextResponse.json({ mfa_required: true });
    setCookie(res, MFA_COOKIE, data.mfa_token, 5 * 60);
    return res;
  }
  const res = NextResponse.json({
    memberships: data.memberships,
    ...(data.password_change_required ? { password_change_required: true } : {}),
    ...(data.recovery_code_used ? { recovery_code_used: true } : {}),
  });
  if (data.user_token) setUserToken(res, data.user_token);
  return res;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  if (!csrfOk(req)) return NextResponse.json({ message: 'missing csrf header' }, { status: 403 });
  const { action } = await ctx.params;
  const fwd = clientHeaders(req);
  const callApi = (path: string, init: Parameters<typeof rawCallApi>[1] = {}) => rawCallApi(path, { ...init, headers: { ...fwd, ...init?.headers } });
  const body = await req.json().catch(() => ({}));
  const pass = async (r: Response) => NextResponse.json(await r.json().catch(() => ({})), { status: r.status });

  switch (action) {
    case 'request':
      return pass(await callApi('/v1/auth/otp/request', { method: 'POST', body: { phone: body.phone } }));
    case 'methods':
      return pass(await callApi('/v1/auth/methods', { method: 'GET' }));
    case 'forgot':
      return pass(await callApi('/v1/auth/password/forgot', { method: 'POST', body: { email: body.email } }));
    case 'verify':
    case 'login':
    case 'register':
    case 'reset': {
      const r = action === 'verify'
        ? await callApi('/v1/auth/otp/verify', { method: 'POST', body: { phone: body.phone, code: body.code } })
        : action === 'login'
          ? await callApi('/v1/auth/login', { method: 'POST', body: { email: body.email, password: body.password } })
          : action === 'register'
            ? await callApi('/v1/auth/register', { method: 'POST', body: { email: body.email, password: body.password, display_name: body.display_name } })
            : await callApi('/v1/auth/password/reset', { method: 'POST', body: { token: body.token, password: body.password } });
      if (!r.ok) return pass(r);
      return firstFactorDone(await r.json());
    }
    case 'mfa': {
      // Second step: the mfa token from the first step waits in an httpOnly cookie, never in the page.
      const mt = req.cookies.get(MFA_COOKIE)?.value;
      if (!mt) return NextResponse.json({ message: 'login expired' }, { status: 401 });
      const r = await callApi('/v1/auth/mfa/verify', { method: 'POST', body: { mfa_token: mt, code: body.code, recovery_code: body.recovery_code } });
      if (!r.ok) return pass(r);
      const res = firstFactorDone(await r.json());
      clearCookie(res, MFA_COOKIE);
      return res;
    }
    case 'invitation':
      return pass(await callApi(`/v1/auth/invitations/${encodeURIComponent(String(body.token ?? ''))}`, { method: 'GET' }));
    case 'accept': {
      const r = await callApi('/v1/auth/invitations/accept', { method: 'POST', body: { token: body.token, password: body.password, display_name: body.display_name } });
      if (!r.ok) return pass(r);
      return firstFactorDone(await r.json());
    }
    case 'select':
    case 'onboard': {
      const ut = req.cookies.get(COOKIE.user)?.value;
      if (!ut) return NextResponse.json({ message: 'login expired' }, { status: 401 });
      const r = action === 'select'
        ? await callApi('/v1/auth/token', { method: 'POST', token: ut, body: { tenant_id: body.tenant_id } })
        : await callApi('/v1/tenants', { method: 'POST', token: ut, body: { name: body.name, country: body.country, packs: body.packs } });
      if (!r.ok) return pass(r);
      const data = await r.json();
      const res = NextResponse.json({ ok: true });
      setSession(res, data);
      return res;
    }
    case 'logout': {
      const rt = req.cookies.get(COOKIE.refresh)?.value;
      if (rt) await callApi('/v1/auth/logout', { method: 'POST', body: { refresh_token: rt } }).catch(() => undefined);
      const res = NextResponse.json({ ok: true });
      for (const c of Object.values(COOKIE)) clearCookie(res, c);
      clearCookie(res, MFA_COOKIE);
      return res;
    }
    default:
      return NextResponse.json({ message: 'not found' }, { status: 404 });
  }
}
