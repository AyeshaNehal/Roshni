import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Volume2 } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { speakBrowserFallback } from '@/lib/api';

export interface TourStep {
  route: string;
  target?: string;
  screenEn: string;
  screenUr: string;
  titleEn: string;
  bodyEn: string;
  titleUr: string;
  bodyUr: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    route: '/',
    screenEn: 'Welcome',
    screenUr: 'خوش آمدید',
    titleEn: 'Welcome to Roshni (روشنی)',
    bodyEn:
      'Take a full guided tour of every screen. Roshni uses 2 Google ADK agents (Reader & Advocate) and a deterministic audit engine backed by real NEPRA tariffs for LESCO, IESCO, K-Electric & all 10 DISCOs.',
    titleUr: 'روشنی میں خوش آمدید',
    bodyUr:
      'ہر اسکرین کا مکمل تعارف دیکھیں۔ روشنی 2 گوگل اے ڈی کے ایجنٹس اور نیپرا ٹیرف انجن کے ذریعے لیسکو، آئیسکو، کے الیکٹرک اور تمام کمپنیوں کے بل جانچتی ہے۔',
  },
  {
    route: '/',
    target: '[data-tour="voice-orb"]',
    screenEn: 'Home · Voice Studio',
    screenUr: 'ہوم · وائس اسٹوڈیو',
    titleEn: '60fps Voice Orb & Engine-Verified Q&A',
    bodyEn:
      'Hold the luminous orb to ask questions in Urdu, Roman Urdu, or English — it ripples with your voice. Every answer comes from deterministic tools, never LLM guesses.',
    titleUr: 'وائس آرب اور انجن سے تصدیق شدہ سوالات',
    bodyUr:
      'اردو یا انگریزی میں سوال پوچھنے کے لیے آرب کو دبائیں — یہ آپ کی آواز کے ساتھ حرکت کرتا ہے۔ ہر جواب انجن کے اصل حساب سے آتا ہے۔',
  },
  {
    route: '/capture',
    target: '[data-tour="city-selector"]',
    screenEn: 'Capture · Step 1',
    screenUr: 'تصویر · مرحلہ 1',
    titleEn: 'Pick Your City → Exact DISCO Rules',
    bodyEn:
      'Choose from 26 verified Pakistani cities (Karachi → K-Electric, Lahore → LESCO, Islamabad/Rawalpindi → IESCO, Faisalabad → FESCO, Multan → MEPCO, etc.). Roshni automatically applies that provider’s NEPRA tariff & helpline.',
    titleUr: 'اپنا شہر منتخب کریں ← درست بجلی کمپنی',
    bodyUr:
      'پاکستان کے 26 تصدیق شدہ شہروں میں سے انتخاب کریں (کراچی ← کے الیکٹرک، لاہور ← لیسکو، اسلام آباد ← آئیسکو)۔ روشنی خودکار اس کمپنی کے قواعد لاگو کرتی ہے۔',
  },
  {
    route: '/capture',
    target: '[data-tour="bill-scanner"]',
    screenEn: 'Capture · Step 2',
    screenUr: 'تصویر · مرحلہ 2',
    titleEn: 'Camera Guide, Scan Sweep & Sample Bills',
    bodyEn:
      'Photograph a bill with spoken camera guidance or pick any fictional LESCO/IESCO/K-Electric bill. Our Reader agent extracts every field with confidence scores and bounding boxes, flagging low-confidence fields for confirmation.',
    titleUr: 'کیمرہ گائیڈ، اسکین اور نمونہ بل',
    bodyUr:
      'بولتی کیمرہ رہنمائی کے ساتھ بل کی تصویر لیں یا کوئی بھی لیسکو/آئیسکو/کے الیکٹرک نمونہ بل چنیں۔ ریڈر ایجنٹ ہر خانے کو اعتماد کے فیصد کے ساتھ پڑھتا ہے۔',
  },
  {
    route: '/verdict/bill-demo-nov-red',
    target: '[data-tour="verdict-hero"]',
    screenEn: 'Verdict & Evidence Lens',
    screenUr: 'نتیجہ اور ایویڈنس لینز',
    titleEn: 'Verdict Dial, Rupee Flow & Evidence Lens',
    bodyEn:
      'Hear the verdict in Urdu, switch live between LESCO/IESCO/K-Electric tariffs, explore Rupee Flow to see where every rupee went, and tap "Show me where" to pan & zoom directly onto the wrong line on your bill photo.',
    titleUr: 'نتیجہ ڈائل، روپیہ فلو اور ایویڈنس لینز',
    bodyUr:
      'اردو میں نتیجہ سنیں، روپیہ فلو میں ہر مد کا حساب دیکھیں، اور "کہاں غلطی ہے، دکھائیں" دبا کر اپنے بل کی تصویر پر غلط لائن کو زوم کر کے دیکھیں۔',
  },
  {
    route: '/verdict/bill-demo-nov-red',
    target: '[data-tour="solar-receipt"]',
    screenEn: 'Verdict · Solar & Receipt',
    screenUr: 'نتیجہ · سولر اور رسید',
    titleEn: 'Solar Net-Metering (C11) & Receipt Check (C8)',
    bodyEn:
      'Green meter solar owners can verify exported kWh credits (C11). Paid on time via Bank/JazzCash/Easypaisa yet charged arrears? Run Payment Receipt Check (C8) right here.',
    titleUr: 'سولر نیٹ میٹرنگ (C11) اور ادائیگی رسید (C8)',
    bodyUr:
      'گرین میٹر صارفین اپنے ایکسپورٹ سولر یونٹس کا کریڈٹ جانچ سکتے ہیں (C11)، اور وقت پر ادائیگی کے باوجود لگنے والے بقایاجات چیک کر سکتے ہیں (C8)۔',
  },
  {
    route: '/meter/bill-demo-nov-red',
    target: '[data-tour="meter-header"]',
    screenEn: 'Meter Check (C10)',
    screenUr: 'میٹر چیک (C10)',
    titleEn: 'A Meter Only Goes Up',
    bodyEn:
      'Photograph your physical meter display or type the kWh digits. If today’s meter register is lower than what the bill claimed earlier, Roshni proves an Impossible Reading (Critical C10).',
    titleUr: 'میٹر صرف آگے بڑھتا ہے',
    bodyUr:
      'اپنے میٹر کی تصویر لیں یا ہندسے لکھیں۔ اگر آج میٹر پر بل میں لکھی ریڈنگ سے کم نمبر ہے تو روشنی فوری ناممکن ریڈنگ (C10) ثابت کر دیتی ہے۔',
  },
  {
    route: '/complaint/case-demo-nov-01',
    target: '[data-tour="complaint-gate"]',
    screenEn: 'Complaint Pack',
    screenUr: 'شکایت نامہ',
    titleEn: 'Bilingual PDF, Approval Gate & One-Tap SMS/WhatsApp',
    bodyEn:
      'Preview your Urdu & English formal letter addressed to your exact DISCO or Level 2 NEPRA regional office. Approve to unlock the audit PDF, one-tap SMS (8119 for KE / 118 for DISCOs), and WhatsApp share.',
    titleUr: 'دو لسانی پی ڈی ایف، منظوری اور ایس ایم ایس/واٹس ایپ',
    bodyUr:
      'اپنی بجلی کمپنی یا نیپرا کے نام اردو و انگریزی شکایت نامہ دیکھیں۔ منظوری کے بعد پی ڈی ایف، ایک کلک ایس ایم ایس (8119 / 118) اور واٹس ایپ شیئر کھل جاتا ہے۔',
  },
  {
    route: '/verify/case-demo-nov-01',
    target: '[data-tour="verify-shield"]',
    screenEn: 'Case Locker Verify',
    screenUr: 'کیس لاکر تصدیق',
    titleEn: 'SHA-256 Hash Chain & Live Tamper Test',
    bodyEn:
      'Every bill, reading, finding, and approval is chained with SHA-256 hashes. Click "Run Live Tamper Test" to mutate one entry and watch the shield turn red naming the exact altered entry.',
    titleUr: 'SHA-256 ہیش چین اور لائیو ٹیمپر ٹیسٹ',
    bodyUr:
      'ہر بل، ثبوت اور منظوری SHA-256 ہیش سے محفوظ ہے۔ "لائیو ٹیمپر ٹیسٹ" دبا کر دیکھیں کہ کسی ایک اندراج میں تبدیلی پر شیلڈ فوراً سرخ ہو جاتی ہے۔',
  },
  {
    route: '/history',
    target: '[data-tour="slab-guard"]',
    screenEn: 'History & Slab Guard',
    screenUr: 'ریکارڈ اور سلیب گارڈ',
    titleEn: 'Slab Guard, 200 kWh Protected Cliff & What-If',
    bodyEn:
      'Track your 12-month usage against Pakistan’s 200 kWh Protected tariff cliff, see how many units remain before crossing a slab, and drag the What-If sliders to simulate AC savings.',
    titleUr: 'سلیب گارڈ، 200 یونٹ پروٹیکٹڈ مانیٹر اور واٹ اِف',
    bodyUr:
      'پاکستان کے 200 یونٹ پروٹیکٹڈ ٹیرف، 12 مہینے کے ریکارڈ اور اے سی کی بچت کا اندازہ لگانے والے واٹ اِف سمیولیٹر کو یہاں دیکھیں۔',
  },
  {
    route: '/cloud-proof',
    target: '[data-tour="cloud-services"]',
    screenEn: 'Cloud Proof & Finish',
    screenUr: 'کلاؤڈ ثبوت اور اختتام',
    titleEn: 'Google Cloud Proof, Trace & Pull-Cord Switch',
    bodyEn:
      'Inspect live Google Cloud services (Vertex AI, Cloud TTS, Firestore, GCS, Cloud Run, Scheduler) and per-audit cost. Pull the brass cord in the top-right for Dark Mode, or click "? App Tour" anytime!',
    titleUr: 'گوگل کلاؤڈ ثبوت، ٹریس اور ڈارک موڈ ڈوری',
    bodyUr:
      'تمام گوگل کلاؤڈ سروسز اور فی بل لاگت دیکھیں۔ ڈارک موڈ کے لیے اوپر دائیں لٹکی ڈوری کھینچیں، یا "? App Tour" سے یہ ٹور دوبارہ چلائیں!',
  },
];

interface AppTourProps {
  open: boolean;
  onClose: () => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const AppTour: React.FC<AppTourProps> = ({ open, onClose }) => {
  const { lang, setLang } = useAppPrefs();
  const location = useLocation();
  const navigate = useNavigate();

  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardH, setCardH] = useState(310);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  const step = TOUR_STEPS[stepIdx];

  // Auto-navigate to the step's route if we aren't already on it
  useEffect(() => {
    if (!open || !step) return;
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [open, stepIdx, step?.route, location.pathname, navigate]);

  const measureTarget = () => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (cardRef.current) {
      const h = cardRef.current.offsetHeight;
      if (h > 80) setCardH(h);
    }
    if (!step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.target) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setRect(null);
      return;
    }
    const pad = 8;
    setRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    });
  };

  useLayoutEffect(() => {
    if (!open || !step) return;
    const scrollAndMeasure = () => {
      if (step.target) {
        const el = document.querySelector(step.target) as HTMLElement | null;
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      measureTarget();
    };
    const t1 = setTimeout(scrollAndMeasure, 160);
    const t2 = setTimeout(measureTarget, 480);
    const t3 = setTimeout(measureTarget, 850);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, stepIdx, location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && stepIdx < TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
      else if (e.key === 'ArrowLeft' && stepIdx > 0) setStepIdx((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, onClose]);

  if (!open || !step) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const isUrdu = lang === 'ur';
  const screenLabel = isUrdu ? step.screenUr : step.screenEn;
  const title = isUrdu ? step.titleUr : step.titleEn;
  const body = isUrdu ? step.bodyUr : step.bodyEn;

  const buildSpotlightPath = () => {
    const outer = `M 0 0 H ${vp.w} V ${vp.h} H 0 Z`;
    if (!rect) return outer;
    const { left: x, top: y, width: w, height: h } = rect;
    const rad = Math.min(16, w / 2, h / 2);
    const inner = [
      `M ${x + rad} ${y}`,
      `H ${x + w - rad}`,
      `A ${rad} ${rad} 0 0 1 ${x + w} ${y + rad}`,
      `V ${y + h - rad}`,
      `A ${rad} ${rad} 0 0 1 ${x + w - rad} ${y + h}`,
      `H ${x + rad}`,
      `A ${rad} ${rad} 0 0 1 ${x} ${y + h - rad}`,
      `V ${y + rad}`,
      `A ${rad} ${rad} 0 0 1 ${x + rad} ${y}`,
      'Z',
    ].join(' ');
    return `${outer} ${inner}`;
  };

  const cardW = Math.min(410, vp.w - 28);
  const safeH = Math.min(cardH, vp.h - 32);
  let cardStyle: React.CSSProperties;
  let caretPos: 'top' | 'bottom' | 'none' = 'none';

  if (!rect) {
    cardStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardW,
    };
  } else {
    const spaceBelow = vp.h - (rect.top + rect.height);
    const spaceAbove = rect.top;
    const desiredLeft = rect.left + rect.width / 2 - cardW / 2;
    const clampedLeft = Math.max(14, Math.min(vp.w - cardW - 14, desiredLeft));

    if (spaceBelow >= safeH + 24) {
      caretPos = 'top';
      cardStyle = {
        position: 'fixed',
        top: rect.top + rect.height + 14,
        left: clampedLeft,
        width: cardW,
      };
    } else if (spaceAbove >= safeH + 24) {
      caretPos = 'bottom';
      cardStyle = {
        position: 'fixed',
        top: Math.max(16, rect.top - safeH - 14),
        left: clampedLeft,
        width: cardW,
      };
    } else {
      // Target is tall on a short viewport — anchor cleanly inside bottom-right/center with guaranteed full visibility
      caretPos = 'none';
      cardStyle = {
        position: 'fixed',
        top: Math.max(16, vp.h - safeH - 18),
        left: clampedLeft,
        width: cardW,
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[1000]" role="presentation">
      {/* SVG Spotlight Overlay */}
      <svg width={vp.w} height={vp.h} className="fixed inset-0 h-full w-full" aria-hidden="true">
        <path
          d={buildSpotlightPath()}
          fill="rgba(11, 13, 24, 0.62)"
          fillRule="evenodd"
        />
        {rect && (
          <rect
            x={rect.left}
            y={rect.top}
            width={rect.width}
            height={rect.height}
            rx={16}
            fill="none"
            stroke="#FFC83D"
            strokeWidth="2.5"
          />
        )}
      </svg>

      {/* Bilingual Tour Card */}
      <div
        ref={cardRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        style={cardStyle}
        className="z-[1001] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[22px] border border-border bg-surface p-5 shadow-2xl animate-page-in"
      >
        {caretPos === 'top' && (
          <span
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 h-4 w-4 rotate-45 border-t border-l border-border bg-surface"
          />
        )}
        {caretPos === 'bottom' && (
          <span
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-4 w-4 rotate-45 border-b border-r border-border bg-surface"
          />
        )}

        {/* Top row: Screen pill + Inline English / Urdu switcher + Speak Aloud */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="rounded-full bg-primary-tint px-3 py-0.5 text-[11.5px] font-semibold text-primary">
            {screenLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speakBrowserFallback(`${title}. ${body}`, isUrdu ? 'ur' : 'en')}
              aria-label="Read tour step aloud"
              title="Speak step"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-bg text-primary hover:border-primary/40"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center rounded-full border border-border bg-bg p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-full px-2 py-0.5 transition-colors ${
                  !isUrdu ? 'bg-primary text-primary-on' : 'text-muted'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ur')}
                className={`rounded-full px-2 py-0.5 transition-colors ${
                  isUrdu ? 'bg-primary text-primary-on' : 'text-muted'
                }`}
              >
                اردو
              </button>
            </div>
          </div>
        </div>

        <h2
          id="tour-title"
          className={`font-serif text-[19px] font-semibold text-ink text-center ${
            isUrdu ? 'font-urdu text-[21px] leading-relaxed' : ''
          }`}
        >
          {title}
        </h2>
        <p
          className={`mt-2 text-[14px] leading-relaxed text-muted text-center ${
            isUrdu ? 'font-urdu text-[15.5px] leading-[1.95]' : ''
          }`}
        >
          {body}
        </p>

        {/* Progress dots */}
        <div className="mt-4 flex items-center justify-center gap-1" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                i === stepIdx ? 'w-5 bg-primary' : 'w-1.5 bg-border'
              }`}
            />
          ))}
        </div>

        {/* Navigation Controls */}
        <div className="mt-5 flex items-center justify-between gap-2">
          {!isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-2 text-[13px] font-semibold text-muted hover:text-ink transition-colors"
            >
              {isUrdu ? 'چھوڑیں' : 'Skip tour'}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-[38px] px-3 text-[13.5px] font-semibold text-primary hover:opacity-80"
              >
                {isUrdu ? 'پیچھے' : 'Back'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                  navigate('/');
                } else {
                  setStepIdx((i) => i + 1);
                }
              }}
              className="min-h-[40px] rounded-full bg-primary px-5 text-[13.5px] font-semibold text-primary-on shadow-subtle hover:bg-primary-strong transition-colors"
            >
              {isLast
                ? isUrdu
                  ? 'مکمل'
                  : 'Finish'
                : isUrdu
                ? `اگلا (${stepIdx + 1}/${TOUR_STEPS.length})`
                : `Next (${stepIdx + 1} of ${TOUR_STEPS.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
