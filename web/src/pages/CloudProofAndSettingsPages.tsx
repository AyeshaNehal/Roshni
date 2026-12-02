import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CheckCircle2,
  Cpu,
  Users,
  Moon,
  Sun,
  Type,
  Contrast,
  RotateCcw,
  Activity,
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
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-primary">
            DevFest Pakistan 2026 · Google Cloud Credits Proof
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">{t('cloudProofTitle')}</h1>
          <p className="text-muted">Live Google Cloud services, request telemetry, and per-audit cost estimate from our traces.</p>
        </div>
        <button
          type="button"
          onClick={() => setTraceOpen(true)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md bg-primary px-4 text-sm font-bold text-primary-on"
        >
          <Activity className="h-4 w-4" /> Open Live Trace Panel
        </button>
      </header>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
          <div className="text-xs font-bold uppercase text-muted">GCP Project</div>
          <div className="mt-1 font-display text-sm font-extrabold text-ink break-words num">{proof.project_id}</div>
          <div className="text-xs text-muted mt-0.5">Vertex AI: {proof.vertex_ai_mode ? 'Enabled' : 'API Key'}</div>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
          <div className="text-xs font-bold uppercase text-muted">Active Models</div>
          <div className="mt-1 font-display text-base font-extrabold text-primary num">{proof.model_fast}</div>
          <div className="text-xs text-muted mt-0.5 num">Hard cases: {proof.model_smart}</div>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
          <div className="text-xs font-bold uppercase text-muted">Est. Cost / Audit</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-ok num">
            ${proof.estimated_cost_per_audit_usd}
          </div>
          <div className="text-xs text-muted mt-0.5 num">≈ PKR {proof.estimated_cost_per_audit_pkr} per bill</div>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
          <div className="text-xs font-bold uppercase text-muted">Recorded Traces</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-ink num">{proof.total_traces}</div>
          <div className="text-xs text-muted mt-0.5 num">{proof.total_audits} audits completed</div>
        </div>
      </div>

      {/* Services Table */}
      <section className="rounded-lg border border-border bg-surface shadow-card overflow-hidden">
        <div className="border-b border-border bg-bg px-5 py-3.5 flex items-center gap-2">
          <Cloud className="h-5 w-5 text-primary" />
          <h2 className="font-display text-lg font-bold text-ink">Google Cloud Services in Use ({proof.services?.length})</h2>
        </div>
        <div className="divide-y divide-border">
          {(proof.services || []).map((svc: any) => (
            <div key={svc.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-display font-bold text-ink">{svc.name}</span>
                  <span className="rounded bg-bg border border-border px-2 py-0.5 font-mono text-[11px] text-muted">
                    {svc.code_ref}
                  </span>
                </div>
                <p className="text-sm text-muted">{svc.purpose}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-bold text-ink num">{svc.requests} ops</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-3 py-1 text-xs font-bold text-ok">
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
  const { lang, setLang, theme, setTheme, textSize, setTextSize, contrast, setContrast, t, showToast } = useAppPrefs();
  const [family, setFamily] = useState<any | null>(null);
  const [memberName, setMemberName] = useState('');
  const [resetting, setResetting] = useState(false);

  const loadFamily = () => {
    apiJson('/api/family/demo-house-1').then(setFamily).catch(() => {});
  };

  useEffect(() => {
    loadFamily();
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
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">Accessibility, Language &amp; Family Mode</h1>
        <p className="text-muted">Large-text, high-contrast, dark mode, Urdu right-to-left, and consented family followers.</p>
      </header>

      {/* Accessibility & Display Controls */}
      <section className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-ink mb-2">Language &amp; Direction</h2>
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
                className={`min-h-[48px] rounded-md border text-sm font-bold ${
                  lang === code ? 'border-primary bg-primary text-primary-on' : 'border-border bg-bg text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="flex min-h-[54px] items-center justify-center gap-2 rounded-md border border-border bg-bg px-4 text-sm font-bold text-ink hover:border-primary"
          >
            {theme === 'light' ? <Moon className="h-4 w-4 text-primary" /> : <Sun className="h-4 w-4 text-evidence" />}
            <span>Theme: {theme === 'light' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTextSize(textSize === 'normal' ? 'large' : 'normal')}
            className={`flex min-h-[54px] items-center justify-center gap-2 rounded-md border px-4 text-sm font-bold ${
              textSize === 'large' ? 'border-primary bg-primary-tint text-primary' : 'border-border bg-bg text-ink'
            }`}
          >
            <Type className="h-4 w-4" />
            <span>Text Size: {textSize === 'large' ? 'Large (20px)' : 'Standard (18px)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setContrast(contrast === 'normal' ? 'high' : 'normal')}
            className={`flex min-h-[54px] items-center justify-center gap-2 rounded-md border px-4 text-sm font-bold ${
              contrast === 'high' ? 'border-primary bg-primary-tint text-primary' : 'border-border bg-bg text-ink'
            }`}
          >
            <Contrast className="h-4 w-4" />
            <span>Contrast: {contrast === 'high' ? 'High (AAA)' : 'Standard (AA)'}</span>
          </button>
        </div>
      </section>

      {/* A7: Family Mode */}
      <section className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <h2 className="font-display text-lg font-bold text-ink">{t('familyModeTitle')} · Ammi ke bills</h2>
        </div>
        <p className="text-sm text-muted">
          Relatives can follow cases and upload bills with consent. Only the account holder (Khalida Begum) can approve complaints.
        </p>

        <div className="space-y-2.5">
          {(family?.family_members || []).map((fm: any) => (
            <div key={fm.id} className="flex items-center justify-between rounded-md border border-border bg-bg p-3.5">
              <div>
                <div className="font-bold text-ink">{fm.name}</div>
                <div className="text-xs text-muted">{fm.note}</div>
              </div>
              <span className="rounded-full bg-ok/15 px-3 py-1 text-xs font-bold text-ok">
                Consented Follower
              </span>
            </div>
          ))}
        </div>

        <form onSubmit={addFamilyMember} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Add relative (e.g. Ayesha — Daughter, Karachi)"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            className="flex-1 min-h-[48px] rounded-md border border-border bg-bg px-3.5 text-sm text-ink"
          />
          <button
            type="submit"
            className="min-h-[48px] rounded-md bg-primary px-5 text-sm font-bold text-primary-on hover:bg-primary-strong"
          >
            Grant Consent
          </button>
        </form>
      </section>

      {/* Demo Reset for Rehearsals */}
      <section className="rounded-lg border border-border bg-surface p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Demo Rehearsal Reset</h2>
          <p className="text-sm text-muted">Recreates Khalida&apos;s seeded 12-month household, bills, and clean hash chain in under 2 seconds.</p>
        </div>
        <button
          type="button"
          disabled={resetting}
          onClick={resetDemo}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-bg px-4 text-sm font-bold text-ink hover:border-primary"
        >
          <RotateCcw className="h-4 w-4 text-primary" />
          <span>{resetting ? 'Resetting…' : t('restoreChain')}</span>
        </button>
      </section>

      <DisclaimerBar />
    </div>
  );
};
