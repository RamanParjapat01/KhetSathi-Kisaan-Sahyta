import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';

import type {
  AnalysisResponse,
  ApplicantDetails,
  CropSeason,
  FarmerCategory,
  InputFileType,
  LandRecordExtraction,
  SupportedLang,
  TrilingualText,
} from '../shared/types.js';
import { INDIAN_STATES_AND_UTS } from '../shared/states.js';
import { SAMPLE_PRESETS, findSamplePreset } from '../shared/samples.js';
import { evaluateRecordAndEligibility } from './rulesEngine.js';
import {
  type ApiFailureCode,
  type DiagnosticStage,
  GeminiPipelineError,
  answerGroundedFarmerQuestion,
  extractLandRecordFromFile,
  sanitizeDiagnosticMessage,
  sanitizeUntrustedText,
} from './gemini.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;

export const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'https:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);

// Allow React Native WebView APK origins (file://, null, localhost, or Cloud Run origin)
app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
  }),
);

app.use(express.json({ limit: '512kb' }));

// Structured Cloud Logging helper (never logs farmer PII, photos, or API keys)
function logEvent(
  severity: 'INFO' | 'WARNING' | 'ERROR',
  message: string,
  meta: Record<string, unknown> = {},
): void {
  const entry = {
    severity,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  };
  process.stdout.write(`${JSON.stringify(entry)}\n`);
}

// Map distinct Gemini/pipeline error codes to exact HTTP statuses & non-misleading trilingual messages
function mapErrorToHttpResponse(err: unknown): {
  httpStatus: number;
  errorCode: ApiFailureCode;
  stage: DiagnosticStage;
  upstreamHttpStatus: number | null;
  errorName: string;
  errorMessage: string;
  finishReason: string | null;
  rawTextLength: number | null;
  userMessage: TrilingualText;
} {
  const gemErr =
    err instanceof GeminiPipelineError
      ? err
      : new GeminiPipelineError({
          stage: 'schema_validation',
          errorCode: 'JSON_PARSE_ERROR',
          errorName: err instanceof Error ? err.name : 'UnexpectedError',
          message: sanitizeDiagnosticMessage(err),
        });

  const messages: Record<ApiFailureCode, { status: number; text: TrilingualText }> = {
    TIMEOUT: {
      status: 504,
      text: {
        en: 'Reading this land record timed out (>45s). Please try again or crop closer to the main table.',
        hi: 'भूमि रिकॉर्ड पढ़ने में समय सीमा (45 सेकंड) समाप्त हो गई। कृपया दोबारा प्रयास करें या मुख्य तालिका के पास क्रॉप करें।',
        hinglish: 'Land record padhne mein timeout ho gaya (>45s). Dobara try karein ya table ke paas crop karke upload karein.',
      },
    },
    RATE_LIMIT: {
      status: 429,
      text: {
        en: 'Too many requests in a short time. Please wait 30–60 seconds and try again.',
        hi: 'कम समय में बहुत अधिक अनुरोध आए हैं। कृपया 30–60 सेकंड रुककर दोबारा प्रयास करें।',
        hinglish: 'Thode time mein bahut saare requests aa gaye. 30–60 second ruk kar dobara try karein.',
      },
    },
    MODEL_BUSY: {
      status: 503,
      text: {
        en: 'Our AI reader is temporarily busy due to high demand. Your selected photo/PDF is still ready — please tap Retry in a few seconds.',
        hi: 'उच्च ट्रैफ़िक के कारण हमारी AI सेवा अस्थायी रूप से व्यस्त है। आपकी चुनी गई फोटो/PDF सुरक्षित रूप से तैयार है — कृपया कुछ सेकंड बाद दोबारा प्रयास करें।',
        hinglish: 'AI service abhi high demand ki wajah se temporary busy hai. Aapka photo/PDF abhi bhi selected hai — kuch second baad Retry dabayein.',
      },
    },
    AUTH_ERROR: {
      status: 503,
      text: {
        en: 'Gemini API key is missing or invalid on the server. Verify GOOGLE_API_KEY in .env or Secret Manager (Sample Demo records still work!).',
        hi: 'सर्वर पर Gemini API कुंजी अनुपलब्ध या अमान्य है। .env या Secret Manager जांचें (सैंपल डेमो रिकॉर्ड फिर भी काम करेंगे!)।',
        hinglish: 'Server par Gemini API key missing ya invalid hai. .env ya Secret Manager check karein (Sample Demo records abhi bhi chalenge!).',
      },
    },
    JSON_PARSE_ERROR: {
      status: 502,
      text: {
        en: 'The AI reader returned an incomplete structured response. Please tap Check again to retry.',
        hi: 'AI रीडर से अधूरा संरचित डेटा मिला। कृपया दोबारा "पात्रता जांचें" दबाकर पुनः प्रयास करें।',
        hinglish: 'AI reader se adhoora JSON response aaya (photo ki galti nahi hai). Kripya ek baar dobara Check dabayein.',
      },
    },
    UNREADABLE_IMAGE: {
      status: 422,
      text: {
        en: 'No land record fields (owner, khata, plot, or area) could be read from this photo or PDF. Please upload a clearer RoR photo or official downloaded PDF.',
        hi: 'इस फोटो या PDF से भूमि रिकॉर्ड का कोई विवरण (मालिक, खाता, खसरा या रकबा) नहीं पढ़ा जा सका। कृपया साफ फोटो या सही आधिकारिक PDF अपलोड करें।',
        hinglish: 'Is photo ya PDF mein koi land record details (malik, khata, plot ya area) nahi padhi ja saki. Saaf photo ya official RoR PDF upload karein.',
      },
    },
    PDF_ENCRYPTED_OR_CORRUPT: {
      status: 422,
      text: {
        en: 'This PDF appears to be password-protected, encrypted, or corrupted. Please unlock the PDF first, or upload a clear photo/screenshot of its pages instead.',
        hi: 'यह PDF पासवर्ड-सुरक्षित, एन्क्रिप्टेड या खराब लगती है। कृपया पहले PDF अनलॉक करें, या इसके पन्नों की साफ फोटो/स्क्रीनशॉट अपलोड करें।',
        hinglish: 'Yeh PDF password-protected, encrypted ya corrupt lag rahi hai. Pehle PDF unlock karein, ya uske pages ka saaf photo/screenshot upload karein.',
      },
    },
    UPSTREAM_MODEL_ERROR: {
      status: 502,
      text: {
        en: 'The AI OCR service encountered a temporary upstream error. Please retry in a few seconds.',
        hi: 'AI OCR सेवा में अस्थायी तकनीकी समस्या आई है। कृपया कुछ सेकंड बाद दोबारा प्रयास करें।',
        hinglish: 'AI OCR service mein temporary upstream error aaya hai. Kuch second baad dobara try karein.',
      },
    },
  };

  const mapped = messages[gemErr.errorCode];
  return {
    httpStatus: mapped.status,
    errorCode: gemErr.errorCode,
    stage: gemErr.stage,
    upstreamHttpStatus: gemErr.httpStatus,
    errorName: gemErr.errorName,
    errorMessage: gemErr.sanitizedMessage,
    finishReason: gemErr.finishReason,
    rawTextLength: gemErr.rawTextLength,
    userMessage: mapped.text,
  };
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);

function isClaimedPdf(file: Express.Multer.File): boolean {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();
  return mime === 'application/pdf' || mime === 'application/x-pdf' || ext === '.pdf';
}

class UnsupportedUploadError extends Error {
  readonly errorCode: 'INVALID_PDF' | 'UNSUPPORTED_IMAGE';
  constructor(errorCode: 'INVALID_PDF' | 'UNSUPPORTED_IMAGE') {
    super(errorCode);
    this.name = 'UnsupportedUploadError';
    this.errorCode = errorCode;
  }
}

// Strictly in-memory upload (max 8 MB, single image or PDF) — zero disk writes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeAllowed = ALLOWED_MIME_TYPES.has(mime);
    const extAllowed = !ext || ALLOWED_EXTENSIONS.has(ext);
    if (mime === 'application/octet-stream') {
      if (ALLOWED_EXTENSIONS.has(ext)) {
        cb(null, true);
        return;
      }
      cb(new UnsupportedUploadError('UNSUPPORTED_IMAGE'));
      return;
    }
    if (!mimeAllowed || !extAllowed) {
      cb(new UnsupportedUploadError(isClaimedPdf(file) ? 'INVALID_PDF' : 'UNSUPPORTED_IMAGE'));
      return;
    }
    cb(null, true);
  },
});

const MAX_FILE_SIZE_ERROR_MSG: TrilingualText = {
  en: 'File exceeds the 8 MB limit. Please upload a smaller photo or compressed PDF.',
  hi: 'फ़ाइल 8 MB की सीमा से बड़ी है। कृपया छोटी फोटो या कॉम्पैक्ट PDF चुनें।',
  hinglish: 'File 8 MB limit se badi hai. Kripya chhoti photo ya compressed PDF select karein.',
};

const INVALID_PDF_ERROR_MSG: TrilingualText = {
  en: 'Invalid PDF file. Please upload a genuine downloaded PDF (starting with %PDF-) or switch to Upload Photo.',
  hi: 'अमान्य PDF फ़ाइल। कृपया असली डाउनलोड की गई PDF अपलोड करें या "फोटो अपलोड" चुनें।',
  hinglish: 'Yeh valid PDF file nahi hai. Kripya asli downloaded PDF upload karein ya Upload Photo mode chunein.',
};

const UNSUPPORTED_IMAGE_ERROR_MSG: TrilingualText = {
  en: 'Unsupported file format. Please upload a clear JPG, PNG, WebP photo, or PDF document.',
  hi: 'अमान्य फ़ाइल प्रकार। कृपया साफ JPG, PNG, WebP फोटो या PDF अपलोड करें।',
  hinglish: 'Yeh file format supported nahi hai. Kripya saaf JPG, PNG, WebP photo ya PDF upload karein.',
};

// Verify actual magic bytes for JPEG, PNG, and WebP
export function detectAllowedImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'image/png';
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

// Verify actual magic bytes for JPEG, PNG, WebP, and PDF (%PDF- = 25 50 44 46 2D)
export function detectAllowedFileMime(buf: Buffer): string | null {
  if (
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  return detectAllowedImageMime(buf);
}

// Detect password-protected / encrypted PDFs via trailer/dictionary /Encrypt entry
export function isPdfEncrypted(buf: Buffer): boolean {
  const view = buf.toString('latin1');
  return /\/Encrypt\s+(?:\d+\s+\d+\s+R|<<)/.test(view);
}

const analyzeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    errorCode: 'RATE_LIMIT',
    message: {
      en: 'Too many checks in a minute. Please wait 30 seconds and retry.',
      hi: 'एक मिनट में बहुत अधिक प्रयास हुए हैं। कृपया 30 सेकंड प्रतीक्षा करें।',
      hinglish: 'Ek minute mein bahut saare checks ho gaye hain. Kripya 30 second ruk kar dobara try karein.',
    },
  },
});

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    errorCode: 'RATE_LIMIT',
    message: {
      en: 'Too many questions right now. Please wait a moment and try again.',
      hi: 'अभी बहुत अधिक प्रश्न भेजे गए हैं। कृपया थोड़ी देर बाद प्रयास करें।',
      hinglish: 'Abhi bahut saare sawal bheje gaye hain. Thoda ruk kar dobara poochhein.',
    },
  },
});

function parseLang(val: unknown): SupportedLang {
  if (val === 'hi' || val === 'hinglish' || val === 'en') return val;
  return 'en';
}

function parseFarmerCategory(val: unknown): FarmerCategory {
  if (val === 'tenant' || val === 'sharecropper' || val === 'landowner') return val;
  return 'landowner';
}

function parseSeason(val: unknown): CropSeason {
  if (val === 'kharif' || val === 'zaid' || val === 'rabi') return val;
  return 'rabi';
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'khetsaathi',
    model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
    geminiKeyConfigured: Boolean(process.env.GOOGLE_API_KEY?.trim()),
    statelessRamOnly: true,
  });
});

app.get('/api/states', (_req: Request, res: Response) => {
  res.json({
    count: INDIAN_STATES_AND_UTS.length,
    states: INDIAN_STATES_AND_UTS,
  });
});

app.get('/api/samples', (_req: Request, res: Response) => {
  res.json({
    samples: SAMPLE_PRESETS.map((s) => ({
      id: s.id,
      badgeColor: s.badgeColor,
      label: s.label,
      subtitle: s.subtitle,
      defaultApplicant: s.defaultApplicant,
    })),
  });
});

app.post(
  '/api/analyze',
  analyzeLimiter,
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'document', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]),
  async (req: Request, res: Response) => {
    const startMs = Date.now();
    const requestId = crypto.randomUUID();
    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const uploadedFile =
      filesMap.photo?.[0] || filesMap.document?.[0] || filesMap.file?.[0] || undefined;

    let inputType: InputFileType | undefined;
    let fileSizeBytes: number | undefined;

    try {
      const sampleId = sanitizeUntrustedText(req.body?.sampleId, 40);
      const applicant: ApplicantDetails = {
        selectedState: sanitizeUntrustedText(req.body?.selectedState, 10) || 'AUTO',
        aadhaarName: sanitizeUntrustedText(req.body?.aadhaarName, 120),
        bankPassbookName: sanitizeUntrustedText(req.body?.bankPassbookName, 120),
        farmerCategory: parseFarmerCategory(req.body?.farmerCategory),
        season: parseSeason(req.body?.season),
        cropName: sanitizeUntrustedText(req.body?.cropName, 80),
        question: sanitizeUntrustedText(req.body?.question, 350),
        lang: parseLang(req.body?.lang),
      };

      let rawExtraction: LandRecordExtraction;
      let source: 'upload' | 'sample' = 'upload';

      if (sampleId) {
        const preset = findSamplePreset(sampleId);
        if (!preset) {
          res.status(400).json({
            errorCode: 'INVALID_SAMPLE',
            message: {
              en: 'Selected sample preset was not found.',
              hi: 'चुना गया डेमो रिकॉर्ड उपलब्ध नहीं है।',
              hinglish: 'Select kiya gaya sample demo record nahi mila.',
            },
          });
          return;
        }
        source = 'sample';
        rawExtraction = structuredClone(preset.extraction);
      } else {
        if (!uploadedFile || !uploadedFile.buffer) {
          res.status(400).json({
            errorCode: 'MISSING_PHOTO',
            message: {
              en: 'Please upload a land record photo (JPG/PNG/WebP) or PDF (max 8 MB), or tap "Try Sample Demo Record".',
              hi: 'कृपया भूमि रिकॉर्ड की फोटो (JPG/PNG/WebP) या PDF अपलोड करें (अधिकतम 8 MB), या "सैंपल डेमो रिकॉर्ड" चुनें।',
              hinglish: 'Kripya land record ki photo (JPG/PNG/WebP) ya PDF upload karein (max 8 MB), ya "Try Sample Demo Record" dabayein.',
            },
          });
          return;
        }

        const claimedPdf = isClaimedPdf(uploadedFile);
        fileSizeBytes = uploadedFile.buffer.length;
        const detectedMime = detectAllowedFileMime(uploadedFile.buffer);

        if (!detectedMime) {
          const rejectCode = claimedPdf ? 'INVALID_PDF' : 'UNSUPPORTED_IMAGE';
          // Zero-PII: NEVER log uploadedFile.originalname
          logEvent('WARNING', 'upload_rejected_magic_bytes', {
            requestId,
            errorCode: rejectCode,
            inputType: claimedPdf ? 'pdf' : 'image',
            fileSizeBytes,
          });
          res.status(400).json({
            errorCode: rejectCode,
            message: claimedPdf ? INVALID_PDF_ERROR_MSG : UNSUPPORTED_IMAGE_ERROR_MSG,
          });
          return;
        }

        inputType = detectedMime === 'application/pdf' ? 'pdf' : 'image';

        if (inputType === 'pdf' && isPdfEncrypted(uploadedFile.buffer)) {
          logEvent('WARNING', 'upload_rejected_encrypted_pdf', {
            requestId,
            errorCode: 'PDF_ENCRYPTED_OR_CORRUPT',
            inputType,
            fileSizeBytes,
          });
          res.status(422).json({
            errorCode: 'PDF_ENCRYPTED_OR_CORRUPT',
            stage: 'schema_validation',
            message: {
              en: 'This PDF appears to be password-protected or encrypted. Please unlock the PDF first, or upload a clear photo/screenshot instead.',
              hi: 'यह PDF पासवर्ड-सुरक्षित या एन्क्रिप्टेड है। कृपया पहले इसे अनलॉक करें, या इसके पन्नों की साफ फोटो/स्क्रीनशॉट अपलोड करें।',
              hinglish: 'Yeh PDF password-protected ya encrypted hai. Pehle PDF unlock karein, ya uska saaf photo/screenshot upload karein.',
            },
          });
          return;
        }

        rawExtraction = await extractLandRecordFromFile(
          uploadedFile.buffer,
          detectedMime,
          applicant.selectedState,
        );
      }

      const evaluated = evaluateRecordAndEligibility(rawExtraction, applicant);

      let initialAnswer: AnalysisResponse['initialAnswer'];
      if (applicant.question) {
        if (process.env.GOOGLE_API_KEY?.trim()) {
          try {
            initialAnswer = await answerGroundedFarmerQuestion({
              question: applicant.question,
              extraction: evaluated.extraction,
              nameMatch: evaluated.nameMatch,
              schemes: evaluated.schemes,
              preferredLang: applicant.lang,
            });
          } catch (qaErr: unknown) {
            const diag = mapErrorToHttpResponse(qaErr);
            logEvent('WARNING', 'analyze_optional_qa_failed', {
              requestId,
              stage: diag.stage,
              errorCode: diag.errorCode,
              httpStatus: diag.upstreamHttpStatus,
              errorName: diag.errorName,
              errorMessage: diag.errorMessage,
              finishReason: diag.finishReason,
              rawTextLength: diag.rawTextLength,
            });
          }
        } else if (source === 'sample') {
          initialAnswer = {
            en: `Based on your ${evaluated.extraction.documentType}, name status is "${evaluated.nameMatch.overallStatus.replace('_', ' ')}". Review the fix steps below (set GOOGLE_API_KEY in .env to enable live Gemini Q&A).`,
            hi: `आपके ${evaluated.extraction.documentType} के अनुसार नाम मिलान की स्थिति "${evaluated.nameMatch.overallStatus}" है। लाइव AI प्रश्नोत्तर के लिए .env में GOOGLE_API_KEY जोड़ें।`,
            hinglish: `Aapke ${evaluated.extraction.documentType} ke hisaab se naam status "${evaluated.nameMatch.overallStatus}" hai. Live Gemini Q&A ke liye .env mein GOOGLE_API_KEY set karein.`,
          };
        }
      }

      const payload: AnalysisResponse = {
        requestId,
        analyzedAtIso: new Date().toISOString(),
        source,
        inputType,
        sampleId: sampleId || undefined,
        extraction: evaluated.extraction,
        applicantEcho: {
          aadhaarName: applicant.aadhaarName || '',
          bankPassbookName: applicant.bankPassbookName || '',
          farmerCategory: applicant.farmerCategory,
          season: applicant.season,
          cropName: applicant.cropName || evaluated.extraction.cropsRecorded[0] || '',
        },
        nameMatch: evaluated.nameMatch,
        schemes: evaluated.schemes,
        checklist: evaluated.checklist,
        officeFixes: evaluated.officeFixes,
        initialAnswer,
      };

      // Zero-PII: NEVER log originalname, owner names, or file content
      logEvent('INFO', 'analyze_completed', {
        requestId,
        source,
        ...(inputType ? { inputType, fileSizeBytes } : {}),
        detectedStateCode: evaluated.extraction.detectedStateCode,
        ownersCount: evaluated.extraction.owners.length,
        missingFieldsCount: evaluated.extraction.missingFields.length,
        nameMatchStatus: evaluated.nameMatch.overallStatus,
        confidence: evaluated.extraction.confidence,
        latencyMs: Date.now() - startMs,
      });

      res.json(payload);
    } catch (err: unknown) {
      const diag = mapErrorToHttpResponse(err);

      logEvent('ERROR', 'analyze_failed', {
        requestId,
        ...(inputType ? { inputType, fileSizeBytes } : {}),
        stage: diag.stage,
        reason: diag.errorCode,
        httpStatus: diag.upstreamHttpStatus,
        errorName: diag.errorName,
        errorMessage: diag.errorMessage,
        finishReason: diag.finishReason,
        rawTextLength: diag.rawTextLength,
        latencyMs: Date.now() - startMs,
      });

      res.status(diag.httpStatus).json({
        errorCode: diag.errorCode,
        stage: diag.stage,
        message: diag.userMessage,
      });
    } finally {
      // Zero out all in-memory upload bytes immediately after processing (even on errors)
      for (const list of Object.values(filesMap)) {
        for (const f of list) {
          if (f?.buffer) f.buffer.fill(0);
        }
      }
    }
  },
);

app.post('/api/ask', askLimiter, async (req: Request, res: Response) => {
  const startMs = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const question = sanitizeUntrustedText(req.body?.question, 350);
    const lang = parseLang(req.body?.lang);
    const extraction = req.body?.extraction as LandRecordExtraction | undefined;
    const nameMatch = req.body?.nameMatch as AnalysisResponse['nameMatch'] | undefined;
    const schemes = req.body?.schemes as AnalysisResponse['schemes'] | undefined;

    if (!question || !extraction || !nameMatch || !schemes) {
      res.status(400).json({
        errorCode: 'INVALID_ASK_PAYLOAD',
        message: {
          en: 'Please analyze or load a sample land record first, then ask your question.',
          hi: 'कृपया पहले भूमि रिकॉर्ड या सैंपल डेमो लोड करें, फिर अपना सवाल पूछें।',
          hinglish: 'Pehle apna land record ya sample demo check karein, uske baad sawal poochhein.',
        },
      });
      return;
    }

    const answer = await answerGroundedFarmerQuestion({
      question,
      extraction,
      nameMatch,
      schemes,
      preferredLang: lang,
    });

    logEvent('INFO', 'ask_completed', {
      requestId,
      stateCode: extraction.detectedStateCode,
      latencyMs: Date.now() - startMs,
    });

    res.json({ requestId, answer });
  } catch (err: unknown) {
    const diag = mapErrorToHttpResponse(err);

    logEvent('ERROR', 'ask_failed', {
      requestId,
      stage: diag.stage,
      reason: diag.errorCode,
      httpStatus: diag.upstreamHttpStatus,
      errorName: diag.errorName,
      errorMessage: diag.errorMessage,
      finishReason: diag.finishReason,
      rawTextLength: diag.rawTextLength,
      latencyMs: Date.now() - startMs,
    });

    res.status(diag.httpStatus).json({
      errorCode: diag.errorCode,
      stage: diag.stage,
      message: diag.userMessage,
    });
  }
});

// Multer & upload filter error handler (e.g., >8 MB upload or disallowed file type)
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof UnsupportedUploadError) {
    res.status(400).json({
      errorCode: err.errorCode,
      message: err.errorCode === 'INVALID_PDF' ? INVALID_PDF_ERROR_MSG : UNSUPPORTED_IMAGE_ERROR_MSG,
    });
    return;
  }
  if (err instanceof multer.MulterError) {
    const isTooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(isTooLarge ? 413 : 400).json({
      errorCode: err.code,
      message: isTooLarge ? MAX_FILE_SIZE_ERROR_MSG : UNSUPPORTED_IMAGE_ERROR_MSG,
    });
    return;
  }
  next(err);
});

// Serve compiled Vite SPA in production (single-container Cloud Run deployment)
// On Vercel, static assets in dist/public are served directly by Vercel's CDN.
const clientDistPath = path.resolve(__dirname, '../public');
if (!process.env.VERCEL && fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Start HTTP listener unless imported by automated test runner or Vercel serverless runtime
if (
  !process.env.VERCEL &&
  process.env.NODE_ENV !== 'test' &&
  !process.env.NODE_TEST_CONTEXT &&
  !process.execArgv.includes('--test')
) {
  const server = app.listen(PORT, '0.0.0.0', () => {
    logEvent('INFO', 'server_started', {
      port: PORT,
      host: '0.0.0.0',
      model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      geminiKeyConfigured: Boolean(process.env.GOOGLE_API_KEY?.trim()),
    });

    // Print a clear clickable localhost URL when running locally outside Cloud Run
    if (!process.env.K_SERVICE) {
      process.stdout.write(
        `\n✅ KhetSaathi is running! Open in your browser: http://localhost:${PORT}\n\n`,
      );
    }
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      logEvent('ERROR', 'port_in_use', {
        port: PORT,
        hint: `Port ${PORT} is already in use by another terminal. Stop the previous process or set PORT=8081.`,
      });
    } else {
      logEvent('ERROR', 'server_listen_error', {
        errorName: err.name,
        errorMessage: sanitizeDiagnosticMessage(err.message),
      });
    }
    process.exit(1);
  });
}
