import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Translator } from '@/components/translator';
import { LANG_COOKIE } from '@/lib/i18n';
import './globals.css';

export const metadata: Metadata = { title: 'منصة إدارة الأساطيل', description: 'لوحة التحكم' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get(LANG_COOKIE)?.value === 'en' ? 'en' : 'ar';
  return (
    <html lang={lang} dir={lang === 'en' ? 'ltr' : 'rtl'}>
      <body>
        {children}
        <Translator lang={lang} />
      </body>
    </html>
  );
}
