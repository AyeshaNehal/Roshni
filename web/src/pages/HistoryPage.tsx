import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Sliders, TrendingUp, Volume2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, formatPKR, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const HistoryPage: React.FC = () => {
  const { lang, t } = useAppPrefs();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // What-If Simulator (A2) state
  const [acDelta, setAcDelta] = useState<number>(-2);
  const [unitsSaved, setUnitsSaved] = useState<number>(1);
  const [whatIf, setWhatIf] = useState<any | null>(null);

  useEffect(() => {
    apiJson('/api/households/demo-house-1/history')
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const baseUnits = data?.trend?.latest_units || 348;
    const timer = setTimeout(() => {
      apiJson('/api/what-if', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base_units: baseUnits,
          ac_hours_delta: acDelta,
          units_saved_per_day: unitsSaved,
          days_in_cycle: 30,
          rulepack_id: 'sample_disco_v1',
        }),
      })
        .then(setWhatIf)
        .catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [acDelta, unitsSaved, data?.trend?.latest_units]);

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="h-56 animate-pulse rounded-lg bg-surface border border-border" />
        <div className="h-64 animate-pulse rounded-lg bg-surface border border-border" />
      </div>
    );
  }

  const sg = data.slab_guard;
  const series = data.trend?.series || [];
  const maxUnits = Math.max(360, ...series.map((s: any) => s.units || 0));
  const pctToThresh = sg.next_threshold ? Math.min(100, Math.round((sg.current_units / sg.next_threshold) * 100)) : 100;
  const drivers = lang === 'ur' ? data.trend?.drivers_ur : data.trend?.drivers_en;

  const speakSlabGuard = () => {
    const msg =
      lang === 'ur'
        ? `موجودہ رفتار سے مہینے کے آخر تک ${sg.projected_units} یونٹس ہو سکتے ہیں۔ اگلا سلیب ${sg.next_threshold} یونٹس پر ہے۔ ابھی ${sg.units_to_threshold} یونٹس باقی ہیں۔`
        : `At your current pace, you are projected to reach ${sg.projected_units} units. The next slab threshold is ${sg.next_threshold} units, with ${sg.units_to_threshold} units remaining.`;
    speakBrowserFallback(msg, lang);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('historyTitle')}</h1>
        <p className="text-muted">12-month usage trend, Slab Guard month-end projection, and What-If Simulator.</p>
      </header>

      {/* Slab Guard Card */}
      <section className="rounded-lg border-2 border-primary/30 bg-surface p-6 shadow-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-major/15 px-3 py-0.5 text-xs font-bold text-major">
              <Flame className="h-3.5 w-3.5" />
              <span>SLAB GUARD · PROJECTION</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-ink">
              Projected: <span className="num text-primary">{sg.projected_units} units</span>{' '}
              <span className="text-base font-semibold text-muted">
                (Next cliff: <span className="num">{sg.next_threshold}</span> units)
              </span>
            </h2>
            <p className="text-sm text-muted">{lang === 'ur' ? sg.assumptions_ur : sg.assumptions_en}</p>
          </div>
          <button
            type="button"
            onClick={speakSlabGuard}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-bg px-4 text-sm font-bold text-ink hover:border-primary"
          >
            <Volume2 className="h-4 w-4 text-primary" /> Speak Alert
          </button>
        </div>

        {/* Animated Gauge Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-bold text-muted num">
            <span>Used: {sg.current_units} units ({sg.days_elapsed} days)</span>
            <span>{pctToThresh}% of {sg.next_threshold} cliff</span>
          </div>
          <div className="h-5 w-full overflow-hidden rounded-full bg-bg border border-border">
            <div
              style={{ width: `${pctToThresh}%`, transition: 'width 600ms ease-out' }}
              className={`h-full rounded-full ${
                sg.status === 'over' ? 'bg-critical' : sg.status === 'near' ? 'bg-major' : 'bg-ok'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-md bg-bg p-3 border border-border">
            <div className="text-xs text-muted">Units Left to Cliff</div>
            <div className="font-display text-xl font-extrabold text-ink num">{sg.units_to_threshold}</div>
          </div>
          <div className="rounded-md bg-bg p-3 border border-border">
            <div className="text-xs text-muted">Days Remaining</div>
            <div className="font-display text-xl font-extrabold text-ink num">{sg.remaining_days}</div>
          </div>
          <div className="rounded-md bg-bg p-3 border border-border">
            <div className="text-xs text-muted">Reduce Daily By</div>
            <div className="font-display text-xl font-extrabold text-critical num">
              {sg.daily_reduction_needed ? `${sg.daily_reduction_needed} u/day` : '0 u/day'}
            </div>
          </div>
          <div className="rounded-md bg-bg p-3 border border-border">
            <div className="text-xs text-muted">Projected Bill</div>
            <div className="font-display text-xl font-extrabold text-primary num">
              {formatPKR(sg.projected_bill_pkr)}
            </div>
          </div>
        </div>
      </section>

      {/* 200 kWh Protected Consumer Tariff Monitor (inspired by WTQ Utility Bill Decoder) */}
      {data.trend && (
        <section
          className={`rounded-lg border-2 p-5 shadow-card space-y-4 ${
            data.trend.protected_status === 'PROTECTED'
              ? 'border-ok/50 bg-ok/10'
              : 'border-critical/40 bg-critical/5'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-0.5 text-xs font-extrabold border border-border">
                <span className={data.trend.protected_status === 'PROTECTED' ? 'text-ok' : 'text-critical'}>
                  ● {data.trend.protected_status} CONSUMER STATUS
                </span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-ink">
                200 kWh Protected Tariff Cliff Monitor
              </h2>
              <p className="text-sm text-muted">
                In Pakistan, households staying at or below <strong className="num text-ink">200 kWh</strong> for 6
                consecutive months qualify for lower Protected slab rates. Crossing 200 kWh shifts the household into
                Unprotected slabs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-md bg-surface p-3 border border-border">
              <div className="text-xs text-muted">Subsidy Status</div>
              <div
                className={`font-display text-lg font-extrabold ${
                  data.trend.protected_status === 'PROTECTED' ? 'text-ok' : 'text-critical'
                }`}
              >
                {data.trend.protected_status}
              </div>
            </div>
            <div className="rounded-md bg-surface p-3 border border-border">
              <div className="text-xs text-muted">Months &gt; 200 kWh</div>
              <div className="font-display text-lg font-extrabold text-ink num">
                {data.trend.months_over_200} / {series.length}
              </div>
            </div>
            <div className="rounded-md bg-surface p-3 border border-border">
              <div className="text-xs text-muted">12-Mo Average</div>
              <div className="font-display text-lg font-extrabold text-primary num">
                {data.trend.avg_units} u
              </div>
            </div>
            <div className="rounded-md bg-surface p-3 border border-border">
              <div className="text-xs text-muted">Peak Month</div>
              <div className="font-display text-lg font-extrabold text-ink num">
                {data.trend.peak_month?.month} ({data.trend.peak_month?.units} u)
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 12-Month SVG Bar Chart + Why is it high? */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h3 className="font-display text-lg font-bold text-ink">12-Month Usage (kWh)</h3>
            </div>
            <span className="text-xs font-semibold text-muted num">Median: {data.trend?.median_units} u</span>
          </div>

          <div className="w-full overflow-x-auto" dir="ltr">
            <svg viewBox="0 0 600 220" className="w-full min-w-[440px] h-52" role="img" aria-label="12-month electricity usage bar chart">
              {/* 200-unit slab threshold line */}
              <line
                x1="20"
                x2="580"
                y1={190 - (200 / maxUnits) * 160}
                y2={190 - (200 / maxUnits) * 160}
                stroke="var(--major)"
                strokeDasharray="5 5"
                strokeWidth="1.5"
              />
              <text
                x="568"
                y={184 - (200 / maxUnits) * 160}
                textAnchor="end"
                fill="var(--major)"
                fontSize="11"
                fontWeight="700"
              >
                200u slab
              </text>

              {series.map((s: any, idx: number) => {
                const bw = 34;
                const gap = 12;
                const x = 24 + idx * (bw + gap);
                const h = Math.max(8, (s.units / maxUnits) * 160);
                const y = 190 - h;
                return (
                  <g key={s.bill_id || idx}>
                    <rect
                      x={x}
                      y={y}
                      width={bw}
                      height={h}
                      rx="6"
                      fill={s.is_current ? 'var(--critical)' : 'var(--primary)'}
                      opacity={s.is_current ? 1 : 0.78}
                    />
                    <text x={x + bw / 2} y={y - 5} textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="700">
                      {s.units}
                    </text>
                    <text x={x + bw / 2} y="208" textAnchor="middle" fill="var(--muted)" fontSize="10">
                      {(s.month || '').slice(0, 3)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Why is it high? drivers */}
        <section className="lg:col-span-5 rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-ink">Why is it high?</h3>
          <ul className="space-y-2.5">
            {(drivers || []).map((d: string, i: number) => (
              <li key={i} className="flex items-start gap-2.5 rounded-md bg-bg p-3 text-sm text-ink border border-border">
                <AlertTriangle className="h-4 w-4 text-major shrink-0 mt-0.5" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Link
              to="/verdict/bill-demo-nov-red"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary-tint px-4 text-sm font-bold text-primary hover:bg-primary hover:text-primary-on transition-colors"
            >
              Inspect Nov 2026 Audit →
            </Link>
          </div>
        </section>
      </div>

      {/* A2: What-If Simulator */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-primary" />
              <h2 className="font-display text-xl font-bold text-ink">{t('whatIfTitle')}</h2>
            </div>
            <p className="text-sm text-muted">{t('whatIfSubtitle')}</p>
          </div>
          <span className="rounded-full bg-primary-tint px-3 py-1 text-xs font-bold text-primary">
            Engine Projection · SAMPLE
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm font-semibold mb-1.5">
                <label htmlFor="ac-slider">AC usage change (hours/day)</label>
                <span className="font-bold text-primary num">{acDelta > 0 ? `+${acDelta}` : acDelta} hrs/day</span>
              </div>
              <input
                id="ac-slider"
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={acDelta}
                onChange={(e) => setAcDelta(Number(e.target.value))}
                className="w-full h-3 accent-primary cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm font-semibold mb-1.5">
                <label htmlFor="save-slider">Extra units saved per day (fans/lights/iron)</label>
                <span className="font-bold text-ok num">-{unitsSaved} u/day</span>
              </div>
              <input
                id="save-slider"
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={unitsSaved}
                onChange={(e) => setUnitsSaved(Number(e.target.value))}
                className="w-full h-3 accent-primary cursor-pointer"
              />
            </div>
          </div>

          {whatIf && (
            <div className="rounded-md border border-border bg-bg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Projected Monthly Units</span>
                <span className="font-display text-2xl font-extrabold text-ink num whitespace-nowrap">
                  {whatIf.projected_units} u{' '}
                  <span className="text-sm font-semibold text-muted">(from {whatIf.base_units} u)</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Projected Bill</span>
                <span className="font-display text-2xl font-extrabold text-primary num">
                  {formatPKR(whatIf.projected_bill_pkr)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="text-sm font-semibold text-ink">Estimated Monthly Difference</span>
                <span
                  className={`font-display text-lg font-extrabold num ${
                    Number(whatIf.bill_delta_pkr) <= 0 ? 'text-ok' : 'text-critical'
                  }`}
                >
                  {Number(whatIf.bill_delta_pkr) <= 0 ? '' : '+'}
                  {formatPKR(whatIf.bill_delta_pkr)}
                </span>
              </div>
              {whatIf.slab_changed && (
                <div className="inline-flex items-center gap-1.5 rounded bg-ok/15 px-3 py-1 text-xs font-bold text-ok">
                  <CheckCircle2 className="h-4 w-4" /> Slab changed: {whatIf.base_slab} → {whatIf.projected_slab}
                </div>
              )}
              <p className="text-xs text-muted">{whatIf.assumptions}</p>
            </div>
          )}
        </div>
      </section>

      <DisclaimerBar />
    </div>
  );
};
