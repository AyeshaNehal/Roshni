import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useAppPrefs } from '@/hooks/useAppPrefs';

export interface TourStep {
  target?: string; // CSS selector e.g. [data-tour="voice-orb"]
  titleEn: string;
  bodyEn: string;
  titleUr: string;
  bodyUr: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    titleEn: 'Welcome to Roshni',
    bodyEn:
      'Roshni reads your electricity bill by photo or Urdu voice, recomputes every rupee with verified NEPRA tariffs (LESCO, IESCO, K-Electric & all 10 DISCOs), and proves errors on your bill.',
    titleUr: 'روشنی میں خوش آمدید',
    bodyUr:
      'روشنی تصویر یا اردو آواز سے آپ کا بجلی کا بل پڑھتی ہے، نیپرا ٹیرف کے مطابق ہر روپے کا حساب جانچتی ہے، اور غلطی کی جگہ دکھاتی ہے۔',
  },
  {
    target: '[data-tour="voice-orb"]',
    titleEn: 'Talk to the 60fps Voice Orb',
    bodyEn:
      'Hold the luminous orb to ask questions in Urdu, Roman Urdu, or English — it moves with your voice. Or tap any engine-verified question below it.',
    titleUr: 'وائس آرب سے بول کر پوچھیں',
    bodyUr:
      'اردو یا انگریزی میں سوال پوچھنے کے لیے آرب کو دبائے رکھیں — یہ آپ کی آواز کے ساتھ حرکت کرتا ہے۔',
  },
  {
    target: '[data-tour="capture-btn"]',
    titleEn: 'Choose Your City & Scan a Bill',
    bodyEn:
      'Pick your city (Karachi → K-Electric, Lahore → LESCO, Islamabad → IESCO, and more), then snap or upload your bill. Our Reader agent extracts fields with confidence boxes.',
    titleUr: 'شہر منتخب کریں اور بل اسکین کریں',
    bodyUr:
      'اپنا شہر منتخب کریں (کراچی، لاہور، اسلام آباد وغیرہ) اور بل کی تصویر لیں۔ ریڈر ایجنٹ تمام خانے خودکار پڑھ لیتا ہے۔',
  },
  {
    target: '[data-tour="meter-btn"]',
    titleEn: 'Prove It with Meter Check',
    bodyEn:
      'A meter only goes up. Photograph your meter display or type the digits — if the meter is lower than the bill claims, Roshni flags an Impossible Reading (C10).',
    titleUr: 'میٹر چیک سے ثابت کریں',
    bodyUr:
      'میٹر صرف آگے بڑھتا ہے۔ اپنے میٹر کی تصویر لیں — اگر میٹر بل کی ریڈنگ سے کم ہے تو روشنی فوراً ناممکن ریڈنگ (C10) پکڑ لیتی ہے۔',
  },
  {
    target: '[data-tour="demo-bills"]',
    titleEn: 'Try Instant Demo Bills',
    bodyEn:
      'Open November 2026 (Red) to explore the Verdict Dial, Rupee Flow, Evidence Lens highlight, Solar Net-Metering (C11), and Receipt Check (C8) right away.',
    titleUr: 'فوری ڈیمو بل آزمائیں',
    bodyUr:
      'نومبر 2026 کا بل کھول کر نتیجہ ڈائل، روپیہ فلو، ایویڈنس لینز اور سولر نیٹ میٹرنگ فوراً آزمائیں۔',
  },
  {
    target: '[data-tour="nav-bar"]',
    titleEn: 'Your Full Consumer Toolkit',
    bodyEn:
      'Switch smoothly between Cases (with SHA-256 live Tamper Test & SMS/WhatsApp complaints), History (Slab Guard & What-If), Cloud Proof, and Accessibility settings.',
    titleUr: 'آپ کا مکمل ٹول کٹ',
    bodyUr:
      'کیسز (ٹیمپر ٹیسٹ اور ایس ایم ایس شکایت)، ریکارڈ (سلیب گارڈ اور واٹ اِف)، کلاؤڈ ثبوت اور ترتیبات کے درمیان آسانی سے جائیں۔',
  },
  {
    titleEn: "You're all set!",
    bodyEn:
      'Pull the glowing brass cord in the top-right corner anytime for Dark Mode, or click "? App Tour" whenever you want to replay this guide.',
    titleUr: 'آپ بالکل تیار ہیں!',
    bodyUr:
      'ڈارک موڈ کے لیے اوپر دائیں جانب لٹکی ڈوری کھینچیں، یا کسی بھی وقت "? App Tour" بٹن سے یہ گائیڈ دوبارہ دیکھیں۔',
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
  const { lang } = useAppPrefs();
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  const step = TOUR_STEPS[stepIdx];

  const measureTarget = () => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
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
    // Only spotlight if visible in layout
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
    if (!open) return;
    if (step?.target) {
      const el = document.querySelector(step.target) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    const t1 = setTimeout(measureTarget, 80);
    const t2 = setTimeout(measureTarget, 340);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, stepIdx]);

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
  const title = lang === 'ur' ? step.titleUr : step.titleEn;
  const body = lang === 'ur' ? step.bodyUr : step.bodyEn;

  // Build SVG evenodd spotlight cutout path with 16px rounded corners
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

  // Compute smart tooltip coordinates (centered modal if no target, or anchored above/below target)
  const cardW = Math.min(380, vp.w - 32);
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
    const placeBelow = spaceBelow >= 220 || rect.top < 200;
    const desiredLeft = rect.left + rect.width / 2 - cardW / 2;
    const clampedLeft = Math.max(16, Math.min(vp.w - cardW - 16, desiredLeft));

    if (placeBelow) {
      caretPos = 'top';
      cardStyle = {
        position: 'fixed',
        top: Math.min(vp.h - 210, rect.top + rect.height + 16),
        left: clampedLeft,
        width: cardW,
      };
    } else {
      caretPos = 'bottom';
      cardStyle = {
        position: 'fixed',
        bottom: Math.max(16, vp.h - rect.top + 16),
        left: clampedLeft,
        width: cardW,
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[1000]" role="presentation">
      {/* SVG Spotlight Overlay */}
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 h-full w-full"
        aria-hidden="true"
      >
        <path
          d={buildSpotlightPath()}
          fill="rgba(11, 13, 24, 0.62)"
          fillRule="evenodd"
          style={{ transition: 'd 220ms ease-out' }}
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

      {/* Floating Editorial Tour Card */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        style={cardStyle}
        className="z-[1001] rounded-[22px] border border-border bg-surface p-6 text-center shadow-2xl animate-page-in"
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

        <h2 id="tour-title" className="font-serif text-[20px] font-semibold text-ink">
          {title}
        </h2>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">
          {body}
        </p>

        {/* Controls matching Aashna's clean Skip / Back / Next (N of 7) layout */}
        <div className="mt-6 flex items-center justify-between gap-2">
          {!isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2 text-[13.5px] font-semibold text-muted hover:text-ink transition-colors"
            >
              {lang === 'ur' ? 'چھوڑیں' : 'Skip tour'}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="min-h-[40px] px-3 text-[14px] font-semibold text-primary hover:opacity-80 transition-opacity"
              >
                {lang === 'ur' ? 'پیچھے' : 'Back'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIdx((i) => i + 1);
              }}
              className="min-h-[42px] rounded-full bg-primary px-5 text-[14px] font-semibold text-primary-on shadow-subtle hover:bg-primary-strong transition-colors"
            >
              {isLast
                ? lang === 'ur'
                  ? 'مکمل'
                  : 'Finish'
                : lang === 'ur'
                ? `اگلا (${stepIdx + 1}/${TOUR_STEPS.length})`
                : `Next (${stepIdx + 1} of ${TOUR_STEPS.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
