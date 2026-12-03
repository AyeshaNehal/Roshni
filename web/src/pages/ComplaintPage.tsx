import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Lock,
  ShieldCheck,
  Volume2,
  ArrowUpRight,
  AlertTriangle,
  Copy,
  MessageSquare,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, formatPKR, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const ComplaintPage: React.FC = () => {
  const { caseId = 'case-demo-nov-01' } = useParams<{ caseId: string }>();
  const { t, showToast } = useAppPrefs();

  const [data, setData] = useState<any | null>(null);
  const [docLang, setDocLang] = useState<'ur' | 'en'>('ur');
  const [level, setLevel] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);

  const loadPack = async (escLevel?: number) => {
    setLoading(true);
    try {
      const resp = await apiJson(`/api/cases/${caseId}/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve: false, escalation_level: escLevel ?? level }),
      });
      setData(resp);
      setLevel(resp.case.escalation_level || 1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPack();
  }, [caseId]);

  const handleApprove = async () => {
    setApproving(true);
    try {
      const resp = await apiJson(`/api/cases/${caseId}/complaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve: true, escalation_level: level }),
      });
      setData(resp);
      showToast('Complaint approved, hash-chained & 15-day follow-up scheduled!');
    } finally {
      setApproving(false);
    }
  };

  if (loading || !data) {
    return <div className="h-96 animate-pulse rounded-lg bg-surface border border-border" />;
  }

  const c = data.case;
  const approved = Boolean(c.approved_at);
  const letterText = docLang === 'ur' ? c.complaint_letter_ur : c.complaint_letter_en;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-muted num">Case {c.id}</div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('complaintTitle')}</h1>
        </div>
        <Link
          to={`/verify/${c.id}`}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-ok bg-ok/10 px-4 py-2 text-sm font-bold text-ok"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Verify Case Locker</span>
        </Link>
      </header>

      {/* Escalation Ladder Selector (A6) */}
      <div className="rounded-lg border border-border bg-surface p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Escalation Ladder</div>
          <div className="text-sm font-semibold text-ink">{data.channel?.name_en}</div>
          <div className="text-xs text-muted">
            Helpline: <span className="num font-semibold">{data.channel?.helpline}</span> · Reviewed{' '}
            <span className="num">{data.channel?.review_date}</span> · Verify before sending
          </div>
        </div>
        <div className="flex gap-2">
          {[1, 2].map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => {
                setLevel(lv);
                loadPack(lv);
              }}
              className={`min-h-[44px] rounded-md px-3.5 text-xs font-bold border ${
                level === lv
                  ? 'border-primary bg-primary text-primary-on'
                  : 'border-border bg-bg text-ink hover:border-primary'
              }`}
            >
              {lv === 1 ? 'Level 1: DISCO Office' : 'Level 2: NEPRA / Ombudsman'}
            </button>
          ))}
        </div>
      </div>

      {/* Bilingual Document Preview */}
      <section className="rounded-lg border border-border bg-surface shadow-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg px-5 py-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDocLang('ur')}
              className={`min-h-[40px] rounded-sm px-3.5 text-sm font-bold ${
                docLang === 'ur' ? 'bg-primary text-primary-on' : 'bg-surface text-muted border border-border'
              }`}
            >
              اردو خط (Urdu)
            </button>
            <button
              type="button"
              onClick={() => setDocLang('en')}
              className={`min-h-[40px] rounded-sm px-3.5 text-sm font-bold ${
                docLang === 'en' ? 'bg-primary text-primary-on' : 'bg-surface text-muted border border-border'
              }`}
            >
              English Letter
            </button>
          </div>
          <button
            type="button"
            onClick={() => speakBrowserFallback(letterText || '', docLang)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-border bg-surface px-3 text-xs font-bold text-ink"
          >
            <Volume2 className="h-4 w-4 text-primary" /> Read Letter Aloud
          </button>
        </div>

        <div
          dir={docLang === 'ur' ? 'rtl' : 'ltr'}
          className={`p-6 whitespace-pre-wrap text-[16px] leading-relaxed text-ink ${
            docLang === 'ur' ? 'font-urdu text-[18px] leading-[2.0]' : 'font-sans'
          }`}
        >
          {letterText}
        </div>
      </section>

      {/* Explicit Approval Gate */}
      <section data-tour="complaint-gate" className="rounded-lg border-2 border-primary bg-surface p-5 shadow-card space-y-4">
        <div className="flex items-start gap-3">
          {approved ? (
            <CheckCircle2 className="h-6 w-6 text-ok shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-6 w-6 text-major shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-display text-lg font-bold text-ink">
              {approved ? 'Approved by Account Holder' : t('approvalNotice')}
            </div>
            <p className="text-sm text-muted">
              {approved
                ? `Approved at ${c.approved_at.slice(0, 19).replace('T', ' ')} UTC · Follow-up scheduled for ${c.followup_due} · Possible overcharge ${formatPKR(c.overcharge_pkr)}`
                : 'Roshni never contacts a utility or shares your file without explicit approval.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {!approved ? (
            <button
              type="button"
              disabled={approving}
              onClick={handleApprove}
              className="inline-flex min-h-[54px] items-center gap-2 rounded-md bg-primary px-6 py-3 text-base font-bold text-primary-on shadow-card hover:bg-primary-strong"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>{approving ? 'Approving…' : t('approveAndShare')}</span>
            </button>
          ) : (
            <a
              href={data.pdf_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[54px] items-center gap-2 rounded-md bg-ok px-6 py-3 text-base font-bold text-white shadow-card hover:opacity-95"
            >
              <Download className="h-5 w-5" />
              <span>{t('downloadPdf')}</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          )}

          {!approved && (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[54px] items-center gap-2 rounded-md border border-border bg-bg px-5 py-3 text-sm font-semibold text-muted cursor-not-allowed"
            >
              <Lock className="h-4 w-4" /> PDF Locked Until Approved
            </button>
          )}
        </div>

        {/* One-Tap DISCO SMS & WhatsApp Quick Actions */}
        {approved && data.sms_text && (
          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] font-semibold text-ink">
                One-Tap {data.disco_code || 'DISCO'} SMS &amp; WhatsApp
              </div>
              <span className="font-mono text-[11.5px] text-muted num">
                Send SMS to: <strong className="text-ink">{data.sms_target}</strong>
              </span>
            </div>
            <div className="rounded-md border border-border bg-bg px-3.5 py-2.5 font-mono text-[12.5px] text-ink num">
              {data.sms_text}
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`sms:${data.sms_target === '8119' ? '8119' : '118'}?body=${encodeURIComponent(data.sms_text)}`}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Open SMS App ({data.sms_target === '8119' ? '8119' : '118'})
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(data.sms_text).catch(() => {});
                  showToast(`Copied SMS for ${data.sms_target}`);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-ink hover:border-primary/40 transition-colors"
              >
                <Copy className="h-3.5 w-3.5 text-primary" /> Copy SMS
              </button>
              {data.whatsapp_text && (
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(data.whatsapp_text)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-ok/40 bg-ok/10 px-4 text-[13px] font-medium text-ok hover:bg-ok/15 transition-colors"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Share via WhatsApp
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      <DisclaimerBar />
    </div>
  );
};
