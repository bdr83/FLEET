'use client';
import { useEffect } from 'react';
import { translate } from '@/lib/i18n';

const SKIP = 'script,style,textarea,input,[contenteditable],[translate="no"],.no-tr';
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

/**
 * Shows the screens in English when the interface language is English. Arabic stays the source: this walks the page's text and a
 * few attributes, swaps what the dictionary knows, and keeps doing so as React re-renders. Form values and anything marked
 * translate="no" are left as typed. Text it cannot translate stays Arabic and is listed in window.__i18nMissing for the docs.
 */
export function Translator({ lang }: { lang: string }) {
  useEffect(() => {
    if (lang !== 'en') return;
    let dict: Record<string, string> | null = null;
    const missing = new Set<string>();
    (window as unknown as { __i18nMissing: Set<string> }).__i18nMissing = missing;
    const skip = (n: Node) => (n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest(SKIP);
    const doText = (t: Text) => {
      if (!dict || skip(t)) return;
      const v = t.nodeValue;
      if (!v) return;
      const e = translate(dict, v, missing);
      if (e !== null && e !== v) t.nodeValue = e;
    };
    const doAttrs = (el: Element) => {
      if (!dict) return;
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (v) { const e = translate(dict, v, missing); if (e !== null && e !== v) el.setAttribute(a, e); }
      }
    };
    const walk = (root: Node) => {
      if (root.nodeType === 3) return doText(root as Text);
      if (root.nodeType !== 1 || (root as Element).closest(SKIP)) {
        if (root.nodeType === 1 && (root as Element).matches('input,textarea')) doAttrs(root as Element);
        return;
      }
      doAttrs(root as Element);
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n as Text) : doAttrs(n as Element);
    };
    const obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') doText(m.target as Text);
        else if (m.type === 'attributes') doAttrs(m.target as Element);
        else m.addedNodes.forEach(walk);
      }
    });
    let alive = true;
    const ready = () => document.documentElement.classList.add('tr-ready');
    const fallback = setTimeout(ready, 1500);
    void import('@/lib/i18n/en.json').then((m) => {
      if (!alive) return;
      dict = (m.default ?? m) as Record<string, string>;
      walk(document.body);
      const t = translate(dict, document.title);
      if (t) document.title = t;
      obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      ready();
    }).catch(ready);
    return () => { alive = false; clearTimeout(fallback); obs.disconnect(); };
  }, [lang]);
  return null;
}

/** The language switch: "English" on Arabic screens, "العربية" on English ones. */
export function LangSwitch({ className = 'small' }: { className?: string }) {
  return (
    <button type="button" className={`${className} no-tr`} translate="no"
      onClick={() => { void import('@/lib/i18n').then(({ currentLang, setLang }) => setLang(currentLang() === 'en' ? 'ar' : 'en')); }}>
      <span lang="en">English</span> / <span lang="ar">العربية</span>
    </button>
  );
}
