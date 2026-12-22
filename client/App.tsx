import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  FileUp,
  ImageUp,
  Info,
  Layers,
  Loader2,
  Mic,
  MinusCircle,
  Moon,
  Printer,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Users,
  Volume2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AnalysisResponse,
  CropSeason,
  FarmerCategory,
  NameMatchTier,
  SamplePreset,
  SchemeStatus,
  SupportedLang,
  TrilingualText,
} from '../shared/types';
import { INDIAN_STATES_AND_UTS } from '../shared/states';
import { SAMPLE_PRESETS } from '../shared/samples';
import { AgriScene3D } from './components/AgriScene3D';
import {
  MATCH_TIER_LABELS,
  SCHEME_STATUS_LABELS,
  UI_COPY,
  tText,
} from './i18n';
import {
  exportOrShareSummary,
  formatFileSize,
  getApiUrl,
  hasPdfMagicHeader,
  isPdfFile,
  isReactNativeWebView,
  optimizePhotoInMemory,
  pickFileViaNativeBridge,
  speakAloud,
  startSpeechCapture,
  stopSpeakingAloud,
  subscribeNativeBridgeMessages,
} from './nativeBridge';

type ActiveTab = 'scan' | 'report' | 'fixes';

function BrandMark() {
  return (
    <svg
      className="ks-brand-mark"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M8.5 11.5V9.8a1.8 1.8 0 0 1 1.8-1.8h1.7M20 8h1.7a1.8 1.8 0 0 1 1.8 1.8v1.7M23.5 20.5v1.7a1.8 1.8 0 0 1-1.8 1.8H20M12 24h-1.7a1.8 1.8 0 0 1-1.8-1.8v-1.7"
        stroke="var(--accent-contrast)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity="0.92"
      />
      <path
        d="M11.2 20.4c0-4.8 3.5-8.4 9.2-9.1-.8 5.7-4.4 9.1-9.2 9.1Z"
        fill="var(--accent-contrast)"
        fillOpacity="0.95"
      />
      <path
        d="M11.4 20.2c2.1-2 4.1-3.6 6.8-5"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function tierPillClass(tier: NameMatchTier): string {
  switch (tier) {
    case 'verified':
      return 'ks-pill ks-pill-ok';
    case 'possible_variation':
      return 'ks-pill ks-pill-warn';
    case 'critical_mismatch':
      return 'ks-pill ks-pill-danger';
    default:
      return 'ks-pill ks-pill-neutral';
  }
}

function TierIcon({ tier, size = 14 }: { tier: NameMatchTier; size?: number }) {
  switch (tier) {
    case 'verified':
      return <CheckCircle2 size={size} strokeWidth={2} aria-hidden="true" />;
    case 'possible_variation':
      return <AlertTriangle size={size} strokeWidth={2} aria-hidden="true" />;
    case 'critical_mismatch':
      return <XCircle size={size} strokeWidth={2} aria-hidden="true" />;
    default:
      return <MinusCircle size={size} strokeWidth={2} aria-hidden="true" />;
  }
}

function schemePillClass(status: SchemeStatus): string {
  if (status === 'ready') return 'ks-pill ks-pill-ok';
  if (status === 'check_tenant_rules') return 'ks-pill ks-pill-warn';
  return 'ks-pill ks-pill-danger';
}

function SchemeStatusIcon({ status, size = 14 }: { status: SchemeStatus; size?: number }) {
  if (status === 'ready') return <CheckCircle2 size={size} strokeWidth={2} aria-hidden="true" />;
  if (status === 'check_tenant_rules') return <AlertTriangle size={size} strokeWidth={2} aria-hidden="true" />;
  return <XCircle size={size} strokeWidth={2} aria-hidden="true" />;
}

export default function App() {
  // Zero localStorage/sessionStorage persistence for farmer data (safe on shared CSC/VLE devices)
  const [lang, setLang] = useState<SupportedLang>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');

  // Form & upload state (strictly in-memory)
  const [uploadMode, setUploadMode] = useState<'image' | 'pdf'>('image');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [showMoreOptions, setShowMoreOptions] = useState<boolean>(false);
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

  // Result, progress & interactive state
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [errorBanner, setErrorBanner] = useState<TrilingualText | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [openJargonIndex, setOpenJargonIndex] = useState<number | null>(null);
  const [checkedFixSteps, setCheckedFixSteps] = useState<Record<number, boolean>>({});

  // Follow-up Q&A & voice state
  const [qaInput, setQaInput] = useState<string>('');
  const [qaLoading, setQaLoading] = useState<boolean>(false);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: TrilingualText }>>([]);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const [listeningTarget, setListeningTarget] = useState<'initial' | 'qa' | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const stopRecognitionRef = useRef<(() => void) | null>(null);

  // Sync theme attribute + mobile browser theme-color meta
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0C1712' : '#FFFFFF');
    }
  }, [theme]);

  // Sync HTML lang/data-lang so Devanagari matras get taller line-height
  useEffect(() => {
    document.documentElement.setAttribute('lang', lang === 'hi' ? 'hi' : 'en');
    document.documentElement.setAttribute('data-lang', lang);
  }, [lang]);

  // Advance calm 3-step scanning indicator while waiting for API
  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    setLoadingStep(0);
    const t1 = window.setTimeout(() => setLoadingStep(1), 1100);
    const t2 = window.setTimeout(() => setLoadingStep(2), 2900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loading]);

  // Close jargon bottom sheet / modal on Escape key
  useEffect(() => {
    if (openJargonIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenJargonIndex(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openJargonIndex]);

  // Clean up object URLs & active speech hooks
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stopSpeakingAloud();
      stopRecognitionRef.current?.();
    };
  }, [previewUrl]);

  // Listen for base64 image/PDF payloads or speech transcripts from React Native WebView wrapper
  useEffect(() => {
    return subscribeNativeBridgeMessages((msg) => {
      if (
        (msg.type === 'IMAGE_PICKED' ||
          msg.type === 'PDF_PICKED' ||
          msg.type === 'DOCUMENT_PICKED' ||
          msg.type === 'FILE_PICKED') &&
        typeof msg.base64 === 'string'
      ) {
        const isPdfMsg =
          msg.type === 'PDF_PICKED' ||
          (typeof msg.mimeType === 'string' && msg.mimeType.toLowerCase().includes('pdf')) ||
          (typeof msg.fileName === 'string' && msg.fileName.toLowerCase().endsWith('.pdf'));
        const mime =
          typeof msg.mimeType === 'string'
            ? msg.mimeType
            : isPdfMsg
              ? 'application/pdf'
              : 'image/jpeg';
        const fallbackName = isPdfMsg ? 'land_record.pdf' : 'captured_ror.jpg';
        const byteChars = atob(msg.base64);
        const bytes = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          bytes[i] = byteChars.charCodeAt(i);
        }
        const file = new File([bytes], (msg.fileName as string) || fallbackName, {
          type: mime,
        });
        if (isPdfMsg) {
          setUploadMode('pdf');
          void handlePdfSelected(file);
        } else {
          setUploadMode('image');
          void handlePhotoSelected(file);
        }
      } else if (msg.type === 'SPEECH_RESULT' && typeof msg.transcript === 'string') {
        if (activeTab === 'fixes') {
          setQaInput(msg.transcript);
        } else {
          setInitialQuestion(msg.transcript);
        }
        setListeningTarget(null);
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

  function switchUploadMode(nextMode: 'image' | 'pdf') {
    if (nextMode === uploadMode) return;
    setErrorBanner(null);
    setErrorCode(null);
    setUploadMode(nextMode);
    if (selectedFile) {
      const currentIsPdf = isPdfFile(selectedFile);
      if ((nextMode === 'pdf' && !currentIsPdf) || (nextMode === 'image' && currentIsPdf)) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setSelectedFile(null);
      }
    }
  }

  function triggerFilePicker() {
    if (uploadMode === 'pdf') {
      if (!pickFileViaNativeBridge('pdf', 'files')) {
        pdfInputRef.current?.click();
      }
    } else if (!pickFileViaNativeBridge('image', 'gallery')) {
      galleryInputRef.current?.click();
    }
  }

  async function handlePhotoSelected(rawFile: File) {
    setErrorBanner(null);
    setErrorCode(null);
    if (isPdfFile(rawFile)) {
      setUploadMode('pdf');
      await handlePdfSelected(rawFile);
      return;
    }
    if (rawFile.size > 8 * 1024 * 1024) {
      setErrorBanner(UI_COPY.errFileTooLarge);
      return;
    }
    const allowedImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const nameLower = (rawFile.name || '').toLowerCase();
    const looksLikeImage =
      allowedImageTypes.includes((rawFile.type || '').toLowerCase()) ||
      /\.(jpe?g|png|webp)$/.test(nameLower);
    if (!looksLikeImage) {
      setErrorBanner(UI_COPY.errInvalidPhoto);
      return;
    }
    const optimized = await optimizePhotoInMemory(rawFile);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setUploadMode('image');
    setSelectedFile(optimized);
    setPreviewUrl(URL.createObjectURL(optimized));
    setActiveSampleId('');
  }

  async function handlePdfSelected(rawFile: File) {
    setErrorBanner(null);
    setErrorCode(null);
    if (rawFile.size > 8 * 1024 * 1024) {
      setErrorBanner(UI_COPY.errFileTooLarge);
      return;
    }
    if (!isPdfFile(rawFile) || !(await hasPdfMagicHeader(rawFile))) {
      setErrorBanner(UI_COPY.errInvalidPdf);
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setUploadMode('pdf');
    setSelectedFile(rawFile);
    setActiveSampleId('');
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (uploadMode === 'pdf' || isPdfFile(f)) {
      void handlePdfSelected(f);
    } else {
      void handlePhotoSelected(f);
    }
  }

  async function runSampleDemo(preset: SamplePreset) {
    setErrorBanner(null);
    setErrorCode(null);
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
    setErrorCode(null);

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
          setErrorBanner(UI_COPY.errMissingFile);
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
        const code = typeof data?.errorCode === 'string' ? data.errorCode : null;
        setErrorCode(code);
        if (code === 'MODEL_BUSY' || response.status === 503) {
          setErrorBanner(data?.message || UI_COPY.errModelBusy);
        } else {
          setErrorBanner(data?.message || UI_COPY.errGenericAnalyze);
        }
        return;
      }

      const parsed = data as AnalysisResponse;
      setResult(parsed);
      setOpenJargonIndex(null);
      setCheckedFixSteps({});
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
      setErrorBanner(UI_COPY.errNetwork);
    } finally {
      setLoading(false);
    }
  }

  async function askQuestionText(rawQuestion: string) {
    if (!result || !rawQuestion.trim() || qaLoading) return;
    const questionText = rawQuestion.trim();
    setQaLoading(true);
    setErrorBanner(null);
    setErrorCode(null);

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
        const code = typeof data?.errorCode === 'string' ? data.errorCode : null;
        setErrorCode(code);
        setErrorBanner(
          code === 'MODEL_BUSY'
            ? data?.message || UI_COPY.errModelBusy
            : data?.message || UI_COPY.errQaReach,
        );
        return;
      }
      setQaHistory((prev) => [...prev, { q: questionText, a: data.answer as TrilingualText }]);
      setQaInput('');
    } catch {
      setErrorBanner(UI_COPY.errQaReach);
    } finally {
      setQaLoading(false);
    }
  }

  function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    void askQuestionText(qaInput);
  }

  function handleClearFarmer() {
    stopSpeakingAloud();
    stopRecognitionRef.current?.();
    setSpeakingKey(null);
    setListeningTarget(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setUploadMode('image');
    setSelectedFile(null);
    setPreviewUrl(null);
    setActiveSampleId('');
    setSelectedState('AUTO');
    setStateQuery('');
    setAadhaarName('');
    setBankPassbookName('');
    setFarmerCategory('landowner');
    setSeason('rabi');
    setCropName('');
    setInitialQuestion('');
    setResult(null);
    setQaHistory([]);
    setQaInput('');
    setCheckedFixSteps({});
    setOpenJargonIndex(null);
    setErrorBanner(null);
    setErrorCode(null);
    setStatusToast(null);
    setActiveTab('scan');
  }

  function handleVoiceButton(target: 'initial' | 'qa') {
    if (listeningTarget === target) {
      stopRecognitionRef.current?.();
      setListeningTarget(null);
      return;
    }
    stopRecognitionRef.current?.();
    setListeningTarget(target);
    stopRecognitionRef.current = startSpeechCapture({
      lang,
      onResult: (transcript) => {
        if (target === 'qa') {
          setQaInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        } else {
          setInitialQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
        setListeningTarget(null);
      },
      onStatus: (msg) => {
        setSpeechStatus(msg);
        if (!msg) setListeningTarget(null);
      },
    });
  }

  function toggleSpeak(key: string, text: string) {
    if (speakingKey === key) {
      stopSpeakingAloud();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakAloud(text, lang, () => setSpeakingKey(null));
  }

  function handleReadReportAloud() {
    if (!result) return;
    const summarySpeech = [
      tText(result.nameMatch.headline, lang),
      ...result.schemes.map((s) => `${tText(s.title, lang)}: ${tText(s.summary, lang)}`),
    ].join(' ');
    toggleSpeak('report', summarySpeech);
  }

  async function handleExport(mode: 'download_or_share' | 'print') {
    if (!result) return;
    if (mode === 'print' && !isReactNativeWebView()) {
      window.print();
      return;
    }
    const msg = await exportOrShareSummary(result, lang, mode);
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 4000);
  }

  function toggleFixStep(stepNum: number) {
    setCheckedFixSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  }

  const completedFixesCount = result
    ? result.officeFixes.filter((f) => Boolean(checkedFixSteps[f.stepNumber])).length
    : 0;

  const scanSteps = [UI_COPY.scanStep1, UI_COPY.scanStep2, UI_COPY.scanStep3];

  const navItems: Array<{ id: ActiveTab; label: TrilingualText; Icon: typeof ScanLine }> = [
    { id: 'scan', label: UI_COPY.navScan, Icon: ScanLine },
    { id: 'report', label: UI_COPY.navReport, Icon: FileText },
    { id: 'fixes', label: UI_COPY.navFixes, Icon: Wrench },
  ];

  const activeJargon =
    result && openJargonIndex !== null ? result.extraction.jargonGlossary[openJargonIndex] ?? null : null;

  const confidenceLabel = result
    ? result.extraction.confidence === 'high'
      ? UI_COPY.confHigh
      : result.extraction.confidence === 'medium'
        ? UI_COPY.confMedium
        : UI_COPY.confLow
    : null;

  const confidenceClass = result
    ? result.extraction.confidence === 'high'
      ? 'ks-pill ks-pill-ok'
      : result.extraction.confidence === 'medium'
        ? 'ks-pill ks-pill-warn'
        : 'ks-pill ks-pill-danger'
    : 'ks-pill ks-pill-neutral';

  const quickQuestions = [UI_COPY.quickQ1, UI_COPY.quickQ2, UI_COPY.quickQ3];

  const langOptions: Array<{ id: SupportedLang; shortLabel: string; fullLabel: string }> = [
    { id: 'en', shortLabel: 'EN', fullLabel: 'English' },
    { id: 'hi', shortLabel: 'हि', fullLabel: 'हिन्दी' },
    { id: 'hinglish', shortLabel: 'Hing', fullLabel: 'Hinglish' },
  ];

  const locationSummary = result
    ? [
        result.extraction.location.village,
        result.extraction.location.tehsilOrTaluka,
        result.extraction.location.district,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div className="ks-shell">
      {/* Sticky Frosted Header — comfortably single-line even at 360px */}
      <header className="ks-header">
        <div className="ks-header-inner">
          <button
            type="button"
            className="ks-brand"
            onClick={() => setActiveTab('scan')}
            aria-label={tText(UI_COPY.appBrand, lang)}
          >
            <BrandMark />
            <span className="ks-brand-name">{tText(UI_COPY.appBrand, lang)}</span>
          </button>

          {/* Desktop Centered Pill Nav (>= 960px) */}
          <nav className="ks-desktop-nav" aria-label="Primary navigation">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-active={active}
                  onClick={() => setActiveTab(id)}
                  className="ks-desktop-tab"
                >
                  <Icon size={15} strokeWidth={2} aria-hidden="true" />
                  <span>{tText(label, lang)}</span>
                  {id === 'report' && result && !active && (
                    <span className="ks-tab-dot" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: 3-language pill switcher + Theme icon toggle */}
          <div className="ks-header-controls">
            <div
              className="ks-lang-group"
              role="group"
              aria-label={tText(UI_COPY.langSwitcherAria, lang)}
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-active={lang === opt.id}
                  onClick={() => setLang(opt.id)}
                  aria-pressed={lang === opt.id}
                  title={opt.fullLabel}
                  aria-label={opt.fullLabel}
                  className="ks-lang-btn"
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={
                theme === 'light'
                  ? tText(UI_COPY.themeToDarkAria, lang)
                  : tText(UI_COPY.themeToLightAria, lang)
              }
              className="ks-icon-btn"
            >
              {theme === 'light' ? (
                <Moon size={17} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Sun size={17} strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="ks-main">
        {/* Global Alerts / Toasts */}
        {errorBanner && (
          <div
            role="alert"
            className="ks-no-print rounded-[16px] border px-4 py-3 text-sm font-medium space-y-2.5"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle size={18} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{tText(errorBanner, lang)}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorBanner(null);
                  setErrorCode(null);
                }}
                aria-label={tText(UI_COPY.dismissAria, lang)}
                className="min-w-[36px] min-h-[36px] rounded-full inline-flex items-center justify-center shrink-0"
                style={{ color: 'var(--danger-text)' }}
              >
                <X size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
            {errorCode === 'MODEL_BUSY' && (selectedFile || activeSampleId) && activeTab === 'scan' && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitAnalyze()}
                className="ks-btn-secondary"
                style={{ minHeight: '40px' }}
              >
                <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                <span>{tText(UI_COPY.retryBtn, lang)}</span>
              </button>
            )}
          </div>
        )}

        {speechStatus && (
          <div
            className="ks-no-print rounded-[14px] border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--ok-border)',
              color: 'var(--accent)',
            }}
          >
            <Mic size={15} strokeWidth={2} aria-hidden="true" />
            <span>{speechStatus}</span>
          </div>
        )}

        {statusToast && (
          <div
            className="ks-no-print rounded-[14px] border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2"
            style={{
              backgroundColor: 'var(--info-bg)',
              borderColor: 'var(--info-border)',
              color: 'var(--info-text)',
            }}
          >
            <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>{statusToast}</span>
          </div>
        )}

        {/* Print-Only Crisp 1-Page Sheet (renders clean black-on-white even in Dark Mode) */}
        {result && (
          <section className="ks-print-only" aria-hidden="true">
            <h1>{tText(UI_COPY.printBannerTitle, lang)}</h1>
            <div style={{ fontSize: '10px', marginBottom: '8px' }}>
              {tText(result.extraction.detectedStateName, lang)} ({result.extraction.detectedStateCode}) •{' '}
              {result.extraction.documentType} • {new Date(result.analyzedAtIso).toLocaleString()}
            </div>

            <h2>{tText(UI_COPY.extractedRecordTitle, lang)}</h2>
            <table className="ks-print-table">
              <tbody>
                <tr>
                  <th>{tText(UI_COPY.fieldOwners, lang)}</th>
                  <td>
                    {result.extraction.owners.length > 0
                      ? result.extraction.owners
                          .map((o) => `${o.nameOriginal}${o.nameLatin && o.nameLatin !== o.nameOriginal ? ` (${o.nameLatin})` : ''}`)
                          .join(', ')
                      : result.extraction.ownerName || '—'}
                  </td>
                  <th>{tText(UI_COPY.fieldKhata, lang)}</th>
                  <td>
                    {[result.extraction.khataNumber, result.extraction.khatauniNumber].filter(Boolean).join(' / ') || '—'}
                  </td>
                </tr>
                <tr>
                  <th>{tText(UI_COPY.fieldPlotNumbers, lang)}</th>
                  <td>{result.extraction.plotNumbers.join(', ') || '—'}</td>
                  <th>{tText(UI_COPY.areaOriginalLabel, lang)}</th>
                  <td>
                    {result.extraction.area.rawText || '—'}
                    {result.extraction.area.acres !== null
                      ? ` (${result.extraction.area.isApproximate ? '~' : ''}${result.extraction.area.acres} Acre / ${result.extraction.area.hectares} Ha)`
                      : ''}
                  </td>
                </tr>
                <tr>
                  <th>{tText(UI_COPY.fieldLocation, lang)}</th>
                  <td colSpan={3}>{locationSummary || '—'}</td>
                </tr>
              </tbody>
            </table>

            <h2>
              {tText(UI_COPY.nameBreakdownTitle, lang)}: {tText(MATCH_TIER_LABELS[result.nameMatch.overallStatus], lang)}
            </h2>
            <table className="ks-print-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Values</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {result.nameMatch.comparisons.map((comp) => (
                  <tr key={comp.pairId}>
                    <td>{tText(comp.label, lang)}</td>
                    <td>
                      {comp.leftValue} ↔ {comp.rightValue}
                    </td>
                    <td>
                      <strong>{tText(MATCH_TIER_LABELS[comp.status], lang)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2>{tText(UI_COPY.schemesSectionTitle, lang)}</h2>
            {result.schemes.map((scheme) => (
              <div key={scheme.schemeId} className="ks-print-box">
                <strong>
                  {tText(scheme.title, lang)} — {tText(SCHEME_STATUS_LABELS[scheme.status], lang)}
                </strong>
                <div>{tText(scheme.summary, lang)}</div>
                <div style={{ fontSize: '9.5px', marginTop: '3px' }}>
                  {tText(scheme.portalVerifyNote, lang)}
                </div>
              </div>
            ))}

            <h2>{tText(UI_COPY.fixesTitle, lang)}</h2>
            <ol style={{ margin: '0 0 8px', paddingLeft: '18px' }}>
              {result.officeFixes.map((fix) => (
                <li key={fix.stepNumber} style={{ marginBottom: '4px' }}>
                  <strong>
                    {tText(fix.title, lang)} ({tText(fix.office, lang)}):
                  </strong>{' '}
                  {tText(fix.instruction, lang)}
                </li>
              ))}
            </ol>

            <div style={{ fontSize: '9px', borderTop: '1px solid #888', paddingTop: '5px' }}>
              {tText(UI_COPY.disclaimerFooter, lang)}
            </div>
          </section>
        )}

        {/* ==================== SCREEN CONTENT (hidden on @media print) ==================== */}
        <div className="ks-screen-only">
          {/* -------------------- TAB 1: SCAN -------------------- */}
          {activeTab === 'scan' && (
            <>
              {/* Compact Hero with Interactive 3D Agriculture Diorama */}
              <section className="ks-hero">
                <div className="ks-hero-copy">
                  <div className="ks-hero-top">
                    <span className="ks-pill ks-pill-accent">
                      <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{tText(UI_COPY.privacyPill, lang)}</span>
                    </span>
                  </div>
                  <h1 className="ks-hero-title">{tText(UI_COPY.heroTitle, lang)}</h1>
                  <p className="ks-hero-subtitle">{tText(UI_COPY.heroSubtitle, lang)}</p>
                </div>
                <AgriScene3D />
              </section>

              {/* 3-Step Calm Scanning Progress Card when active */}
              {loading && (
                <section className="ks-card space-y-4" aria-live="polite">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <Loader2
                        size={20}
                        strokeWidth={2.2}
                        className="animate-spin"
                        style={{ color: 'var(--accent)' }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-bold">
                        {tText(
                          uploadMode === 'pdf' ? UI_COPY.analyzingPdfBtn : UI_COPY.analyzingBtn,
                          lang,
                        )}
                      </span>
                    </div>
                    <span className="ks-pill ks-pill-neutral">{tText(UI_COPY.scanProgressCaption, lang)}</span>
                  </div>

                  <div className="space-y-1.5">
                    {scanSteps.map((step, idx) => {
                      const state = idx < loadingStep ? 'done' : idx === loadingStep ? 'active' : 'pending';
                      return (
                        <div key={idx} className="ks-progress-step" data-state={state}>
                          {state === 'done' ? (
                            <CheckCircle2 size={18} strokeWidth={2.2} aria-hidden="true" />
                          ) : state === 'active' ? (
                            <Loader2 size={18} strokeWidth={2.2} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <span
                              className="w-[18px] h-[18px] rounded-full border-2 inline-block shrink-0"
                              style={{ borderColor: 'var(--border-strong)' }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-sm font-semibold">{tText(step, lang)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2 pt-1" aria-hidden="true">
                    <div className="ks-shimmer w-3/4" />
                    <div className="ks-shimmer w-1/2" />
                  </div>
                </section>
              )}

              {/* Desktop 2-Column Bento Split */}
              <div className="ks-bento-scan">
                {/* LEFT COLUMN (~60%): Upload Card + Optional Verification + Primary CTA */}
                <section className="ks-card space-y-5">
                  {/* Hidden file inputs */}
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
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePdfSelected(f);
                      e.target.value = '';
                    }}
                  />

                  {/* Segmented 2-Option Toggle: Upload Photo | Upload PDF */}
                  <div
                    role="tablist"
                    aria-label={tText(UI_COPY.uploadModeAria, lang)}
                    className="ks-segmented"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={uploadMode === 'image'}
                      data-active={uploadMode === 'image'}
                      onClick={() => switchUploadMode('image')}
                      className="ks-seg-btn"
                    >
                      <ImageUp size={17} strokeWidth={1.9} aria-hidden="true" />
                      <span>{tText(UI_COPY.modePhoto, lang)}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={uploadMode === 'pdf'}
                      data-active={uploadMode === 'pdf'}
                      onClick={() => switchUploadMode('pdf')}
                      className="ks-seg-btn"
                    >
                      <FileUp size={17} strokeWidth={1.9} aria-hidden="true" />
                      <span>{tText(UI_COPY.modePdf, lang)}</span>
                    </button>
                  </div>

                  {/* Modern Dropzone OR Selected Preview Card */}
                  {!selectedFile ? (
                    <div className="space-y-3">
                      <div
                        role="button"
                        tabIndex={0}
                        data-drag={isDragOver}
                        onClick={triggerFilePicker}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            triggerFilePicker();
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={handleDrop}
                        className="ks-dropzone"
                      >
                        <div className="ks-dropzone-icon" aria-hidden="true">
                          {uploadMode === 'pdf' ? (
                            <FileText size={24} strokeWidth={1.85} />
                          ) : (
                            <ImageUp size={24} strokeWidth={1.85} />
                          )}
                        </div>
                        <p className="text-sm font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                          {isDragOver
                            ? tText(UI_COPY.dropActiveTitle, lang)
                            : uploadMode === 'pdf'
                              ? tText(UI_COPY.dropPdfTitle, lang)
                              : tText(UI_COPY.dropPhotoTitle, lang)}
                        </p>
                        <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                          {uploadMode === 'pdf'
                            ? tText(UI_COPY.pdfHelperHint, lang)
                            : tText(UI_COPY.photoHelperHint, lang)}
                        </p>
                      </div>

                      {uploadMode === 'image' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!pickFileViaNativeBridge('image', 'camera')) {
                              cameraInputRef.current?.click();
                            }
                          }}
                          className="ks-btn-secondary w-full"
                        >
                          <Camera size={17} strokeWidth={1.9} aria-hidden="true" />
                          <span>{tText(UI_COPY.captureCameraBtn, lang)}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="ks-file-preview">
                      <div className="flex items-center gap-3 min-w-0">
                        {isPdfFile(selectedFile) ? (
                          <div className="ks-pdf-tile" aria-hidden="true">
                            <FileText size={20} strokeWidth={1.9} />
                            <span>PDF</span>
                          </div>
                        ) : previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={tText(UI_COPY.photoReadyStatus, lang)}
                            className="ks-file-thumb"
                          />
                        ) : (
                          <div className="ks-pdf-tile" aria-hidden="true">
                            <ImageUp size={20} strokeWidth={1.9} />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-semibold truncate m-0" title={selectedFile.name}>
                            {selectedFile.name || tText(UI_COPY.pdfDocLabel, lang)}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="ks-pill ks-pill-neutral tabular-nums">
                              {formatFileSize(selectedFile.size)}
                            </span>
                            <span className="ks-pill ks-pill-ok">
                              <CheckCircle2 size={12} strokeWidth={2.2} aria-hidden="true" />
                              <span>
                                {isPdfFile(selectedFile)
                                  ? tText(UI_COPY.pdfReadyStatus, lang)
                                  : tText(UI_COPY.photoReadyStatus, lang)}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={triggerFilePicker}
                          className="ks-btn-ghost"
                          aria-label={tText(UI_COPY.replaceFileBtn, lang)}
                          title={tText(UI_COPY.replaceFileBtn, lang)}
                        >
                          <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                          <span className="hidden sm:inline">{tText(UI_COPY.replaceFileBtn, lang)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (previewUrl) URL.revokeObjectURL(previewUrl);
                            setSelectedFile(null);
                            setPreviewUrl(null);
                          }}
                          className="ks-icon-btn"
                          style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px' }}
                          aria-label={tText(UI_COPY.removeFileBtn, lang)}
                          title={tText(UI_COPY.removeFileBtn, lang)}
                        >
                          <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Optional Verification Inputs (Aadhaar & Bank Passbook Names Only) */}
                  <div className="space-y-3 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-start justify-between gap-2 pt-2">
                      <div>
                        <p className="text-sm font-bold m-0" style={{ color: 'var(--text-primary)' }}>
                          {tText(UI_COPY.optionalVerifyTitle, lang)}
                        </p>
                        <p
                          className="text-xs m-0 mt-0.5 flex items-start gap-1.5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Info size={13} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{tText(UI_COPY.optionalVerifyHint, lang)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ks-aadhaar-name" className="ks-field-label">
                          {tText(UI_COPY.aadhaarFieldLabel, lang)}
                        </label>
                        <input
                          id="ks-aadhaar-name"
                          type="text"
                          value={aadhaarName}
                          onChange={(e) => setAadhaarName(e.target.value)}
                          placeholder={tText(UI_COPY.aadhaarNamePlaceholder, lang)}
                          className="ks-input"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <label htmlFor="ks-bank-name" className="ks-field-label">
                          {tText(UI_COPY.bankFieldLabel, lang)}
                        </label>
                        <input
                          id="ks-bank-name"
                          type="text"
                          value={bankPassbookName}
                          onChange={(e) => setBankPassbookName(e.target.value)}
                          placeholder={tText(UI_COPY.bankNamePlaceholder, lang)}
                          className="ks-input"
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Secondary Form Options (State, Category, Season, Crop, Question) */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      className="ks-disclosure-btn"
                      aria-expanded={showMoreOptions}
                      onClick={() => setShowMoreOptions((prev) => !prev)}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Layers size={15} strokeWidth={1.9} aria-hidden="true" />
                        <span>{tText(UI_COPY.moreOptionsLabel, lang)}</span>
                      </span>
                      {showMoreOptions ? (
                        <ChevronUp size={16} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>

                    {showMoreOptions && (
                      <div className="ks-card-subtle space-y-3.5">
                        <div>
                          <label htmlFor="ks-state-search" className="ks-field-label">
                            {tText(UI_COPY.stateSelectorLabel, lang)}
                          </label>
                          <input
                            id="ks-state-search"
                            type="search"
                            value={stateQuery}
                            onChange={(e) => setStateQuery(e.target.value)}
                            placeholder={tText(UI_COPY.searchStatePlaceholder, lang)}
                            className="ks-input mb-2"
                          />
                          <select
                            aria-label={tText(UI_COPY.stateSelectorLabel, lang)}
                            value={selectedState}
                            onChange={(e) => setSelectedState(e.target.value)}
                            className="ks-input"
                          >
                            <option value="AUTO">{tText(UI_COPY.autoDetectOption, lang)}</option>
                            {filteredStates.map((st) => (
                              <option key={st.code} value={st.code}>
                                {st.nameEn} ({st.nameHi}) — {st.rorNames}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <p className="ks-field-label m-0 mb-1.5">
                            {tText(UI_COPY.farmerTypeLabel, lang)}
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                { id: 'landowner', label: UI_COPY.catLandowner },
                                { id: 'tenant', label: UI_COPY.catTenant },
                                { id: 'sharecropper', label: UI_COPY.catSharecropper },
                              ] as const
                            ).map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                data-active={farmerCategory === cat.id}
                                onClick={() => setFarmerCategory(cat.id)}
                                className="ks-option-pill"
                              >
                                {tText(cat.label, lang)}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <p className="ks-field-label m-0 mb-1.5">
                              {tText(UI_COPY.seasonLabel, lang)}
                            </p>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: 'rabi', label: UI_COPY.seasonRabi },
                                  { id: 'kharif', label: UI_COPY.seasonKharif },
                                  { id: 'zaid', label: UI_COPY.seasonZaid },
                                ] as const
                              ).map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  data-active={season === s.id}
                                  onClick={() => setSeason(s.id)}
                                  className="ks-option-pill"
                                >
                                  {tText(s.label, lang)}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label htmlFor="ks-crop-name" className="ks-field-label">
                              {tText(UI_COPY.cropFieldLabel, lang)}
                            </label>
                            <input
                              id="ks-crop-name"
                              type="text"
                              value={cropName}
                              onChange={(e) => setCropName(e.target.value)}
                              placeholder={tText(UI_COPY.cropPlaceholder, lang)}
                              className="ks-input"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="ks-initial-question" className="ks-field-label">
                            {tText(UI_COPY.questionFieldLabel, lang)}
                          </label>
                          <div className="ks-composer">
                            <input
                              id="ks-initial-question"
                              type="text"
                              value={initialQuestion}
                              onChange={(e) => setInitialQuestion(e.target.value)}
                              placeholder={tText(UI_COPY.questionPlaceholder, lang)}
                              className="ks-composer-input"
                            />
                            <button
                              type="button"
                              data-listening={listeningTarget === 'initial'}
                              onClick={() => handleVoiceButton('initial')}
                              aria-label={tText(UI_COPY.micAria, lang)}
                              className="ks-mic-btn"
                            >
                              <Mic size={17} strokeWidth={2} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary Deep Forest Green CTA (52px height) */}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void submitAnalyze()}
                    className="ks-btn-primary"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={18} strokeWidth={2.2} className="animate-spin" aria-hidden="true" />
                        <span>
                          {tText(
                            uploadMode === 'pdf' ? UI_COPY.analyzingPdfBtn : UI_COPY.analyzingBtn,
                            lang,
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <ScanLine size={18} strokeWidth={2.1} aria-hidden="true" />
                        <span>{tText(UI_COPY.runCheckBtn, lang)}</span>
                      </>
                    )}
                  </button>
                </section>

                {/* RIGHT COLUMN (~40%): Instant Demo Presets + Trust Highlights (sticky on desktop) */}
                <div className="ks-sticky-aside">
                  {/* Synthetic Demo Presets Band */}
                  <section className="ks-card space-y-3.5">
                    <div>
                      <span className="ks-pill ks-pill-gold">
                        <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" />
                        <span>{tText(UI_COPY.demoEyebrow, lang)}</span>
                      </span>
                      <p className="text-xs m-0 mt-1.5" style={{ color: 'var(--text-muted)' }}>
                        {tText(UI_COPY.demoSubnote, lang)}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {SAMPLE_PRESETS.map((preset) => {
                        const isSelected = activeSampleId === preset.id && !selectedFile;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={loading}
                            data-selected={isSelected}
                            onClick={() => void runSampleDemo(preset)}
                            className="ks-demo-card"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="ks-state-chip">
                                {preset.extraction.detectedStateCode}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold truncate m-0">
                                  {tText(preset.label, lang)}
                                </p>
                                <p
                                  className="text-xs truncate m-0 mt-0.5"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {tText(preset.subtitle, lang)}
                                </p>
                              </div>
                            </div>
                            <ArrowRight
                              size={16}
                              strokeWidth={2}
                              className="shrink-0"
                              style={{ color: 'var(--accent)' }}
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Quick Trust Highlights */}
                  <section className="ks-card space-y-4">
                    <h2 className="ks-section-title">
                      <Sparkles size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                      <span>{tText(UI_COPY.trustTitle, lang)}</span>
                    </h2>

                    <div className="space-y-3.5">
                      <div className="ks-trust-row">
                        <span className="ks-trust-icon" aria-hidden="true">
                          <Layers size={16} strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold m-0">{tText(UI_COPY.trustItem1Title, lang)}</p>
                          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {tText(UI_COPY.trustItem1Desc, lang)}
                          </p>
                        </div>
                      </div>

                      <div className="ks-trust-row">
                        <span className="ks-trust-icon" aria-hidden="true">
                          <ShieldCheck size={16} strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold m-0">{tText(UI_COPY.trustItem2Title, lang)}</p>
                          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {tText(UI_COPY.trustItem2Desc, lang)}
                          </p>
                        </div>
                      </div>

                      <div className="ks-trust-row">
                        <span className="ks-trust-icon" aria-hidden="true">
                          <CheckCircle2 size={16} strokeWidth={2} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold m-0">{tText(UI_COPY.trustItem3Title, lang)}</p>
                          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {tText(UI_COPY.trustItem3Desc, lang)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}

          {/* -------------------- TAB 2: REPORT -------------------- */}
          {activeTab === 'report' && (
            <>
              {!result ? (
                <div className="ks-empty-wrap">
                  <section className="ks-card text-center py-8 px-6 space-y-4 max-w-lg mx-auto w-full">
                    <AgriScene3D compact />
                    <div className="space-y-1.5">
                      <h2 className="text-lg font-bold m-0">{tText(UI_COPY.emptyReportTitle, lang)}</h2>
                      <p className="text-sm m-0" style={{ color: 'var(--text-secondary)' }}>
                        {tText(UI_COPY.emptyReportNotice, lang)}
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => void runSampleDemo(SAMPLE_PRESETS[0])}
                        className="ks-btn-primary sm:w-auto"
                      >
                        <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
                        <span>{tText(UI_COPY.tryDefaultDemoBtn, lang)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('scan')}
                        className="ks-btn-secondary"
                      >
                        <ScanLine size={16} strokeWidth={2} aria-hidden="true" />
                        <span>{tText(UI_COPY.backToScanBtn, lang)}</span>
                      </button>
                    </div>
                  </section>
                </div>
              ) : (
                <>
                  {/* Top Summary Hero Card */}
                  <section className="ks-card space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={tierPillClass(result.nameMatch.overallStatus)}>
                            <TierIcon tier={result.nameMatch.overallStatus} size={13} />
                            <span>{tText(MATCH_TIER_LABELS[result.nameMatch.overallStatus], lang)}</span>
                          </span>

                          <span className="ks-pill ks-pill-neutral">
                            {result.source === 'sample' ? (
                              <>
                                <Sparkles size={12} strokeWidth={2} aria-hidden="true" />
                                <span>{tText(UI_COPY.sampleBadge, lang)}</span>
                              </>
                            ) : result.inputType === 'pdf' ? (
                              <>
                                <FileText size={12} strokeWidth={2} aria-hidden="true" />
                                <span>{tText(UI_COPY.inputBadgePdf, lang)}</span>
                              </>
                            ) : (
                              <>
                                <Camera size={12} strokeWidth={2} aria-hidden="true" />
                                <span>{tText(UI_COPY.inputBadgePhoto, lang)}</span>
                              </>
                            )}
                          </span>

                          {confidenceLabel && (
                            <span className={confidenceClass}>
                              <span>
                                {tText(UI_COPY.confidenceLabel, lang)}: {tText(confidenceLabel, lang)}
                              </span>
                            </span>
                          )}
                        </div>

                        <h1
                          className="m-0 text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-tight"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {result.extraction.ownerName || result.extraction.ownerNameLatin || '—'}
                          {result.extraction.ownerNameLatin &&
                            result.extraction.ownerNameLatin !== result.extraction.ownerName && (
                              <span
                                className="block sm:inline sm:ml-2 text-base font-medium"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {result.extraction.ownerNameLatin}
                              </span>
                            )}
                        </h1>

                        <p className="text-sm font-medium m-0" style={{ color: 'var(--text-secondary)' }}>
                          {tText(result.extraction.detectedStateName, lang)} ({result.extraction.detectedStateCode}) •{' '}
                          {result.extraction.documentType}
                          {result.extraction.recordYear ? ` • ${result.extraction.recordYear}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={handleReadReportAloud}
                          className="ks-btn-ghost"
                        >
                          {speakingKey === 'report' ? (
                            <Square size={14} strokeWidth={2.2} aria-hidden="true" />
                          ) : (
                            <Volume2 size={15} strokeWidth={2} aria-hidden="true" />
                          )}
                          <span>
                            {speakingKey === 'report'
                              ? tText(UI_COPY.stopAudioBtn, lang)
                              : tText(UI_COPY.readAloudBtn, lang)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearFarmer}
                          className="ks-btn-ghost"
                        >
                          <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                          <span>{tText(UI_COPY.resetFarmerBtn, lang)}</span>
                        </button>
                      </div>
                    </div>

                    {/* Prominent Area Conversion Stat Strip */}
                    <div className="ks-area-strip">
                      <div className="ks-area-tile ks-area-tile-primary">
                        <p className="ks-eyebrow">{tText(UI_COPY.areaOriginalLabel, lang)}</p>
                        <p className="ks-area-value m-0">{result.extraction.area.rawText || '—'}</p>
                      </div>
                      <div className="ks-area-tile">
                        <p className="ks-eyebrow">{tText(UI_COPY.areaAcresLabel, lang)}</p>
                        <p className="ks-area-value m-0">
                          {result.extraction.area.acres !== null
                            ? `${result.extraction.area.isApproximate ? '≈ ' : ''}${result.extraction.area.acres}`
                            : '—'}
                        </p>
                      </div>
                      <div className="ks-area-tile">
                        <p className="ks-eyebrow">{tText(UI_COPY.areaHectaresLabel, lang)}</p>
                        <p className="ks-area-value m-0">
                          {result.extraction.area.hectares !== null
                            ? `${result.extraction.area.isApproximate ? '≈ ' : ''}${result.extraction.area.hectares}`
                            : '—'}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Conditional Missing / Blurred Fields Callout */}
                  {(result.extraction.legibilityIssues.length > 0 ||
                    result.extraction.missingFields.length > 0) && (
                    <section
                      className="rounded-[18px] border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--warn-bg)',
                        borderColor: 'var(--warn-border)',
                        color: 'var(--warn-text)',
                      }}
                    >
                      <div className="space-y-1 text-xs min-w-0">
                        <p className="font-bold m-0 flex items-center gap-1.5 text-sm">
                          <AlertTriangle size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                          <span>{tText(UI_COPY.unclearFieldsTitle, lang)}</span>
                        </p>
                        {result.extraction.missingFields.length > 0 && (
                          <p className="m-0 font-semibold">
                            {result.extraction.missingFields.join(', ')}
                          </p>
                        )}
                        {result.extraction.legibilityIssues.map((issue, idx) => (
                          <p key={idx} className="m-0">
                            {tText(issue, lang)}
                          </p>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('scan')}
                        className="ks-btn-secondary shrink-0"
                        style={{ minHeight: '40px' }}
                      >
                        <Camera size={15} strokeWidth={2} aria-hidden="true" />
                        <span>{tText(UI_COPY.reuploadClearerBtn, lang)}</span>
                      </button>
                    </section>
                  )}

                  {/* Desktop 2-Column Bento: Name Match Breakdown + Land Record Details */}
                  <div className="ks-bento-2col">
                    {/* Name Match Breakdown */}
                    <section className="ks-card space-y-3">
                      <h2 className="ks-section-title">
                        <Users size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                        <span>{tText(UI_COPY.nameBreakdownTitle, lang)}</span>
                      </h2>
                      <p className="text-sm font-medium m-0" style={{ color: 'var(--text-secondary)' }}>
                        {tText(result.nameMatch.headline, lang)}
                      </p>

                      {result.nameMatch.comparisons.length === 0 ? (
                        <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                          {tText(UI_COPY.noNameComparisons, lang)}
                        </p>
                      ) : (
                        <div>
                          {result.nameMatch.comparisons.map((comp) => (
                            <div key={comp.pairId} className="ks-compare-row">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                                  {tText(comp.label, lang)}
                                </span>
                                <span className={tierPillClass(comp.status)}>
                                  <TierIcon tier={comp.status} size={12} />
                                  <span>{tText(MATCH_TIER_LABELS[comp.status], lang)}</span>
                                </span>
                              </div>
                              <p className="text-sm font-semibold m-0">
                                {comp.leftValue}{' '}
                                <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                                  ↔
                                </span>{' '}
                                {comp.rightValue}
                              </p>
                              <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                                {tText(comp.detail, lang)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Normalized Land Record Details + Jargon Chips */}
                    <section className="ks-card space-y-4">
                      <h2 className="ks-section-title">
                        <FileText size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                        <span>{tText(UI_COPY.extractedRecordTitle, lang)}</span>
                      </h2>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="ks-card-subtle">
                          <span className="ks-eyebrow block">{tText(UI_COPY.fieldRecordType, lang)}</span>
                          <p className="text-sm font-bold m-0 mt-1">{result.extraction.documentType}</p>
                          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {result.extraction.originalScript}
                          </p>
                        </div>

                        <div className="ks-card-subtle">
                          <span className="ks-eyebrow block">{tText(UI_COPY.fieldPlotNumbers, lang)}</span>
                          <p className="text-sm font-bold m-0 mt-1 tabular-nums break-words">
                            {result.extraction.plotNumbers.join(', ') || '—'}
                          </p>
                          <p className="text-xs m-0 mt-0.5 tabular-nums break-words" style={{ color: 'var(--text-muted)' }}>
                            {[result.extraction.khataNumber, result.extraction.khatauniNumber]
                              .filter(Boolean)
                              .join(' • ') || '—'}
                          </p>
                        </div>

                        <div className="ks-card-subtle col-span-2">
                          <span className="ks-eyebrow block">{tText(UI_COPY.fieldLocation, lang)}</span>
                          <p className="text-sm font-semibold m-0 mt-1">{locationSummary || '—'}</p>
                          {result.extraction.cropsRecorded.length > 0 && (
                            <p className="text-xs m-0 mt-1" style={{ color: 'var(--text-muted)' }}>
                              {tText(UI_COPY.fieldCrops, lang)}: {result.extraction.cropsRecorded.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Co-owners list */}
                      {result.extraction.owners.length > 1 && (
                        <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
                          <span className="ks-eyebrow block">
                            {tText(UI_COPY.fieldOwners, lang)} ({result.extraction.owners.length})
                          </span>
                          <div className="space-y-1.5">
                            {result.extraction.owners.map((o, idx) => (
                              <div key={idx} className="text-xs leading-relaxed">
                                <span className="font-semibold">
                                  {idx > 0 ? `${tText(UI_COPY.coOwnerBadge, lang)}: ` : ''}
                                  {o.nameOriginal}
                                  {o.nameLatin && o.nameLatin !== o.nameOriginal ? ` (${o.nameLatin})` : ''}
                                </span>
                                {(o.fatherOrHusbandName || o.shareText) && (
                                  <span className="block" style={{ color: 'var(--text-muted)' }}>
                                    {o.fatherOrHusbandName ? `${tText(UI_COPY.guardianLabel, lang)}: ${o.fatherOrHusbandName}` : ''}
                                    {o.fatherOrHusbandName && o.shareText ? ' • ' : ''}
                                    {o.shareText || ''}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {result.extraction.mutationNote && (
                        <p
                          className="text-xs m-0 pt-2 border-t"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                        >
                          {result.extraction.mutationNote}
                        </p>
                      )}

                      <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                        {tText(result.extraction.area.conversionNote, lang)}
                      </p>
                    </section>
                  </div>

                  {/* Strictly the 2 Scoped Scheme Readiness Cards */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <h2 className="ks-section-title">{tText(UI_COPY.schemesSectionTitle, lang)}</h2>
                      <span className="ks-pill ks-pill-neutral">{tText(UI_COPY.schemesCountChip, lang)}</span>
                    </div>

                    <div className="ks-bento-2col">
                      {result.schemes.map((scheme) => {
                        const isIllustrative = scheme.schemeId === 'input_support';
                        return (
                          <article key={scheme.schemeId} className="ks-card flex flex-col gap-3.5">
                            <div className="flex items-start justify-between gap-2 flex-wrap">
                              <div className="space-y-1.5 min-w-0">
                                <h3 className="text-base font-bold m-0">{tText(scheme.title, lang)}</h3>
                                {(scheme.badgeNote || isIllustrative) && (
                                  <span className="ks-pill ks-pill-warn ks-pill-wrap">
                                    <Info size={12} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                                    <span>
                                      {scheme.badgeNote
                                        ? tText(scheme.badgeNote, lang)
                                        : tText(UI_COPY.illustrativeBadge, lang)}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <span className={schemePillClass(scheme.status)}>
                                <SchemeStatusIcon status={scheme.status} size={13} />
                                <span>{tText(SCHEME_STATUS_LABELS[scheme.status], lang)}</span>
                              </span>
                            </div>

                            <p className="text-sm font-medium m-0" style={{ color: 'var(--text-secondary)' }}>
                              {tText(scheme.summary, lang)}
                            </p>

                            <ul className="list-none p-0 m-0 space-y-2 text-xs flex-1">
                              {scheme.checks.map((chk, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  {chk.passed ? (
                                    <CheckCircle2
                                      size={15}
                                      strokeWidth={2}
                                      className="shrink-0 mt-0.5"
                                      style={{ color: 'var(--ok-text)' }}
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <AlertTriangle
                                      size={15}
                                      strokeWidth={2}
                                      className="shrink-0 mt-0.5"
                                      style={{ color: 'var(--warn-text)' }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>{tText(chk.text, lang)}</span>
                                </li>
                              ))}
                            </ul>

                            <div
                              className="pt-3 border-t flex items-center justify-between gap-2 flex-wrap"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                {tText(scheme.portalVerifyNote, lang)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveTab('fixes')}
                                className="ks-btn-link shrink-0"
                              >
                                <span>{tText(UI_COPY.viewFixesLink, lang)}</span>
                                <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  {/* Jargon Explainer Chips (opens bottom sheet on mobile, modal on desktop) */}
                  {result.extraction.jargonGlossary.length > 0 && (
                    <section className="ks-card space-y-3">
                      <div className="space-y-0.5">
                        <h2 className="ks-section-title">
                          <BookOpen size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                          <span>{tText(UI_COPY.tapJargonHint, lang)}</span>
                        </h2>
                        <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                          {tText(UI_COPY.jargonSubhint, lang)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {result.extraction.jargonGlossary.map((j, idx) => (
                          <button
                            key={j.term}
                            type="button"
                            onClick={() => setOpenJargonIndex(idx)}
                            className="ks-chip"
                          >
                            <span>{j.term}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Bottom action strip */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('fixes')}
                      className="ks-btn-primary sm:flex-1"
                    >
                      <span>{tText(UI_COPY.goToFixesBtn, lang)}</span>
                      <ArrowRight size={17} strokeWidth={2.1} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('scan')}
                      className="ks-btn-secondary"
                    >
                      <ScanLine size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{tText(UI_COPY.rescanBtn, lang)}</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* -------------------- TAB 3: FIXES & SHARE -------------------- */}
          {activeTab === 'fixes' && (
            <>
              {!result ? (
                <div className="ks-empty-wrap">
                  <section className="ks-card text-center py-8 px-6 space-y-4 max-w-lg mx-auto w-full">
                    <AgriScene3D compact />
                    <div className="space-y-1.5">
                      <h2 className="text-lg font-bold m-0">{tText(UI_COPY.emptyReportTitle, lang)}</h2>
                      <p className="text-sm m-0" style={{ color: 'var(--text-secondary)' }}>
                        {tText(UI_COPY.emptyReportNotice, lang)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runSampleDemo(SAMPLE_PRESETS[0])}
                      className="ks-btn-primary sm:w-auto sm:mx-auto"
                    >
                      <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{tText(UI_COPY.tryDefaultDemoBtn, lang)}</span>
                    </button>
                  </section>
                </div>
              ) : (
                <>
                  {/* Desktop 2-Column Bento: Action Timeline + Documents / Export */}
                  <div className="ks-bento-2col">
                    {/* Vertical Numbered Fix Timeline with React-memory-only checkboxes */}
                    <section className="ks-card space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="ks-section-title">
                            <Wrench size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                            <span>{tText(UI_COPY.fixesTitle, lang)}</span>
                          </h2>
                          <p className="text-xs m-0 mt-1" style={{ color: 'var(--text-muted)' }}>
                            {tText(UI_COPY.fixesSubtitle, lang)}
                          </p>
                        </div>
                        <span className="ks-pill ks-pill-accent tabular-nums shrink-0">
                          {completedFixesCount}/{result.officeFixes.length} {tText(UI_COPY.stepsDoneSuffix, lang)}
                        </span>
                      </div>

                      <div>
                        {result.officeFixes.map((fix) => {
                          const checked = Boolean(checkedFixSteps[fix.stepNumber]);
                          return (
                            <div key={fix.stepNumber} className="ks-timeline-item">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                aria-label={tText(fix.title, lang)}
                                data-checked={checked}
                                onClick={() => toggleFixStep(fix.stepNumber)}
                                className="ks-check-circle"
                              >
                                {checked ? (
                                  <Check size={16} strokeWidth={2.6} aria-hidden="true" />
                                ) : (
                                  <span>{fix.stepNumber}</span>
                                )}
                              </button>

                              <div
                                className="flex-1 min-w-0 space-y-1 transition-opacity"
                                style={{ opacity: checked ? 0.6 : 1 }}
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="ks-pill ks-pill-neutral">
                                    {tText(fix.office, lang)}
                                  </span>
                                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {tText(fix.typicalTimeline, lang)}
                                  </span>
                                </div>
                                <p
                                  className="text-sm font-bold m-0"
                                  style={{ textDecoration: checked ? 'line-through' : 'none' }}
                                >
                                  {tText(fix.title, lang)}
                                </p>
                                <p
                                  className="text-xs m-0 leading-relaxed"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  {tText(fix.instruction, lang)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    <div className="flex flex-col gap-4 lg:gap-5">
                      {/* Documents to Carry Checklist */}
                      <section className="ks-card space-y-3">
                        <h2 className="ks-section-title">
                          <FileText size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                          <span>{tText(UI_COPY.checklistTitle, lang)}</span>
                        </h2>
                        <div className="space-y-2">
                          {result.checklist.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-start gap-3 p-3 rounded-[14px] border"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--bg-surface-subtle)',
                              }}
                            >
                              {item.status === 'ready' ? (
                                <CheckCircle2
                                  size={17}
                                  strokeWidth={2}
                                  className="shrink-0 mt-0.5"
                                  style={{ color: 'var(--ok-text)' }}
                                  aria-hidden="true"
                                />
                              ) : item.status === 'fix_required' ? (
                                <Wrench
                                  size={17}
                                  strokeWidth={2}
                                  className="shrink-0 mt-0.5"
                                  style={{ color: 'var(--warn-text)' }}
                                  aria-hidden="true"
                                />
                              ) : (
                                <FileText
                                  size={17}
                                  strokeWidth={2}
                                  className="shrink-0 mt-0.5"
                                  style={{ color: 'var(--text-muted)' }}
                                  aria-hidden="true"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-semibold m-0">{tText(item.title, lang)}</p>
                                <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                  {tText(item.note, lang)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* 1-Page Summary Export Card */}
                      <section className="ks-card space-y-3">
                        <div className="space-y-0.5">
                          <h2 className="ks-section-title">
                            <Download size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                            <span>{tText(UI_COPY.exportCardTitle, lang)}</span>
                          </h2>
                          <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                            {tText(UI_COPY.exportCardDesc, lang)}
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleExport('download_or_share')}
                            className="ks-btn-primary sm:flex-1"
                          >
                            <Download size={16} strokeWidth={2.1} aria-hidden="true" />
                            <span>{tText(UI_COPY.exportSummaryBtn, lang)}</span>
                          </button>
                          {!isReactNativeWebView() && (
                            <button
                              type="button"
                              onClick={() => void handleExport('print')}
                              className="ks-btn-secondary"
                            >
                              <Printer size={16} strokeWidth={2} aria-hidden="true" />
                              <span>{tText(UI_COPY.printSummaryBtn, lang)}</span>
                            </button>
                          )}
                        </div>
                      </section>
                    </div>
                  </div>

                  {/* Modern Conversational Chat-Bubble Grounded Q&A Card */}
                  <section className="ks-card space-y-4">
                    <div className="space-y-0.5">
                      <h2 className="ks-section-title">
                        <Sparkles size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                        <span>{tText(UI_COPY.qaTitle, lang)}</span>
                      </h2>
                      <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                        {tText(UI_COPY.qaSubtitle, lang)}
                      </p>
                    </div>

                    {/* Chat transcript */}
                    <div className="flex flex-col gap-3">
                      {qaHistory.length === 0 ? (
                        <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                          {tText(UI_COPY.qaEmptyHint, lang)}
                        </p>
                      ) : (
                        qaHistory.map((turn, idx) => {
                          const key = `qa-${idx}`;
                          const activeSpeech = speakingKey === key;
                          return (
                            <div key={idx} className="flex flex-col gap-2">
                              <div className="ks-bubble-user">{turn.q}</div>
                              <div className="ks-bubble-ai space-y-2">
                                <p className="m-0">{tText(turn.a, lang)}</p>
                                <button
                                  type="button"
                                  onClick={() => toggleSpeak(key, tText(turn.a, lang))}
                                  className="ks-btn-ghost"
                                  style={{ minHeight: '34px', padding: '0 10px' }}
                                >
                                  {activeSpeech ? (
                                    <Square size={12} strokeWidth={2.2} aria-hidden="true" />
                                  ) : (
                                    <Volume2 size={14} strokeWidth={2} aria-hidden="true" />
                                  )}
                                  <span>
                                    {activeSpeech
                                      ? tText(UI_COPY.stopAudioBtn, lang)
                                      : tText(UI_COPY.readAloudBtn, lang)}
                                  </span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}

                      {qaLoading && (
                        <div className="ks-bubble-ai flex items-center gap-2">
                          <Loader2
                            size={15}
                            strokeWidth={2.2}
                            className="animate-spin"
                            style={{ color: 'var(--accent)' }}
                            aria-hidden="true"
                          />
                          <div className="ks-shimmer w-36" />
                        </div>
                      )}
                    </div>

                    {/* Horizontal Scrollable Quick-Question Chips */}
                    <div className="ks-chip-scroll" role="group" aria-label={tText(UI_COPY.qaTitle, lang)}>
                      {quickQuestions.map((qq, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={qaLoading}
                          onClick={() => void askQuestionText(tText(qq, lang))}
                          className="ks-chip"
                        >
                          <span>{tText(qq, lang)}</span>
                        </button>
                      ))}
                    </div>

                    {/* Pill Composer with Pulsing Mic Button */}
                    <form onSubmit={handleAskSubmit} className="ks-composer">
                      <button
                        type="button"
                        data-listening={listeningTarget === 'qa'}
                        onClick={() => handleVoiceButton('qa')}
                        aria-label={tText(UI_COPY.micAria, lang)}
                        className="ks-mic-btn"
                      >
                        <Mic size={17} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <input
                        type="text"
                        value={qaInput}
                        onChange={(e) => setQaInput(e.target.value)}
                        placeholder={tText(UI_COPY.questionPlaceholder, lang)}
                        className="ks-composer-input"
                      />
                      <button
                        type="submit"
                        disabled={qaLoading || !qaInput.trim()}
                        aria-label={tText(UI_COPY.askBtn, lang)}
                        className="ks-send-btn"
                      >
                        <Send size={16} strokeWidth={2.1} aria-hidden="true" />
                      </button>
                    </form>
                  </section>
                </>
              )}
            </>
          )}
        </div>

        <footer
          className="ks-footer px-2 pt-2 text-center text-[11px] leading-relaxed"
          style={{ color: 'var(--text-muted)' }}
        >
          {tText(UI_COPY.disclaimerFooter, lang)}
        </footer>
      </main>

      {/* Mobile Floating Bottom Pill Nav (< 960px) */}
      <div className="ks-mobile-nav-wrap">
        <nav className="ks-mobile-nav" aria-label="Primary navigation">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-active={active}
                onClick={() => setActiveTab(id)}
                className="ks-mobile-tab"
              >
                <Icon size={19} strokeWidth={active ? 2.2 : 1.85} aria-hidden="true" />
                <span>{tText(label, lang)}</span>
                {id === 'report' && result && !active && (
                  <span className="ks-tab-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Jargon Explainer: Slide-Up Bottom Sheet on Mobile / Centered Modal on Desktop */}
      {activeJargon && (
        <div
          className="ks-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ks-jargon-title"
          onClick={() => setOpenJargonIndex(null)}
        >
          <div className="ks-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ks-sheet-handle" aria-hidden="true" />
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="ks-eyebrow m-0 mb-1">{tText(UI_COPY.tapJargonHint, lang)}</p>
                <h3 id="ks-jargon-title" className="text-lg font-bold m-0">
                  {activeJargon.term}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenJargonIndex(null)}
                aria-label={tText(UI_COPY.closeLabel, lang)}
                className="ks-icon-btn"
                style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px' }}
              >
                <X size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
              {tText(activeJargon.meaning, lang)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
