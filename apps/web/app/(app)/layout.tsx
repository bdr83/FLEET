'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError, session } from '@/lib/api';
import { can, hasPack, Me, MeContext } from '@/components/me';
import { ROLE } from '@/lib/format';
import { LangSwitch } from '@/components/translator';
import { day } from '@/lib/format';

const NAV: { sec?: string; href?: string; label?: string; perm?: string; pack?: string }[] = [
  { sec: 'العمليات' },
  { href: '/', label: 'لوحة التوزيع', perm: 'tasks:read' },
  { href: '/tasks', label: 'المهام', perm: 'tasks:read' },
  { href: '/delivery', label: 'مركز التوصيل', perm: 'tasks:read', pack: 'delivery|courier' },
  { href: '/freight', label: 'الشحن والنقل', perm: 'tasks:read', pack: 'freight' },
  { href: '/concrete', label: 'جدول الصب', perm: 'tasks:read', pack: 'concrete' },
  { href: '/staffing', label: 'لوحة الإسناد', perm: 'tasks:read', pack: 'staffing' },
  { href: '/internal', label: 'أسطول الشركة', perm: 'tasks:read', pack: 'internal' },
  { href: '/distribution', label: 'التوزيع اليومي', perm: 'tasks:read', pack: 'distribution|coldchain' },
  { href: '/coldchain', label: 'سلسلة التبريد', perm: 'tasks:read', pack: 'coldchain' },
  { href: '/courier', label: 'البريد السريع', perm: 'tasks:read', pack: 'courier' },
  { href: '/warehouse', label: 'المستودعات', perm: 'tasks:read', pack: 'warehouse' },
  { href: '/ecommerce', label: 'طلبات المتاجر', perm: 'tasks:read', pack: 'ecommerce' },
  { href: '/school', label: 'النقل المدرسي', perm: 'tasks:read', pack: 'school' },
  { href: '/taxi', label: 'التاكسي والليموزين', perm: 'tasks:read', pack: 'taxi' },
  { href: '/tour', label: 'الحافلات السياحية', perm: 'tasks:read', pack: 'tour' },
  { href: '/oilgas', label: 'النفط والغاز', perm: 'tasks:read', pack: 'oilgas' },
  { href: '/shuttle', label: 'نقل الموظفين', perm: 'tasks:read', pack: 'shuttle' },
  { href: '/equipment', label: 'تأجير المعدات', perm: 'tasks:read', pack: 'equipment|cranes' },
  { href: '/cranes', label: 'الرافعات', perm: 'tasks:read', pack: 'cranes' },
  { href: '/waste', label: 'جمع النفايات', perm: 'tasks:read', pack: 'waste' },
  { href: '/utilities', label: 'أعمال المرافق', perm: 'tasks:read', pack: 'utilities' },
  { href: '/security', label: 'الحراسة والدوريات', perm: 'tasks:read', pack: 'security' },
  { href: '/pest', label: 'مكافحة الحشرات', perm: 'tasks:read', pack: 'pest' },
  { href: '/landscape', label: 'الحدائق', perm: 'tasks:read', pack: 'landscape' },
  { href: '/rental', label: 'تأجير السيارات', perm: 'tasks:read', pack: 'rental' },
  { href: '/service', label: 'الصيانة الفنية', perm: 'tasks:read', pack: 'service' },
  { href: '/moving', label: 'نقل الأثاث', perm: 'tasks:read', pack: 'moving' },
  { href: '/containers', label: 'الحاويات', perm: 'tasks:read', pack: 'containers' },
  { href: '/tankers', label: 'الصهاريج', perm: 'tasks:read', pack: 'tankers' },
  { href: '/requests', label: 'طلبات المركبات', perm: 'vehicle_requests:own', pack: 'internal' },
  { href: '/map', label: 'الخريطة الحية', perm: 'fleet:read' },
  { sec: 'الأسطول' },
  { href: '/assets', label: 'المركبات', perm: 'fleet:read' },
  { href: '/devices', label: 'أجهزة التتبع', perm: 'fleet:read' },
  { href: '/alerts', label: 'تنبيهات المركبات', perm: 'fleet:read' },
  { href: '/workers', label: 'السائقون', perm: 'fleet:read' },
  { href: '/documents', label: 'الوثائق', perm: 'fleet:read' },
  { href: '/maintenance', label: 'الصيانة', perm: 'fleet:read' },
  { href: '/expenses', label: 'المصروفات', perm: 'fleet:read' },
  { sec: 'العملاء والمالية' },
  { href: '/customers', label: 'العملاء', perm: 'customers:read' },
  { href: '/contracts', label: 'العقود', perm: 'customers:read' },
  { href: '/invoices', label: 'الفواتير', perm: 'billing:read' },
  { href: '/receivables', label: 'الذمم والتحصيل', perm: 'billing:read' },
  { sec: 'التحليل والإعداد' },
  { href: '/reports', label: 'التقارير', perm: 'reports:read' },
  { href: '/settings', label: 'الإعدادات', perm: 'org:read' },
];

const PORTAL_ME: Me = {
  user_id: '', phone: null, display_name: null, tenant_id: '', tenant_name: null, tenant_status: null, role: 'customer',
  permissions: ['portal:own'], scope: { legal_entity_ids: [], branch_ids: [] }, legal_entities: [],
};

const pendingChange = (e: unknown) => e instanceof ApiError && e.status === 403
  && (e.body as { message?: string } | undefined)?.message === 'password_change_required';

/** For accounts outside the staff screens (customer portal, employee requests) whose first password was set by an admin. */
function ForcedPasswordChange() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api('/auth/password/change', { method: 'POST', body: { current_password: cur, new_password: next } }); window.location.assign('/'); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'تعذّر تنفيذ الطلب'); setBusy(false); }
  };
  return (
    <div className="login"><form className="card form" onSubmit={submit}>
      <h1>غيّر كلمة المرور</h1>
      <p className="muted" style={{ margin: 0 }}>كلمة المرور الحالية عيّنها مدير الشركة. اختر كلمة مرور خاصة بك للمتابعة.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      <label className="field">كلمة المرور الحالية<input type="password" dir="ltr" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></label>
      <label className="field">كلمة المرور الجديدة <span className="muted">(8 أحرف على الأقل)</span><input type="password" dir="ltr" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required /></label>
      <button className="primary" disabled={busy}>حفظ</button>
    </form></div>
  );
}

/** Trial ending within a week, or a subscription in its grace period: tell everyone before sign-in stops. */
function SubscriptionBanner({ me }: { me: Me }) {
  const s = me.subscription;
  if (!s || me.role === 'customer') return null;
  const link = can(me, 'org:read') ? <> <Link href="/settings?tab=subscription">تفاصيل الاشتراك</Link></> : null;
  if (me.tenant_status === 'past_due') {
    return <div className="alert banner" role="alert" data-testid="sub-banner">اشتراك الشركة متأخر: فترة السماح تنتهي في <b className="num">{day(s.grace_ends_at)}</b>، وبعدها يتوقف الدخول. البيانات تبقى محفوظة.{link}</div>;
  }
  if (me.tenant_status === 'trial' && s.trial_ends_at && Date.parse(s.trial_ends_at) - Date.now() < 7 * 86_400_000) {
    return <div className="alert banner warn" data-testid="sub-banner">الفترة التجريبية تنتهي في <b className="num">{day(s.trial_ends_at)}</b>.{link}</div>;
  }
  return null;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [mustChange, setMustChange] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    api<Me>('/me').then(setMe).catch(async (e) => {
      // /me is for staff. A customer-portal account has only the portal; a driver uses the mobile app.
      if (e instanceof ApiError && e.status === 403) {
        let pending = false;
        const p = await api<{ name: string }>('/portal/me').catch((x) => { pending ||= pendingChange(x); return null; });
        if (p) return setMe({ ...PORTAL_ME, display_name: p.name });
        // an employee of a company using its own fleet: only vehicle requests
        const e = await api<{ user: { id: string; display_name: string | null; phone: string | null; role: string; permissions: string[] } }>('/internal/my').catch((x) => { pending ||= pendingChange(x); return null; });
        if (pending) return setMustChange(true);
        if (e) return setMe({ ...PORTAL_ME, user_id: e.user.id, display_name: e.user.display_name, phone: e.user.phone, role: e.user.role, permissions: e.user.permissions });
        return setFailed('هذا الحساب مخصص لتطبيق السائق على الجوال.');
      }
      setFailed(e.message);
    });
  }, []);
  useEffect(() => setOpen(false), [path]);
  // Customer-portal users only have the portal
  const portalOnly = me?.role === 'customer';
  const requestsOnly = !!me && !portalOnly && !can(me, 'tasks:read') && can(me, 'vehicle_requests:own');
  const home = me?.must_change_password ? '/settings' : portalOnly ? '/portal' : requestsOnly ? '/requests' : null;
  useEffect(() => { if (home && !path.startsWith(home)) router.replace(home); }, [home, path, router]);

  if (mustChange) return <ForcedPasswordChange />;
  if (failed) return <div className="login"><div className="card"><p>{failed}</p><Link href="/login">تسجيل الدخول</Link></div></div>;
  if (!me || (home && !path.startsWith(home))) return <div className="login muted">جارٍ التحميل…</div>;

  // links the user may open, and only the section headings that still have links under them
  const nav = [...NAV, ...(me.platform_admin ? [{ sec: 'المنصة' }, { href: '/platform', label: 'لوحة المنصة' }] : [])].filter((n) => n.sec || ((!n.perm || can(me, n.perm)) && (!n.pack || hasPack(me, n.pack)))).filter((n, i, all) => !n.sec || (all[i + 1] && !all[i + 1].sec));
  const isOn = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  return (
    <MeContext.Provider value={me}>
      <div className="shell">
        <aside className={`side ${open ? 'open' : ''}`} aria-label="القائمة">
          <div className="brand"><span className="brand-mark" aria-hidden="true" /><div><div className="brand-name">Q8HUB</div><div className="brand-sub">إدارة الأساطيل</div></div></div>
          <nav className="nav">
            {portalOnly ? <Link href="/portal" className="on">طلباتي</Link> : nav.map((n, i) => n.sec
              ? <div className="sec" key={i}>{n.sec}</div>
              : <Link key={n.href} href={n.href!} className={isOn(n.href!) ? 'on' : ''}>{n.label}</Link>)}
          </nav>
        </aside>
        <div className="main">
          <header className="top">
            <div className="row">
              <button className="menu-btn small" onClick={() => setOpen(!open)} aria-label="القائمة">☰</button>
              <strong>{me.tenant_name}</strong>
              {me.tenant_status === 'trial' && <span className="badge t-warning">تجريبي</span>}
            </div>
            <div className="row">
              <span className="muted">{me.display_name ?? <span className="num">{me.email ?? me.phone}</span>} · {ROLE[me.role] ?? me.role}</span>
              <LangSwitch />
              <button className="small" onClick={async () => { await session('logout'); location.href = '/login'; }}>خروج</button>
            </div>
          </header>
          <SubscriptionBanner me={me} />
          <main>{children}</main>
        </div>
      </div>
    </MeContext.Provider>
  );
}
