import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Cloud,
  FileCheck2,
  History,
  Moon,
  ScanLine,
  Settings,
  Sun,
  X,
  Type,
  ShieldCheck,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson } from '@/lib/api';

export const DisclaimerBar: React.FC<{ rulepackLabel?: string }> = ({ rulepackLabel = 'SAMPLE v1.0.0' }) => {
  const { t } = useAppPrefs();
  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-[15px] text-muted"
    >
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>{t('disclaimer')}</span>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-0.5 text-[13px] font-semibold text-primary">
        {t('sampleBadge')} · <span className="num">{rulepackLabel}</span>
      </span>
    </div>
  );
};

export const TraceSheet: React.FC = () => {
  const { traceOpen, setTraceOpen } = useAppPrefs();
  const [traces, setTraces] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!traceOpen) return;
    setLoading(true);
    apiJson('/api/traces/demo-house-1')
      .then((d) => setTraces(d.traces || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [traceOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && traceOpen) setTraceOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [traceOpen, setTraceOpen]);

  if (!traceOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Agent Trace Panel">
      <div className="flex h-full w-full max-w-lg flex-col bg-surface shadow-2xl border-s border-border">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Agent &amp; Tool Trace</h2>
            <p className="text-xs text-muted">Live ADK Reader, Advocate &amp; deterministic engine calls</p>
          </div>
          <button
            type="button"
            onClick={() => setTraceOpen(false)}
            aria-label="Close trace panel"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-border text-ink hover:bg-primary-tint"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && <div className="h-24 animate-pulse rounded-md bg-border/50" />}
          {!loading && traces.length === 0 && (
            <p className="text-sm text-muted">No traces recorded yet. Audit a bill or ask Roshni a question.</p>
          )}
          {traces.map((tr) => (
            <div key={tr.id} className="rounded-md border border-border bg-bg p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="font-mono num">{tr.id}</span>
                <span className="font-semibold text-primary num">{tr.total_ms} ms total</span>
              </div>
              <ol className="space-y-2.5">
                {(tr.steps || []).map((st: any, idx: number) => (
                  <li key={idx} className="rounded-sm border border-border bg-surface p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{st.step}</span>
                      <span className="rounded-full bg-primary-tint px-2 py-0.5 text-xs font-semibold text-primary num">
                        {st.ms} ms
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted">
                      <span>Agent: <strong className="text-ink">{st.agent}</strong></span>
                      <span>Tool: <code className="font-mono text-primary">{st.tool}</code></span>
                      {st.gcp_service && <span>GCP: {st.gcp_service}</span>}
                    </div>
                    <pre className="mt-2 max-h-24 overflow-x-auto rounded bg-bg p-2 text-[11px] text-muted num">
                      {JSON.stringify({ in: st.input_summary, out: st.output_summary }, null, 1)}
                    </pre>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, setLang, theme, setTheme, textSize, setTextSize, t, toasts, dismissToast, setTraceOpen } = useAppPrefs();
  const location = useLocation();

  const navItems = [
    { to: '/', label: t('navCheck'), icon: ScanLine },
    { to: '/cases', label: t('navCases'), icon: FileCheck2 },
    { to: '/history', label: t('navHistory'), icon: History },
    { to: '/cloud-proof', label: t('navCloud'), icon: Cloud },
    { to: '/settings', label: t('navMe'), icon: Settings },
  ];

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/' || location.pathname.startsWith('/capture') || location.pathname.startsWith('/confirm') || location.pathname.startsWith('/verdict') || location.pathname.startsWith('/evidence') || location.pathname.startsWith('/meter');
    return location.pathname.startsWith(to);
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-e border-border bg-surface px-4 py-6 z-30">
        <Link to="/" className="flex items-center gap-3 px-2 mb-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-md bg-primary text-primary-on shadow-card">
            <span className="h-3.5 w-3.5 rounded-full bg-evidence shadow-[0_0_12px_#FFC83D]" />
          </div>
          <div>
            <div className={`font-display text-xl font-extrabold tracking-tight text-ink ${lang === 'ur' ? 'urdu-display text-2xl' : ''}`}>
              {t('appName')}
            </div>
            <div className="text-xs text-muted">Voice-first Bill Auditor</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1.5" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                className={`flex min-h-[48px] items-center gap-3 rounded-md px-3.5 py-2.5 text-[16px] font-semibold transition-colors duration-200 ${
                  active
                    ? 'bg-primary-tint text-primary'
                    : 'text-muted hover:bg-bg hover:text-ink'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 space-y-3 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => setTraceOpen(true)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-border bg-bg px-3 py-2 text-sm font-semibold text-ink hover:border-primary hover:text-primary transition-colors"
          >
            <Activity className="h-4 w-4 text-primary" />
            <span>{t('showTrace')}</span>
          </button>

          {/* Language chips */}
          <div className="grid grid-cols-3 gap-1 rounded-md bg-bg p-1 border border-border" role="group" aria-label="Language">
            {(['ur', 'roman', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`min-h-[38px] rounded-sm text-xs font-semibold transition-colors ${
                  lang === code ? 'bg-primary text-primary-on' : 'text-muted hover:text-ink'
                }`}
              >
                {code === 'ur' ? 'اردو' : code === 'roman' ? 'Roman' : 'EN'}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle dark mode"
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-bg text-xs font-semibold text-ink hover:border-primary"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTextSize(textSize === 'normal' ? 'large' : 'normal')}
              aria-label="Toggle large text"
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold ${
                textSize === 'large'
                  ? 'border-primary bg-primary-tint text-primary'
                  : 'border-border bg-bg text-ink hover:border-primary'
              }`}
            >
              <Type className="h-4 w-4" />
              <span>{textSize === 'large' ? '20px' : '18px'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-on">
            <span className="h-3 w-3 rounded-full bg-evidence" />
          </div>
          <span className={`font-display text-lg font-extrabold text-ink ${lang === 'ur' ? 'urdu-display text-xl' : ''}`}>
            {t('appName')}
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ur' : lang === 'ur' ? 'roman' : 'en')}
            className="min-h-[44px] min-w-[48px] rounded-md border border-border bg-bg px-2.5 text-xs font-bold text-primary"
            aria-label="Switch language"
          >
            {lang === 'ur' ? 'اردو' : lang === 'roman' ? 'ROM' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-bg text-ink"
            aria-label="Toggle dark mode"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setTraceOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-bg text-primary"
            aria-label="Open agent trace"
          >
            <Activity className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 lg:ps-64 pb-24 lg:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 animate-page-in">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Bottom navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-surface px-2 py-2 shadow-card lg:hidden"
      >
        {navItems.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex min-h-[54px] min-w-[56px] flex-col items-center justify-center rounded-md px-2 py-1.5 text-[12px] font-semibold leading-snug transition-colors ${
                active ? 'text-primary bg-primary-tint/80' : 'text-ink/80'
              }`}
            >
              <Icon className="h-5 w-5 mb-1 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[70px]">{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Toasts with Undo */}
      <div className="fixed bottom-20 end-4 z-50 flex flex-col gap-2 lg:bottom-6" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="flex items-center gap-3 rounded-md border border-border bg-ink px-4 py-3 text-sm font-medium text-bg shadow-card"
          >
            <span>{toast.message}</span>
            {toast.undoLabel && toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  dismissToast(toast.id);
                }}
                className="rounded bg-evidence px-2.5 py-1 text-xs font-bold text-[#11142B]"
              >
                {toast.undoLabel}
              </button>
            )}
          </div>
        ))}
      </div>

      <TraceSheet />
    </div>
  );
};
