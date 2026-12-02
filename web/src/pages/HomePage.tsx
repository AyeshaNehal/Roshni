import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  Gauge,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  FileWarning,
  CheckCircle2,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { MicButton } from '@/components/MicButton';
import { DisclaimerBar } from '@/components/Layout';
import { apiJson, formatPKR } from '@/lib/api';

export const HomePage: React.FC = () => {
  const { lang, t } = useAppPrefs();
  const navigate = useNavigate();
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiJson('/api/cases?household_id=demo-house-1')
      .then((d) => setCases(d.cases || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary-tint px-3.5 py-1 text-xs font-bold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          <span>DevFest Pakistan 2026 · Agents of Change</span>
        </div>
        <h1 className={`font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ink ${lang === 'ur' ? 'urdu-display text-4xl' : ''}`}>
          {t('tagline')}
        </h1>
        <p className="max-w-2xl text-[18px] text-muted">{t('homeSubtitle')}</p>
      </header>

      {/* Primary Voice-First Mic + Capture Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <MicButton billId="bill-demo-nov-red" />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3.5">
          <button
            type="button"
            onClick={() => navigate('/capture')}
            className="flex min-h-[72px] w-full items-center justify-between gap-4 rounded-lg bg-primary px-5 py-4 text-start text-primary-on shadow-card transition-transform duration-100 hover:bg-primary-strong active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-md bg-white/15">
                <Camera className="h-6 w-6" />
              </div>
              <div>
                <div className="font-display text-lg font-bold">{t('photographBill')}</div>
                <div className="text-xs opacity-85">{t('captureHint')}</div>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/meter/bill-demo-nov-red')}
            className="flex min-h-[68px] w-full items-center justify-between gap-4 rounded-lg border border-border bg-surface px-5 py-4 text-start text-ink shadow-card transition-colors hover:border-primary"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary-tint text-primary">
                <Gauge className="h-6 w-6" />
              </div>
              <div>
                <div className="font-display text-lg font-bold">{t('photographMeter')}</div>
                <div className="text-xs text-muted">{t('meterHint')}</div>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-muted rtl:rotate-180" />
          </button>

          {/* Instant Seeded Demo Bills */}
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">
              Seeded Demo Household · Khalida Begum (Fictional)
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/verdict/bill-demo-nov-red"
                className="flex min-h-[56px] items-center justify-between gap-2.5 rounded-md border border-critical/40 bg-critical/5 p-3 hover:border-critical transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <FileWarning className="h-5 w-5 shrink-0 text-critical" />
                  <div>
                    <div className="text-sm font-bold text-ink">Nov 2026 · Red Bill</div>
                    <div className="text-xs font-semibold text-critical">Ghalat · 56u continuity gap</div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-critical shrink-0 rtl:rotate-180" />
              </Link>
              <Link
                to="/verdict/bill-demo-oct-clean"
                className="flex min-h-[56px] items-center justify-between gap-2.5 rounded-md border border-ok/40 bg-ok/5 p-3 hover:border-ok transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" />
                  <div>
                    <div className="text-sm font-bold text-ink">Oct 2026 · Clean Bill</div>
                    <div className="text-xs font-semibold text-ok">Sahi · All checks pass</div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-ok shrink-0 rtl:rotate-180" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Cases Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-ink">{t('recentCases')}</h2>
          <Link to="/cases" className="text-sm font-semibold text-primary hover:underline">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="h-24 animate-pulse rounded-lg bg-surface border border-border" />
        ) : cases.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-center text-muted">
            No open cases yet. Photograph a bill to start your first check.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cases.slice(0, 2).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4 shadow-card"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-ink">{c.billing_month || 'Nov 2026'}</span>
                    <span className="rounded-full bg-critical/15 px-2.5 py-0.5 text-xs font-bold text-critical">
                      {c.verdict}
                    </span>
                  </div>
                  <div className="text-sm text-muted">
                    Possible overcharge: <strong className="text-ink num">{formatPKR(c.overcharge_pkr)}</strong>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {c.ledger_ok ? (
                      <span className="inline-flex items-center gap-1 text-ok">
                        <ShieldCheck className="h-3.5 w-3.5" /> Hash verified ({c.ledger_count} entries)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-critical">
                        <ShieldAlert className="h-3.5 w-3.5" /> Chain broken at #{c.broken_at}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Link
                    to={`/complaint/${c.id}`}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-md bg-primary px-3.5 text-xs font-bold text-primary-on hover:bg-primary-strong"
                  >
                    Complaint
                  </Link>
                  <Link
                    to={`/verify/${c.id}`}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-md border border-border px-3 text-xs font-semibold text-ink hover:border-primary"
                  >
                    Verify
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <DisclaimerBar />
    </div>
  );
};
