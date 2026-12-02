/* Typed API client, SSE chat streamer, image compressor, and Web Speech helper */

export interface ExtractedField {
  value: any;
  confidence: number;
  box?: number[] | null;
  confirmed: boolean;
}

export interface BillRecord {
  id: string;
  household_id: string;
  image_path?: string;
  image_url?: string;
  extraction: Record<string, ExtractedField>;
  confirmed: boolean;
  is_sample: boolean;
  created_at: string;
}

export interface Finding {
  id: string;
  rule: string;
  title_en: string;
  title_ur: string;
  title_roman: string;
  severity: 'Critical' | 'Major' | 'Minor' | 'Info' | 'Pass';
  explanation_en: string;
  explanation_ur: string;
  explanation_roman: string;
  working: Record<string, any>;
  field_name?: string | null;
  box?: number[] | null;
  amount_pkr: string | number;
  uncertain?: boolean;
}

export interface RupeeFlowSegment {
  id: string;
  label_en: string;
  label_ur: string;
  label_roman: string;
  amount_pkr: string | number;
  expected_pkr?: string | number;
  percent: number;
  rule_ref: string;
  working_summary: string;
  has_issue: boolean;
}

export interface AuditResult {
  id: string;
  bill_id: string;
  household_id: string;
  rulepack_id: string;
  rulepack_name: string;
  rulepack_version: string;
  rulepack_effective_date: string;
  rulepack_source_url: string;
  rulepack_is_sample: boolean;
  verdict: 'Sahi' | 'Check karein' | 'Ghalat';
  score: number;
  overcharge_pkr: string | number;
  findings: Finding[];
  passed_checks: string[];
  rupee_flow: RupeeFlowSegment[];
  working_lines: Array<{ item: string; billed_pkr: string; expected_pkr: string; rule: string }>;
  summary_en: string;
  summary_ur: string;
  summary_roman: string;
  audio_url_ur?: string | null;
  audio_url_en?: string | null;
}

export async function apiJson<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function compressImageFile(file: File, maxLongSide = 1600): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxLongSide / Math.max(img.width, img.height));
      if (scale >= 1) {
        resolve(file);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
          } else {
            resolve(file);
          }
        },
        'image/jpeg',
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export async function streamAdvocateChat(
  body: { household_id: string; message: string; bill_id?: string; language?: string },
  onEvent: (evt: any) => void
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    throw new Error('Could not reach Advocate stream');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const parts = buf.split('\n\n');
    buf = parts.pop() || '';
    for (const chunk of parts) {
      const line = chunk.trim();
      if (line.startsWith('data:')) {
        try {
          const parsed = JSON.parse(line.slice(5).trim());
          onEvent(parsed);
        } catch {
          // ignore malformed heartbeat
        }
      }
    }
  }
}

export function speakBrowserFallback(text: string, lang: 'ur' | 'roman' | 'en' = 'ur'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'en' ? 'en-US' : 'ur-PK';
    utter.rate = 0.94;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore browser speech errors
  }
}

export function formatPKR(val: string | number | undefined | null): string {
  const n = Number(val ?? 0);
  if (Number.isNaN(n)) return 'PKR 0';
  return `PKR ${n.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
}
