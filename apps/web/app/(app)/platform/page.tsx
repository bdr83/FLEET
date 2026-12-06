'use client';
import { useMe } from '@/components/me';
import { PlatformView } from '@/components/platform';

export default function PlatformPage() {
  const me = useMe();
  if (!me.platform_admin) return <div className="page"><p className="muted">هذه الصفحة لمشرفي المنصة فقط.</p></div>;
  return <PlatformView />;
}
