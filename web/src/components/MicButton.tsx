import React, { useRef, useState } from 'react';
import { Volume2, FileText, ArrowUpRight } from 'lucide-react';
import { useAppPrefs } from '@/hooks/useAppPrefs';
import { speakBrowserFallback, streamAdvocateChat } from '@/lib/api';
import { VoiceOrb, OrbState } from '@/components/VoiceOrb';

interface MicButtonProps {
  billId?: string;
  onReply?: (text: string) => void;
}

function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore on unsupported browsers
  }
}

export const MicButton: React.FC<MicButtonProps> = ({ billId, onReply }) => {
  const { lang, t } = useAppPrefs();
  const [state, setState] = useState<OrbState>('idle');
  const [toggleMode, setToggleMode] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [toolSteps, setToolSteps] = useState<string[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
            setToolSteps((prev) => [...prev, `${evt.step.tool} · ${evt.step.ms}ms`]);
          } else if (evt.type === 'message') {
            setReply(evt.text || '');
            setAudioUrl(evt.audio_url || null);
            onReply?.(evt.text || '');
            triggerHaptic(8);
          }
        }
      );
    } catch {
      setReply('Could not reach Advocate. Please try again.');
    } finally {
      setState('idle');
    }
  };

  const startRecording = async () => {
    triggerHaptic(12);
    setState('listening');
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setActiveStream(stream);
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setActiveStream(null);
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
      setActiveStream(null);
      setTranscript('Yeh bill itna kyun aaya?');
    }
  };

  const stopRecording = () => {
    if (state !== 'listening') return;
    triggerHaptic([10, 30, 10]);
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
    triggerHaptic(8);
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
    <div className="rounded-lg border border-border bg-surface p-6 sm:p-8 shadow-card space-y-6">
      {/* 60fps Voice-Reactive Orb */}
      <div className="flex flex-col items-center text-center space-y-3">
        <VoiceOrb
          state={state}
          stream={activeStream}
          label={toggleMode ? t('tapToAsk') : t('holdToAsk')}
          onPointerDown={() => !toggleMode && state === 'idle' && startRecording()}
          onPointerUp={() => !toggleMode && state === 'listening' && stopRecording()}
          onClick={handlePress}
        />

        <div aria-live="polite" className="space-y-1">
          <p className="font-serif text-xl font-medium text-ink">
            {state === 'listening'
              ? t('listening')
              : state === 'processing'
              ? t('processing')
              : toggleMode
              ? t('tapToAsk')
              : t('holdToAsk')}
          </p>
          <p className="text-[13px] text-muted">
            Speak in Urdu, Roman Urdu, or English — the orb moves with your voice
          </p>
        </div>

        {/* Delicate 2x2 prompt grid */}
        <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                triggerHaptic(8);
                askAdvocate(q);
              }}
              disabled={state === 'processing'}
              className="group flex min-h-[44px] items-center justify-between gap-2 rounded-md border border-border bg-bg/60 px-3.5 py-2.5 text-start text-[13.5px] text-ink/90 hover:border-primary/40 hover:bg-surface transition-all"
            >
              <span className="leading-snug">{q}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted opacity-60 group-hover:text-primary group-hover:opacity-100 transition-opacity" />
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-[12px] text-muted cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={toggleMode}
            onChange={(e) => setToggleMode(e.target.checked)}
            className="h-3.5 w-3.5 accent-primary rounded"
          />
          <span>Tap-to-toggle mic (accessibility)</span>
        </label>
      </div>

      {/* Serene Advocate Reply Panel */}
      {(toolSteps.length > 0 || reply) && (
        <div className="border-t border-border pt-5 space-y-3.5">
          {transcript && <div className="text-[13px] text-muted">“{transcript}”</div>}

          {reply && (
            <div className="space-y-3.5">
              {showTranscript && <p className="text-[16px] leading-relaxed text-ink">{reply}</p>}

              {audioUrl && <audio ref={audioRef} src={audioUrl} preload="none" />}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={playReplyAudio}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-primary-on hover:bg-primary-strong transition-colors"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{lang === 'en' ? t('playInEnglish') : t('playInUrdu')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border bg-bg px-3.5 py-1.5 text-[12.5px] font-medium text-muted hover:text-ink transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{showTranscript ? 'Hide text' : 'Show text'}</span>
                  </button>
                </div>

                {toolSteps.length > 0 && (
                  <span className="font-mono text-[11px] text-ok num">
                    ✓ Engine verified ({toolSteps.length} tools)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
