import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Volume2, Loader2, ShieldCheck } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, BillRecord, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

const DISPLAY_FIELDS: Array<{ key: string; label: string; isNum?: boolean }> = [
  { key: 'billing_month', label: 'Billing Month' },
  { key: 'previous_reading', label: 'Previous Reading', isNum: true },
  { key: 'current_reading', label: 'Current Reading', isNum: true },
  { key: 'units_billed', label: 'Units Billed', isNum: true },
  { key: 'reading_status', label: 'Reading Status' },
  { key: 'energy_charge', label: 'Energy Charge (PKR)', isNum: true },
  { key: 'gst', label: 'GST Tax (PKR)', isNum: true },
  { key: 'total_payable', label: 'Total Payable (PKR)', isNum: true },
];

export const ConfirmPage: React.FC = () => {
  const { billId } = useParams<{ billId: string }>();
  const navigate = useNavigate();
  const { lang, t, showToast } = useAppPrefs();

  const [bill, setBill] = useState<BillRecord | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [auditing, setAuditing] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!billId) return;
    apiJson(`/api/bills/${billId}`)
      .then((d) => {
        setBill(d.bill);
        const init: Record<string, string> = {};
        for (const f of DISPLAY_FIELDS) {
          init[f.key] = String(d.bill.extraction?.[f.key]?.value ?? '');
        }
        setValues(init);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [billId]);

  const lowConfFields = bill
    ? DISPLAY_FIELDS.filter((f) => {
        const ef = bill.extraction?.[f.key];
        return ef && !ef.confirmed && ef.confidence < 0.8;
      })
    : [];

  const readFieldsAloud = () => {
    const text = `Previous reading ${values.previous_reading}, current reading ${values.current_reading}, units billed ${values.units_billed}, total payable PKR ${values.total_payable}.`;
    speakBrowserFallback(text, lang);
  };

  const handleConfirmAndAudit = async () => {
    if (!billId) return;
    setAuditing(true);
    setProgressStep(1);
    try {
      await apiJson(`/api/bills/${billId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: values }),
      });
      setProgressStep(2);
      await new Promise((r) => setTimeout(r, 300));
      setProgressStep(3);
      await apiJson(`/api/bills/${billId}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rulepack_id: 'sample_disco_v1' }),
      });
      setProgressStep(4);
      showToast('Audit completed by deterministic engine');
      navigate(`/verdict/${billId}`);
    } catch (e: any) {
      setError(e.message || 'Audit failed');
      setAuditing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded bg-border/60" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-md bg-surface border border-border" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !bill) {
    return (
      <div className="rounded-lg border border-critical bg-critical/10 p-6 text-critical space-y-3">
        <p className="font-bold">{error || 'Bill not found'}</p>
        <button type="button" onClick={() => navigate('/capture')} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-on">
          Back to Capture
        </button>
      </div>
    );
  }

  const steps = [
    'Confirming extracted fields',
    'Checking arithmetic & units (C1–C2)',
    'Matching last month & tariff slabs (C3–C9)',
    'Preparing verdict & Urdu audio',
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('confirmTitle')}</h1>
          <p className="text-muted">{t('confirmSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={readFieldsAloud}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-primary"
        >
          <Volume2 className="h-4 w-4 text-primary" />
          <span>{t('readAloud')}</span>
        </button>
      </header>

      {lowConfFields.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border-2 border-evidence bg-evidence/20 p-4 text-ink"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-major mt-0.5" />
          <div className="text-sm font-medium">
            <strong>{lowConfFields.length} field(s) need confirmation:</strong> {t('lowConfBanner')}
          </div>
        </div>
      )}

      {auditing ? (
        <div className="rounded-lg border border-border bg-surface p-6 shadow-card space-y-4" aria-live="polite">
          <h2 className="font-display text-xl font-bold text-ink">{t('progressTitle')}</h2>
          <ol className="space-y-3">
            {steps.map((label, idx) => {
              const stepNum = idx + 1;
              const done = progressStep > stepNum;
              const active = progressStep === stepNum;
              return (
                <li key={label} className="flex items-center gap-3 text-base">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-ok shrink-0" />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />
                  ) : (
                    <span className="h-5 w-5 rounded-full border-2 border-border shrink-0" />
                  )}
                  <span className={done || active ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {DISPLAY_FIELDS.map(({ key, label, isNum }) => {
            const ef = bill.extraction?.[key];
            const conf = ef?.confidence ?? 0.95;
            const isLow = conf < 0.8 && !ef?.confirmed;
            return (
              <div
                key={key}
                className={`rounded-md border p-4 shadow-card transition-colors ${
                  isLow ? 'border-2 border-evidence bg-evidence/10' : 'border-border bg-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor={`field-${key}`} className="text-xs font-bold uppercase tracking-wider text-muted">
                    {label}
                  </label>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold num ${
                      isLow ? 'bg-major/20 text-major' : 'bg-ok/15 text-ok'
                    }`}
                  >
                    {Math.round(conf * 100)}%
                  </span>
                </div>
                <input
                  id={`field-${key}`}
                  type="text"
                  value={values[key] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={`w-full min-h-[44px] rounded-sm border border-border bg-bg px-3 py-2 text-lg font-bold text-ink focus:border-primary ${
                    isNum ? 'num' : ''
                  }`}
                />
              </div>
            );
          })}
        </div>
      )}

      {!auditing && (
        <button
          type="button"
          onClick={handleConfirmAndAudit}
          className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-lg font-bold text-primary-on shadow-card hover:bg-primary-strong transition-colors"
        >
          <ShieldCheck className="h-5 w-5" />
          <span>{t('confirmBtn')}</span>
        </button>
      )}

      <DisclaimerBar />
    </div>
  );
};
