'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LANGUAGES, useLang, type Lang } from '@/lib/i18n';
import { setAdLang, useAdLang } from '@/lib/adLang';

// Pulsante sulle pubblicità per cambiarne la lingua (vale per tutte le pubblicità).
export default function AdLangButton() {
  const { t } = useLang();
  const { adLang, picked } = useAdLang();
  const [open, setOpen] = useState(false);
  const act = (fn: () => void) => (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); fn(); };
  const options: { code: Lang | 'auto'; name: string }[] = [{ code: 'auto', name: t('ad_lang_auto') }, ...LANGUAGES];
  return (
    <>
      <button type="button" className="ad-info-badge ad-lang-badge" onClick={act(() => setOpen(true))} aria-label={t('ad_lang_title')}>
        <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 010 20 15.3 15.3 0 010-20z"/></svg>
        <span>{adLang.toUpperCase()}</span>
      </button>
      {open && createPortal(
        <div className="modal-overlay center" style={{ zIndex: 99999 }} onClick={act(() => setOpen(false))}>
          <div className="confirm-card" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="confirm-title">{t('ad_lang_title')}</p>
            <div className="ad-lang-list">
              {options.map(o => (
                <button key={o.code} type="button" className={picked === o.code ? 'active' : undefined} aria-pressed={picked === o.code}
                  onClick={act(() => { setAdLang(o.code); setOpen(false); })}>{o.name}</button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
