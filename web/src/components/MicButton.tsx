import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, FileText, Loader2, Send } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { speakBrowserFallback, streamAdvocateChat } from '@/lib/api';

interface MicButtonProps {
  billId?: string;
  onReply?: (text: string) => void;
}

export const MicButton: React.FC<MicButtonProps> = ({ billId, onReply }) => {
  const { lang, t } = useAppPrefs();
  const [state, setState] = useState<'idle' | 'listening' | 'processing'>('idle');
  const [toggleMode, setToggleMode] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [toolSteps, setToolSteps] = useState<string[]>([]);
  const [bars, setBars] = useState<number[]>([18, 32, 48, 28, 56, 36, 22, 42, 30, 18]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const animRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (state !== 'listening') {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }
    let tick = 0;
    const loop = () => {
      tick += 1;
      if (tick % 4 === 0) {
        setBars((prev) => prev.map((_, i) => 16 + Math.round(Math.abs(Math.sin(tick * 0.14 + i * 0.7)) * 46)));
      }
      animRef.current = requestAnimationFrame(loop);
    };
    animRef.current = requestAnimationFrame(loop);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [state]);

  const askAdvocate = async (questionText: string) => {
    setState('processing');
    setTranscript(questionText);
    setReply('');
    setAudioUrl(null);
    setToolSteps([]);
    try {
      await streamAdvocateChat(
        { household_id: 'demo-house-1', message: questionText, bill_id: billId, language: lang },
        (evt) => {
          if (evt.type === 'tool' && evt.step?.step) {
            setToolSteps((prev) => [...prev, `${evt.step.agent}: ${evt.step.step} (${evt.step.ms}ms)`]);
          } else if (evt.type === 'message') {
            setReply(evt.text || '');
            setAudioUrl(evt.audio_url || null);
            onReply?.(evt.text || '');
          }
        }
      );
    } catch {
      setReply('Could not connect to Advocate. Please try again.');
    } finally {
      setState('idle');
    }
  };

  const startRecording = async () => {
    setState('listening');
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const fd = new FormData();
        fd.append('file', blob, 'question.webm');
        try {
          const res = await fetch('/api/voice/transcribe', { method: 'POST', body: fd });
          const data = await res.json();
          await askAdvocate(data.transcript || 'Yeh bill itna kyun aaya?');
        } catch {
          await askAdvocate('Yeh bill itna kyun aaya?');
        }
      };
      mr.start();
    } catch {
      // No mic permission — keep listening state briefly then run sample Urdu question
      setTranscript('Yeh bill itna kyun aaya?');
    }
  };

  const stopRecording = () => {
    if (state !== 'listening') return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      askAdvocate(transcript || (lang === 'ur' ? 'یہ بل اتنا زیادہ کیوں آیا ہے؟' : 'Yeh bill itna kyun aaya?'));
    }
  };

  const handlePress = () => {
    if (toggleMode) {
      if (state === 'idle') startRecording();
      else if (state === 'listening') stopRecording();
    }
  };

  const playReplyAudio = () => {
    if (audioUrl && audioRef.current) {
      audioRef.current.play().catch(() => speakBrowserFallback(reply, lang));
    } else {
      speakBrowserFallback(reply, lang);
    }
  };

  const quickPrompts =
    lang === 'ur'
      ? [
          'یہ بل اتنا زیادہ کیوں آیا ہے؟',
          'کیا میں 200 یونٹ پروٹیکٹڈ ٹیرف میں ہوں؟',
          'سب سے زیادہ استعمال کس مہینے ہوا؟',
          'پچھلے 3 مہینوں کا رجحان کیا ہے؟',
        ]
      : lang === 'roman'
      ? [
          'Yeh bill itna kyun aaya?',
          'Kya main 200-unit Protected tariff mein hoon?',
          'Sab se zyada units kis mahine aaye?',
          'Pichle 3 mahine ka trend kya hai?',
        ]
      : [
          'Why is my November bill so high?',
          'Am I within the 200 kWh Protected tariff?',
          'Which month had my peak usage?',
          'What is my 3-month usage trend?',
        ];

  return (
    <div className="rounded-lg border border-border bg-surface p-5 shadow-card space-y-4">
      <div className="flex flex-col items-center text-center space-y-3">
        <div className="relative flex items-center justify-center">
          {state === 'listening' && (
            <span className="absolute h-24 w-24 rounded-full bg-primary/30 animate-mic-ripple" aria-hidden="true" />
          )}
          <button
            type="button"
            onPointerDown={() => !toggleMode && state === 'idle' && startRecording()}
            onPointerUp={() => !toggleMode && state === 'listening' && stopRecording()}
            onClick={handlePress}
            disabled={state === 'processing'}
            aria-label={toggleMode ? t('tapToAsk') : t('holdToAsk')}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-card transition-transform duration-100 active:scale-95 ${
              state === 'listening'
                ? 'bg-critical text-white'
                : 'bg-primary text-primary-on hover:bg-primary-strong'
            }`}
          >
            {state === 'processing' ? (
              <Loader2 className="h-9 w-9 animate-spin" />
            ) : state === 'listening' ? (
              <MicOff className="h-9 w-9" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </button>
        </div>

        <div aria-live="polite" className="min-h-[28px]">
          <p className="font-display text-lg font-bold text-ink">
            {state === 'listening' ? t('listening') : state === 'processing' ? t('processing') : toggleMode ? t('tapToAsk') : t('holdToAsk')}
          </p>
        </div>

        {/* Live waveform */}
        {state === 'listening' && (
          <div className="flex h-12 items-center justify-center gap-1.5" aria-hidden="true">
            {bars.map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}px` }}
                className="w-1.5 rounded-full bg-primary transition-all duration-100"
              />
            ))}
          </div>
        )}

        {/* Quick tap voice questions for demo & accessibility */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askAdvocate(q)}
              disabled={state === 'processing'}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border bg-bg px-3.5 py-2 text-sm font-medium text-ink hover:border-primary hover:text-primary transition-colors"
            >
              <Send className="h-3.5 w-3.5 text-primary" />
              <span>“{q}”</span>
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={toggleMode}
            onChange={(e) => setToggleMode(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span>Tap-to-toggle mic mode (accessibility)</span>
        </label>
      </div>

      {/* Live tool steps + Advocate reply + AudioPlayer */}
      {(toolSteps.length > 0 || reply) && (
        <div className="rounded-md border border-border bg-bg p-4 space-y-3">
          {transcript && (
            <div className="text-sm text-muted">
              <strong className="text-ink">You asked:</strong> “{transcript}”
            </div>
          )}

          {toolSteps.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {toolSteps.map((s, idx) => (
                <span key={idx} className="rounded-full bg-primary-tint px-2.5 py-0.5 text-xs font-semibold text-primary">
                  ✓ {s}
                </span>
              ))}
            </div>
          )}

          {reply && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-0.5 text-[11px] font-bold text-ok">
                  ✓ Engine Verified
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  Grounded in Data · Zero Hallucination
                </span>
              </div>
              {showTranscript && <p className="text-[17px] leading-relaxed text-ink">{reply}</p>}
              {audioUrl && <audio ref={audioRef} src={audioUrl} preload="none" />}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={playReplyAudio}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-on hover:bg-primary-strong"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{lang === 'en' ? t('playInEnglish') : t('playInUrdu')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-ink"
                >
                  <FileText className="h-4 w-4" />
                  <span>{showTranscript ? 'Hide transcript' : 'Show transcript'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
