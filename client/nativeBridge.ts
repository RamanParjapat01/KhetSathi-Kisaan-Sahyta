import type { AnalysisResponse, SupportedLang } from '../shared/types';
import { MATCH_TIER_LABELS, SCHEME_STATUS_LABELS, tText } from './i18n';

declare global {
  interface Window {
    ReactNativeWebView?: {
      postMessage: (message: string) => void;
    };
    __KHETSAATHI_API_BASE_URL__?: string;
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

// Configurable API base URL so a React Native WebView APK can point directly to the deployed Cloud Run HTTPS URL
export function getApiUrl(path: string): string {
  const configuredBase = (
    window.__KHETSAATHI_API_BASE_URL__ ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  return `${configuredBase}${path}`;
}

export function isReactNativeWebView(): boolean {
  return typeof window !== 'undefined' && Boolean(window.ReactNativeWebView?.postMessage);
}

export function postToNativeBridge(payload: Record<string, unknown>): boolean {
  if (!isReactNativeWebView()) return false;
  try {
    window.ReactNativeWebView!.postMessage(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

// Subscribe to base64 image or speech payloads coming back from a React Native WebView host
export function subscribeNativeBridgeMessages(
  onMessage: (msg: Record<string, unknown>) => void,
): () => void {
  const handler = (event: Event) => {
    const raw = (event as MessageEvent).data;
    if (!raw) return;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === 'object') {
        onMessage(parsed as Record<string, unknown>);
      }
    } catch {
      // Ignore non-JSON postMessages
    }
  };
  window.addEventListener('message', handler);
  document.addEventListener('message', handler);
  return () => {
    window.removeEventListener('message', handler);
    document.removeEventListener('message', handler);
  };
}

export function isPdfFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return type === 'application/pdf' || type === 'application/x-pdf' || name.endsWith('.pdf');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Verify %PDF- header (0x25 0x50 0x44 0x46 0x2D) client-side for instant UX feedback
export async function hasPdfMagicHeader(file: File): Promise<boolean> {
  if (file.size < 5) return false;
  try {
    const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    return (
      header[0] === 0x25 &&
      header[1] === 0x50 &&
      header[2] === 0x44 &&
      header[3] === 0x46 &&
      header[4] === 0x2d
    );
  } catch {
    return false;
  }
}

// Request image or PDF pick from React Native WebView APK wrapper (returns false on web)
export function pickFileViaNativeBridge(
  mode: 'image' | 'pdf',
  source: 'gallery' | 'camera' | 'files',
): boolean {
  if (mode === 'pdf') {
    return postToNativeBridge({
      type: 'PICK_PDF',
      source: 'files',
      accept: 'application/pdf',
    });
  }
  return postToNativeBridge({
    type: 'PICK_IMAGE',
    source,
    accept: 'image/jpeg,image/png,image/webp',
  });
}

// Downscale large mobile camera photos (>1.6 MB) in browser memory to speed up village 4G upload while preserving OCR clarity.
// PDFs are always returned untouched so digital text layers and multi-page structure remain intact.
export async function optimizePhotoInMemory(file: File): Promise<File> {
  if (isPdfFile(file) || file.size <= 1_600_000) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          resolve(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.86,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

// Hinglish uses en-IN with automatic fallback to hi-IN per specification
export function getSpeechLocales(lang: SupportedLang): { primary: string; fallback: string; tts: string } {
  if (lang === 'hi') {
    return { primary: 'hi-IN', fallback: 'en-IN', tts: 'hi-IN' };
  }
  if (lang === 'hinglish') {
    return { primary: 'en-IN', fallback: 'hi-IN', tts: 'en-IN' };
  }
  return { primary: 'en-IN', fallback: 'hi-IN', tts: 'en-IN' };
}

export function startSpeechCapture(params: {
  lang: SupportedLang;
  onResult: (transcript: string) => void;
  onStatus: (statusMessage: string | null) => void;
}): (() => void) | null {
  const locales = getSpeechLocales(params.lang);

  const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechCtor) {
    // Notify RN WebView host if wrapped; otherwise guide user to typed input without window.alert
    const posted = postToNativeBridge({
      type: 'START_SPEECH_INPUT',
      locale: locales.primary,
      fallbackLocale: locales.fallback,
    });
    params.onStatus(
      posted
        ? 'Listening via mobile app microphone...'
        : 'Voice mic is not supported in this browser — please type your question below.',
    );
    return null;
  }

  let retriedFallback = false;
  const recognition = new SpeechCtor();
  recognition.lang = locales.primary;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
    if (transcript) {
      params.onResult(transcript);
    }
    params.onStatus(null);
  };

  recognition.onerror = (event) => {
    if (!retriedFallback && (event.error === 'language-not-supported' || event.error === 'no-speech')) {
      retriedFallback = true;
      try {
        recognition.lang = locales.fallback;
        recognition.start();
        return;
      } catch {
        // Fall through to status message
      }
    }
    params.onStatus('Could not hear clearly — you can retry the mic or type below.');
  };

  recognition.onend = () => {
    if (!retriedFallback) {
      params.onStatus(null);
    }
  };

  params.onStatus(`Listening (${locales.primary})... Speak now`);
  recognition.start();

  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore stop errors
    }
    params.onStatus(null);
  };
}

export function speakAloud(text: string, lang: SupportedLang, onEnd?: () => void): void {
  const locales = getSpeechLocales(lang);
  postToNativeBridge({ type: 'SPEAK_TEXT', text, locale: locales.tts });

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locales.tts;
    utterance.rate = 0.95;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } else {
    onEnd?.();
  }
}

export function stopSpeakingAloud(): void {
  postToNativeBridge({ type: 'STOP_SPEECH' });
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOnePageSummaryHtml(result: AnalysisResponse, lang: SupportedLang): string {
  const ownerNames = result.extraction.owners
    .map((o) => `${o.nameOriginal} (${o.nameLatin})`)
    .join(', ');
  const plots = result.extraction.plotNumbers.join(', ') || '—';
  const areaLine = `${result.extraction.area.rawText}${
    result.extraction.area.acres !== null
      ? ` (${result.extraction.area.acres} Acre / ${result.extraction.area.hectares} Ha)`
      : ''
  }`;

  const matchRows = result.nameMatch.comparisons
    .map(
      (c) => `<tr>
        <td>${escapeHtml(tText(c.label, lang))}</td>
        <td>${escapeHtml(c.leftValue)} vs ${escapeHtml(c.rightValue)}</td>
        <td><strong>${escapeHtml(tText(MATCH_TIER_LABELS[c.status], lang))}</strong></td>
      </tr>`,
    )
    .join('');

  const schemeRows = result.schemes
    .map(
      (s) => `<div class="box">
        <strong>${escapeHtml(tText(s.title, lang))} — ${escapeHtml(tText(SCHEME_STATUS_LABELS[s.status], lang))}</strong>
        ${s.badgeNote ? `<div class="muted">${escapeHtml(tText(s.badgeNote, lang))}</div>` : ''}
        <p>${escapeHtml(tText(s.summary, lang))}</p>
        <div class="muted">${escapeHtml(tText(s.portalVerifyNote, lang))}</div>
      </div>`,
    )
    .join('');

  const fixRows = result.officeFixes
    .map(
      (f) => `<li><strong>${escapeHtml(tText(f.title, lang))} (${escapeHtml(tText(f.office, lang))}):</strong> ${escapeHtml(tText(f.instruction, lang))}</li>`,
    )
    .join('');

  return `<!doctype html>
<html lang="${lang === 'hi' ? 'hi' : 'en'}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>KhetSaathi Summary — ${escapeHtml(plots)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Noto Sans Devanagari", sans-serif; max-width: 740px; margin: 18px auto; padding: 16px; color: #1e2235; line-height: 1.45; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #14532d; }
  h2 { font-size: 15px; margin: 16px 0 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 8px; font-size: 13px; }
  .muted { color: #475569; font-size: 12px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <h1>KhetSaathi (खेतसाथी) — 1-Page Land Record & Eligibility Summary</h1>
  <div class="muted">State: ${escapeHtml(tText(result.extraction.detectedStateName, lang))} • Document: ${escapeHtml(result.extraction.documentType)} • Generated: ${escapeHtml(new Date(result.analyzedAtIso).toLocaleString())}</div>

  <h2>1. Extracted Land Record</h2>
  <table>
    <tr><th>Owner(s)</th><td>${escapeHtml(ownerNames || '—')}</td><th>Khata / Khewat</th><td>${escapeHtml(result.extraction.khataNumber || '—')}</td></tr>
    <tr><th>Plot / Khasra</th><td>${escapeHtml(plots)}</td><th>Area</th><td>${escapeHtml(areaLine)}</td></tr>
    <tr><th>Village / Tehsil / District</th><td colspan="3">${escapeHtml([result.extraction.location.village, result.extraction.location.tehsilOrTaluka, result.extraction.location.district].filter(Boolean).join(', ') || '—')}</td></tr>
  </table>

  <h2>2. Name Match Status: ${escapeHtml(tText(MATCH_TIER_LABELS[result.nameMatch.overallStatus], lang))}</h2>
  <table>
    <tr><th>Check</th><th>Values Compared</th><th>Status</th></tr>
    ${matchRows}
  </table>

  <h2>3. Scheme Readiness (Crop Insurance PMFBY & Illustrative Input Support)</h2>
  ${schemeRows}

  <h2>4. Revenue Office / CSC Action Steps</h2>
  <ol style="font-size:13px;padding-left:18px;">${fixRows}</ol>

  <p class="muted">Disclaimer: KhetSaathi is an assistive readiness tool (zero data stored). Verify final rules & cut-off dates on pmfby.gov.in and your official State Agriculture Portal / CSC.</p>
</body>
</html>`;
}

export async function exportOrShareSummary(
  result: AnalysisResponse,
  lang: SupportedLang,
  mode: 'download_or_share' | 'print',
): Promise<string> {
  const html = buildOnePageSummaryHtml(result, lang);
  const plainText = [
    `KhetSaathi Summary (${tText(result.extraction.detectedStateName, lang)} - ${result.extraction.documentType})`,
    `Plot: ${result.extraction.plotNumbers.join(', ')} | Area: ${result.extraction.area.rawText}`,
    `Name Check: ${tText(MATCH_TIER_LABELS[result.nameMatch.overallStatus], lang)} — ${tText(result.nameMatch.headline, lang)}`,
    ...result.schemes.map((s) => `${tText(s.title, lang)}: ${tText(SCHEME_STATUS_LABELS[s.status], lang)}`),
  ].join('\n');

  // Always fire SHARE_SUMMARY hook when wrapped inside React Native WebView APK
  if (
    postToNativeBridge({
      type: 'SHARE_SUMMARY',
      mode,
      title: 'KhetSaathi 1-Page Summary',
      plainText,
      html,
    })
  ) {
    return 'Sent 1-page summary to mobile app share sheet.';
  }

  if (mode === 'print') {
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => printWin.print(), 250);
      return 'Opened printable 1-page summary (choose "Save as PDF" in print dialog).';
    }
  }

  // Reliable downloadable standalone HTML summary (works in all mobile browsers & WebViews without window.print())
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const fileName = `KhetSaathi-Summary-${result.extraction.detectedStateCode || 'RoR'}.html`;

  if (mode === 'download_or_share' && typeof navigator.share === 'function') {
    const shareFile = new File([blob], fileName, { type: 'text/html' });
    if (navigator.canShare?.({ files: [shareFile] })) {
      try {
        await navigator.share({
          title: 'KhetSaathi 1-Page Summary',
          text: plainText,
          files: [shareFile],
        });
        return 'Shared 1-page summary.';
      } catch {
        // User cancelled native share or unsupported; fall back to direct file download
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return `Downloaded ${fileName}`;
}
