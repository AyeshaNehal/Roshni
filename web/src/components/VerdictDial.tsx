import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { RupeeFlowSegment } from '@/lib/api';
import { useAppPrefs } from '@/hooks/useAppPrefs';

interface VerdictDialProps {
  score: number;
  verdict: 'Sahi' | 'Check karein' | 'Ghalat';
}

export const VerdictDial: React.FC<VerdictDialProps> = ({ score, verdict }) => {
  const [displayScore, setDisplayScore] = useState(0);
  const [dashOffset, setDashOffset] = useState(339.29);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const targetOffset = circumference * (1 - score / 100);
    const frame = requestAnimationFrame(() => setDashOffset(targetOffset));

    let cur = 0;
    const step = Math.max(1, Math.ceil(score / 28));
    const timer = setInterval(() => {
      cur = Math.min(score, cur + step);
      setDisplayScore(cur);
      if (cur >= score) clearInterval(timer);
    }, 28);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, [score, circumference]);

  const strokeColor =
    verdict === 'Ghalat' ? 'var(--critical)' : verdict === 'Check karein' ? 'var(--major)' : 'var(--ok)';

  return (
    <div
      role="img"
      aria-label={`Verdict: ${verdict}, audit score ${score} out of 100`}
      className="relative flex flex-col items-center justify-center shrink-0"
    >
      <svg width="136" height="136" viewBox="0 0 144 144" className="-rotate-90">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="var(--border)" strokeWidth="7" />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-serif text-4xl font-semibold num leading-none" style={{ color: strokeColor }}>
          {displayScore}
        </span>
        <span className="mt-1 font-mono text-[11px] text-muted num">/ 100</span>
      </div>
    </div>
  );
};

export const RupeeFlow: React.FC<{ segments: RupeeFlowSegment[] }> = ({ segments }) => {
  const { lang, t } = useAppPrefs();
  const [selected, setSelected] = useState<RupeeFlowSegment | null>(segments[0] || null);

  useEffect(() => {
    if (segments.length > 0 && !selected) setSelected(segments[0]);
  }, [segments, selected]);

  const colors = ['#2F33A8', '#5B62D6', '#0E8FA6', '#C98A1A', '#B42318'];

  const labelFor = (s: RupeeFlowSegment) =>
    lang === 'ur' ? s.label_ur : lang === 'roman' ? s.label_roman : s.label_en;

  return (
    <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-5">
      <div>
        <h3 className="font-serif text-xl font-semibold text-ink">{t('rupeeFlowTitle')}</h3>
        <p className="text-[13.5px] text-muted mt-0.5">{t('rupeeFlowHint')}</p>
      </div>

      {/* Delicate Proportional Bar */}
      <div
        className="flex h-9 w-full overflow-hidden rounded-full bg-bg p-1 gap-1 border border-border"
        role="list"
        aria-label="Rupee breakdown"
      >
        {segments.map((seg, idx) => {
          const isSel = selected?.id === seg.id;
          const widthPct = Math.max(8, seg.percent);
          const bg = seg.has_issue ? 'var(--critical)' : colors[idx % colors.length];
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSelected(seg)}
              style={{ width: `${widthPct}%`, backgroundColor: bg }}
              className={`relative flex h-full items-center justify-center rounded-full px-2 text-[11px] font-medium text-white transition-all duration-200 ${
                isSel ? 'ring-2 ring-evidence opacity-100' : 'opacity-80 hover:opacity-100'
              }`}
              title={`${labelFor(seg)}: PKR ${seg.amount_pkr} (${seg.percent}%)`}
            >
              <span className="truncate font-mono num">{seg.percent >= 14 ? `${seg.percent}%` : ''}</span>
            </button>
          );
        })}
      </div>

      {/* Clean Legend Row */}
      <div className="flex flex-wrap gap-2">
        {segments.map((seg, idx) => {
          const isSel = selected?.id === seg.id;
          const bg = seg.has_issue ? 'var(--critical)' : colors[idx % colors.length];
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSelected(seg)}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] transition-colors ${
                isSel
                  ? 'border-primary/50 bg-primary-tint text-primary font-semibold'
                  : 'border-border bg-bg/50 text-ink/85 hover:bg-bg'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: bg }} />
              <span>{labelFor(seg)}</span>
              <span className="font-mono text-[12px] num">PKR {Number(seg.amount_pkr).toLocaleString()}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Segment Detail */}
      {selected && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {selected.has_issue ? (
                <AlertTriangle className="h-4 w-4 text-critical" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-ok" />
              )}
              <span className="text-[15px] font-semibold text-ink">{labelFor(selected)}</span>
              <span className="font-mono text-[11.5px] text-primary">Rule {selected.rule_ref}</span>
            </div>
            <p className="text-[13.5px] text-muted">{selected.working_summary}</p>
          </div>
          <div className="text-end shrink-0">
            <div className="text-[11px] uppercase tracking-wider text-muted">Billed</div>
            <div className="font-mono text-lg font-semibold text-ink num">
              PKR {Number(selected.amount_pkr).toLocaleString()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
