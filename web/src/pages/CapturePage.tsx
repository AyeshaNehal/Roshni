import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Upload, Volume2, Loader2, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, compressImageFile, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

interface CityItem {
  city: string;
  province: string;
  disco_code: string;
  disco_name: string;
  rulepack_id: string;
  helpline: string;
  featured: boolean;
}

export const CapturePage: React.FC = () => {
  const { lang, city, setCity, t, showToast } = useAppPrefs();
  const navigate = useNavigate();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [spokenGuide, setSpokenGuide] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [samples, setSamples] = useState<any[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiJson('/api/samples')
      .then((d) => setSamples(d.sample_bills || []))
      .catch(() => {});
    apiJson('/api/cities')
      .then((d) => setCities(d.cities || []))
      .catch(() => {});
    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const selectedCity = cities.find((c) => c.city === city) || cities[0] || null;
  const featuredCities = cities.filter((c) => c.featured);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      if (spokenGuide) {
        speakBrowserFallback(t('cameraGuidanceReady'), lang);
      }
    } catch {
      setError('Camera permission unavailable in this browser. Use Upload or pick a fictional sample bill below.');
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1080;
    canvas.height = videoRef.current.videoHeight || 1440;
    canvas.getContext('2d')?.drawImage(videoRef.current, 0, 0);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const file = new File([blob], 'captured_bill.jpg', { type: 'image/jpeg' });
        await submitFile(file);
      },
      'image/jpeg',
      0.88
    );
  };

  const submitFile = async (rawFile: File) => {
    setError(null);
    setScanning(true);
    setScanPreview(URL.createObjectURL(rawFile));
    try {
      const compressed = await compressImageFile(rawFile, 1600);
      const fd = new FormData();
      fd.append('file', compressed);
      fd.append('household_id', 'demo-house-1');
      if (selectedCity) {
        fd.append('city', selectedCity.city);
        fd.append('rulepack_id', selectedCity.rulepack_id);
      }
      const data = await apiJson('/api/bills', { method: 'POST', body: fd });
      showToast(`Bill extracted using ${selectedCity?.disco_code || 'NEPRA'} rules`);
      navigate(`/confirm/${data.bill.id}`);
    } catch (e: any) {
      setError(e.message || 'Could not read bill. Please try again.');
      setScanning(false);
    }
  };

  const submitSample = async (sample: any) => {
    setError(null);
    setScanning(true);
    setScanPreview(sample.image_url);
    try {
      const fd = new FormData();
      fd.append('sample_filename', sample.filename);
      fd.append('household_id', 'demo-house-1');
      if (selectedCity) {
        fd.append('city', selectedCity.city);
        fd.append('rulepack_id', selectedCity.rulepack_id);
      }
      await new Promise((r) => setTimeout(r, 700));
      const data = await apiJson('/api/bills', { method: 'POST', body: fd });
      showToast(`Sample extracted with ${selectedCity?.disco_code || 'NEPRA'} tariff rules`);
      navigate(`/confirm/${data.bill.id}`);
    } catch (e: any) {
      setError(e.message || 'Upload failed');
      setScanning(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
            Step 1: City &amp; Provider · Step 2: Bill Photo
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">{t('captureTitle')}</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !spokenGuide;
            setSpokenGuide(next);
            if (next) speakBrowserFallback(t('cameraGuidanceReady'), lang);
          }}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition-colors ${
            spokenGuide ? 'border-primary bg-primary-tint text-primary' : 'border-border bg-surface text-ink'
          }`}
        >
          <Volume2 className="h-4 w-4" />
          <span>{t('spokenGuidance')}</span>
        </button>
      </header>

      {/* Step 1: Select City -> Auto-Match Official DISCO & NEPRA Rules */}
      <section data-tour="city-selector" className="rounded-lg border border-border bg-surface p-5 sm:p-6 shadow-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                1. Choose your city
              </h2>
              <p className="text-[13px] text-muted">
                We apply your exact regional electricity provider&apos;s NEPRA tariff &amp; complaint office.
              </p>
            </div>
          </div>

          <select
            aria-label="Select your city in Pakistan"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="min-h-[44px] rounded-full border border-border bg-bg px-4 text-[14px] font-medium text-ink focus:border-primary"
          >
            {cities.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} — {c.disco_code} ({c.province})
              </option>
            ))}
          </select>
        </div>

        {/* Quick Major City Chips */}
        <div className="flex flex-wrap gap-1.5">
          {featuredCities.map((c) => {
            const active = c.city === city;
            return (
              <button
                key={c.city}
                type="button"
                onClick={() => setCity(c.city)}
                className={`min-h-[36px] rounded-full border px-3.5 py-1 text-[12.5px] font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-on'
                    : 'border-border bg-bg/60 text-ink/85 hover:border-primary/40'
                }`}
              >
                {c.city} <span className="opacity-75">· {c.disco_code}</span>
              </button>
            );
          })}
        </div>

        {/* Matched Official Provider Strip */}
        {selectedCity && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-[13px]">
            <div className="flex items-center gap-2 text-ink">
              <ShieldCheck className="h-4 w-4 text-ok shrink-0" />
              <span>
                Active Provider: <strong>{selectedCity.disco_name}</strong>
              </span>
            </div>
            <span className="font-mono text-[12px] text-muted num">
              Helpline: {selectedCity.helpline}
            </span>
          </div>
        )}
      </section>

      {error && (
        <div role="alert" className="rounded-md border border-critical/50 bg-critical/5 p-4 text-sm font-medium text-critical">
          {error}
        </div>
      )}

      {/* Step 2: Camera Guide + Scan Sweep + Fictional Sample Bills */}
      <div data-tour="bill-scanner" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="relative overflow-hidden rounded-lg border border-border bg-[#0D1020] aspect-[3/4] max-h-[500px] w-full flex items-center justify-center shadow-card">
            {scanning && scanPreview ? (
              <>
                <img src={scanPreview} alt="Scanning bill" className="h-full w-full object-contain opacity-85" />
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-evidence/75 to-transparent animate-scan-sweep"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-4 bottom-4 rounded-md bg-surface/95 p-3.5 shadow-card flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />
                  <div className="text-[13.5px] font-medium text-ink">
                    Reader agent extracting fields for {selectedCity?.disco_code || 'DISCO'}…
                  </div>
                </div>
              </>
            ) : cameraActive ? (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-6 rounded-md border-2 border-dashed border-evidence/90" />
                <div className="absolute bottom-4 inset-x-4 rounded-md bg-black/75 px-4 py-2.5 text-center text-sm font-medium text-white">
                  {t('cameraGuidanceReady')}
                </div>
              </>
            ) : (
              <div className="p-8 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-evidence">
                  <Camera className="h-6 w-6" />
                </div>
                <p className="text-[15px] text-white/90">{t('captureHint')}</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2 text-[13.5px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
                  >
                    <Camera className="h-4 w-4" /> Start Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2 text-[13.5px] font-medium text-white hover:bg-white/20 transition-colors"
                  >
                    <Upload className="h-4 w-4" /> {t('uploadInstead')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) submitFile(f);
            }}
          />

          {cameraActive && !scanning && (
            <button
              type="button"
              onClick={captureFromCamera}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-medium text-primary-on shadow-card"
            >
              <Camera className="h-5 w-5" /> {t('captureBtn')}
            </button>
          )}
        </div>

        {/* Authentic DISCO Sample Bills */}
        <div className="lg:col-span-6 space-y-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">{t('trySampleBill')}</h2>
            <p className="text-[13.5px] text-muted mt-0.5">
              LESCO, IESCO &amp; K-Electric demo bills computed with real NEPRA 2026 tariffs (fictional consumers).
            </p>
          </div>

          <div className="rounded-lg border border-border bg-surface shadow-subtle divide-y divide-border overflow-hidden">
            {samples.map((s) => {
              const isClean = (s.planted_errors || []).length === 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={scanning}
                  onClick={() => submitSample(s)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start hover:bg-bg/70 transition-colors disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-ink capitalize truncate">
                      {s.filename.replace('.png', '').replace(/_/g, ' ')}
                    </div>
                    <div className="text-[12px] text-muted">
                      {s.billing_month} · <span className="font-mono num">{s.units_billed} u</span> ·{' '}
                      <span className="font-mono text-ink num">PKR {Number(s.total_payable).toLocaleString()}</span>
                    </div>
                  </div>
                  {isClean ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-ok shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Clean
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] font-semibold text-critical shrink-0">
                      {(s.planted_errors || []).join(', ')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <DisclaimerBar rulepackLabel={selectedCity ? `${selectedCity.disco_code} · 2026.1-NEPRA` : '2026.1-NEPRA'} />
    </div>
  );
};
