import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Cloud,
  FileCheck2,
  HelpCircle,
  History,
  ScanLine,
  Settings,
  X,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { apiJson, speakBrowserFallback } from '@/lib/api';
import { RoshniLogo } from '@/components/RoshniLogo';
import { PullCordSwitch } from '@/components/PullCordSwitch';
import { AppTour } from '@/components/AppTour';

export const DisclaimerBar: React.FC<{ rulepackLabel?: string }> = ({ rulepackLabel = 'SAMPLE v1.0.0' }) => {
  const { t } = useAppPrefs();
  return (
    <footer
      role="note"
      className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-[13px] text-muted"
    >
      <span>{t('disclaimer')}</span>
      <span className="font-mono text-[12px] tracking-tight text-muted">
        {t('sampleBadge')} · <span className="num text-ink/80">{rulepackLabel}</span>
      </span>
    </footer>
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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Agent Trace Panel"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-surface shadow-2xl border-s border-border">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">Agent Trace</h2>
            <p className="text-xs text-muted">Live ADK Reader, Advocate &amp; deterministic tool invocations</p>
          </div>
          <button
            type="button"
            onClick={() => setTraceOpen(false)}
            aria-label="Close trace panel"
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-bg hover:text-ink transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading && <div className="h-24 animate-pulse rounded-md bg-border" />}
          {!loading && traces.length === 0 && (
            <p className="text-sm text-muted">No traces recorded yet. Ask Roshni a question or audit a bill.</p>
          )}
          {traces.map((tr) => (
            <div key={tr.id} className="space-y-2.5 border-b border-border pb-5 last:border-0">
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="font-mono num">{tr.id}</span>
                <span className="font-mono font-medium text-primary num">{tr.total_ms} ms</span>
              </div>
              <ol className="space-y-2">
                {(tr.steps || []).map((st: any, idx: number) => (
                  <li key={idx} className="rounded-md border border-border bg-bg/60 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{st.step}</span>
                      <span className="font-mono text-muted num">{st.ms} ms</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted">
                      <span>{st.agent}</span>
                      <code className="font-mono text-primary">{st.tool}()</code>
                      {st.gcp_service && <span>· {st.gcp_service}</span>}
                    </div>
                    <pre className="mt-2 max-h-24 overflow-x-auto rounded bg-surface p-2 font-mono text-[10.5px] text-muted num border border-border">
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
  const { lang, setLang, theme, setTheme, textSize, setTextSize, voiceGuide, setVoiceGuide, t, toasts, dismissToast, setTraceOpen, showToast } = useAppPrefs();
  const location = useLocation();
  const navigate = useNavigate();
  const [tourOpen, setTourOpen] = useState(false);

  // Auto-launch App Tour once on first visit to Home
  useEffect(() => {
    try {
      if (!localStorage.getItem('roshni_tour_seen') && location.pathname === '/') {
        const timer = setTimeout(() => setTourOpen(true), 600);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const closeTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem('roshni_tour_seen', 'true');
    } catch {
      // ignore
    }
  };

  const startTour = () => {
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => setTourOpen(true), 220);
    } else {
      setTourOpen(true);
    }
  };

  // Blind-friendly Guided Voice-Over on screen transitions
  useEffect(() => {
    if (!voiceGuide) return;
    const p = location.pathname;
    let prompt = '';
    if (p === '/') {
      prompt = lang === 'ur' ? 'روشنی ہوم اسکرین۔ بول کر پوچھنے کے لیے مائیک دبائیں یا بل کی تصویر لیں۔' : 'Roshni Home. Hold the voice orb to ask a question, or press Photograph a bill.';
    } else if (p.startsWith('/capture')) {
      prompt = lang === 'ur' ? 'بل کی تصویر کا صفحہ۔ پہلے اپنا شہر منتخب کریں، پھر کیمرہ شروع کریں۔' : 'Capture screen. First select your city and electricity provider, then photograph or upload your bill.';
    } else if (p.startsWith('/confirm')) {
      prompt = lang === 'ur' ? 'تفصیلات کی تصدیق کا صفحہ۔ چیک کر کے تصدیق بٹن دبائیں۔' : 'Confirm extracted bill details, then press Confirm and check bill.';
    } else if (p.startsWith('/verdict')) {
      prompt = lang === 'ur' ? 'آپ کے بل کا نتیجہ تیار ہے۔ سننے کے لیے پلے بٹن دبائیں۔' : 'Verdict ready. Press Play to hear your audit summary, or open Evidence Lens.';
    } else if (p.startsWith('/meter')) {
      prompt = lang === 'ur' ? 'میٹر چیک صفحہ۔ میٹر کی تصویر لیں یا ہندسے لکھیں۔' : 'Meter Check. Photograph your meter display or type the kWh digits.';
    } else if (p.startsWith('/complaint')) {
      prompt = lang === 'ur' ? 'شکایت نامہ تیار ہے۔ منظوری دے کر پی ڈی ایف یا ایس ایم ایس استعمال کریں۔' : 'Complaint pack ready. Review the bilingual letter and press Approve to unlock PDF and SMS.';
    } else if (p.startsWith('/verify')) {
      prompt = lang === 'ur' ? 'کیس لاکر تصدیق صفحہ۔ ہیش چین کی حالت دیکھیں۔' : 'Case Locker verification screen showing SHA-256 hash chain integrity.';
    } else if (p.startsWith('/history')) {
      prompt = lang === 'ur' ? 'ریکارڈ اور سلیب گارڈ۔ بارہ مہینے کا استعمال اور واٹ اف سمیولیٹر دیکھیں۔' : 'History and Slab Guard projection with 200 unit Protected tariff monitor.';
    }
    if (prompt) speakBrowserFallback(prompt, lang);
  }, [location.pathname, voiceGuide, lang]);

  const navItems = [
    { to: '/', label: t('navCheck'), icon: ScanLine },
    { to: '/cases', label: t('navCases'), icon: FileCheck2 },
    { to: '/history', label: t('navHistory'), icon: History },
    { to: '/cloud-proof', label: t('navCloud'), icon: Cloud },
    { to: '/settings', label: t('navMe'), icon: Settings },
  ];

  const isActive = (to: string) => {
    if (to === '/') {
      return (
        location.pathname === '/' ||
        location.pathname.startsWith('/capture') ||
        location.pathname.startsWith('/confirm') ||
        location.pathname.startsWith('/verdict') ||
        location.pathname.startsWith('/meter')
      );
    }
    return location.pathname.startsWith(to);
  };

  // Sliding pill indicator for desktop nav tabs
  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeNavKey = navItems.find((item) => isActive(item.to))?.to ?? '/';

  const updatePill = () => {
    const navEl = navRef.current;
    const activeEl = tabRefs.current[activeNavKey];
    if (!navEl || !activeEl) return;
    setPillStyle({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    updatePill();
  }, [activeNavKey, lang, textSize]);

  useEffect(() => {
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [activeNavKey, lang, textSize]);

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col roshni-aura">
      {/* Ultra-Clean Top Navigation Bar (Desktop & Mobile) */}
      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <RoshniLogo size={36} className="shrink-0 transition-transform duration-200 group-hover:scale-105" />
            <div className="flex flex-col leading-none">
              <span
                className={`font-serif text-[21px] font-semibold tracking-tight text-ink ${
                  lang === 'ur' ? 'urdu-display text-2xl leading-normal' : ''
                }`}
              >
                {t('appName')}
              </span>
              {lang !== 'ur' && (
                <span className="mt-0.5 text-[9px] font-semibold tracking-[0.14em] text-muted uppercase">
                  Check. See. Challenge.
                </span>
              )}
            </div>
          </Link>

          {/* Centered Minimal Desktop Nav with Sliding Pill */}
          <nav ref={navRef} data-tour="nav-bar" className="relative hidden md:flex items-center gap-1" aria-label="Main navigation">
            {pillStyle.ready && (
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${pillStyle.left}px, 0, 0)`,
                  width: `${pillStyle.width}px`,
                  transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="pointer-events-none absolute left-0 top-0 bottom-0 rounded-full bg-surface shadow-subtle border border-border"
              />
            )}
            {navItems.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={to}
                  to={to}
                  ref={(el) => {
                    tabRefs.current[to] = el;
                  }}
                  className={`relative z-10 whitespace-nowrap rounded-full px-3 py-2 text-[13.5px] font-medium transition-colors duration-200 ${
                    active ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Compact Delicate Controls */}
          <div className="flex items-center gap-1.5">
            {/* Language switcher */}
            <div
              className="hidden sm:flex items-center rounded-full border border-border bg-surface p-0.5"
              role="group"
              aria-label="Language"
            >
              {(['ur', 'roman', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`min-h-[30px] rounded-full px-2.5 text-[12px] font-medium transition-colors ${
                    lang === code ? 'bg-primary text-primary-on' : 'text-muted hover:text-ink'
                  }`}
                >
                  {code === 'ur' ? 'اردو' : code === 'roman' ? 'Roman' : 'EN'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ur' : lang === 'ur' ? 'roman' : 'en')}
              className="flex sm:hidden h-10 min-w-[44px] items-center justify-center rounded-full border border-border bg-surface px-2.5 text-xs font-semibold text-primary"
              aria-label="Switch language"
            >
              {lang === 'ur' ? 'اردو' : lang === 'roman' ? 'ROM' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !voiceGuide;
                setVoiceGuide(next);
                showToast(next ? 'Blind-Friendly Voice Guide ON' : 'Voice Guide OFF');
                if (next) speakBrowserFallback(lang === 'ur' ? 'وائس گائیڈ آن ہو گئی ہے۔' : 'Blind-friendly voice guide enabled.', lang);
              }}
              aria-label="Toggle blind-friendly voice guide"
              title={voiceGuide ? 'Voice Guide: ON' : 'Voice Guide: OFF'}
              className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                voiceGuide
                  ? 'border-primary bg-primary-tint text-primary'
                  : 'border-border bg-surface text-muted hover:text-ink'
              }`}
            >
              {voiceGuide ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setTextSize(textSize === 'normal' ? 'large' : 'normal')}
              aria-label="Toggle large text"
              title={textSize === 'large' ? 'Text size: 20px' : 'Text size: Standard'}
              className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                textSize === 'large'
                  ? 'border-primary bg-primary-tint text-primary'
                  : 'border-border bg-surface text-muted hover:text-ink'
              }`}
            >
              <Type className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={startTour}
              aria-label="Start interactive App Tour"
              title="App Tour"
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[12px] font-medium text-muted hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:scale-95 transition-all duration-200"
            >
              <HelpCircle className="h-3.5 w-3.5 text-primary" />
              <span className="hidden xl:inline">App Tour</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceOpen(true)}
              aria-label="Open agent trace"
              title="Agent Trace"
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[12px] font-medium text-muted hover:border-primary/40 hover:text-primary transition-colors"
            >
              <Activity className="h-3.5 w-3.5 text-primary" />
              <span className="hidden lg:inline">Trace</span>
            </button>

            <PullCordSwitch
              theme={theme}
              onToggle={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            />
          </div>
        </div>
      </header>

      {/* Main Editorial Canvas — keyed by route for smooth tab transition */}
      <main className="flex-1 pb-24 md:pb-14">
        <div
          key={location.pathname}
          className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 animate-page-in"
        >
          {children}
        </div>
      </main>

      {/* Clean Solid Mobile Bottom Bar */}
      <nav
        aria-label="Bottom navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-surface px-2 py-2 md:hidden"
      >
        {navItems.map(({ to, label, icon: Icon }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex min-h-[50px] min-w-[56px] flex-col items-center justify-center rounded-md px-2 py-1 text-[11px] font-medium leading-snug transition-colors ${
                active ? 'text-primary' : 'text-muted'
              }`}
            >
              <Icon className="h-[19px] w-[19px] mb-1 shrink-0" strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
              <span className="truncate max-w-[68px]">{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Subtle Toasts with Undo */}
      <div className="fixed bottom-20 end-4 z-50 flex flex-col gap-2 md:bottom-6" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="flex items-center gap-3 rounded-full border border-border bg-ink px-4 py-2.5 text-[13px] font-medium text-bg shadow-card"
          >
            <span>{toast.message}</span>
            {toast.undoLabel && toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  dismissToast(toast.id);
                }}
                className="rounded-full bg-evidence px-2.5 py-0.5 text-xs font-semibold text-[#14162B]"
              >
                {toast.undoLabel}
              </button>
            )}
          </div>
        ))}
      </div>

      <TraceSheet />
      <AppTour open={tourOpen} onClose={closeTour} />
    </div>
  );
};
