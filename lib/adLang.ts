'use client';
import { useSyncExternalStore } from 'react';
import { T, useLang, type Lang } from '@/lib/i18n';

// Lingua delle pubblicità: "auto" segue la lingua dell'app, altrimenti vale la scelta fatta
// dal pulsante sulle pubblicità (una sola scelta per tutte).
const KEY = 'jes_ad_lang';
const subscribers = new Set<() => void>();
let choice: Lang | 'auto' | undefined;

function getChoice(): Lang | 'auto' {
  if (choice === undefined) {
    const saved = localStorage.getItem(KEY);
    choice = saved && saved in T ? (saved as Lang) : 'auto';
  }
  return choice;
}

export function setAdLang(value: Lang | 'auto') {
  choice = value;
  if (value === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, value);
  subscribers.forEach(fn => fn());
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}

export function useAdLang() {
  const { lang } = useLang();
  const picked = useSyncExternalStore(subscribe, getChoice, () => 'auto' as const);
  return { adLang: picked === 'auto' ? lang : picked, picked };
}
