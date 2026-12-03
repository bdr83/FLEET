'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError, session } from '@/lib/api';
import { ROLE } from '@/lib/format';
import { ErrorBox, useAction } from '@/components/ui';

interface Info { tenant_name: string; email: string; role: string; expires_at: string; account_exists: boolean }

/** Opened from an invitation link: a new person sets their own password; an existing account confirms its password. */
function Invite() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [info, setInfo] = useState<Info | null>(null);
  const [gone, setGone] = useState(false);
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (!token) { setGone(true); return; }
    session('invitation', { token }).then(setInfo).catch(() => setGone(true));
  }, [token]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    return run(async () => {
      try {
        const r = await session('accept', { token, password, display_name: name });
        if (r.mfa_required) { router.replace('/login?step=mfa'); return; }
        const tenantId = token.split('.')[0];
        await session('select', { tenant_id: tenantId });
        router.replace('/'); router.refresh();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) throw new ApiError(401, 'كلمة المرور غير صحيحة لهذا الحساب');
        if (err instanceof ApiError && err.status === 404) { setGone(true); return; }
        throw err;
      }
    });
  };

  return (
    <div className="login">
      <div className="card stack">
        <h1>دعوة للانضمام</h1>
        <ErrorBox error={error} />
        {gone && <div className="alert" role="alert">الرابط غير صالح أو مستخدم أو منتهي. اطلب دعوة جديدة من مدير الشركة.</div>}
        {!gone && !info && <p className="muted">جارٍ التحقق من الرابط…</p>}
        {!gone && info && (
          <form className="form" onSubmit={submit}>
            <p style={{ margin: 0 }}>دُعيت إلى <b>{info.tenant_name}</b> بدور <b>{ROLE[info.role] ?? info.role}</b>.</p>
            <p className="muted" style={{ margin: 0 }}>الحساب: <span dir="ltr">{info.email}</span></p>
            {!info.account_exists && (
              <label className="field">الاسم<input name="display_name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" /></label>
            )}
            <label className="field">{info.account_exists ? 'كلمة مرور حسابك الحالية' : <>اختر كلمة مرور <span className="muted">(8 أحرف على الأقل)</span></>}
              <input name="password" type="password" dir="ltr" minLength={info.account_exists ? undefined : 8}
                autoComplete={info.account_exists ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
            </label>
            <button className="primary" disabled={busy}>قبول الدعوة والدخول</button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function InvitePage() { return <Suspense><Invite /></Suspense>; }
