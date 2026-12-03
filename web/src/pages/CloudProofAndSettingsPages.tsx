import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Users,
  Moon,
  Sun,
  Type,
  Contrast,
  RotateCcw,
  Activity,
  Volume2,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson } from '@/lib/api';
import { DisclaimerBar } from '@/components/Layout';

export const CloudProofPage: React.FC = () => {
  const { t, setTraceOpen } = useAppPrefs();
  const [proof, setProof] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiJson('/api/cloud-proof')
      .then(setProof)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !proof) {
    return <div className="h-80 animate-pulse rounded-lg bg-surface border border-border" />;
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
            Google Cloud Credits &amp; Telemetry
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">{t('cloudProofTitle')}</h1>
        </div>
        <button
          type="button"
          onClick={() => setTraceOpen(true)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-primary px-5 text-[13.5px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
        >
          <Activity className="h-4 w-4" /> Open Live Trace
        </button>
      </header>

      {/* Clean KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-lg border border-border bg-surface p-5 shadow-subtle">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted">GCP Project</div>
          <div className="mt-1 font-mono text-[13.5px] font-semibold text-ink break-words num">{proof.project_id}</div>
          <div className="text-[11.5px] text-muted mt-0.5">Vertex AI: {proof.vertex_ai_mode ? 'On' : 'API Key'}</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted">Active Models</div>
          <div className="mt-1 font-mono text-[14px] font-semibold text-primary num">{proof.model_fast}</div>
          <div className="text-[11.5px] text-muted mt-0.5 font-mono num">{proof.model_smart}</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted">Cost / Audit</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-ok num">
            ${proof.estimated_cost_per_audit_usd}
          </div>
          <div className="text-[11.5px] text-muted mt-0.5 font-mono num">≈ PKR {proof.estimated_cost_per_audit_pkr}</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted">Traces</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-ink num">{proof.total_traces}</div>
          <div className="text-[11.5px] text-muted mt-0.5 font-mono num">{proof.total_audits} audits</div>
        </div>
      </div>

      {/* Hairline Services Ledger */}
      <section data-tour="cloud-services" className="rounded-lg border border-border bg-surface shadow-subtle overflow-hidden">
        <div className="border-b border-border px-6 py-4">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Services in Use <span className="font-mono text-sm font-normal text-muted">({proof.services?.length})</span>
          </h2>
        </div>
        <div className="divide-y divide-border">
          {(proof.services || []).map((svc: any) => (
            <div key={svc.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14.5px] font-semibold text-ink">{svc.name}</span>
                  <code className="font-mono text-[11px] text-muted">{svc.code_ref}</code>
                </div>
                <p className="text-[13px] text-muted">{svc.purpose}</p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="font-mono text-[13px] text-ink num">{svc.requests} ops</span>
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {svc.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <DisclaimerBar />
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { lang, setLang, theme, setTheme, textSize, setTextSize, contrast, setContrast, city, setCity, voiceGuide, setVoiceGuide, t, showToast } = useAppPrefs();
  const [family, setFamily] = useState<any | null>(null);
  const [cities, setCities] = useState<any[]>([]);
  const [memberName, setMemberName] = useState('');
  const [resetting, setResetting] = useState(false);

  const loadFamily = () => {
    apiJson('/api/family/demo-house-1').then(setFamily).catch(() => {});
  };

  useEffect(() => {
    loadFamily();
    apiJson('/api/cities').then((d) => setCities(d.cities || [])).catch(() => {});
  }, []);

  const addFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    await apiJson('/api/family/demo-house-1/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: memberName.trim(), consent_granted: true }),
    });
    setMemberName('');
    loadFamily();
    showToast('Family follower added (parent still approves all complaints)');
  };

  const resetDemo = async () => {
    setResetting(true);
    try {
      await apiJson('/api/demo/reset', { method: 'POST' });
      loadFamily();
      showToast('Demo household recreated cleanly');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
          Accessibility · Urdu RTL · Family Consent
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">Preferences</h1>
      </header>

      {/* Accessibility & Display */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-6">
        <div className="space-y-2.5">
          <h2 className="font-serif text-lg font-semibold text-ink">City &amp; Electricity Provider</h2>
          <p className="text-[13px] text-muted">
            Automatically selects K-Electric (Karachi), LESCO (Lahore), IESCO (Islamabad/Rawalpindi), FESCO, MEPCO, GEPCO, HESCO, SEPCO, PESCO, or QESCO.
          </p>
          <select
            aria-label="Home city and electricity provider"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              showToast(`City updated to ${e.target.value}`);
            }}
            className="w-full sm:w-auto min-h-[44px] rounded-full border border-border bg-bg px-4 text-[14px] font-medium text-ink"
          >
            {cities.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} — {c.disco_code} ({c.province})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5 border-t border-border pt-5">
          <h2 className="font-serif text-lg font-semibold text-ink">Language &amp; Direction</h2>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['ur', 'اردو (RTL)'],
              ['roman', 'Roman Urdu'],
              ['en', 'English'],
            ] as const).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`min-h-[44px] rounded-full border text-[13.5px] font-medium transition-colors ${
                  lang === code
                    ? 'border-primary bg-primary text-primary-on'
                    : 'border-border bg-bg text-ink hover:border-primary/40'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-border pt-5">
          <button
            type="button"
            onClick={() => {
              const next = !voiceGuide;
              setVoiceGuide(next);
              showToast(next ? 'Blind-Friendly Voice Guide ON' : 'Voice Guide OFF');
            }}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full border px-4 text-[13.5px] font-medium transition-colors ${
              voiceGuide
                ? 'border-primary bg-primary-tint text-primary'
                : 'border-border bg-bg text-ink hover:border-primary/40'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>{voiceGuide ? 'Voice Guide: ON' : 'Voice Guide: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-border bg-bg px-4 text-[13.5px] font-medium text-ink hover:border-primary/40 transition-colors"
          >
            {theme === 'light' ? <Moon className="h-4 w-4 text-primary" /> : <Sun className="h-4 w-4 text-evidence" />}
            <span>{theme === 'light' ? 'Light theme' : 'Dark theme'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTextSize(textSize === 'normal' ? 'large' : 'normal')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full border px-4 text-[13.5px] font-medium transition-colors ${
              textSize === 'large'
                ? 'border-primary bg-primary-tint text-primary'
                : 'border-border bg-bg text-ink hover:border-primary/40'
            }`}
          >
            <Type className="h-4 w-4" />
            <span>{textSize === 'large' ? 'Large text (20px)' : 'Standard text'}</span>
          </button>

          <button
            type="button"
            onClick={() => setContrast(contrast === 'normal' ? 'high' : 'normal')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full border px-4 text-[13.5px] font-medium transition-colors ${
              contrast === 'high'
                ? 'border-primary bg-primary-tint text-primary'
                : 'border-border bg-bg text-ink hover:border-primary/40'
            }`}
          >
            <Contrast className="h-4 w-4" />
            <span>{contrast === 'high' ? 'High contrast' : 'Standard contrast'}</span>
          </button>
        </div>
      </section>

      {/* Family Mode */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h2 className="font-serif text-lg font-semibold text-ink">{t('familyModeTitle')} · Ammi ke bills</h2>
        </div>
        <p className="text-[13.5px] text-muted">
          Relatives can follow cases and upload bills with consent. Only the account holder approves complaints.
        </p>

        <div className="divide-y divide-border border-t border-b border-border">
          {(family?.family_members || []).map((fm: any) => (
            <div key={fm.id} className="flex items-center justify-between py-3">
              <div>
                <div className="text-[14.5px] font-semibold text-ink">{fm.name}</div>
                <div className="text-[12.5px] text-muted">{fm.note}</div>
              </div>
              <span className="text-[12px] font-medium text-ok">Consented</span>
            </div>
          ))}
        </div>

        <form onSubmit={addFamilyMember} className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            placeholder="Add relative (e.g. Ayesha — Daughter, Karachi)"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            className="flex-1 min-h-[44px] rounded-full border border-border bg-bg px-4 text-[13.5px] text-ink"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-full bg-primary px-5 text-[13.5px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
          >
            Grant Consent
          </button>
        </form>
      </section>

      {/* Demo Reset */}
      <section className="rounded-lg border border-border bg-surface p-6 shadow-subtle flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">Demo Rehearsal Reset</h2>
          <p className="text-[13.5px] text-muted">Recreates the seeded 12-month household and clean hash chain.</p>
        </div>
        <button
          type="button"
          disabled={resetting}
          onClick={resetDemo}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-bg px-5 text-[13.5px] font-medium text-ink hover:border-primary/40 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5 text-primary" />
          <span>{resetting ? 'Resetting…' : t('restoreChain')}</span>
        </button>
      </section>

      <DisclaimerBar />
    </div>
  );
};
