import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Gauge, Upload, AlertOctagon, CheckCircle2, ArrowRight, Keyboard } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, compressImageFile } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const MeterCheckPage: React.FC = () => {
  const { billId = 'bill-demo-nov-red' } = useParams<{ billId: string }>();
  const { lang, t, showToast } = useAppPrefs();

  const [samples, setSamples] = useState<any[]>([]);
  const [typedDigits, setTypedDigits] = useState('');
  const [takenAt, setTakenAt] = useState('2026-11-24');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [bill, setBill] = useState<any | null>(null);

  useEffect(() => {
    apiJson('/api/samples').then((d) => setSamples(d.meter_samples || [])).catch(() => {});
    apiJson(`/api/bills/${billId}`).then((d) => setBill(d.bill)).catch(() => {});
  }, [billId]);

  const runSampleMeter = async (sample: any) => {
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('bill_id', billId);
      fd.append('household_id', 'demo-house-1');
      fd.append('sample_filename', sample.filename);
      fd.append('taken_at', sample.taken_at || takenAt);
      const data = await apiJson('/api/meter-checks', { method: 'POST', body: fd });
      setResult(data);
      showToast('Meter Check (C10) completed');
    } finally {
      setSubmitting(false);
    }
  };

  const runTypedMeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedDigits.trim()) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('bill_id', billId);
      fd.append('household_id', 'demo-house-1');
      fd.append('typed_register', typedDigits.trim());
      fd.append('taken_at', takenAt);
      const data = await apiJson('/api/meter-checks', { method: 'POST', body: fd });
      setResult(data);
      showToast('Typed meter reading checked (C10)');
    } finally {
      setSubmitting(false);
    }
  };

  const runUploadMeter = async (file: File) => {
    setSubmitting(true);
    try {
      const compressed = await compressImageFile(file, 1600);
      const fd = new FormData();
      fd.append('bill_id', billId);
      fd.append('household_id', 'demo-house-1');
      fd.append('file', compressed);
      fd.append('taken_at', takenAt);
      const data = await apiJson('/api/meter-checks', { method: 'POST', body: fd });
      setResult(data);
      showToast('Meter photo read & verified');
    } finally {
      setSubmitting(false);
    }
  };

  const billReading = bill?.extraction?.current_reading?.value;
  const billDate = bill?.extraction?.current_reading_date?.value;

  return (
    <div className="space-y-6">
      <header data-tour="meter-header" className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('meterTitle')}</h1>
        <div className="rounded-lg border-2 border-primary/30 bg-primary-tint/50 p-4 flex items-start gap-3">
          <Gauge className="h-6 w-6 text-primary shrink-0 mt-0.5" />
          <div>
            <div className="font-display text-lg font-bold text-ink">{t('meterHint')}</div>
            <p className="text-sm text-muted">{t('meterExplain')}</p>
            {billReading && (
              <p className="mt-1 text-sm font-semibold text-primary">
                Current bill claims reading <span className="num">{Number(billReading).toLocaleString()}</span> on{' '}
                <span className="num">{billDate}</span>.
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Result Banner */}
      {result && (
        <section
          className={`rounded-lg border-2 p-5 shadow-card space-y-3 ${
            result.c10_finding?.severity === 'Critical'
              ? 'border-critical bg-critical/10'
              : result.meter?.register == null
              ? 'border-evidence bg-evidence/15'
              : 'border-ok bg-ok/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {result.c10_finding?.severity === 'Critical' ? (
                <AlertOctagon className="h-7 w-7 text-critical" />
              ) : (
                <CheckCircle2 className="h-7 w-7 text-ok" />
              )}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-muted">
                  Meter Register Read: <span className="num text-ink">{result.meter?.register ?? 'Unclear — use typed fallback'}</span> · Confidence{' '}
                  <span className="num">{Math.round((result.meter?.confidence ?? 0) * 100)}%</span>
                </div>
                <h2 className="font-display text-xl font-extrabold text-ink">
                  {result.c10_finding
                    ? lang === 'ur'
                      ? result.c10_finding.title_ur
                      : result.c10_finding.title_en
                    : result.meter?.register == null
                    ? 'Photo too blurry — please type the 5 or 6 digits below'
                    : 'Consistent: physical meter has passed the billed reading'}
                </h2>
              </div>
            </div>
            <Link
              to={`/verdict/${billId}`}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-on"
            >
              <span>See updated Verdict</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>
          {result.c10_finding && (
            <p className="text-base text-ink">
              {lang === 'ur' ? result.c10_finding.explanation_ur : result.c10_finding.explanation_en}
            </p>
          )}
        </section>
      )}

      {/* Sample Meter Photos + Upload + Typed Fallback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">Test with Fictional Meter Photos</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {samples.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={submitting}
                onClick={() => runSampleMeter(m)}
                className="overflow-hidden rounded-md border border-border bg-surface text-start shadow-card hover:border-primary transition-all"
              >
                <img src={m.image_url} alt={m.label} className="h-32 w-full object-cover bg-[#11142B]" />
                <div className="p-3 space-y-1">
                  <div className="font-display text-base font-extrabold text-ink num">
                    {m.blurry ? 'Blurry display' : `kWh ${m.register}`}
                  </div>
                  <div className="text-xs text-muted">{m.label}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {/* Upload real photo */}
          <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-surface p-5 text-center hover:border-primary">
            <Upload className="h-7 w-7 text-primary" />
            <span className="font-display font-bold text-ink">Upload a meter photo</span>
            <span className="text-xs text-muted">Compressed to 1600px automatically before Reader inspects digits</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) runUploadMeter(f);
              }}
            />
          </label>

          {/* Typed fallback */}
          <form onSubmit={runTypedMeter} className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-primary" />
              <h3 className="font-display text-base font-bold text-ink">{t('typeReadingFallback')}</h3>
            </div>
            <div>
              <label htmlFor="typed-reg" className="block text-xs font-bold text-muted mb-1">
                Meter Register (kWh digits)
              </label>
              <input
                id="typed-reg"
                type="number"
                placeholder="e.g. 41512"
                value={typedDigits}
                onChange={(e) => setTypedDigits(e.target.value)}
                className="w-full min-h-[48px] rounded-sm border border-border bg-bg px-3 text-lg font-bold text-ink num"
              />
            </div>
            <div>
              <label htmlFor="meter-date" className="block text-xs font-bold text-muted mb-1">
                Photo / Reading Date
              </label>
              <input
                id="meter-date"
                type="date"
                value={takenAt}
                onChange={(e) => setTakenAt(e.target.value)}
                className="w-full min-h-[48px] rounded-sm border border-border bg-bg px-3 text-sm font-semibold text-ink num"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !typedDigits}
              className="flex min-h-[48px] w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-bold text-primary-on hover:bg-primary-strong disabled:opacity-50"
            >
              {submitting ? 'Checking C10…' : 'Test Typed Reading (C10)'}
            </button>
          </form>
        </div>
      </div>

      <DisclaimerBar />
    </div>
  );
};
