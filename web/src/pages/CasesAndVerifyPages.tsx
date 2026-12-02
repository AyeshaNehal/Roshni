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
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('casesTitle')}</h1>
          <p className="text-muted">Every disputed bill has a SHA-256 hash-chained evidence locker and follow-up schedule.</p>
        </div>
        <Link to="/capture" className="inline-flex min-h-[48px] items-center rounded-md bg-primary px-5 text-sm font-bold text-primary-on">
          + Check New Bill
        </Link>
      </header>

      {loading ? (
        <div className="h-40 animate-pulse rounded-lg bg-surface border border-border" />
      ) : cases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-10 text-center text-muted">
          No cases yet. Upload a bill to start your first audit.
        </div>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xl font-bold text-ink">{c.billing_month || 'Disputed Bill'}</span>
                    <span className="rounded-full bg-critical/15 px-3 py-0.5 text-xs font-bold text-critical">
                      {c.verdict}
                    </span>
                    <span className="rounded-full bg-primary-tint px-3 py-0.5 text-xs font-bold text-primary capitalize">
                      Status: {c.status} · L{c.escalation_level}
                    </span>
                  </div>
                  <div className="text-sm text-muted">
                    Case ID: <code className="font-mono num text-ink">{c.id}</code> · Possible Overcharge:{' '}
                    <strong className="text-critical num">{formatPKR(c.overcharge_pkr)}</strong>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> Follow-up due: <strong className="num text-ink">{c.followup_due || 'Pending'}</strong>
                    </span>
                    {c.ledger_ok ? (
                      <span className="inline-flex items-center gap-1 font-bold text-ok">
                        <ShieldCheck className="h-4 w-4" /> Hash Chain Verified ({c.ledger_count} entries)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-critical">
                        <ShieldAlert className="h-4 w-4" /> TAMPER DETECTED at entry #{c.broken_at}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/verdict/${c.bill_id}`}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-md border border-border bg-bg px-4 text-sm font-bold text-ink hover:border-primary"
                  >
                    Verdict &amp; Lens
                  </Link>
                  <Link
                    to={`/complaint/${c.id}`}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-bold text-primary-on hover:bg-primary-strong"
                  >
                    <FileText className="h-4 w-4" /> Complaint Pack
                  </Link>
                  <Link
                    to={`/verify/${c.id}`}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-md border border-ok bg-ok/10 px-4 text-sm font-bold text-ok"
                  >
                    <ShieldCheck className="h-4 w-4" /> Verify
                  </Link>
                </div>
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
      showToast('Simulated tampering on entry #2 — SHA-256 chain broken!');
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
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="text-xs font-bold uppercase tracking-wider text-muted">
          Public Redacted Case Verification · SHA-256 Hash Chain
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('verifyTitle')}</h1>
      </header>

      {/* Signature Moment #9: Green Verified vs Red Tampered Shield */}
      <section
        className={`rounded-lg border-2 p-6 shadow-card transition-colors duration-300 ${
          ok ? 'border-ok bg-ok/10' : 'border-critical bg-critical/10'
        }`}
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${
                ok ? 'bg-ok text-white' : 'bg-critical text-white'
              }`}
            >
              {ok ? <ShieldCheck className="h-9 w-9" /> : <ShieldAlert className="h-9 w-9" />}
            </div>
            <div>
              <h2 className={`font-display text-2xl font-extrabold ${ok ? 'text-ok' : 'text-critical'}`}>
                {ok ? 'VERIFIED — Evidence Intact' : `TAMPER DETECTED — Broken at Entry #${ver.broken_at}`}
              </h2>
              <p className="text-sm text-ink mt-1">
                {ok
                  ? `All ${ver.total_entries} ledger entries recomputed cleanly from genesis hash sha256("roshni:${caseId}").`
                  : `Entry #${ver.broken_at} was modified after recording. Recomputed SHA-256 hash does not match stored hash!`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {ok ? (
              <button
                type="button"
                disabled={working}
                onClick={handleTamper}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-critical px-4 py-2.5 text-sm font-bold text-white shadow-card hover:opacity-95"
              >
                <AlertTriangle className="h-4 w-4" />
                <span>{t('tamperTest')}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={working}
                onClick={handleReset}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-on shadow-card hover:bg-primary-strong"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t('restoreChain')}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Hash Chain Entries */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold text-ink">
          Append-Only Case Ledger ({ver.entries?.length || 0} entries)
        </h3>
        <ol className="space-y-3">
          {(ver.entries || []).map((entry: any) => {
            const isBroken = !ok && entry.seq >= (ver.broken_at ?? 999);
            const isFirstBroken = !ok && entry.seq === ver.broken_at;
            return (
              <li
                key={entry.seq}
                className={`rounded-md border p-4 shadow-card ${
                  isFirstBroken
                    ? 'border-2 border-critical bg-critical/10'
                    : isBroken
                    ? 'border-critical/50 bg-critical/5'
                    : 'border-border bg-surface'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary-tint text-xs font-extrabold text-primary num">
                      #{entry.seq}
                    </span>
                    <span className="font-display font-bold text-ink">{entry.type}</span>
                    {isFirstBroken && (
                      <span className="rounded bg-critical px-2 py-0.5 text-xs font-bold text-white">
                        FIRST CHANGED ENTRY
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted num">{entry.ts?.slice(0, 19).replace('T', ' ')} UTC</span>
                </div>

                <pre className="mt-2 overflow-x-auto rounded bg-bg p-2.5 text-xs text-ink num">
                  {JSON.stringify(entry.payload, null, 2)}
                </pre>

                <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-mono text-muted num">
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="h-3 w-3" /> prev: {entry.prev_hash?.slice(0, 16)}…
                  </span>
                  <span>hash: {entry.hash?.slice(0, 24)}…</span>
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
