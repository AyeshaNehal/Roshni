import React, { createContext, useContext, useEffect, useState } from 'react';
import { Lang, TRANSLATIONS } from '@/i18n/translations';

export interface ToastItem {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface AppPrefsContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  textSize: 'normal' | 'large';
  setTextSize: (s: 'normal' | 'large') => void;
  contrast: 'normal' | 'high';
  setContrast: (c: 'normal' | 'high') => void;
  city: string;
  setCity: (c: string) => void;
  voiceGuide: boolean;
  setVoiceGuide: (v: boolean) => void;
  t: (key: string) => string;
  showToast: (message: string, undo?: { label: string; fn: () => void }) => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  traceOpen: boolean;
  setTraceOpen: (open: boolean) => void;
}

const AppPrefsContext = createContext<AppPrefsContextValue | null>(null);

function safeGet(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore private browsing quota errors
  }
}

export const AppPrefsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => safeGet('roshni_lang', 'en') as Lang);
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => safeGet('roshni_theme', 'light') as 'light' | 'dark');
  const [textSize, setTextSizeState] = useState<'normal' | 'large'>(() => safeGet('roshni_size', 'normal') as 'normal' | 'large');
  const [contrast, setContrastState] = useState<'normal' | 'high'>(() => safeGet('roshni_contrast', 'normal') as 'normal' | 'high');
  const [city, setCityState] = useState<string>(() => safeGet('roshni_city', 'Karachi'));
  const [voiceGuide, setVoiceGuideState] = useState<boolean>(() => safeGet('roshni_voice_guide', 'false') === 'true');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [traceOpen, setTraceOpen] = useState(false);

  const setLang = (l: Lang) => {
    setLangState(l);
    safeSet('roshni_lang', l);
  };
  const setTheme = (th: 'light' | 'dark') => {
    setThemeState(th);
    safeSet('roshni_theme', th);
  };
  const setTextSize = (sz: 'normal' | 'large') => {
    setTextSizeState(sz);
    safeSet('roshni_size', sz);
  };
  const setContrast = (c: 'normal' | 'high') => {
    setContrastState(c);
    safeSet('roshni_contrast', c);
  };
  const setCity = (c: string) => {
    setCityState(c);
    safeSet('roshni_city', c);
  };
  const setVoiceGuide = (v: boolean) => {
    setVoiceGuideState(v);
    safeSet('roshni_voice_guide', String(v));
  };

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang === 'ur' ? 'ur' : 'en';
    html.dir = lang === 'ur' ? 'rtl' : 'ltr';
    html.dataset.theme = theme;
    html.dataset.size = textSize;
    html.dataset.contrast = contrast;
  }, [lang, theme, textSize, contrast]);

  const t = (key: string) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  const showToast = (message: string, undo?: { label: string; fn: () => void }) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, message, undoLabel: undo?.label, onUndo: undo?.fn }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => setToasts((prev) => prev.filter((item) => item.id !== id));

  return (
    <AppPrefsContext.Provider
      value={{
        lang,
        setLang,
        theme,
        setTheme,
        textSize,
        setTextSize,
        contrast,
        setContrast,
        city,
        setCity,
        voiceGuide,
        setVoiceGuide,
        t,
        showToast,
        toasts,
        dismissToast,
        traceOpen,
        setTraceOpen,
      }}
    >
      {children}
    </AppPrefsContext.Provider>
  );
};

export function useAppPrefs(): AppPrefsContextValue {
  const ctx = useContext(AppPrefsContext);
  if (!ctx) throw new Error('useAppPrefs must be used inside AppPrefsProvider');
  return ctx;
}
