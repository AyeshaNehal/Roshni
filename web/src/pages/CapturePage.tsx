import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Upload, Volume2, Sparkles, Loader2, CheckCircle2 } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, compressImageFile, speakBrowserFallback } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const CapturePage: React.FC = () => {
  const { lang, t, showToast } = useAppPrefs();
  const navigate = useNavigate();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [spokenGuide, setSpokenGuide] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [samples, setSamples] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiJson('/api/samples')
      .then((d) => setSamples(d.sample_bills || []))
      .catch(() => {});
    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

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
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'captured_bill.jpg', { type: 'image/jpeg' });
      await submitFile(file);
    }, 'image/jpeg', 0.88);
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
      const data = await apiJson('/api/bills', { method: 'POST', body: fd });
      showToast('Bill extracted by Reader agent');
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
      // Brief pause so the signature light-sweep scan animation is visible
      await new Promise((r) => setTimeout(r, 750));
      const data = await apiJson('/api/bills', { method: 'POST', body: fd });
      showToast('Sample bill extracted with bounding boxes');
      navigate(`/confirm/${data.bill.id}`);
    } catch (e: any) {
      setError(e.message || 'Upload failed');
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('captureTitle')}</h1>
          <p className="text-muted">{t('captureHint')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !spokenGuide;
            setSpokenGuide(next);
            if (next) speakBrowserFallback(t('cameraGuidanceReady'), lang);
          }}
          className={`inline-flex min-h-[48px] items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold ${
            spokenGuide ? 'border-primary bg-primary-tint text-primary' : 'border-border bg-surface text-ink'
          }`}
        >
          <Volume2 className="h-4 w-4" />
          <span>{t('spokenGuidance')}</span>
        </button>
      </header>

      {error && (
        <div role="alert" className="rounded-md border border-critical bg-critical/10 p-4 text-sm font-medium text-critical">
          {error}
        </div>
      )}

      {/* Signature Moment #2 & #3: Camera Guide + Bill Scan Light Sweep */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="relative overflow-hidden rounded-lg border-2 border-border bg-[#0D1020] aspect-[3/4] max-h-[520px] w-full flex items-center justify-center">
            {scanning && scanPreview ? (
              <>
                <img src={scanPreview} alt="Scanning bill" className="h-full w-full object-contain opacity-85" />
                {/* Animated light sweep across the bill */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-evidence/75 to-transparent animate-scan-sweep"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-4 bottom-4 rounded-md bg-surface/95 p-3.5 shadow-card flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />
                  <div className="text-sm font-semibold text-ink">
                    Reader agent extracting fields, confidences &amp; bounding boxes…
                  </div>
                </div>
              </>
            ) : cameraActive ? (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                {/* Edge guide overlay */}
                <div className="pointer-events-none absolute inset-6 rounded-md border-2 border-dashed border-evidence/90" />
                <div className="absolute bottom-4 inset-x-4 rounded-md bg-black/75 px-4 py-2.5 text-center text-sm font-semibold text-white">
                  {t('cameraGuidanceReady')}
                </div>
              </>
            ) : (
              <div className="p-8 text-center space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 text-evidence">
                  <Camera className="h-8 w-8" />
                </div>
                <p className="text-base font-medium text-white/90">{t('captureHint')}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-on hover:bg-primary-strong"
                  >
                    <Camera className="h-4 w-4" /> Start Camera Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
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
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-lg bg-primary text-base font-bold text-primary-on shadow-card"
            >
              <Camera className="h-5 w-5" /> {t('captureBtn')}
            </button>
          )}
        </div>

        {/* Fictional Sample Bills Picker (all 7 layouts) */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-bold text-ink">{t('trySampleBill')}</h2>
          </div>
          <p className="text-sm text-muted">
            Fictional Pakistani electricity bills with planted errors (C1–C7 + prompt injection test) and one clean bill.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {samples.map((s) => {
              const isClean = (s.planted_errors || []).length === 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={scanning}
                  onClick={() => submitSample(s)}
                  className="flex flex-col justify-between rounded-md border border-border bg-surface p-3.5 text-start shadow-card transition-all hover:border-primary active:scale-[0.99] disabled:opacity-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-sm font-bold text-ink">
                      {s.filename.replace('.png', '').replace(/_/g, ' ')}
                    </span>
                    {isClean ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
                    ) : (
                      <span className="rounded bg-critical/15 px-1.5 py-0.5 text-[11px] font-bold text-critical">
                        {(s.planted_errors || []).join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted">
                    <span>{s.billing_month} · <span className="num">{s.units_billed} u</span></span>
                    <span className="font-bold text-ink num">PKR {Number(s.total_payable).toLocaleString()}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <DisclaimerBar />
    </div>
  );
};
