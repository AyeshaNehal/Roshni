import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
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
  const circumference = 2 * Math.PI * radius; // 339.29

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
      className="relative flex flex-col items-center justify-center"
    >
      <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90">
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="12"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-display text-4xl font-extrabold num" style={{ color: strokeColor }}>
          {displayScore}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted num">/ 100</span>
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

  const colors = ['#3B3FBF', '#6366F1', '#0EA5E9', '#D97706', '#B42318'];

  const labelFor = (s: RupeeFlowSegment) =>
    lang === 'ur' ? s.label_ur : lang === 'roman' ? s.label_roman : s.label_en;

  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-ink">{t('rupeeFlowTitle')}</h3>
          <p className="text-sm text-muted">{t('rupeeFlowHint')}</p>
        </div>
      </div>

      {/* Animated Flowing Stacked Bar */}
      <div className="flex h-12 w-full overflow-hidden rounded-md border border-border bg-bg p-1 gap-1" role="list" aria-label="Rupee breakdown">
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
              className={`relative flex h-full items-center justify-center rounded-sm px-1 text-xs font-bold text-white transition-all duration-300 ${
                isSel ? 'ring-2 ring-evidence scale-[1.01]' : 'opacity-90 hover:opacity-100'
              }`}
              title={`${labelFor(seg)}: PKR ${seg.amount_pkr} (${seg.percent}%)`}
            >
              <span className="truncate num">{seg.percent >= 12 ? `${seg.percent}%` : ''}</span>
            </button>
          );
        })}
      </div>

      {/* Legend chips */}
      <div className="flex flex-wrap gap-2">
        {segments.map((seg, idx) => {
          const isSel = selected?.id === seg.id;
          const bg = seg.has_issue ? 'var(--critical)' : colors[idx % colors.length];
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSelected(seg)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                isSel ? 'border-primary bg-primary-tint text-primary' : 'border-border bg-bg text-ink'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bg }} />
              <span>{labelFor(seg)}</span>
              <span className="num font-bold">PKR {Number(seg.amount_pkr).toLocaleString()}</span>
            </button>
          );
        })}
      </div>

      {/* Selected segment rule + working */}
      {selected && (
        <div className="rounded-md border border-border bg-bg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {selected.has_issue ? (
                <AlertTriangle className="h-4 w-4 text-critical" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-ok" />
              )}
              <span className="font-bold text-ink">{labelFor(selected)}</span>
              <span className="rounded bg-primary-tint px-2 py-0.5 text-xs font-bold text-primary">
                Rule {selected.rule_ref}
              </span>
            </div>
            <p className="text-sm text-muted">{selected.working_summary}</p>
          </div>
          <div className="text-end shrink-0">
            <div className="text-xs text-muted">Billed</div>
            <div className="font-display text-lg font-extrabold text-ink num">
              PKR {Number(selected.amount_pkr).toLocaleString()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
