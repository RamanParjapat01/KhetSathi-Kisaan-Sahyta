import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AnalysisResponse,
  CropSeason,
  FarmerCategory,
  NameMatchTier,
  SamplePreset,
  SupportedLang,
  TrilingualText,
} from '../shared/types';
import { INDIAN_STATES_AND_UTS } from '../shared/states';
import { SAMPLE_PRESETS } from '../shared/samples';
import {
  MATCH_TIER_LABELS,
  SCHEME_STATUS_LABELS,
  UI_COPY,
  tText,
} from './i18n';
import {
  exportOrShareSummary,
  getApiUrl,
  isReactNativeWebView,
  optimizePhotoInMemory,
  postToNativeBridge,
  speakAloud,
  startSpeechCapture,
  stopSpeakingAloud,
  subscribeNativeBridgeMessages,
} from './nativeBridge';

type ActiveTab = 'scan' | 'report' | 'fixes';

export default function App() {
  // Zero localStorage persistence for farmer PII (safe on shared CSC/VLE devices)
  const [lang, setLang] = useState<SupportedLang>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');

  // Form & photo state (in-memory only)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('AUTO');
  const [stateQuery, setStateQuery] = useState<string>('');
  const [aadhaarName, setAadhaarName] = useState<string>('');
  const [bankPassbookName, setBankPassbookName] = useState<string>('');
  const [farmerCategory, setFarmerCategory] = useState<FarmerCategory>('landowner');
  const [season, setSeason] = useState<CropSeason>('rabi');
  const [cropName, setCropName] = useState<string>('');
  const [initialQuestion, setInitialQuestion] = useState<string>('');

  // Result & Q&A state
  const [loading, setLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<TrilingualText | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [openJargonIndex, setOpenJargonIndex] = useState<number | null>(0);

  // Follow-up Q&A & voice state
  const [qaInput, setQaInput] = useState<string>('');
  const [qaLoading, setQaLoading] = useState<boolean>(false);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: TrilingualText }>>([]);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const stopRecognitionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stopSpeakingAloud();
      stopRecognitionRef.current?.();
    };
  }, [previewUrl]);

  // Listen for base64 camera images or speech transcripts from React Native WebView wrapper
  useEffect(() => {
    return subscribeNativeBridgeMessages((msg) => {
      if (msg.type === 'IMAGE_PICKED' && typeof msg.base64 === 'string') {
        const mime = typeof msg.mimeType === 'string' ? msg.mimeType : 'image/jpeg';
        const byteChars = atob(msg.base64);
        const bytes = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          bytes[i] = byteChars.charCodeAt(i);
        }
        const file = new File([bytes], (msg.fileName as string) || 'captured_ror.jpg', {
          type: mime,
        });
        void handlePhotoSelected(file);
      } else if (msg.type === 'SPEECH_RESULT' && typeof msg.transcript === 'string') {
        if (activeTab === 'fixes') {
          setQaInput(msg.transcript);
        } else {
          setInitialQuestion(msg.transcript);
        }
        setSpeechStatus(null);
      }
    });
  }, [activeTab]);

  const filteredStates = useMemo(() => {
    const q = stateQuery.trim().toLowerCase();
    if (!q) return INDIAN_STATES_AND_UTS;
    return INDIAN_STATES_AND_UTS.filter(
      (s) =>
        s.nameEn.toLowerCase().includes(q) ||
        s.nameHi.includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.rorNames.toLowerCase().includes(q),
    );
  }, [stateQuery]);

  async function handlePhotoSelected(rawFile: File) {
    setErrorBanner(null);
    if (rawFile.size > 8 * 1024 * 1024) {
      setErrorBanner({
        en: 'Photo exceeds 8 MB limit. Please pick a smaller or clearer image.',
        hi: 'फोटो 8 MB से बड़ी है। कृपया छोटी फोटो चुनें।',
        hinglish: 'Photo 8 MB limit se badi hai. Chhoti photo select karein.',
      });
      return;
    }
    const optimized = await optimizePhotoInMemory(rawFile);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(optimized);
    setPreviewUrl(URL.createObjectURL(optimized));
    setActiveSampleId('');
  }

  async function runSampleDemo(preset: SamplePreset) {
    setErrorBanner(null);
    setActiveSampleId(preset.id);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setSelectedFile(null);
    setSelectedState(preset.defaultApplicant.selectedState);
    setAadhaarName(preset.defaultApplicant.aadhaarName || '');
    setBankPassbookName(preset.defaultApplicant.bankPassbookName || '');
    setFarmerCategory(preset.defaultApplicant.farmerCategory);
    setSeason(preset.defaultApplicant.season);
    setCropName(preset.defaultApplicant.cropName || '');

    await submitAnalyze({
      sampleIdOverride: preset.id,
      stateOverride: preset.defaultApplicant.selectedState,
      aadhaarOverride: preset.defaultApplicant.aadhaarName || '',
      bankOverride: preset.defaultApplicant.bankPassbookName || '',
      categoryOverride: preset.defaultApplicant.farmerCategory,
      seasonOverride: preset.defaultApplicant.season,
      cropOverride: preset.defaultApplicant.cropName || '',
      questionOverride: initialQuestion,
    });
  }

  async function submitAnalyze(overrides?: {
    sampleIdOverride?: string;
    stateOverride?: string;
    aadhaarOverride?: string;
    bankOverride?: string;
    categoryOverride?: FarmerCategory;
    seasonOverride?: CropSeason;
    cropOverride?: string;
    questionOverride?: string;
  }) {
    setLoading(true);
    setErrorBanner(null);

    try {
      const targetSample = overrides?.sampleIdOverride ?? activeSampleId;
      let response: Response;

      if (targetSample && !selectedFile) {
        response = await fetch(getApiUrl('/api/analyze'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sampleId: targetSample,
            selectedState: overrides?.stateOverride ?? selectedState,
            aadhaarName: overrides?.aadhaarOverride ?? aadhaarName,
            bankPassbookName: overrides?.bankOverride ?? bankPassbookName,
            farmerCategory: overrides?.categoryOverride ?? farmerCategory,
            season: overrides?.seasonOverride ?? season,
            cropName: overrides?.cropOverride ?? cropName,
            question: overrides?.questionOverride ?? initialQuestion,
            lang,
          }),
        });
      } else {
        if (!selectedFile) {
          setErrorBanner({
            en: 'Please capture/upload a land record photo OR tap "Try Sample Demo Record".',
            hi: 'कृपया भूमि रिकॉर्ड की फोटो चुनें या "सैंपल डेमो रिकॉर्ड" बटन दबाएँ।',
            hinglish: 'Kripya land record ki photo select karein ya "Try Sample Demo Record" dabayein.',
          });
          setLoading(false);
          return;
        }
        const formData = new FormData();
        formData.append('photo', selectedFile);
        formData.append('selectedState', selectedState);
        formData.append('aadhaarName', aadhaarName);
        formData.append('bankPassbookName', bankPassbookName);
        formData.append('farmerCategory', farmerCategory);
        formData.append('season', season);
        formData.append('cropName', cropName);
        formData.append('question', initialQuestion);
        formData.append('lang', lang);

        response = await fetch(getApiUrl('/api/analyze'), {
          method: 'POST',
          body: formData,
        });
      }

      const data = await response.json();
      if (!response.ok) {
        setErrorBanner(
          data?.message || {
            en: 'Unable to check record right now.',
            hi: 'अभी रिकॉर्ड जाँचा नहीं जा सका।',
            hinglish: 'Abhi record check nahi ho paya.',
          },
        );
        return;
      }

      const parsed = data as AnalysisResponse;
      setResult(parsed);
      setOpenJargonIndex(0);
      if (parsed.initialAnswer && (overrides?.questionOverride ?? initialQuestion)) {
        setQaHistory([
          {
            q: (overrides?.questionOverride ?? initialQuestion).trim(),
            a: parsed.initialAnswer,
          },
        ]);
      } else {
        setQaHistory([]);
      }
      setActiveTab('report');
    } catch {
      setErrorBanner({
        en: 'Network connection error. Please check internet connectivity and try again.',
        hi: 'नेटवर्क त्रुटि। कृपया इंटरनेट कनेक्शन जाँचकर पुनः प्रयास करें।',
        hinglish: 'Network issue hai. Internet check karke dobara try karein.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleAskQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!result || !qaInput.trim()) return;
    const questionText = qaInput.trim();
    setQaLoading(true);
    setErrorBanner(null);

    try {
      const response = await fetch(getApiUrl('/api/ask'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText,
          lang,
          extraction: result.extraction,
          nameMatch: result.nameMatch,
          schemes: result.schemes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorBanner(data?.message || null);
        return;
      }
      setQaHistory((prev) => [{ q: questionText, a: data.answer as TrilingualText }, ...prev]);
      setQaInput('');
    } catch {
      setErrorBanner({
        en: 'Could not reach KhetSaathi Q&A right now.',
        hi: 'अभी प्रश्नोत्तर सेवा से संपर्क नहीं हो सका।',
        hinglish: 'Abhi Q&A server se connect nahi ho paya.',
      });
    } finally {
      setQaLoading(false);
    }
  }

  function handleClearFarmer() {
    stopSpeakingAloud();
    setIsSpeaking(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setActiveSampleId('');
    setSelectedState('AUTO');
    setAadhaarName('');
    setBankPassbookName('');
    setFarmerCategory('landowner');
    setSeason('rabi');
    setCropName('');
    setInitialQuestion('');
    setResult(null);
    setQaHistory([]);
    setQaInput('');
    setErrorBanner(null);
    setStatusToast(null);
    setActiveTab('scan');
  }

  function handleVoiceButton(target: 'initial' | 'qa') {
    stopRecognitionRef.current?.();
    stopRecognitionRef.current = startSpeechCapture({
      lang,
      onResult: (transcript) => {
        if (target === 'qa') {
          setQaInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        } else {
          setInitialQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      },
      onStatus: setSpeechStatus,
    });
  }

  function handleReadReportAloud() {
    if (!result) return;
    if (isSpeaking) {
      stopSpeakingAloud();
      setIsSpeaking(false);
      return;
    }
    const summarySpeech = [
      tText(result.nameMatch.headline, lang),
      ...result.schemes.map((s) => `${tText(s.title, lang)}: ${tText(s.summary, lang)}`),
    ].join(' ');
    setIsSpeaking(true);
    speakAloud(summarySpeech, lang, () => setIsSpeaking(false));
  }

  async function handleExport(mode: 'download_or_share' | 'print') {
    if (!result) return;
    const msg = await exportOrShareSummary(result, lang, mode);
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 4000);
  }

  function tierBadgeClasses(tier: NameMatchTier): string {
    switch (tier) {
      case 'verified':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300';
      case 'possible_variation':
        return 'bg-amber-100 text-amber-900 border-amber-300';
      case 'critical_mismatch':
        return 'bg-rose-100 text-rose-900 border-rose-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  }

  const presetTileBg: Record<SamplePreset['badgeColor'], string> = {
    yellow: '#EAD25E',
    sky: '#7AD7F0',
    mint: '#7AE582',
    lavender: '#A5B4FC',
  };

  return (
    <div className="app-shell">
      {/* Sticky Top Header (matches Scan OCR minimal header + 3-language bar) */}
      <header
        className="sticky top-0 z-30 px-4 pt-3 pb-2.5 border-b"
        style={{
          backgroundColor: 'var(--bg-shell)',
          borderColor: 'var(--border-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex flex-col justify-center gap-1 w-7 h-7"
            >
              <span className="h-0.5 w-5 rounded bg-emerald-400" />
              <span className="h-0.5 w-4 rounded bg-emerald-400" />
              <span className="h-0.5 w-5 rounded bg-emerald-400" />
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">
                KhetSaathi <span className="font-normal opacity-80">खेतसाथी</span>
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {tText(UI_COPY.appSubtitle, lang)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle Light or Dark Theme"
            className="min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center text-sm font-medium"
            style={{
              borderColor: 'var(--border-input)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            {theme === 'light' ? '☾ Dark' : '☀ Light'}
          </button>
        </div>

        {/* Trilingual Switcher: English | हिन्दी | Hinglish (>=48px touch height) */}
        <div
          role="group"
          aria-label="Language Switcher"
          className="grid grid-cols-3 gap-1.5 mt-2.5 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              { id: 'en', label: 'English' },
              { id: 'hi', label: 'हिन्दी' },
              { id: 'hinglish', label: 'Hinglish' },
            ] as const
          ).map((item) => {
            const active = lang === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLang(item.id)}
                className="min-h-[44px] rounded-lg text-sm font-semibold transition-all"
                style={{
                  backgroundColor: active ? 'var(--mint-primary)' : 'transparent',
                  color: active ? '#062e16' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-4 space-y-4">
        {errorBanner && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-300 bg-rose-50 text-rose-950 px-4 py-3 text-sm font-medium flex items-start justify-between gap-3"
          >
            <span>{tText(errorBanner, lang)}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="min-w-[36px] min-h-[36px] font-bold text-rose-800"
              aria-label="Dismiss message"
            >
              ✕
            </button>
          </div>
        )}

        {speechStatus && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-950 px-3.5 py-2.5 text-xs font-medium">
            🎙 {speechStatus}
          </div>
        )}

        {statusToast && (
          <div className="rounded-xl border border-indigo-300 bg-indigo-50 text-indigo-950 px-3.5 py-2.5 text-xs font-semibold">
            ✓ {statusToast}
          </div>
        )}

        {/* ==================== TAB 1: SCAN ROR ==================== */}
        {activeTab === 'scan' && (
          <>
            {/* Top Scan OCR Card (matches UI reference illustration + mint outline CTA + file rows) */}
            <section className="ocr-card p-5 space-y-4">
              {/* Pastel 3-card fan SVG matching reference screenshot */}
              <div className="flex justify-center pt-1 pb-1">
                <svg
                  width="150"
                  height="88"
                  viewBox="0 0 150 88"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="26" y="18" width="98" height="6" rx="3" fill="#CBD5E1" opacity="0.35" />
                  <rect x="34" y="34" width="84" height="6" rx="3" fill="#CBD5E1" opacity="0.25" />
                  <circle cx="24" cy="24" r="2.5" fill="#7AE582" />
                  <circle cx="126" cy="30" r="2.5" fill="#7AD7F0" />
                  <g transform="rotate(-14 48 44)">
                    <rect x="32" y="20" width="36" height="44" rx="6" fill="#818CF8" />
                    <rect x="38" y="30" width="22" height="3" rx="1.5" fill="#E0E7FF" />
                    <rect x="38" y="37" width="16" height="3" rx="1.5" fill="#E0E7FF" />
                  </g>
                  <g transform="rotate(14 96 42)">
                    <rect x="80" y="18" width="36" height="44" rx="6" fill="#EAD25E" />
                    <rect x="86" y="28" width="20" height="3" rx="1.5" fill="#FEF9C3" />
                    <rect x="86" y="35" width="15" height="3" rx="1.5" fill="#FEF9C3" />
                  </g>
                  <rect x="57" y="26" width="38" height="46" rx="6" fill="#7AE582" />
                  <rect x="64" y="37" width="24" height="3.2" rx="1.6" fill="#ECFDF5" />
                  <rect x="64" y="44" width="18" height="3.2" rx="1.6" fill="#ECFDF5" />
                  <rect x="64" y="59" width="10" height="5" rx="2" fill="#ECFDF5" />
                </svg>
              </div>

              {/* Hidden File Inputs (Gallery + Rear Camera) */}
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoSelected(f);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoSelected(f);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => {
                  if (!postToNativeBridge({ type: 'PICK_IMAGE', source: 'gallery' })) {
                    galleryInputRef.current?.click();
                  }
                }}
                className="mint-outline-btn w-full text-xs sm:text-sm px-4"
              >
                {tText(UI_COPY.uploadOutlineCta, lang)}
              </button>

              {/* Selected Photo Tile (matches screenshot's pastel square + filename + check row) */}
              {selectedFile && (
                <div
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border"
                  style={{
                    borderColor: 'var(--border-card)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Selected land record preview"
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-lg shrink-0"
                        style={{ backgroundColor: '#7AE582' }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{selectedFile.name}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • RAM Ready
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="w-6 h-6 rounded-full text-white text-xs flex items-center justify-center font-bold"
                      style={{ backgroundColor: 'var(--badge-check)' }}
                    >
                      ✓
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl);
                        setSelectedFile(null);
                        setPreviewUrl(null);
                      }}
                      className="min-w-[36px] min-h-[36px] text-xs font-semibold opacity-75"
                      aria-label="Remove selected photo"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {/* One-Click Live Sprint Demo Section (Pastel square tiles matching screenshot) */}
              <div className="pt-2 border-t" style={{ borderColor: 'var(--border-card)' }}>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    {tText(UI_COPY.demoSectionTitle, lang)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void runSampleDemo(SAMPLE_PRESETS[0])}
                  className="mint-solid-btn w-full text-xs sm:text-sm px-4 mb-3"
                >
                  ⚡ {tText(UI_COPY.tryDefaultDemoBtn, lang)}
                </button>

                <div className="space-y-2.5">
                  {SAMPLE_PRESETS.map((preset) => {
                    const isSelected = activeSampleId === preset.id && !selectedFile;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={loading}
                        onClick={() => void runSampleDemo(preset)}
                        className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all min-h-[56px]"
                        style={{
                          borderColor: isSelected ? 'var(--mint-primary)' : 'var(--border-card)',
                          backgroundColor: isSelected ? 'var(--bg-subtle)' : 'transparent',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold text-slate-900"
                            style={{ backgroundColor: presetTileBg[preset.badgeColor] }}
                          >
                            {preset.extraction.detectedStateCode}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {tText(preset.label, lang)}
                            </p>
                            <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                              {tText(preset.subtitle, lang)}
                            </p>
                          </div>
                        </div>
                        <span
                          className="w-6 h-6 rounded-full text-white text-xs flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isSelected ? '#16A34A' : 'var(--badge-check)',
                          }}
                        >
                          ✓
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Bottom Form Card (State Selector + Applicant Mismatch Inputs + Glowing Camera Tile + Done CTA) */}
            <section className="ocr-card p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.stateSelectorLabel, lang)}
                </label>
                <input
                  type="search"
                  value={stateQuery}
                  onChange={(e) => setStateQuery(e.target.value)}
                  placeholder={tText(UI_COPY.searchStatePlaceholder, lang)}
                  className="ocr-input mb-2 text-sm"
                />
                <select
                  aria-label="Select Indian State or UT"
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className="ocr-input"
                >
                  <option value="AUTO">{tText(UI_COPY.autoDetectOption, lang)}</option>
                  {filteredStates.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.nameEn} ({st.nameHi}) — {st.rorNames}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-1">
                <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.applicantDetailsHeader, lang)}
                </p>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={aadhaarName}
                    onChange={(e) => setAadhaarName(e.target.value)}
                    placeholder={tText(UI_COPY.aadhaarNamePlaceholder, lang)}
                    className="ocr-input"
                    autoComplete="off"
                  />
                  <input
                    type="text"
                    value={bankPassbookName}
                    onChange={(e) => setBankPassbookName(e.target.value)}
                    placeholder={tText(UI_COPY.bankNamePlaceholder, lang)}
                    className="ocr-input"
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Farmer Category Pills */}
              <div>
                <p className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.farmerTypeLabel, lang)}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'landowner', label: UI_COPY.catLandowner },
                      { id: 'tenant', label: UI_COPY.catTenant },
                      { id: 'sharecropper', label: UI_COPY.catSharecropper },
                    ] as const
                  ).map((cat) => {
                    const active = farmerCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFarmerCategory(cat.id)}
                        className="min-h-[48px] rounded-xl border px-2 text-xs font-semibold transition-all"
                        style={{
                          borderColor: active ? 'var(--mint-primary)' : 'var(--border-input)',
                          backgroundColor: active ? 'var(--mint-primary)' : 'transparent',
                          color: active ? '#062e16' : 'var(--text-primary)',
                        }}
                      >
                        {tText(cat.label, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Season + Crop */}
              <div className="grid grid-cols-3 gap-2">
                {(['rabi', 'kharif', 'zaid'] as const).map((s) => {
                  const active = season === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeason(s)}
                      className="min-h-[46px] rounded-xl border text-xs font-semibold uppercase"
                      style={{
                        borderColor: active ? 'var(--mint-primary)' : 'var(--border-input)',
                        backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                      }}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder={tText(UI_COPY.cropPlaceholder, lang)}
                className="ocr-input"
              />

              {/* Voice + Text Question Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={initialQuestion}
                  onChange={(e) => setInitialQuestion(e.target.value)}
                  placeholder={tText(UI_COPY.questionPlaceholder, lang)}
                  className="ocr-input flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleVoiceButton('initial')}
                  aria-label="Speak question"
                  className="min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center text-lg"
                  style={{
                    borderColor: 'var(--mint-primary)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  🎙
                </button>
              </div>

              {/* Glowing Mint Camera Scan Tile (matches bottom of Scan OCR reference screenshot) */}
              <div className="pt-3 pb-1 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!postToNativeBridge({ type: 'PICK_IMAGE', source: 'camera' })) {
                      cameraInputRef.current?.click();
                    }
                  }}
                  aria-label={tText(UI_COPY.cameraTileLabel, lang)}
                  className="scan-glow-tile"
                >
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M4 8V6a2 2 0 0 1 2-2h2" />
                    <path d="M16 4h2a2 2 0 0 1 2 2v2" />
                    <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
                    <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
                    <rect x="7" y="7" width="4" height="4" rx="0.5" />
                    <rect x="13" y="7" width="4" height="4" rx="0.5" />
                    <rect x="7" y="13" width="4" height="4" rx="0.5" />
                    <path d="M13 13h4v4h-4z" />
                  </svg>
                </button>
                <span className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.cameraTileLabel, lang)}
                </span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void submitAnalyze()}
                className="mint-solid-btn w-full text-sm px-4"
              >
                {loading ? tText(UI_COPY.analyzingBtn, lang) : tText(UI_COPY.runCheckBtn, lang)}
              </button>
            </section>
          </>
        )}

        {/* ==================== TAB 2: REPORT ==================== */}
        {activeTab === 'report' && (
          <>
            {!result ? (
              <section className="ocr-card p-6 text-center space-y-4">
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.emptyReportNotice, lang)}
                </p>
                <button
                  type="button"
                  onClick={() => void runSampleDemo(SAMPLE_PRESETS[0])}
                  className="mint-solid-btn w-full text-sm px-4"
                >
                  ⚡ {tText(UI_COPY.tryDefaultDemoBtn, lang)}
                </button>
              </section>
            ) : (
              <>
                {/* 4-Tier Name Match Status Hero Card */}
                <section className="ocr-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${tierBadgeClasses(
                        result.nameMatch.overallStatus,
                      )}`}
                    >
                      {tText(MATCH_TIER_LABELS[result.nameMatch.overallStatus], lang)}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReadReportAloud}
                        className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold"
                        style={{ borderColor: 'var(--mint-primary)' }}
                      >
                        🔊 {isSpeaking ? tText(UI_COPY.stopAudioBtn, lang) : tText(UI_COPY.readAloudBtn, lang)}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearFarmer}
                        className="min-h-[42px] px-3 rounded-xl border text-xs font-semibold"
                        style={{ borderColor: 'var(--border-input)' }}
                      >
                        ↺ {tText(UI_COPY.resetFarmerBtn, lang)}
                      </button>
                    </div>
                  </div>

                  <p className="text-base font-bold leading-snug">
                    {tText(result.nameMatch.headline, lang)}
                  </p>

                  {/* Pair-by-pair Name Comparisons */}
                  <div className="space-y-2 pt-1">
                    {result.nameMatch.comparisons.map((comp) => (
                      <div
                        key={comp.pairId}
                        className="p-3 rounded-xl border space-y-1"
                        style={{
                          borderColor: 'var(--border-card)',
                          backgroundColor: 'var(--bg-subtle)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{tText(comp.label, lang)}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${tierBadgeClasses(
                              comp.status,
                            )}`}
                          >
                            {tText(MATCH_TIER_LABELS[comp.status], lang)}
                          </span>
                        </div>
                        <p className="text-xs font-semibold">
                          "{comp.leftValue}" <span className="opacity-60">↔</span> "{comp.rightValue}"
                        </p>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {tText(comp.detail, lang)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Normalized Land Record Details + Area Conversion + Jargon Tooltips */}
                <section className="ocr-card p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold uppercase tracking-wide">
                      {tText(UI_COPY.extractedRecordTitle, lang)}
                    </h2>
                    <span className="text-xs px-2.5 py-1 rounded-lg font-semibold bg-emerald-500/15 text-emerald-500">
                      {tText(result.extraction.detectedStateName, lang)} ({result.extraction.detectedStateCode})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      <span className="block opacity-70">Record Type</span>
                      <strong className="text-sm">{result.extraction.documentType}</strong>
                      <span className="block opacity-75 mt-0.5">{result.extraction.originalScript}</span>
                    </div>
                    <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      <span className="block opacity-70">Plot / Khasra / Gat</span>
                      <strong className="text-sm">
                        {result.extraction.plotNumbers.join(', ') || '—'}
                      </strong>
                      <span className="block opacity-75 mt-0.5">
                        {[result.extraction.khataNumber, result.extraction.khatauniNumber]
                          .filter(Boolean)
                          .join(' • ') || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Owners (supports single owner & multi-owner Khatauni/Jamabandi) */}
                  <div className="p-3 rounded-xl border space-y-1.5" style={{ borderColor: 'var(--border-card)' }}>
                    <span className="text-xs opacity-70 block">
                      Recorded Owner(s) {result.extraction.owners.length > 1 ? `(${result.extraction.owners.length} Co-Owners)` : ''}
                    </span>
                    {result.extraction.owners.length > 0 ? (
                      result.extraction.owners.map((o, idx) => (
                        <div key={idx} className="text-sm font-semibold">
                          {idx > 0 && <span className="text-xs opacity-65 mr-1">• Co-owner:</span>}
                          {o.nameOriginal}{' '}
                          {o.nameLatin && o.nameLatin !== o.nameOriginal ? `(${o.nameLatin})` : ''}
                          {o.fatherOrHusbandName && (
                            <span className="block text-xs font-normal opacity-80">
                              Guardian: {o.fatherOrHusbandName} {o.shareText ? `• ${o.shareText}` : ''}
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="text-sm font-semibold">
                        {result.extraction.ownerName || '—'}
                      </div>
                    )}
                    {result.extraction.mutationNote && (
                      <p className="text-xs pt-1 border-t opacity-80" style={{ borderColor: 'var(--border-card)' }}>
                        {result.extraction.mutationNote}
                      </p>
                    )}
                  </div>

                  {/* Area + Deterministic Conversions */}
                  <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--border-card)' }}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="text-xs opacity-70 block">Recorded Area</span>
                        <strong className="text-base">{result.extraction.area.rawText || '—'}</strong>
                      </div>
                      {result.extraction.area.acres !== null && (
                        <div className="text-right text-xs font-semibold">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-500/15">
                            {result.extraction.area.isApproximate ? '≈ ' : ''}
                            {result.extraction.area.acres} Acre • {result.extraction.area.hectares} Ha
                          </span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                      {tText(result.extraction.area.conversionNote, lang)}
                    </p>
                  </div>

                  {/* Legibility / Blurred Fields Warnings if any */}
                  {(result.extraction.legibilityIssues.length > 0 ||
                    result.extraction.missingFields.length > 0) && (
                    <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-1">
                      {result.extraction.missingFields.length > 0 && (
                        <p className="font-semibold">
                          ⚠ Blurred / unreadable fields: {result.extraction.missingFields.join(', ')}
                        </p>
                      )}
                      {result.extraction.legibilityIssues.map((issue, idx) => (
                        <p key={idx}>• {tText(issue, lang)}</p>
                      ))}
                    </div>
                  )}

                  {/* Tap-to-Explain Jargon Glossary Chips */}
                  {result.extraction.jargonGlossary.length > 0 && (
                    <div className="pt-1">
                      <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
                        💡 {tText(UI_COPY.tapJargonHint, lang)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {result.extraction.jargonGlossary.map((j, idx) => {
                          const active = openJargonIndex === idx;
                          return (
                            <button
                              key={j.term}
                              type="button"
                              onClick={() => setOpenJargonIndex(active ? null : idx)}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all"
                              style={{
                                borderColor: active ? 'var(--mint-primary)' : 'var(--border-input)',
                                backgroundColor: active ? 'var(--mint-primary)' : 'var(--bg-subtle)',
                                color: active ? '#062e16' : 'var(--text-primary)',
                              }}
                            >
                              {j.term}
                            </button>
                          );
                        })}
                      </div>
                      {openJargonIndex !== null &&
                        result.extraction.jargonGlossary[openJargonIndex] && (
                          <div
                            className="mt-2 p-3 rounded-xl text-xs border"
                            style={{
                              borderColor: 'var(--mint-primary)',
                              backgroundColor: 'var(--bg-subtle)',
                            }}
                          >
                            <strong>{result.extraction.jargonGlossary[openJargonIndex].term}:</strong>{' '}
                            {tText(result.extraction.jargonGlossary[openJargonIndex].meaning, lang)}
                          </div>
                        )}
                    </div>
                  )}
                </section>

                {/* Strictly the 2 Sprint Deck Schemes: Crop Insurance (PMFBY) & Input Support */}
                <section className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide px-1">
                    {tText(UI_COPY.schemesSectionTitle, lang)}
                  </h2>

                  {result.schemes.map((scheme) => (
                    <div key={scheme.schemeId} className="ocr-card p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold">{tText(scheme.title, lang)}</h3>
                          {scheme.badgeNote && (
                            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-300">
                              ℹ {tText(scheme.badgeNote, lang)}
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                            scheme.status === 'ready'
                              ? 'bg-emerald-100 text-emerald-900'
                              : scheme.status === 'check_tenant_rules'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                          }`}
                        >
                          {tText(SCHEME_STATUS_LABELS[scheme.status], lang)}
                        </span>
                      </div>

                      <p className="text-sm font-medium">{tText(scheme.summary, lang)}</p>

                      <ul className="space-y-1.5 text-xs">
                        {scheme.checks.map((chk, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-bold mt-0.5">
                              {chk.passed ? '✅' : '⚠️'}
                            </span>
                            <span>{tText(chk.text, lang)}</span>
                          </li>
                        ))}
                      </ul>

                      <p
                        className="text-xs pt-2 border-t"
                        style={{
                          borderColor: 'var(--border-card)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {tText(scheme.portalVerifyNote, lang)}
                      </p>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setActiveTab('fixes')}
                    className="mint-solid-btn w-full text-sm px-4"
                  >
                    → {tText(UI_COPY.navFixes, lang)}
                  </button>
                </section>
              </>
            )}
          </>
        )}

        {/* ==================== TAB 3: FIXES, Q&A & SHARE ==================== */}
        {activeTab === 'fixes' && (
          <>
            {!result ? (
              <section className="ocr-card p-6 text-center space-y-4">
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {tText(UI_COPY.emptyReportNotice, lang)}
                </p>
                <button
                  type="button"
                  onClick={() => void runSampleDemo(SAMPLE_PRESETS[0])}
                  className="mint-solid-btn w-full text-sm px-4"
                >
                  ⚡ {tText(UI_COPY.tryDefaultDemoBtn, lang)}
                </button>
              </section>
            ) : (
              <>
                {/* Revenue Office / CSC Fix Steps */}
                <section className="ocr-card p-5 space-y-3.5">
                  <h2 className="text-sm font-bold uppercase tracking-wide">
                    {tText(UI_COPY.fixesTitle, lang)}
                  </h2>
                  <div className="space-y-3">
                    {result.officeFixes.map((fix) => (
                      <div
                        key={fix.stepNumber}
                        className="p-3.5 rounded-xl border space-y-1.5"
                        style={{
                          borderColor: 'var(--border-card)',
                          backgroundColor: 'var(--bg-subtle)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20">
                            #{fix.stepNumber} • {tText(fix.office, lang)}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {tText(fix.typicalTimeline, lang)}
                          </span>
                        </div>
                        <p className="text-sm font-bold">{tText(fix.title, lang)}</p>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {tText(fix.instruction, lang)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Document Checklist */}
                <section className="ocr-card p-5 space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide">
                    {tText(UI_COPY.checklistTitle, lang)}
                  </h2>
                  <div className="space-y-2.5">
                    {result.checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 p-3 rounded-xl border"
                        style={{ borderColor: 'var(--border-card)' }}
                      >
                        <span className="text-base mt-0.5">
                          {item.status === 'ready'
                            ? '✅'
                            : item.status === 'fix_required'
                              ? '🛠️'
                              : '📄'}
                        </span>
                        <div>
                          <p className="text-sm font-semibold">{tText(item.title, lang)}</p>
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {tText(item.note, lang)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Grounded Voice & Text Q&A */}
                <section className="ocr-card p-5 space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide">
                    {tText(UI_COPY.qaTitle, lang)}
                  </h2>
                  <form onSubmit={(e) => void handleAskQuestion(e)} className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={qaInput}
                        onChange={(e) => setQaInput(e.target.value)}
                        placeholder={tText(UI_COPY.questionPlaceholder, lang)}
                        className="ocr-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleVoiceButton('qa')}
                        aria-label="Speak follow-up question"
                        className="min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center text-lg"
                        style={{ borderColor: 'var(--mint-primary)' }}
                      >
                        🎙
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={qaLoading || !qaInput.trim()}
                      className="mint-outline-btn w-full text-xs sm:text-sm px-4"
                    >
                      {qaLoading ? '...' : tText(UI_COPY.askBtn, lang)}
                    </button>
                  </form>

                  {qaHistory.length > 0 && (
                    <div className="space-y-2.5 pt-2">
                      {qaHistory.map((turn, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border space-y-2"
                          style={{
                            borderColor: 'var(--border-card)',
                            backgroundColor: 'var(--bg-subtle)',
                          }}
                        >
                          <p className="text-xs font-semibold opacity-80">Q: {turn.q}</p>
                          <p className="text-sm leading-relaxed">{tText(turn.a, lang)}</p>
                          <button
                            type="button"
                            onClick={() => speakAloud(tText(turn.a, lang), lang)}
                            className="min-h-[38px] px-3 rounded-lg border text-xs font-semibold"
                            style={{ borderColor: 'var(--border-input)' }}
                          >
                            🔊 {tText(UI_COPY.readAloudBtn, lang)}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 1-Page Export / Share Actions (Web + React Native WebView APK ready) */}
                <section className="ocr-card p-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => void handleExport('download_or_share')}
                    className="mint-solid-btn w-full text-xs sm:text-sm px-4"
                  >
                    ⬇ {tText(UI_COPY.exportSummaryBtn, lang)}
                  </button>
                  {!isReactNativeWebView() && (
                    <button
                      type="button"
                      onClick={() => void handleExport('print')}
                      className="mint-outline-btn w-full text-xs sm:text-sm px-4"
                    >
                      🖨 {tText(UI_COPY.printSummaryBtn, lang)}
                    </button>
                  )}
                </section>
              </>
            )}
          </>
        )}

        <footer className="px-2 pt-1 pb-4 text-center text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {tText(UI_COPY.disclaimerFooter, lang)}
        </footer>
      </main>

      {/* Bottom Navigation Bar (>=56px targets + safe-area inset) */}
      <nav className="bottom-nav" aria-label="Primary Navigation">
        <div className="grid grid-cols-3 px-2 py-1.5 gap-1">
          {(
            [
              { id: 'scan', icon: '📷', label: UI_COPY.navScan },
              { id: 'report', icon: '📋', label: UI_COPY.navReport },
              { id: 'fixes', icon: '🛠️', label: UI_COPY.navFixes },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold relative transition-all"
                style={{
                  backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                  color: active ? 'var(--mint-strong)' : 'var(--text-muted)',
                }}
              >
                <span className="text-base leading-none">{tab.icon}</span>
                <span>{tText(tab.label, lang)}</span>
                {tab.id === 'report' && result && !active && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-2 right-6" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
