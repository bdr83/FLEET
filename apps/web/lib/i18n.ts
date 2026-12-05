/**
 * Interface language. Arabic is the source language of every screen; English comes from a dictionary keyed by the Arabic text
 * (lib/i18n/en.json), applied on the page by components/translator.tsx. The choice is kept in the fp_lang cookie so the server
 * renders <html lang dir> right from the first byte. Data typed by users (names, notes) is never translated.
 */
export type Lang = 'ar' | 'en';
export const LANG_COOKIE = 'fp_lang';
export const isLang = (v: unknown): v is Lang => v === 'ar' || v === 'en';

export function currentLang(): Lang {
  if (typeof document === 'undefined') return 'ar';
  const m = document.cookie.match(/(?:^|;\s*)fp_lang=(ar|en)/);
  return m ? (m[1] as Lang) : 'ar';
}

export function setLang(l: Lang) {
  document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  location.reload();
}

const ARABIC = /[؀-ۿ]/;
// A run of Arabic words, with the spaces and punctuation between them (digits and Latin text end a run).
const RUN = /[؀-ۿ][؀-ۿً-ٟ\s،؛؟«»\-–—\/()\[\]]*[؀-ۿ»)\]]|[؀-ۿ]/g;
const PUNCT: Record<string, string> = { '،': ',', '؛': ';', '؟': '?', '«': '“', '»': '”' };
const latinPunct = (s: string) => s.replace(/[،؛؟«»]/g, (c) => PUNCT[c]);
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const TRAIL = /[\s:.،؛؟!…\-–—]+$/;
const LEAD = /^[\s:.،؛؟!…\-–—(«]+/;

/** English for one piece of Arabic text, or null when the dictionary has nothing for it. */
function lookup(dict: Record<string, string>, raw: string): string | null {
  const k = norm(raw);
  if (dict[k] !== undefined) return dict[k];
  const lead = k.match(LEAD)?.[0] ?? '';
  const tail = k.slice(lead.length).match(TRAIL)?.[0] ?? '';
  const core = k.slice(lead.length, k.length - tail.length);
  if (!core) return null;
  if (core !== k && dict[core] !== undefined) return latinPunct(lead) + dict[core] + latinPunct(tail);
  // the dictionary may hold the text with its punctuation ("رمز التحقق:") while the screen shows it without, or the other way round
  const bare = bareOf(dict)[core];
  return bare === undefined ? null : latinPunct(lead) + bare + latinPunct(tail);
}

const bareCache = new WeakMap<Record<string, string>, Record<string, string>>();
function bareOf(dict: Record<string, string>) {
  let b = bareCache.get(dict);
  if (!b) {
    b = {};
    for (const [k, v] of Object.entries(dict)) b[k.replace(LEAD, '').replace(TRAIL, '')] ??= v.replace(/^[\s:.,;?!…\-–—(“]+/, '').replace(/[\s:.,;?!…\-–—]+$/, '');
    bareCache.set(dict, b);
  }
  return b;
}

/** Longest known phrases first, word by word, for a run the dictionary does not know as a whole. Null if any word is unknown. */
function greedy(dict: Record<string, string>, run: string): string | null {
  const words = norm(run).split(' ');
  if (words.length < 2) return null;
  const out: string[] = [];
  for (let i = 0; i < words.length;) {
    let j = words.length;
    let e: string | null = null;
    for (; j > i; j--) { e = lookup(dict, words.slice(i, j).join(' ')); if (e !== null) break; }
    if (e === null) return null;
    out.push(e);
    i = j;
  }
  return out.join(' ');
}

/**
 * Translates a text: the whole text first, then each Arabic run inside it (so "5 يوم" or "MS-2026 · مسودة" work).
 * Keeps the leading and trailing spaces, which React relies on between adjacent text nodes. Returns null when nothing changed.
 */
export function translate(dict: Record<string, string>, text: string, missing?: Set<string>): string | null {
  if (!ARABIC.test(text)) return null;
  const pre = text.match(/^\s*/)![0];
  const post = text.slice(pre.length).match(/\s*$/)![0];
  const whole = lookup(dict, text);
  if (whole !== null) return pre + whole + post;
  let changed = false;
  const out = text.replace(RUN, (m) => {
    const e = lookup(dict, m) ?? greedy(dict, m);
    if (e === null) { missing?.add(norm(m)); return m; }
    changed = true;
    const a = m.match(/^\s*/)![0];
    const b = m.slice(a.length).match(/\s*$/)![0];
    return a + e + b;
  });
  return changed ? latinPunct(out) : null;
}
