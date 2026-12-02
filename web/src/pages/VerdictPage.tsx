import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Volume2,
  Eye,
  Gauge,
  FileText,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, AuditResult, BillRecord, Finding, formatPKR, speakBrowserFallback } from '@/lib/api';
import { VerdictDial, RupeeFlow } from '@/components/VerdictDial';
import { EvidenceLens } from '@/components/EvidenceLens';
import { DisclaimerBar } from '@/components/Layout';

export const VerdictPage: React.FC = () => {
  const { billId } = useParams<{ billId: string }>();
  const navigate = useNavigate();
  const { lang, t, showToast } = useAppPrefs();

  const [bill, setBill] = useState<BillRecord | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLens, setShowLens] = useState(false);
  const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
  const [showWorking, setShowWorking] = useState(false);
  const [openingCase, setOpeningCase] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!billId) return;
    setLoading(true);
    apiJson(`/api/bills/${billId}`)
      .then(async (d) => {
        setBill(d.bill);
        if (d.audit) {
          setAudit(d.audit);
        } else {
          const audResp = await apiJson(`/api/bills/${billId}/audit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rulepack_id: 'sample_disco_v1' }),
          });
          setAudit(audResp.audit);
        }
      })
      .finally(() => setLoading(false));
  }, [billId]);

  const playSummary = (targetLang: 'ur' | 'en') => {
    if (!audit) return;
    const url = targetLang === 'ur' ? audit.audio_url_ur : audit.audio_url_en;
    const text = targetLang === 'ur' ? audit.summary_ur : audit.summary_en;
    if (url && audioRef.current) {
      audioRef.current.src = url;
      audioRef.current.play().catch(() => speakBrowserFallback(text, targetLang));
    } else {
      speakBrowserFallback(text, targetLang);
    }
  };

  const openEvidence = (f?: Finding) => {
    if (f) setActiveFindingId(f.id);
    else if (audit?.findings?.[0]) setActiveFindingId(audit.findings[0].id);
    setShowLens(true);
  };

  const handlePrepareComplaint = async () => {
    if (!billId) return;
    setOpeningCase(true);
    try {
      const resp = await apiJson('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bill_id: billId, household_id: 'demo-house-1', language: lang }),
      });
      showToast('Case opened and hash-chained in Evidence Locker');
      navigate(`/complaint/${resp.case.id}`);
    } finally {
      setOpeningCase(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-56 animate-pulse rounded-lg bg-surface border border-border" />
        <div className="h-36 animate-pulse rounded-lg bg-surface border border-border" />
      </div>
    );
  }

  if (!bill || !audit) {
    return (
      <div className="rounded-lg border border-border bg-surface p-6 text-center space-y-3">
        <p className="text-muted">Could not load audit result.</p>
        <Link to="/" className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-on">
          Back Home
        </Link>
      </div>
    );
  }

  const summaryText = lang === 'ur' ? audit.summary_ur : lang === 'roman' ? audit.summary_roman : audit.summary_en;
  const verdictColor =
    audit.verdict === 'Ghalat' ? 'text-critical' : audit.verdict === 'Check karein' ? 'text-major' : 'text-ok';

  return (
    <div className="space-y-6">
      <audio ref={audioRef} preload="none" />

      {/* Verdict Hero Card */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <VerdictDial score={audit.score} verdict={audit.verdict} />

          <div className="flex-1 text-center md:text-start space-y-2.5">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                {bill.extraction?.billing_month?.value || 'Electricity Bill'}
              </span>
              <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-xs font-bold text-primary">
                {audit.rulepack_name} ({audit.rulepack_version})
              </span>
            </div>

            <h1 className={`font-display text-3xl sm:text-4xl font-extrabold ${verdictColor}`}>
              {audit.verdict}
            </h1>

            <p className="text-[18px] text-ink">{summaryText}</p>

            {Number(audit.overcharge_pkr) > 0 && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-md bg-critical/10 px-4 py-2 text-critical">
                <span className="text-sm font-semibold">{t('possibleOvercharge')}:</span>
                <span className="font-display text-2xl font-extrabold num">{formatPKR(audit.overcharge_pkr)}</span>
              </div>
            )}

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
              {audit.findings.length > 0 && (
                <button
                  type="button"
                  onClick={() => openEvidence()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-on shadow-card hover:bg-primary-strong"
                >
                  <Eye className="h-4 w-4" />
                  <span>{t('showMeWhere')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => playSummary(lang === 'en' ? 'en' : 'ur')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-bg px-4 py-2.5 text-sm font-bold text-ink hover:border-primary"
              >
                <Volume2 className="h-4 w-4 text-primary" />
                <span>{lang === 'en' ? t('playInEnglish') : t('playInUrdu')}</span>
              </button>

              <Link
                to={`/meter/${bill.id}`}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-bg px-4 py-2.5 text-sm font-bold text-ink hover:border-primary"
              >
                <Gauge className="h-4 w-4 text-primary" />
                <span>{t('meterCheckBtn')}</span>
              </Link>

              {audit.findings.length > 0 && (
                <button
                  type="button"
                  disabled={openingCase}
                  onClick={handlePrepareComplaint}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-md border-2 border-primary bg-primary-tint px-4 py-2.5 text-sm font-bold text-primary hover:bg-primary hover:text-primary-on transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  <span>{openingCase ? 'Preparing…' : t('prepareComplaint')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Evidence Lens (Inline expandable / desktop 3-column experience) */}
      {showLens && (
        <section className="space-y-3" aria-label="Evidence Lens">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink">{t('evidenceTitle')}</h2>
            <button
              type="button"
              onClick={() => setShowLens(false)}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Collapse viewer
            </button>
          </div>
          <EvidenceLens
            imageUrl={bill.image_url}
            findings={audit.findings}
            activeFindingId={activeFindingId}
            onSelectFinding={(f) => setActiveFindingId(f.id)}
          />
        </section>
      )}

      {/* A1: Rupee Flow Breakdown */}
      {audit.rupee_flow.length > 0 && <RupeeFlow segments={audit.rupee_flow} />}

      {/* Findings List */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-ink">
          Audit Findings ({audit.findings.length})
        </h2>

        {audit.findings.length === 0 ? (
          <div className="rounded-lg border border-ok/40 bg-ok/10 p-5 flex items-center gap-3 text-ok">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <div className="font-semibold">All deterministic checks passed! No discrepancies detected.</div>
          </div>
        ) : (
          <div className="space-y-3">
            {audit.findings.map((f) => (
              <div
                key={f.id}
                className="rounded-lg border border-border bg-surface p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                        f.severity === 'Critical'
                          ? 'bg-critical/15 text-critical'
                          : f.severity === 'Major'
                          ? 'bg-major/15 text-major'
                          : 'bg-primary-tint text-primary'
                      }`}
                    >
                      {f.severity === 'Critical' ? (
                        <AlertOctagon className="h-3.5 w-3.5" />
                      ) : f.severity === 'Major' ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Info className="h-3.5 w-3.5" />
                      )}
                      {f.rule} · {f.severity}
                    </span>
                    {Number(f.amount_pkr) > 0 && (
                      <span className="text-sm font-extrabold text-critical num">
                        +PKR {Number(f.amount_pkr).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-ink">
                    {lang === 'ur' ? f.title_ur : lang === 'roman' ? f.title_roman : f.title_en}
                  </h3>
                  <p className="text-sm text-muted">
                    {lang === 'ur' ? f.explanation_ur : lang === 'roman' ? f.explanation_roman : f.explanation_en}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openEvidence(f)}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-md border border-primary bg-primary-tint px-4 py-2 text-sm font-bold text-primary hover:bg-primary hover:text-primary-on transition-colors"
                >
                  <Eye className="h-4 w-4" />
                  <span>{t('showMeWhere')}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* How did we check this? WorkingTable */}
      <section className="rounded-lg border border-border bg-surface shadow-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowWorking((v) => !v)}
          className="flex min-h-[56px] w-full items-center justify-between px-5 py-4 text-start font-display text-lg font-bold text-ink hover:bg-bg"
        >
          <span>{t('howChecked')}</span>
          {showWorking ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </button>

        {showWorking && (
          <div className="border-t border-border p-5 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2 text-start">Line Item</th>
                    <th className="py-2 text-end">Billed (PKR)</th>
                    <th className="py-2 text-end">Expected (PKR)</th>
                    <th className="py-2 text-end">Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {audit.working_lines.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 font-medium text-ink">{row.item}</td>
                      <td className="py-2.5 text-end font-semibold num">{Number(row.billed_pkr).toLocaleString()}</td>
                      <td className="py-2.5 text-end font-semibold text-primary num">{Number(row.expected_pkr).toLocaleString()}</td>
                      <td className="py-2.5 text-end text-xs font-bold text-muted">{row.rule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Checks Passed</div>
              <div className="flex flex-wrap gap-2">
                {audit.passed_checks.map((p, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-3 py-1 text-xs font-semibold text-ok">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <DisclaimerBar rulepackLabel={audit.rulepack_version} />
    </div>
  );
};
