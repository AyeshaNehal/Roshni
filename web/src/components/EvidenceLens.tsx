import React, { useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, ChevronRight, AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { Finding } from '@/lib/api';
import { useAppPrefs } from '@/hooks/useAppPrefs';

interface EvidenceLensProps {
  imageUrl?: string | null;
  findings: Finding[];
  activeFindingId?: string | null;
  onSelectFinding: (f: Finding) => void;
}

export const EvidenceLens: React.FC<EvidenceLensProps> = ({
  imageUrl,
  findings,
  activeFindingId,
  onSelectFinding,
}) => {
  const { lang, t } = useAppPrefs();
  const active = findings.find((f) => f.id === activeFindingId) || findings[0] || null;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pulseKey, setPulseKey] = useState(0);

  // Smooth pan & zoom to active finding's normalized [x0, y0, x1, y1] box
  useEffect(() => {
    if (active?.box && active.box.length === 4) {
      const [x0, y0, x1, y1] = active.box;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      setZoom(1.45);
      setPan({
        x: Math.max(-28, Math.min(28, (0.5 - cx) * 65)),
        y: Math.max(-32, Math.min(32, (0.5 - cy) * 75)),
      });
      setPulseKey((k) => k + 1);
    } else {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [active?.id]);

  // Keyboard pan & zoom for accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(2)));
    else if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)));
    else if (e.key === '0') {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else if (e.key === 'ArrowUp') setPan((p) => ({ ...p, y: p.y + 6 }));
    else if (e.key === 'ArrowDown') setPan((p) => ({ ...p, y: p.y - 6 }));
    else if (e.key === 'ArrowLeft') setPan((p) => ({ ...p, x: p.x + 6 }));
    else if (e.key === 'ArrowRight') setPan((p) => ({ ...p, x: p.x - 6 }));
  };

  const nextFinding = () => {
    if (!findings.length) return;
    const idx = findings.findIndex((f) => f.id === active?.id);
    onSelectFinding(findings[(idx + 1) % findings.length]);
  };

  const titleFor = (f: Finding) => (lang === 'ur' ? f.title_ur : lang === 'roman' ? f.title_roman : f.title_en);
  const expFor = (f: Finding) =>
    lang === 'ur' ? f.explanation_ur : lang === 'roman' ? f.explanation_roman : f.explanation_en;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Bill photo canvas — NEVER mirrored in RTL */}
      <div className="lg:col-span-7 space-y-3">
        <div
          dir="ltr"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          aria-label="Bill photo viewer with amber Evidence Lens highlight. Use plus, minus, zero, and arrow keys to zoom and pan."
          className="relative overflow-hidden rounded-md border-2 border-border bg-[#11142B] aspect-[3/4] max-h-[620px] w-full select-none"
        >
          {imageUrl ? (
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${zoom}) translate(${pan.x}%, ${pan.y}%)`,
                transition: 'transform 250ms ease-in-out',
                transformOrigin: 'center center',
              }}
            >
              <img
                src={imageUrl}
                alt="Uploaded fictional electricity bill"
                className="h-full w-full object-contain"
              />
              {/* Normalized amber highlight box */}
              {active?.box && active.box.length === 4 && (
                <div
                  key={pulseKey}
                  style={{
                    left: `${active.box[0] * 100}%`,
                    top: `${active.box[1] * 100}%`,
                    width: `${(active.box[2] - active.box[0]) * 100}%`,
                    height: `${(active.box[3] - active.box[1]) * 100}%`,
                  }}
                  className="pointer-events-none absolute rounded border-[3px] border-evidence bg-evidence/30 animate-evidence-pulse"
                >
                  <span className="absolute -top-6 left-0 rounded bg-evidence px-2 py-0.5 text-[11px] font-extrabold text-[#11142B] shadow">
                    {active.rule} · {active.severity}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-white/75">
              No bill photo attached. Showing deterministic arithmetic beside this panel.
            </div>
          )}

          {/* Floating zoom controls */}
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-md bg-surface/95 p-1 shadow-card border border-border">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
              aria-label="Zoom out"
              className="flex h-10 w-10 items-center justify-center rounded-sm text-ink hover:bg-primary-tint"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom"
              className="flex h-10 w-10 items-center justify-center rounded-sm text-ink hover:bg-primary-tint"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.25).toFixed(2)))}
              aria-label="Zoom in"
              className="flex h-10 w-10 items-center justify-center rounded-sm text-ink hover:bg-primary-tint"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Findings + Arithmetic Working always beside image */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        {active ? (
          <div className="rounded-lg border-2 border-evidence bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  active.severity === 'Critical'
                    ? 'bg-critical/15 text-critical'
                    : active.severity === 'Major'
                    ? 'bg-major/15 text-major'
                    : 'bg-primary-tint text-primary'
                }`}
              >
                {active.severity === 'Critical' ? (
                  <AlertOctagon className="h-3.5 w-3.5" />
                ) : active.severity === 'Major' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Info className="h-3.5 w-3.5" />
                )}
                {active.rule} · {active.severity}
              </span>
              {Number(active.amount_pkr) > 0 && (
                <span className="font-display text-base font-extrabold text-critical num">
                  +PKR {Number(active.amount_pkr).toLocaleString()}
                </span>
              )}
            </div>

            <h3 className="font-display text-xl font-bold text-ink">{titleFor(active)}</h3>
            <p className="text-[16px] text-muted leading-relaxed">{expFor(active)}</p>

            {/* Deterministic working key-value box */}
            <div className="rounded-md border border-border bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Engine Working</div>
              {Object.entries(active.working || {})
                .filter(([k]) => k !== 'slab_lines')
                .map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted capitalize">{k.replace(/_/g, ' ')}</span>
                    <span className="font-semibold text-ink num">{String(v)}</span>
                  </div>
                ))}
            </div>

            {findings.length > 1 && (
              <button
                type="button"
                onClick={nextFinding}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-on hover:bg-primary-strong"
              >
                <span>{t('nextFinding')}</span>
                <ChevronRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface p-5 text-muted">
            No issues to highlight — this bill passed all core checks.
          </div>
        )}

        {/* Clickable findings switcher */}
        <div className="space-y-2">
          {findings.map((f) => {
            const isSel = f.id === active?.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFinding(f)}
                className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-md border p-3.5 text-start transition-colors ${
                  isSel
                    ? 'border-primary bg-primary-tint/60'
                    : 'border-border bg-surface hover:border-primary/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-primary">{f.rule} · {f.severity}</div>
                  <div className="truncate text-sm font-semibold text-ink">{titleFor(f)}</div>
                </div>
                {Number(f.amount_pkr) > 0 && (
                  <span className="shrink-0 text-sm font-bold text-critical num">
                    PKR {Number(f.amount_pkr).toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
