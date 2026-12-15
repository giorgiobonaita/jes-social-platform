'use client';
import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { AD_COPY, AD_LAYOUT } from '@/lib/adCopy';
import { ALL_SPONSORS, type SponsorAd } from '@/lib/sponsors';

// Sul web si usano i dati compilati nel sito. Nelle app l'elenco e le immagini arrivano da
// jessocial.com, così sponsor nuovi compaiono senza aggiornare l'app; i dati compilati
// nell'app (o l'ultima copia scaricata) servono solo se il sito non risponde.
const SITE = 'https://www.jessocial.com';
const CACHE_KEY = 'jes_ads_cache';

export interface AdsData {
  sponsors: SponsorAd[];
  layout: typeof AD_LAYOUT;
  copy: typeof AD_COPY;
}

const bundled: AdsData = { sponsors: ALL_SPONSORS, layout: AD_LAYOUT, copy: AD_COPY };
let current = bundled;
let started = false;
const subscribers = new Set<() => void>();

function parse(text: string | null): AdsData | null {
  if (!text) return null;
  try {
    const d = JSON.parse(text);
    const valid = Array.isArray(d?.sponsors) && d.sponsors.length > 0 && d.layout && d.copy
      && d.sponsors.every((s: SponsorAd) => typeof s.imageUrl === 'string' && typeof s.url === 'string');
    return valid ? d : null;
  } catch { return null; }
}

async function start() {
  if (started || !Capacitor.isNativePlatform()) return;
  started = true;
  const publish = (data: AdsData) => { current = data; subscribers.forEach(fn => fn()); };
  const cachedText = localStorage.getItem(CACHE_KEY);
  const cached = parse(cachedText);
  if (cached) publish(cached);
  try {
    const res = await fetch(`${SITE}/ads.json`);
    if (!res.ok) return;
    const text = await res.text();
    const fresh = parse(text);
    if (!fresh || text === cachedText) return;
    localStorage.setItem(CACHE_KEY, text);
    publish(fresh);
  } catch { started = false; }
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  start();
  return () => { subscribers.delete(fn); };
}

export const useAds = () => useSyncExternalStore(subscribe, () => current, () => bundled);

// Le immagini delle pubblicità non sono incluse nelle app: lì si caricano dal sito.
export const adAsset = (path: string) => (Capacitor.isNativePlatform() ? `${SITE}${path}` : path);
