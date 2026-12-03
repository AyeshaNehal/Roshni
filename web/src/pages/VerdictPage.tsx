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
  const [switchingPack, setSwitchingPack] = useState(false);
  const [showSolar, setShowSolar] = useState(false);
  const [solarExported, setSolarExported] = useState('180');
  const [solarCredit, setSolarCredit] = useState('500');
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptDate, setReceiptDate] = useState('2026-11-12');
  const [receiptArrears, setReceiptArrears] = useState('1450');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const runSolarCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billId) return;
    setSwitchingPack(true);
    try {
      const resp = await apiJson(`/api/bills/${billId}/solar-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imported_units: Number(bill?.extraction?.units_billed?.value || 348),
          exported_units: Number(solarExported || 0),
          export_credit_pkr: solarCredit || '0',
        }),
      });
      setAudit(resp.audit);
      showToast('Solar Net-Metering (C11) audit updated');
    } finally {
      setSwitchingPack(false);
    }
  };

  const runReceiptCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billId) return;
    setSwitchingPack(true);
    try {
      const resp = await apiJson(`/api/bills/${billId}/receipt-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_receipt_date: receiptDate,
          arrears_pkr: receiptArrears || '0',
        }),
      });
      setAudit(resp.audit);
      showToast('Payment Receipt (C8) check updated');
    } finally {
      setSwitchingPack(false);
    }
  };

  const switchRulepack = async (rpId: string) => {
    if (!billId) return;
    setSwitchingPack(true);
    try {
      const audResp = await apiJson(`/api/bills/${billId}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rulepack_id: rpId }),
      });
      setAudit(audResp.audit);
      showToast(`Recomputed with ${audResp.audit.rulepack_name}`);
    } finally {
      setSwitchingPack(false);
    }
  };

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
        <div className="h-52 animate-pulse rounded-lg bg-surface border border-border" />
        <div className="h-36 animate-pulse rounded-lg bg-surface border border-border" />
      </div>
    );
  }

  if (!bill || !audit) {
    return (
      <div className="rounded-lg border border-border bg-surface p-8 text-center space-y-3">
        <p className="text-muted">Could not load audit result.</p>
        <Link to="/" className="inline-block rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-on">
          Back Home
        </Link>
      </div>
    );
  }

  const summaryText = lang === 'ur' ? audit.summary_ur : lang === 'roman' ? audit.summary_roman : audit.summary_en;
  const verdictColor =
    audit.verdict === 'Ghalat' ? 'text-critical' : audit.verdict === 'Check karein' ? 'text-major' : 'text-ok';

  return (
    <div className="space-y-8">
      <audio ref={audioRef} preload="none" />

      {/* Refined Verdict Header Card */}
      <section data-tour="verdict-hero" className="rounded-lg border border-border bg-surface p-6 sm:p-8 shadow-card">
        <div className="flex flex-col md:flex-row items-center gap-8">
          <VerdictDial score={audit.score} verdict={audit.verdict} />

          <div className="flex-1 text-center md:text-start space-y-3">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-[12px] text-muted">
              <span className="font-medium text-ink">
                {bill.extraction?.disco_name?.value || 'DISCO'} · {bill.extraction?.billing_month?.value || 'Electricity Bill'}
              </span>
              <span>·</span>
              <span className="font-mono text-ok font-medium">
                {audit.rulepack_is_sample ? 'SAMPLE' : 'NEPRA Verified'} ({audit.rulepack_version})
              </span>
            </div>

            {/* Live DISCO Tariff Switcher (LESCO / IESCO / K-Electric) */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 pt-0.5">
              {([
                ['lesco_nepra_2026', 'LESCO'],
                ['iesco_nepra_2026', 'IESCO'],
                ['ke_nepra_2026', 'K-Electric'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  disabled={switchingPack}
                  onClick={() => switchRulepack(id)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-medium border transition-colors ${
                    audit.rulepack_id === id
                      ? 'border-primary bg-primary-tint text-primary'
                      : 'border-border bg-bg text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-baseline justify-center md:justify-start gap-4">
              <h1 className={`font-serif text-3xl sm:text-4xl font-semibold ${verdictColor}`}>
                {audit.verdict}
              </h1>
              {Number(audit.overcharge_pkr) > 0 && (
                <div className="text-sm text-muted">
                  Possible overcharge:{' '}
                  <span className="font-mono text-lg font-semibold text-critical num">
                    {formatPKR(audit.overcharge_pkr)}
                  </span>
                </div>
              )}
            </div>

            <p className="text-[16px] leading-relaxed text-ink/90 max-w-2xl">{summaryText}</p>

            {/* Clean Action Row */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
              {audit.findings.length > 0 && (
                <button
                  type="button"
                  onClick={() => openEvidence()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-[14px] font-medium text-primary-on shadow-subtle hover:bg-primary-strong transition-colors"
                >
                  <Eye className="h-4 w-4" />
                  <span>{t('showMeWhere')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => playSummary(lang === 'en' ? 'en' : 'ur')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-bg px-4 py-2 text-[13.5px] font-medium text-ink hover:border-primary/40 transition-colors"
              >
                <Volume2 className="h-4 w-4 text-primary" />
                <span>{lang === 'en' ? t('playInEnglish') : t('playInUrdu')}</span>
              </button>

              <Link
                to={`/meter/${bill.id}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-bg px-4 py-2 text-[13.5px] font-medium text-ink hover:border-primary/40 transition-colors"
              >
                <Gauge className="h-4 w-4 text-primary" />
                <span>{t('meterCheckBtn')}</span>
              </Link>

              {audit.findings.length > 0 && (
                <button
                  type="button"
                  disabled={openingCase}
                  onClick={handlePrepareComplaint}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/35 bg-primary-tint px-4 py-2 text-[13.5px] font-medium text-primary hover:bg-primary hover:text-primary-on transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  <span>{openingCase ? 'Preparing…' : t('prepareComplaint')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Evidence Lens */}
      {showLens && (
        <section className="space-y-3" aria-label="Evidence Lens">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">{t('evidenceTitle')}</h2>
            <button
              type="button"
              onClick={() => setShowLens(false)}
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Hide viewer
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

      {/* A1: Rupee Flow */}
      {audit.rupee_flow.length > 0 && <RupeeFlow segments={audit.rupee_flow} />}

      {/* Hairline Findings List */}
      <section className="space-y-3.5">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Audit Findings <span className="font-mono text-sm font-normal text-muted">({audit.findings.length})</span>
        </h2>

        {audit.findings.length === 0 ? (
          <div className="rounded-lg border border-ok/30 bg-ok/5 p-5 flex items-center gap-3 text-ok">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <div className="text-[15px] font-medium">All deterministic checks passed. No discrepancies detected.</div>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface shadow-subtle divide-y divide-border overflow-hidden">
            {audit.findings.map((f) => {
              const dotColor =
                f.severity === 'Critical' ? 'bg-critical' : f.severity === 'Major' ? 'bg-major' : 'bg-primary';
              return (
                <div
                  key={f.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                      <span className="font-mono font-semibold text-ink">{f.rule}</span>
                      <span className="text-muted">{f.severity}</span>
                      {Number(f.amount_pkr) > 0 && (
                        <>
                          <span className="text-border">·</span>
                          <span className="font-mono font-semibold text-critical num">
                            +PKR {Number(f.amount_pkr).toLocaleString()}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-[16px] font-semibold text-ink">
                      {lang === 'ur' ? f.title_ur : lang === 'roman' ? f.title_roman : f.title_en}
                    </h3>
                    <p className="text-[14px] text-muted leading-relaxed">
                      {lang === 'ur' ? f.explanation_ur : lang === 'roman' ? f.explanation_roman : f.explanation_en}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEvidence(f)}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-ink hover:border-primary/40 hover:text-primary transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t('showMeWhere')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Extra Deterministic Checks: Solar Net-Metering (C11) & Payment Receipt (C8) */}
      <div data-tour="solar-receipt" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-lg border border-border bg-surface shadow-subtle overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSolar((v) => !v)}
            className="flex min-h-[54px] w-full items-center justify-between px-5 py-3.5 text-start font-serif text-[17px] font-medium text-ink hover:bg-bg/50 transition-colors"
          >
            <span>Solar Net-Metering Check (C11)</span>
            {showSolar ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
          </button>
          {showSolar && (
            <form onSubmit={runSolarCheck} className="border-t border-border p-5 space-y-3.5">
              <p className="text-[13px] text-muted">
                Green meter user? Enter exported solar kWh and export credit shown on your bill to verify under-crediting.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="solar-exp" className="block text-[11.5px] uppercase tracking-wider text-muted mb-1">
                    Exported (kWh)
                  </label>
                  <input
                    id="solar-exp"
                    type="number"
                    value={solarExported}
                    onChange={(e) => setSolarExported(e.target.value)}
                    className="w-full min-h-[42px] rounded-md border border-border bg-bg px-3 font-mono text-sm text-ink num"
                  />
                </div>
                <div>
                  <label htmlFor="solar-cred" className="block text-[11.5px] uppercase tracking-wider text-muted mb-1">
                    Billed Credit (PKR)
                  </label>
                  <input
                    id="solar-cred"
                    type="number"
                    value={solarCredit}
                    onChange={(e) => setSolarCredit(e.target.value)}
                    className="w-full min-h-[42px] rounded-md border border-border bg-bg px-3 font-mono text-sm text-ink num"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={switchingPack}
                className="min-h-[42px] w-full rounded-full bg-primary px-4 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
              >
                Verify Solar Credit (C11)
              </button>
            </form>
          )}
        </section>

        <section className="rounded-lg border border-border bg-surface shadow-subtle overflow-hidden">
          <button
            type="button"
            onClick={() => setShowReceipt((v) => !v)}
            className="flex min-h-[54px] w-full items-center justify-between px-5 py-3.5 text-start font-serif text-[17px] font-medium text-ink hover:bg-bg/50 transition-colors"
          >
            <span>Already Paid? Receipt Check (C8)</span>
            {showReceipt ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
          </button>
          {showReceipt && (
            <form onSubmit={runReceiptCheck} className="border-t border-border p-5 space-y-3.5">
              <p className="text-[13px] text-muted">
                Charged arrears or a late fee despite paying on time via bank, JazzCash, or Easypaisa? Verify rule C8.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rcpt-date" className="block text-[11.5px] uppercase tracking-wider text-muted mb-1">
                    Payment Date
                  </label>
                  <input
                    id="rcpt-date"
                    type="date"
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-md border border-border bg-bg px-3 font-mono text-sm text-ink num"
                  />
                </div>
                <div>
                  <label htmlFor="rcpt-arr" className="block text-[11.5px] uppercase tracking-wider text-muted mb-1">
                    Wrong Arrears (PKR)
                  </label>
                  <input
                    id="rcpt-arr"
                    type="number"
                    value={receiptArrears}
                    onChange={(e) => setReceiptArrears(e.target.value)}
                    className="w-full min-h-[42px] rounded-md border border-border bg-bg px-3 font-mono text-sm text-ink num"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={switchingPack}
                className="min-h-[42px] w-full rounded-full bg-primary px-4 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
              >
                Verify Payment Receipt (C8)
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Expandable Working Table */}
      <section className="rounded-lg border border-border bg-surface shadow-subtle overflow-hidden">
        <button
          type="button"
          onClick={() => setShowWorking((v) => !v)}
          className="flex min-h-[54px] w-full items-center justify-between px-5 py-3.5 text-start font-serif text-lg font-medium text-ink hover:bg-bg/50 transition-colors"
        >
          <span>{t('howChecked')}</span>
          {showWorking ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
        </button>

        {showWorking && (
          <div className="border-t border-border p-5 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-[13.5px]">
                <thead>
                  <tr className="border-b border-border text-[12px] uppercase tracking-wider text-muted">
                    <th className="py-2 text-start font-medium">Line Item</th>
                    <th className="py-2 text-end font-medium">Billed (PKR)</th>
                    <th className="py-2 text-end font-medium">Expected (PKR)</th>
                    <th className="py-2 text-end font-medium">Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {audit.working_lines.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 text-ink">{row.item}</td>
                      <td className="py-2.5 text-end font-mono num">{Number(row.billed_pkr).toLocaleString()}</td>
                      <td className="py-2.5 text-end font-mono text-primary num">{Number(row.expected_pkr).toLocaleString()}</td>
                      <td className="py-2.5 text-end font-mono text-xs text-muted">{row.rule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {audit.passed_checks.map((p, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 text-[12px] text-ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {p}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <DisclaimerBar rulepackLabel={audit.rulepack_version} />
    </div>
  );
};
