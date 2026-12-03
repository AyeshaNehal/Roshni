import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sliders, TrendingUp, Volume2, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, formatPKR, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const HistoryPage: React.FC = () => {
  const { lang, t } = useAppPrefs();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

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
          rulepack_id: 'lesco_nepra_2026',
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
        <div className="h-52 animate-pulse rounded-lg bg-surface border border-border" />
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
    <div className="space-y-8">
      <header className="space-y-1.5">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
          12-Month Analytics · Slab Guard · Projections
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">{t('historyTitle')}</h1>
      </header>

      {/* Slab Guard — Refined Editorial Card */}
      <section data-tour="slab-guard" className="rounded-lg border border-border bg-surface p-6 shadow-card space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-major">
              <span className="h-2 w-2 rounded-full bg-major" />
              <span>Slab Guard · Month-End Projection</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
              Projected <span className="font-mono text-primary num">{sg.projected_units} u</span>{' '}
              <span className="font-sans text-sm font-normal text-muted">
                against <span className="font-mono text-ink num">{sg.next_threshold} u</span> cliff
              </span>
            </h2>
            <p className="text-[13.5px] text-muted max-w-2xl">
              {lang === 'ur' ? sg.assumptions_ur : sg.assumptions_en}
            </p>
          </div>
          <button
            type="button"
            onClick={speakSlabGuard}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-ink hover:border-primary/40 transition-colors"
          >
            <Volume2 className="h-3.5 w-3.5 text-primary" /> Speak Alert
          </button>
        </div>

        {/* Hairline Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-[12px] text-muted font-mono num">
            <span>Used: {sg.current_units} u ({sg.days_elapsed} days)</span>
            <span>{pctToThresh}% of {sg.next_threshold} cliff</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg border border-border">
            <div
              style={{ width: `${pctToThresh}%`, transition: 'width 600ms ease-out' }}
              className={`h-full rounded-full ${
                sg.status === 'over' ? 'bg-critical' : sg.status === 'near' ? 'bg-major' : 'bg-ok'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-border pt-4">
          <div>
            <div className="text-[11.5px] uppercase tracking-wider text-muted">Units Left</div>
            <div className="mt-1 font-mono text-xl font-semibold text-ink num">{sg.units_to_threshold}</div>
          </div>
          <div>
            <div className="text-[11.5px] uppercase tracking-wider text-muted">Days Left</div>
            <div className="mt-1 font-mono text-xl font-semibold text-ink num">{sg.remaining_days}</div>
          </div>
          <div>
            <div className="text-[11.5px] uppercase tracking-wider text-muted">Daily Trim</div>
            <div className="mt-1 font-mono text-xl font-semibold text-critical num">
              {sg.daily_reduction_needed ? `${sg.daily_reduction_needed} u/d` : '0 u/d'}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] uppercase tracking-wider text-muted">Projected Bill</div>
            <div className="mt-1 font-mono text-xl font-semibold text-primary num">
              {formatPKR(sg.projected_bill_pkr)}
            </div>
          </div>
        </div>
      </section>

      {/* 200 kWh Protected Consumer Tariff Cliff Monitor */}
      {data.trend && (
        <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                200 kWh Protected Tariff Monitor
              </h2>
              <p className="text-[13.5px] text-muted mt-0.5">
                Staying ≤ <span className="font-mono text-ink num">200 kWh</span> for 6 consecutive months preserves Protected slab pricing.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                data.trend.protected_status === 'PROTECTED' ? 'text-ok' : 'text-critical'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  data.trend.protected_status === 'PROTECTED' ? 'bg-ok' : 'bg-critical'
                }`}
              />
              {data.trend.protected_status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-border pt-4">
            <div>
              <div className="text-[11.5px] uppercase tracking-wider text-muted">Status</div>
              <div
                className={`mt-1 text-[15px] font-semibold ${
                  data.trend.protected_status === 'PROTECTED' ? 'text-ok' : 'text-critical'
                }`}
              >
                {data.trend.protected_status}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] uppercase tracking-wider text-muted">Months &gt; 200 u</div>
              <div className="mt-1 font-mono text-[15px] font-semibold text-ink num">
                {data.trend.months_over_200} / {series.length}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] uppercase tracking-wider text-muted">12-Mo Average</div>
              <div className="mt-1 font-mono text-[15px] font-semibold text-primary num">
                {data.trend.avg_units} u
              </div>
            </div>
            <div>
              <div className="text-[11.5px] uppercase tracking-wider text-muted">Peak Month</div>
              <div className="mt-1 font-mono text-[15px] font-semibold text-ink num">
                {data.trend.peak_month?.month} ({data.trend.peak_month?.units}u)
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 12-Month Chart + Drivers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-4">
          <div className="flex items-baseline justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h3 className="font-serif text-lg font-semibold text-ink">12-Month Usage (kWh)</h3>
            </div>
            <span className="font-mono text-[12px] text-muted num">Median {data.trend?.median_units} u</span>
          </div>

          <div className="w-full overflow-x-auto" dir="ltr">
            <svg viewBox="0 0 600 220" className="w-full min-w-[440px] h-52" role="img" aria-label="12-month electricity usage bar chart">
              <line
                x1="20"
                x2="580"
                y1={190 - (200 / maxUnits) * 160}
                y2={190 - (200 / maxUnits) * 160}
                stroke="var(--major)"
                strokeDasharray="4 4"
                strokeWidth="1.25"
              />
              <text
                x="568"
                y={184 - (200 / maxUnits) * 160}
                textAnchor="end"
                fill="var(--major)"
                fontSize="10.5"
                fontWeight="600"
              >
                200u slab
              </text>

              {series.map((s: any, idx: number) => {
                const bw = 30;
                const gap = 16;
                const x = 26 + idx * (bw + gap);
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
                      fill={s.is_current ? 'var(--critical)' : s.units <= 200 ? 'var(--ok)' : 'var(--primary)'}
                      opacity={s.is_current ? 0.95 : 0.72}
                    />
                    <text x={x + bw / 2} y={y - 6} textAnchor="middle" fill="var(--ink)" fontSize="10" fontWeight="600">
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

        <section className="lg:col-span-5 rounded-lg border border-border bg-surface p-6 shadow-subtle flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="font-serif text-lg font-semibold text-ink">Why is it high?</h3>
            <ul className="divide-y divide-border">
              {(drivers || []).map((d: string, i: number) => (
                <li key={i} className="py-3 first:pt-0 last:pb-0 text-[13.5px] leading-relaxed text-ink/90">
                  {d}
                </li>
              ))}
            </ul>
          </div>
          <Link
            to="/verdict/bill-demo-nov-red"
            className="inline-flex min-h-[40px] items-center justify-between rounded-full border border-border bg-bg px-4 text-[13px] font-medium text-primary hover:border-primary/40 transition-colors"
          >
            <span>Inspect November Audit</span>
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </section>
      </div>

      {/* A2: What-If Simulator */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              <h2 className="font-serif text-xl font-semibold text-ink">{t('whatIfTitle')}</h2>
            </div>
            <p className="text-[13.5px] text-muted mt-0.5">{t('whatIfSubtitle')}</p>
          </div>
          <span className="font-mono text-[11.5px] text-muted">Engine Projection · SAMPLE</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-[13.5px] mb-2">
                <label htmlFor="ac-slider" className="font-medium text-ink">AC usage change</label>
                <span className="font-mono font-semibold text-primary num">
                  {acDelta > 0 ? `+${acDelta}` : acDelta} hrs/day
                </span>
              </div>
              <input
                id="ac-slider"
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={acDelta}
                onChange={(e) => setAcDelta(Number(e.target.value))}
                className="w-full h-1.5 accent-primary cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13.5px] mb-2">
                <label htmlFor="save-slider" className="font-medium text-ink">Extra daily savings</label>
                <span className="font-mono font-semibold text-ok num">-{unitsSaved} u/day</span>
              </div>
              <input
                id="save-slider"
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={unitsSaved}
                onChange={(e) => setUnitsSaved(Number(e.target.value))}
                className="w-full h-1.5 accent-primary cursor-pointer"
              />
            </div>
          </div>

          {whatIf && (
            <div className="rounded-md border border-border bg-bg/60 p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] uppercase tracking-wider text-muted">Projected Units</span>
                <span className="font-mono text-xl font-semibold text-ink num whitespace-nowrap">
                  {whatIf.projected_units} u{' '}
                  <span className="text-xs font-normal text-muted">(from {whatIf.base_units} u)</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] uppercase tracking-wider text-muted">Projected Bill</span>
                <span className="font-mono text-xl font-semibold text-primary num">
                  {formatPKR(whatIf.projected_bill_pkr)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-border pt-2.5">
                <span className="text-[13px] text-muted">Monthly Change</span>
                <span
                  className={`font-mono text-base font-semibold num ${
                    Number(whatIf.bill_delta_pkr) <= 0 ? 'text-ok' : 'text-critical'
                  }`}
                >
                  {Number(whatIf.bill_delta_pkr) <= 0 ? '' : '+'}
                  {formatPKR(whatIf.bill_delta_pkr)}
                </span>
              </div>
              {whatIf.slab_changed && (
                <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {whatIf.base_slab} → {whatIf.projected_slab}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <DisclaimerBar />
    </div>
  );
};
