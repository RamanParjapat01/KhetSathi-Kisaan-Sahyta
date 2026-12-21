import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';

process.env.NODE_ENV = 'test';

import {
  app,
  detectAllowedFileMime,
  detectAllowedImageMime,
  isPdfEncrypted,
} from '../server/index.js';
import {
  compareTwoNames,
  evaluateRecordAndEligibility,
  normalizeAreaMeasurement,
  normalizePersonName,
} from '../server/rulesEngine.js';
import {
  GeminiPipelineError,
  extractJsonObjectString,
  parseAndNormalizeExtraction,
  runWithModelResilience,
  sanitizeDiagnosticMessage,
} from '../server/gemini.js';

describe('KhetSaathi Core Rules Engine, Parser & Security Guardrails', () => {
  it('normalizes Devanagari & English honorifics, punctuation, and spacing cleanly', () => {
    assert.equal(normalizePersonName('  Shri. Ramesh   Kumar  '), 'ramesh kumar');
    assert.equal(normalizePersonName('श्रीमती सुमनबाई पाटील'), 'सुमनबाई पाटील');
    assert.equal(normalizePersonName('Late Swargiya Hari Ram'), 'hari ram');
  });

  it('catches critical given-name mismatch (Ramesh Kumar vs Rameshwar Kumar)', () => {
    const res = compareTwoNames('Ramesh Kumar', 'Rameshwar Kumar', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(res.status, 'critical_mismatch');
  });

  it('verifies joined Devanagari compound names (पवनकुमार vs पवन कुमार)', () => {
    const res = compareTwoNames('पवनकुमार', 'पवन कुमार', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(res.status, 'verified');
  });

  it('flags Haryana B/V phonetic & Chandra/Chand differences as possible_variation', () => {
    const bv = compareTwoNames('Birendra Singh', 'Virender Singh', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(bv.status, 'possible_variation');

    const ch = compareTwoNames('Shri Suresh Chandra', 'Suresh Chand', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(ch.status, 'possible_variation');
  });

  it('flags patronymic middle-name insertion & initial reorder as possible_variation, blank as not_provided', () => {
    const mid = compareTwoNames('Smt. Sumanbai Patil', 'Sumanbai Dattatraya Patil', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(mid.status, 'possible_variation');

    const init = compareTwoNames('Murugan S', 'S. Murugan', 'ror_vs_aadhaar', {
      en: 'RoR vs Aadhaar',
      hi: 'रिकॉर्ड बनाम आधार',
      hinglish: 'RoR vs Aadhaar',
    });
    assert.equal(init.status, 'possible_variation');

    const empty = compareTwoNames('Ramesh Kumar', '   ', 'ror_vs_bank', {
      en: 'RoR vs Bank',
      hi: 'रिकॉर्ड बनाम बैंक',
      hinglish: 'RoR vs Bank',
    });
    assert.equal(empty.status, 'not_provided');
  });

  it('converts Kanal-Marla, Guntha, Cent/Decimal, and approximate Bigha accurately', () => {
    const km = normalizeAreaMeasurement({
      rawText: '1-18 गै. मु. प्लाट',
      originalValue: 1,
      secondaryValue: 18,
      originalUnit: 'Kanal-Marla',
      acres: null,
      hectares: null,
      isApproximate: false,
      conversionNote: { en: '', hi: '', hinglish: '' },
    });
    assert.equal(km.acres, 0.2375);
    assert.equal(km.hectares, 0.0961);
    assert.equal(km.isApproximate, false);

    const guntha = normalizeAreaMeasurement({
      rawText: '60 Guntha',
      originalValue: 60,
      secondaryValue: null,
      originalUnit: 'Guntha',
      acres: null,
      hectares: null,
      isApproximate: false,
      conversionNote: { en: '', hi: '', hinglish: '' },
    });
    assert.equal(guntha.acres, 1.5);

    const bigha = normalizeAreaMeasurement({
      rawText: '4 Bigha',
      originalValue: 4,
      secondaryValue: null,
      originalUnit: 'Bigha',
      acres: null,
      hectares: null,
      isApproximate: false,
      conversionNote: { en: '', hi: '', hinglish: '' },
    });
    assert.equal(bigha.isApproximate, true);
    assert.equal(bigha.acres, 2.5);
  });

  it('parses fenced multi-owner Hindi Khatauni with null blurred fields and splits comma co-heirs', () => {
    const raw =
      '```json\n' +
      JSON.stringify({
        detectedStateCode: 'HR',
        documentType: 'Jamabandi',
        originalScript: 'Devanagari (Hindi)',
        ownerName: 'जगमाल',
        ownerNameLatin: 'Jagmal',
        owners: [
          {
            nameOriginal: 'जगमाल',
            nameLatin: 'Jagmal',
            fatherOrHusbandName: 'मंगलिया',
            shareText: '1/6 भाग',
          },
          {
            nameOriginal: 'जय सिंह, गुलाब सिंह, अनिल कुमार',
            nameLatin: 'Jai Singh, Gulab Singh, Anil Kumar',
            fatherOrHusbandName: 'बलवानसिंह',
            shareText: '1/24 भाग',
          },
        ],
        khataNumber: '293/227',
        khatauniNumber: null,
        plotNumbers: ['68'],
        areaRawText: '2-0 गै. मु. प्लाट',
        areaOriginalValue: 2,
        areaSecondaryValue: 0,
        areaOriginalUnit: 'Kanal-Marla',
        areaAcres: null,
        areaHectares: null,
        areaIsApproximate: false,
        village: 'कान्हडवास',
        tehsil: null,
        district: 'रिवाडी',
        crops: null,
        recordYear: null,
        remarks: '* इंतकाल पेंडिग है *',
        jargonGlossary: null,
        legibilityIssues: null,
        missingFields: ['tehsil', 'recordYear'],
        confidence: 'medium',
      }) +
      '\n```';

    const extracted = parseAndNormalizeExtraction(raw, 'STOP', 'AUTO');
    assert.equal(extracted.owners.length, 4);
    assert.equal(extracted.location.tehsilOrTaluka, null);
    assert.deepEqual(extracted.cropsRecorded, []);

    const evaluated = evaluateRecordAndEligibility(extracted, {
      selectedState: 'AUTO',
      aadhaarName: 'Shri Anil Kumar',
      bankPassbookName: 'Anil Kumar',
      farmerCategory: 'sharecropper',
      season: 'rabi',
      cropName: 'Wheat',
      lang: 'hinglish',
    });

    assert.equal(evaluated.nameMatch.overallStatus, 'verified');
    // Strictly 2 schemes ONLY, and Gair Mumkin + Pending Intkal flags action_needed
    assert.deepEqual(
      evaluated.schemes.map((s) => s.schemeId),
      ['crop_insurance_pmfby', 'input_support'],
    );
    assert.equal(evaluated.schemes[0].status, 'action_needed');
    assert.ok(
      evaluated.officeFixes.some((f) => f.title.en.includes('Pending Intkal')),
      'Expected Pending Intkal fix step',
    );
  });

  it('classifies truncated JSON and completely blank extractions accurately', () => {
    assert.equal(extractJsonObjectString('Note:\n```json\n{"a":1}\n```'), '{"a":1}');

    assert.throws(
      () => parseAndNormalizeExtraction('{"detectedStateCode":"UP","owners":[', 'MAX_TOKENS'),
      (err: unknown) =>
        err instanceof GeminiPipelineError &&
        err.stage === 'json_parse' &&
        err.errorCode === 'JSON_PARSE_ERROR',
    );

    assert.throws(
      () =>
        parseAndNormalizeExtraction(
          JSON.stringify({
            detectedStateCode: null,
            owners: [],
            plotNumbers: [],
            areaRawText: null,
            confidence: 'low',
          }),
          'STOP',
        ),
      (err: unknown) =>
        err instanceof GeminiPipelineError &&
        err.stage === 'schema_validation' &&
        err.errorCode === 'UNREADABLE_IMAGE',
    );
  });

  it('redacts API keys & tokens in diagnostic logs and validates image magic bytes', () => {
    const redacted = sanitizeDiagnosticMessage(
      'Failed GET https://generativelanguage.googleapis.com/v1?key=AIzaSySecret1234567890abcd Authorization: Bearer eyJhbGciOiJIUzI1NiJ9',
    );
    assert.ok(!redacted.includes('AIzaSySecret'));
    assert.ok(!redacted.includes('eyJhbGci'));
    assert.ok(redacted.includes('[REDACTED]'));

    // Magic bytes: JPEG, PNG, WebP, and PDF (%PDF-) accepted; HTML/script spoof rejected
    assert.equal(
      detectAllowedImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
      'image/jpeg',
    );
    assert.equal(
      detectAllowedImageMime(Buffer.from('<script>alert(1)</script>')),
      null,
    );
    const pdfHeader = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'ascii');
    assert.equal(detectAllowedFileMime(pdfHeader), 'application/pdf');
    assert.equal(detectAllowedImageMime(pdfHeader), null);
    assert.equal(detectAllowedFileMime(Buffer.from('<html>spoofed.pdf</html>', 'ascii')), null);

    // Encrypted PDF trailer detection
    assert.equal(isPdfEncrypted(pdfHeader), false);
    const encryptedPdf = Buffer.from(
      '%PDF-1.7\ntrailer\n<< /Size 5 /Root 1 0 R /Encrypt 4 0 R >>\n%%EOF\n',
      'ascii',
    );
    assert.equal(isPdfEncrypted(encryptedPdf), true);
  });

  it('verifies client bundle has zero leaked API keys', () => {
    const assetsDir = path.resolve(process.cwd(), 'dist/public/assets');
    if (fs.existsSync(assetsDir)) {
      for (const file of fs.readdirSync(assetsDir)) {
        const content = fs.readFileSync(path.join(assetsDir, file), 'utf8');
        assert.ok(!content.includes('GOOGLE_API_KEY'), `GOOGLE_API_KEY reference found in ${file}`);
        assert.ok(!/AIza[0-9A-Za-z_-]{20,}/.test(content), `Raw AIza key pattern found in ${file}`);
      }
    }
  });
});

describe('KhetSaathi Express HTTP API Endpoints (Happy Path, Edge Cases & Bad Input)', () => {
  let server: Server;
  let baseUrl = '';

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /api/health returns healthy status without exposing secrets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.statelessRamOnly, true);
    assert.equal(typeof body.geminiKeyConfigured, 'boolean');
    assert.equal(body.apiKey, undefined);
  });

  it('GET /api/states returns all 36 Indian States & Union Territories', async () => {
    const res = await fetch(`${baseUrl}/api/states`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.count, 36);
    assert.equal(body.states.length, 36);
  });

  it('POST /api/analyze happy path on hr-jamabandi catches Ramesh vs Rameshwar & returns 2 schemes', async () => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sampleId: 'hr-jamabandi',
        aadhaarName: 'Rameshwar Kumar',
        bankPassbookName: 'Ramesh Kumar',
        farmerCategory: 'landowner',
        season: 'rabi',
        cropName: 'Wheat',
        lang: 'hinglish',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.nameMatch.overallStatus, 'critical_mismatch');
    assert.equal(body.extraction.area.acres, 1.525);
    assert.deepEqual(
      body.schemes.map((s: { schemeId: string }) => s.schemeId),
      ['crop_insurance_pmfby', 'input_support'],
    );
    assert.ok(body.schemes[1].badgeNote.en.includes('Illustrative'));
  });

  it('POST /api/analyze rejects missing photo, invalid sampleId, and spoofed non-image uploads', async () => {
    const missing = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedState: 'UP' }),
    });
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).errorCode, 'MISSING_PHOTO');

    const badSample = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sampleId: 'non-existent-preset' }),
    });
    assert.equal(badSample.status, 400);
    assert.equal((await badSample.json()).errorCode, 'INVALID_SAMPLE');

    const fd = new FormData();
    fd.append(
      'photo',
      new Blob(['<html>not an image</html>'], { type: 'image/jpeg' }),
      'spoofed.jpg',
    );
    const spoofed = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      body: fd,
    });
    assert.equal(spoofed.status, 400);
    assert.equal((await spoofed.json()).errorCode, 'UNSUPPORTED_IMAGE');
  });

  it('POST /api/ask rejects incomplete payloads with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Hello' }),
    });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).errorCode, 'INVALID_ASK_PAYLOAD');
  });

  it('POST /api/analyze rejects spoofed .pdf files (HTTP 400) without logging PII filenames', async () => {
    const capturedChunks: string[] = [];
    const originalWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array, ...rest: unknown[]) => {
      const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      if (text.trimStart().startsWith('{"severity":')) {
        capturedChunks.push(text);
        return true;
      }
      return (originalWrite as (...args: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof process.stdout.write;

    try {
      const fd = new FormData();
      fd.append(
        'photo',
        new Blob(['<html>not a real pdf</html>'], { type: 'application/pdf' }),
        'Ramesh_Kumar_Jamabandi.pdf',
      );
      const res = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        body: fd,
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.errorCode, 'INVALID_PDF');

      // Also test encrypted PDF path and confirm filename never leaks in structured logs
      const encPdf = Buffer.from(
        '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R /Encrypt 2 0 R >>\n%%EOF\n',
        'ascii',
      );
      const fdEnc = new FormData();
      fdEnc.append(
        'photo',
        new Blob([encPdf], { type: 'application/pdf' }),
        'Suresh_Patel_Khatauni_Secret.pdf',
      );
      const resEnc = await fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        body: fdEnc,
      });
      assert.equal(resEnc.status, 422);
      const bodyEnc = await resEnc.json();
      assert.equal(bodyEnc.errorCode, 'PDF_ENCRYPTED_OR_CORRUPT');
    } finally {
      process.stdout.write = originalWrite;
    }

    const logs = capturedChunks.join('');
    assert.ok(!logs.includes('Ramesh_Kumar_Jamabandi'), 'PDF filename leaked in logs!');
    assert.ok(!logs.includes('Suresh_Patel_Khatauni_Secret'), 'Encrypted PDF filename leaked in logs!');
    assert.ok(logs.includes('"inputType":"pdf"'), 'Expected safe inputType:"pdf" metadata in logs');
    assert.ok(logs.includes('"fileSizeBytes":'), 'Expected safe fileSizeBytes metadata in logs');
  });

  it('POST /api/analyze rejects oversized (>8 MB) PDF uploads with HTTP 413', async () => {
    const oversized = Buffer.alloc(8 * 1024 * 1024 + 1024, 0x20);
    oversized.write('%PDF-1.4\n', 0, 'ascii');
    const fd = new FormData();
    fd.append(
      'photo',
      new Blob([oversized], { type: 'application/pdf' }),
      'oversized_land_record.pdf',
    );
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      body: fd,
    });
    assert.equal(res.status, 413);
    const body = await res.json();
    assert.equal(body.errorCode, 'LIMIT_FILE_SIZE');
    assert.ok(body.message.en.includes('8 MB'));
  });
});

describe('Gemini Transient Error Resilience (Retry, Optional Fallback & MODEL_BUSY)', () => {
  const noSleep = async () => {};

  it('retries once after an initial 503 UNAVAILABLE and succeeds on primary model', async () => {
    const modelsCalled: string[] = [];
    const sleeps: number[] = [];
    const res = await runWithModelResilience({
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: null,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      meta: { operation: 'analyze', inputType: 'image', fileSizeBytes: 1234 },
      callFn: async (model) => {
        modelsCalled.push(model);
        if (modelsCalled.length === 1) {
          throw new Error(
            '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
          );
        }
        return '{"confidence":"high"}';
      },
    });

    assert.equal(res.result, '{"confidence":"high"}');
    assert.equal(res.attempts, 2);
    assert.equal(res.fallbackUsed, false);
    assert.equal(res.modelUsed, 'gemini-4-hydrogen');
    assert.deepEqual(modelsCalled, ['gemini-4-hydrogen', 'gemini-4-hydrogen']);
    assert.equal(sleeps.length, 1);
    assert.ok(sleeps[0] >= 700 && sleeps[0] < 950);
  });

  it('falls back to GEMINI_FALLBACK_MODEL after primary model exhausts retries with 503', async () => {
    const modelsCalled: string[] = [];
    const res = await runWithModelResilience({
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: 'configured-fallback-model',
      sleepFn: noSleep,
      meta: { operation: 'analyze', inputType: 'pdf', fileSizeBytes: 2048 },
      callFn: async (model) => {
        modelsCalled.push(model);
        if (model === 'gemini-4-hydrogen') {
          const err = new Error('UNAVAILABLE: high demand spike') as Error & { status?: number };
          err.status = 503;
          throw err;
        }
        return '{"ok":true}';
      },
    });

    assert.equal(res.result, '{"ok":true}');
    assert.equal(res.fallbackUsed, true);
    assert.equal(res.modelUsed, 'configured-fallback-model');
    assert.equal(res.attempts, 4); // 1 initial + 2 retries on primary + 1 fallback
    assert.deepEqual(modelsCalled, [
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'configured-fallback-model',
    ]);
  });

  it('maps repeated 503/429 with no fallback to clean MODEL_BUSY (503) without leaking raw JSON or keys', async () => {
    const modelsCalled: string[] = [];
    await assert.rejects(
      () =>
        runWithModelResilience({
          primaryModel: 'gemini-4-hydrogen',
          fallbackModel: null,
          sleepFn: noSleep,
          meta: { operation: 'ask' },
          callFn: async (model) => {
            modelsCalled.push(model);
            throw new Error(
              '{"error":{"code":429,"message":"RESOURCE_EXHAUSTED key=AIzaSyFakeSecret9999999","status":"RESOURCE_EXHAUSTED"}}',
            );
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof GeminiPipelineError);
        assert.equal(err.errorCode, 'MODEL_BUSY');
        assert.equal(err.httpStatus, 503);
        assert.ok(!err.sanitizedMessage.includes('AIzaSyFakeSecret'));
        assert.ok(!err.sanitizedMessage.includes('{"error"'));
        return true;
      },
    );
    assert.equal(modelsCalled.length, 3); // 1 initial + 2 retries on primary
  });

  it('does NOT retry non-transient 400 or 401 auth errors blindly', async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        runWithModelResilience({
          primaryModel: 'gemini-4-hydrogen',
          fallbackModel: 'configured-fallback-model',
          sleepFn: noSleep,
          meta: { operation: 'analyze', inputType: 'image', fileSizeBytes: 512 },
          callFn: async () => {
            calls++;
            const err = new Error('API key not valid. Please pass a valid API key.') as Error & {
              status?: number;
            };
            err.status = 401;
            throw err;
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof GeminiPipelineError);
        assert.equal(err.errorCode, 'AUTH_ERROR');
        return true;
      },
    );
    assert.equal(calls, 1);

    let badReqCalls = 0;
    await assert.rejects(
      () =>
        runWithModelResilience({
          primaryModel: 'gemini-4-hydrogen',
          fallbackModel: 'configured-fallback-model',
          sleepFn: noSleep,
          meta: { operation: 'analyze', inputType: 'pdf', fileSizeBytes: 512 },
          callFn: async () => {
            badReqCalls++;
            const err = new Error('The document has no pages.') as Error & { status?: number };
            err.status = 400;
            throw err;
          },
        }),
      (err: unknown) => {
        assert.ok(err instanceof GeminiPipelineError);
        assert.equal(err.errorCode, 'PDF_ENCRYPTED_OR_CORRUPT');
        return true;
      },
    );
    assert.equal(badReqCalls, 1);
  });

  it('reads GEMINI_FALLBACK_MODEL dynamically at runtime and omits thinkingConfig on fallback', async () => {
    const prevFallback = process.env.GEMINI_FALLBACK_MODEL;
    const prevPrimary = process.env.GEMINI_MODEL;
    process.env.GEMINI_MODEL = 'gemini-4-hydrogen';
    process.env.GEMINI_FALLBACK_MODEL = 'runtime-env-fallback';

    const seen: Array<{ model: string; isFallback: boolean; omitThinkingConfig: boolean }> = [];
    try {
      const res = await runWithModelResilience({
        sleepFn: noSleep,
        meta: { operation: 'analyze', inputType: 'pdf', fileSizeBytes: 900 },
        callFn: async (model, _timeout, options) => {
          seen.push({ model, ...options });
          if (!options.isFallback) {
            const err = new Error('UNAVAILABLE') as Error & { status?: number };
            err.status = 503;
            throw err;
          }
          return '{"ok":true}';
        },
      });

      assert.equal(res.fallbackUsed, true);
      assert.equal(res.modelUsed, 'runtime-env-fallback');
      assert.equal(seen[0].isFallback, false);
      assert.equal(seen[0].omitThinkingConfig, false);
      assert.equal(seen[3].model, 'runtime-env-fallback');
      assert.equal(seen[3].isFallback, true);
      assert.equal(seen[3].omitThinkingConfig, true);
    } finally {
      if (prevFallback === undefined) delete process.env.GEMINI_FALLBACK_MODEL;
      else process.env.GEMINI_FALLBACK_MODEL = prevFallback;
      if (prevPrimary === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = prevPrimary;
    }
  });

  it('retries once without thinkingConfig if a model returns 400 mentioning thinkingConfig/thinkingLevel', async () => {
    const omitFlags: boolean[] = [];
    const res = await runWithModelResilience({
      primaryModel: 'custom-model-no-thinking',
      fallbackModel: null,
      sleepFn: noSleep,
      meta: { operation: 'ask' },
      callFn: async (_model, _timeout, options) => {
        omitFlags.push(options.omitThinkingConfig);
        if (!options.omitThinkingConfig) {
          const err = new Error('Invalid argument: thinkingLevel is not supported for this model') as Error & {
            status?: number;
          };
          err.status = 400;
          throw err;
        }
        return '{"en":"ok","hi":"ठीक","hinglish":"theek"}';
      },
    });

    assert.equal(res.result, '{"en":"ok","hi":"ठीक","hinglish":"theek"}');
    assert.deepEqual(omitFlags, [false, true]);
  });

  it('fails over immediately to fallback when primary stalls with AbortError (code 20 -> 504, not 20)', async () => {
    const calls: string[] = [];
    const res = await runWithModelResilience({
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: 'gemini-3.5-flash-lite',
      sleepFn: noSleep,
      meta: { operation: 'analyze', inputType: 'pdf', fileSizeBytes: 800 },
      callFn: async (model, attemptTimeoutMs, options) => {
        calls.push(model);
        if (!options.isFallback) {
          assert.ok(attemptTimeoutMs <= 16_000, 'Primary attempt must reserve headroom for fallback');
          const abortErr = new Error('This operation was aborted') as Error & { code?: number };
          abortErr.name = 'AbortError';
          abortErr.code = 20; // DOMException.ABORT_ERR must NOT be logged as httpStatus: 20
          throw abortErr;
        }
        return '{"ok":true}';
      },
    });

    assert.equal(res.fallbackUsed, true);
    assert.equal(res.modelUsed, 'gemini-3.5-flash-lite');
    assert.deepEqual(calls, ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
  });

  it('retries fallback model on transient 503 spike after primary times out', async () => {
    const calls: string[] = [];
    let fbCalls = 0;
    const sleeps: number[] = [];
    const res = await runWithModelResilience({
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: 'gemini-3.5-flash-lite',
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      meta: { operation: 'analyze', inputType: 'image', fileSizeBytes: 55914 },
      callFn: async (model, _timeout, options) => {
        calls.push(model);
        if (!options.isFallback) {
          const abortErr = new Error('This operation was aborted') as Error & { code?: number };
          abortErr.name = 'AbortError';
          abortErr.code = 20;
          throw abortErr;
        }
        fbCalls++;
        if (fbCalls === 1) {
          const err = new Error('UNAVAILABLE: high demand spike') as Error & { status?: number };
          err.status = 503;
          throw err;
        }
        return '{"ok":true}';
      },
    });

    assert.equal(res.fallbackUsed, true);
    assert.equal(res.modelUsed, 'gemini-3.5-flash-lite');
    assert.equal(res.attempts, 3);
    assert.deepEqual(calls, ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite']);
    assert.equal(sleeps.length, 1);
    assert.ok(sleeps[0] >= 700 && sleeps[0] < 950);
  });
});
