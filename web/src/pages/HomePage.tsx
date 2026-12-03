import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Gauge, ArrowRight, ShieldCheck, ShieldAlert } from 'lucide-react';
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
    <div className="space-y-10">
      {/* Serene Editorial Hero */}
      <header className="mx-auto max-w-2xl text-center space-y-3 pt-2">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
          Voice-first electricity bill auditor · Pakistan
        </p>
        <h1
          className={`font-serif text-4xl sm:text-[46px] font-semibold leading-[1.12] text-ink ${
            lang === 'ur' ? 'urdu-display text-4xl sm:text-5xl' : ''
          }`}
        >
          {t('tagline')}
        </h1>
        <p className="mx-auto max-w-xl text-[16px] sm:text-[17px] leading-relaxed text-muted">
          {t('homeSubtitle')}
        </p>
      </header>

      {/* Primary Workspace: Voice Studio + Two Clean Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7" data-tour="voice-orb">
          <MicButton billId="bill-demo-nov-red" />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3.5">
          {/* Primary Action: Photograph Bill */}
          <button
            type="button"
            data-tour="capture-btn"
            onClick={() => navigate('/capture')}
            className="group flex min-h-[76px] w-full items-center justify-between gap-4 rounded-lg bg-primary px-5 py-4 text-start text-primary-on shadow-card transition-all duration-150 hover:bg-primary-strong active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/12">
                <Camera className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <div>
                <div className="text-[16px] font-semibold">{t('photographBill')}</div>
                <div className="text-[13px] opacity-80">{t('captureHint')}</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
          </button>

          {/* Secondary Action: Meter Check */}
          <button
            type="button"
            data-tour="meter-btn"
            onClick={() => navigate('/meter/bill-demo-nov-red')}
            className="group flex min-h-[76px] w-full items-center justify-between gap-4 rounded-lg border border-border bg-surface px-5 py-4 text-start text-ink shadow-subtle transition-all duration-150 hover:border-primary/35 hover:shadow-card"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-bg border border-border text-primary">
                <Gauge className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <div>
                <div className="text-[16px] font-semibold">{t('photographMeter')}</div>
                <div className="text-[13px] text-muted">{t('meterHint')}</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary rtl:rotate-180" />
          </button>

          {/* Quiet Seeded Household Strip */}
          <div data-tour="demo-bills" className="rounded-lg border border-border bg-surface p-5 shadow-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                Demo Household · Khalida
              </span>
              <span className="font-mono text-[11px] text-muted">Fictional</span>
            </div>

            <div className="divide-y divide-border">
              <Link
                to="/verdict/bill-demo-nov-red"
                className="group flex items-center justify-between py-3 first:pt-1 last:pb-0 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-critical shrink-0" />
                  <div>
                    <div className="text-[14.5px] font-semibold text-ink group-hover:text-primary transition-colors">
                      November 2026
                    </div>
                    <div className="text-[12.5px] text-muted">Ghalat · 56u continuity gap</div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted group-hover:text-primary rtl:rotate-180" />
              </Link>

              <Link
                to="/verdict/bill-demo-oct-clean"
                className="group flex items-center justify-between py-3 first:pt-1 last:pb-0 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-ok shrink-0" />
                  <div>
                    <div className="text-[14.5px] font-semibold text-ink group-hover:text-primary transition-colors">
                      October 2026
                    </div>
                    <div className="text-[12.5px] text-muted">Sahi · All checks passed</div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted group-hover:text-primary rtl:rotate-180" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Cases — Clean Hairline Table Style */}
      <section className="space-y-3.5 pt-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink">{t('recentCases')}</h2>
          <Link to="/cases" className="text-[13.5px] font-medium text-primary hover:underline">
            View all
          </Link>
        </div>

        {loading ? (
          <div className="h-20 animate-pulse rounded-lg bg-surface border border-border" />
        ) : cases.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-surface/60 p-8 text-center text-sm text-muted">
            No open cases yet. Photograph a bill to start your first audit.
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface shadow-subtle divide-y divide-border overflow-hidden">
            {cases.slice(0, 3).map((c) => (
              <div
                key={c.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[15px] font-semibold text-ink">
                      {c.billing_month || 'Nov 2026'}
                    </span>
                    <span className="text-xs font-medium text-critical">{c.verdict}</span>
                    <span className="text-border">·</span>
                    <span className="font-mono text-[13px] font-medium text-ink num">
                      {formatPKR(c.overcharge_pkr)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[12.5px] text-muted">
                    {c.ledger_ok ? (
                      <span className="inline-flex items-center gap-1 text-ok font-medium">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified ({c.ledger_count} entries)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-critical font-medium">
                        <ShieldAlert className="h-3.5 w-3.5" /> Tampered at #{c.broken_at}
                      </span>
                    )}
                    <span className="text-border">·</span>
                    <span className="font-mono text-[11.5px] num">{c.id}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/verify/${c.id}`}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-ink hover:border-primary/40 transition-colors"
                  >
                    Verify
                  </Link>
                  <Link
                    to={`/complaint/${c.id}`}
                    className="inline-flex min-h-[38px] items-center rounded-full bg-primary px-4 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
                  >
                    Complaint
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
