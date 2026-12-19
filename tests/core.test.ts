import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';

process.env.NODE_ENV = 'test';

import { app, detectAllowedImageMime } from '../server/index.js';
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

    // Magic bytes: JPEG, PNG, WebP accepted; HTML/script spoof rejected
    assert.equal(
      detectAllowedImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
      'image/jpeg',
    );
    assert.equal(
      detectAllowedImageMime(Buffer.from('<script>alert(1)</script>')),
      null,
    );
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
});
