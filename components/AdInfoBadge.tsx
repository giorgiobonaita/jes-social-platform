'use client';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '@/lib/i18n';

const PRIVACY_ADS_URL = 'https://jessocial.com/legal/privacy#advertising';

// Info sulla pubblicità: con `ai` mostra anche l'etichetta "AI" e la relativa spiegazione.
// Toccandola non si attiva il link dello sponsor sottostante.
export default function AdInfoBadge({ ai = false, compact = false }: { ai?: boolean; compact?: boolean }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const toggle = (value: boolean) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(value);
  };
  return (
    <>
      <button type="button" className={compact ? 'ad-info-badge compact' : 'ad-info-badge'} onClick={toggle(true)} aria-label={t(ai ? 'ai_info_title' : 'ad_info_title')}>
        {ai && <span>AI</span>}
        <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="11" x2="12" y2="16.5"/><line x1="12" y1="7.5" x2="12" y2="7.6"/></svg>
      </button>
      {open && createPortal(
        <div className="modal-overlay center" style={{ zIndex: 99999 }} onClick={toggle(false)}>
          <div className="confirm-card" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            {ai && <>
              <p className="confirm-title">{t('ai_info_title')}</p>
              <p className="confirm-msg">{t('ai_info_text')}</p>
            </>}
            <p className="confirm-title" style={ai ? { marginTop: 8 } : undefined}>{t('ad_info_title')}</p>
            <p className="confirm-msg">{t('ad_info_text')}</p>
            <a href={PRIVACY_ADS_URL} target="_blank" rel="noopener noreferrer" className="ad-info-link"
              onClick={e => { e.preventDefault(); e.stopPropagation(); window.open(PRIVACY_ADS_URL, '_system'); }}>
              {t('ad_info_privacy')}
            </a>
            <button type="button" className="confirm-btn-ok" onClick={toggle(false)}>{t('ai_info_ok')}</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
