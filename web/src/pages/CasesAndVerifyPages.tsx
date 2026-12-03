import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  FileText,
  Clock,
  AlertTriangle,
  RotateCcw,
  Link2,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, formatPKR } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const CasesPage: React.FC = () => {
  const { t } = useAppPrefs();
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiJson('/api/cases?household_id=demo-house-1')
      .then((d) => setCases(d.cases || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
            Tamper-Evident Evidence Locker
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">{t('casesTitle')}</h1>
        </div>
        <Link
          to="/capture"
          className="inline-flex min-h-[42px] items-center rounded-full bg-primary px-5 text-[13.5px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
        >
          + Check New Bill
        </Link>
      </header>

      {loading ? (
        <div className="h-36 animate-pulse rounded-lg bg-surface border border-border" />
      ) : cases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface/60 p-10 text-center text-sm text-muted">
          No cases yet. Upload a bill to start your first audit.
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-surface shadow-subtle divide-y divide-border overflow-hidden">
          {cases.map((c) => (
            <div key={c.id} className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-serif text-xl font-semibold text-ink">
                    {c.billing_month || 'Disputed Bill'}
                  </span>
                  <span className="text-xs font-semibold text-critical">{c.verdict}</span>
                  <span className="text-border">·</span>
                  <span className="text-xs text-muted capitalize">
                    {c.status} (Level {c.escalation_level})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted">
                  <span className="font-mono num text-ink">{c.id}</span>
                  <span>·</span>
                  <span>
                    Overcharge <strong className="font-mono text-critical num">{formatPKR(c.overcharge_pkr)}</strong>
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Due <span className="font-mono num text-ink">{c.followup_due || 'Pending'}</span>
                  </span>
                </div>
                <div className="text-[12.5px] pt-0.5">
                  {c.ledger_ok ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-ok">
                      <ShieldCheck className="h-4 w-4" /> SHA-256 Chain Verified ({c.ledger_count} entries)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-critical">
                      <ShieldAlert className="h-4 w-4" /> Tamper detected at entry #{c.broken_at}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/verdict/${c.bill_id}`}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-ink hover:border-primary/40 transition-colors"
                >
                  Verdict
                </Link>
                <Link
                  to={`/verify/${c.id}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-ok/40 bg-ok/5 px-4 text-[13px] font-medium text-ok hover:bg-ok/10 transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Verify
                </Link>
                <Link
                  to={`/complaint/${c.id}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" /> Complaint
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <DisclaimerBar />
    </div>
  );
};

export const VerifyPage: React.FC = () => {
  const { caseId = 'case-demo-nov-01' } = useParams<{ caseId: string }>();
  const { t, showToast } = useAppPrefs();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const resp = await apiJson(`/api/cases/${caseId}/verify`);
      setData(resp);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [caseId]);

  const handleTamper = async () => {
    setWorking(true);
    try {
      const resp = await apiJson(`/api/cases/${caseId}/tamper-demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seq: 2 }),
      });
      setData((prev: any) => ({ ...prev, verify: resp.verify }));
      showToast('Simulated tampering on entry #2 — SHA-256 chain broken');
    } finally {
      setWorking(false);
    }
  };

  const handleReset = async () => {
    setWorking(true);
    try {
      await apiJson('/api/demo/reset', { method: 'POST' });
      await load();
      showToast('Demo household restored with clean hash chain');
    } finally {
      setWorking(false);
    }
  };

  if (loading || !data) {
    return <div className="h-80 animate-pulse rounded-lg bg-surface border border-border" />;
  }

  const ver = data.verify;
  const ok = Boolean(ver.ok);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
          Public Redacted Verification · SHA-256 Hash Chain
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">{t('verifyTitle')}</h1>
      </header>

      {/* Delicate Shield Banner */}
      <section
        data-tour="verify-shield"
        className={`rounded-lg border p-6 shadow-card transition-colors duration-300 ${
          ok ? 'border-ok/40 bg-ok/5' : 'border-critical/50 bg-critical/5'
        }`}
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${
                ok ? 'bg-ok text-white' : 'bg-critical text-white'
              }`}
            >
              {ok ? <ShieldCheck className="h-7 w-7" strokeWidth={1.8} /> : <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />}
            </div>
            <div>
              <h2 className={`font-serif text-2xl font-semibold ${ok ? 'text-ok' : 'text-critical'}`}>
                {ok ? 'Verified — Evidence Intact' : `Tamper Detected — Broken at Entry #${ver.broken_at}`}
              </h2>
              <p className="text-[13.5px] text-ink/85 mt-1">
                {ok
                  ? `All ${ver.total_entries} ledger entries recomputed cleanly from sha256("roshni:${caseId}").`
                  : `Entry #${ver.broken_at} was modified after recording. Recomputed SHA-256 hash does not match.`}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {ok ? (
              <button
                type="button"
                disabled={working}
                onClick={handleTamper}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-critical px-5 py-2 text-[13.5px] font-medium text-white shadow-subtle hover:opacity-95 transition-opacity"
              >
                <AlertTriangle className="h-4 w-4" />
                <span>{t('tamperTest')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={working}
                onClick={handleReset}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-[13.5px] font-medium text-primary-on shadow-subtle hover:bg-primary-strong transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t('restoreChain')}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Hairline Ledger Timeline */}
      <section className="space-y-3.5">
        <h3 className="font-serif text-xl font-semibold text-ink">
          Append-Only Ledger <span className="font-mono text-sm font-normal text-muted">({ver.entries?.length || 0})</span>
        </h3>
        <ol className="rounded-lg border border-border bg-surface shadow-subtle divide-y divide-border overflow-hidden">
          {(ver.entries || []).map((entry: any) => {
            const isFirstBroken = !ok && entry.seq === ver.broken_at;
            return (
              <li
                key={entry.seq}
                className={`p-5 space-y-2.5 ${isFirstBroken ? 'bg-critical/5' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-primary num">#{entry.seq}</span>
                    <span className="text-[14.5px] font-semibold text-ink">{entry.type}</span>
                    {isFirstBroken && (
                      <span className="rounded-full bg-critical px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        First changed entry
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11.5px] text-muted num">
                    {entry.ts?.slice(0, 19).replace('T', ' ')} UTC
                  </span>
                </div>

                <pre className="overflow-x-auto rounded-md border border-border bg-bg/60 p-3 font-mono text-[11.5px] text-ink/90 num">
                  {JSON.stringify(entry.payload, null, 2)}
                </pre>

                <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-muted num">
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="h-3 w-3" /> prev {entry.prev_hash?.slice(0, 16)}…
                  </span>
                  <span>hash {entry.hash?.slice(0, 24)}…</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <DisclaimerBar />
    </div>
  );
};
