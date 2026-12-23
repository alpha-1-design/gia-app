import React, { useState } from 'react';
import { useGiaStore } from '../store/useGiaStore';
import { LEGAL_VERSION, needsLegalAcceptance } from '../utils/legal';
import { Check } from 'lucide-react';
import { LegalDocs } from './LegalDocs';

/**
 * Full-screen first-run gate. GIA does nothing until the privacy policy and
 * terms have been read and accepted; it returns when they change (LEGAL_VERSION).
 */
const LegalGate: React.FC = () => {
  const accepted = useGiaStore(s => s.legalAcceptedVersion);
  const [agreed, setAgreed] = useState(false);
  const [declined, setDeclined] = useState(false);

  if (!needsLegalAcceptance(accepted)) return null;

  const decline = async () => {
    setDeclined(true);
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { App } = await import('@capacitor/app');
        await App.exitApp();
      }
    } catch { /* the message below is enough on the web */ }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-title"
      className="fixed inset-0 z-[240] flex flex-col p-4 animate-fade-in"
      style={{ background: 'var(--gia-bg)', paddingTop: 'max(16px, env(safe-area-inset-top))', paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
    >
      <h1 id="legal-title" className="text-lg font-semibold mb-1" style={{ color: 'var(--gia-text)' }}>Before you start</h1>
      <p className="text-xs mb-3" style={{ color: 'var(--gia-muted)' }}>
        Please read how GIA handles your data and what you agree to when you use it.
      </p>

      <LegalDocs className="flex-1" />

      {declined ? (
        <p role="alert" className="text-xs mt-3 text-center" style={{ color: 'var(--gia-muted)' }}>
          GIA can&rsquo;t run without accepting. You can close the app, or go back and accept.
          <button className="ml-2 underline" style={{ color: 'var(--gia-accent)' }} onClick={() => setDeclined(false)}>Go back</button>
        </p>
      ) : (
        <div className="mt-3 shrink-0 pb-2">
          <label className="flex items-start gap-2 text-xs cursor-pointer mb-3" style={{ color: 'var(--gia-text)' }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors"
              style={{
                background: agreed ? 'var(--gia-accent)' : 'var(--gia-surface-3)',
                borderColor: agreed ? 'var(--gia-accent)' : 'rgba(255,255,255,0.65)',
              }}
            >
              {agreed && <Check size={12} style={{ color: '#000' }} strokeWidth={3} />}
            </span>
            I have read the Privacy Policy and Terms of Service and I agree to them.
          </label>
          <div className="flex gap-2">
            <button
              onClick={decline}
              className="flex-1 py-3 rounded-xl text-sm"
              style={{ background: 'var(--gia-surface-3)', color: 'var(--gia-text)', border: '1px solid var(--gia-border-2)' }}
            >
              Decline
            </button>
            <button
              disabled={!agreed}
              onClick={() => useGiaStore.getState().acceptLegal(LEGAL_VERSION)}
              className="flex-[2] py-3 rounded-xl text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: '#a855f7', color: '#0b0b0d' }}
            >
              Agree and continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LegalGate;
