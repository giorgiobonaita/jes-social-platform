'use client';
import { useLayoutEffect, useRef } from 'react';
import type { AdBlock, AdLang } from '@/lib/adCopy';
import { adAsset, useAds } from '@/lib/ads';
import { useAdLang } from '@/lib/adLang';

const pct = (v: number) => `${(v / 810) * 100}%`;
const FONT = { title: 'var(--font-display)', serif: "Georgia, 'Times New Roman', serif", italic: 'var(--font-body)' };

function TextBlock({ block, copy, lang }: { block: AdBlock; copy: string[]; lang: AdLang }) {
  const ref = useRef<HTMLDivElement>(null);
  const [x, y, w, h] = block.box;

  // Le lingue più lunghe dell'italiano si rimpiccioliscono finché il testo entra nello spazio.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const fit = () => {
      if (cancelled || !el.clientWidth) return;
      for (let s = 1; s > 0.4; s -= 0.04) {
        el.style.setProperty('--fit', s.toFixed(2));
        if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) break;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => { cancelled = true; ro.disconnect(); };
  }, [copy]);

  return (
    <div ref={ref} dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{
      position: 'absolute', left: pct(x), top: pct(y), width: pct(w), height: pct(h), overflow: 'hidden',
      color: block.color ?? '#fff', textAlign: block.align ?? 'start',
      display: 'flex', flexDirection: 'column', justifyContent: block.middle ? 'safe center' : 'flex-start',
    }}>
      {block.lines.map(line => (
        <div key={line.i} style={{
          flexShrink: 0,
          fontFamily: line.kind ? FONT[line.kind] : 'var(--font-body)',
          fontWeight: line.kind === 'title' || line.kind === 'serif' ? 800 : 500,
          fontStyle: line.kind === 'italic' ? 'italic' : undefined,
          fontSize: `calc(${(line.size / 8.1).toFixed(3)}cqw * var(--fit, 1))`,
          lineHeight: (line.lh / line.size).toFixed(3),
          wordBreak: lang === 'ko' ? 'keep-all' : undefined,
          textWrap: line.kind === 'title' || line.kind === 'serif' ? 'balance' : undefined,
        }}>{copy[line.i]}</div>
      ))}
    </div>
  );
}

// Creatività sponsor nella lingua scelta. imageUrl è l'originale italiano (/adv-<nome>.png).
export default function AdCreative({ imageUrl, alt }: { imageUrl: string; alt: string }) {
  const { adLang } = useAdLang();
  const ads = useAds();
  const name = imageUrl.replace(/^\/adv-|\.png$/g, '');
  const layout = ads.layout[name];
  // Senza testi tradotti resta l'originale italiano.
  const copy = adLang === 'it' || !layout ? undefined : ads.copy[name]?.[adLang];
  return (
    <div className="ad-creative">
      <img src={adAsset(copy ? `/adv-clean/${name}.webp` : imageUrl)} alt={copy ? `${alt}: ${copy[0]}` : alt} loading="lazy" />
      {copy && layout.map((block, i) => <TextBlock key={i} block={block} copy={copy} lang={adLang as AdLang} />)}
    </div>
  );
}
