# Architectural Decisions (`DECISIONS.md`)

## ADR-001: Web App with Gemini Features + Deterministic 2-Scheme Rules Engine (Not Autonomous ADK Agent)
- **Choice:** Build a stateless full-stack web app using `@google/genai` (`gemini-4-hydrogen` via stateless `generateContent`) for multimodal RoR extraction and grounded Q&A, paired with a deterministic TypeScript 4-tier name-matching (`Verified` / `Possible Variation` / `Critical Mismatch` / `Not Provided`) and **2-scheme** eligibility engine:
  1. **Crop Insurance (PMFBY)**
  2. **Input Support** (transparent illustrative rules, explicitly badged to verify on the official State Agriculture Portal)
- **Why:** Land record reading across 28 states / 8 UTs and regional scripts requires frontier multimodal vision, whereas name comparison and scheme readiness rules must be 100% deterministic, auditable, fast (<4s), and hallucination-free—strictly aligned to the 2 schemes in the sprint deck. Avoids multi-turn agent loop token burn under the $5/month budget cap.

## ADR-002: Single Cloud Run Container (`asia-south1`) + Configurable API Base URL
- **Choice:** Package Vite static assets (`dist/public`) and the Express API (`dist/server/`) into one multi-stage `node:24-alpine` container on Cloud Run (`asia-south1`, `min-instances=0`, `max-instances=2`), while keeping `VITE_API_BASE_URL` / `window.__KHETSAATHI_API_BASE_URL__` configurable on the client.
- **Why:** Scales to zero ($0 idle cost), gives sub-50ms network RTT in India, avoids CORS preflight overhead on mobile web, and still lets a React Native WebView APK point directly to the Cloud Run HTTPS URL.

## ADR-003: Zero-Persistence RAM-Only Processing (No DB, No `localStorage` PII, Zero-PII Logs)
- **Choice:** Process uploaded land record photos (`<=8 MB`) and Aadhaar/Passbook names strictly in RAM (`multer.memoryStorage()` + buffer zeroing in `finally`), never persist farmer records or names in Firestore, Cloud Storage, or browser `localStorage`, and emit structured operational Cloud Logging JSON with zero farmer PII.
- **Why:** Shared CSC / VLE / Krishi Sakhi devices serve many farmers back-to-back; zero local, cloud, or log persistence eliminates cross-farmer PII leaks and keeps storage/database spend at $0.00/month.

## ADR-004: Google AI Studio Key via Secret Manager (`khetsaathi-gemini-key`) + Dedicated Runtime SA
- **Choice:** Run Cloud Run under dedicated least-privilege runtime identity `khetsaathi-runner@geminisprint26del-4612.iam.gserviceaccount.com` (granted only resource-level `roles/secretmanager.secretAccessor` on `khetsaathi-gemini-key`), while executing Cloud Build (`infra/deploy.sh` & `cloudbuild.yaml`) via the active Cloud Shell / default Cloud Build setup without hardcoding a custom `serviceAccount`.
- **Why:** Enforces strict runtime least privilege and zero client/repo/image key exposure while remaining 100% compatible with managed GDG Sprint lab (`gcplab.me`) IAM guardrails and automated Git triggers.

## ADR-005: Trilingual Support (`English` | `हिन्दी` | `Hinglish`)
- **Choice:** Support `'en' | 'hi' | 'hinglish'` (`TrilingualText`) across all UI strings, deterministic engine explanations, checklists, Tehsil/CSC fix guides, and Gemini JSON outputs. Map Hinglish Web Speech input to `en-IN` (with `hi-IN` fallback) and TTS to `en-IN`.
- **Why:** Many farmers, family helpers, and CSC operators read everyday Roman-script Hindi faster than formal Devanagari or English revenue prose.

## ADR-006: UI Reference Aesthetic ("Scan OCR" Light + Dark Card System)
- **Choice:** Adopt the clean single-column "Scan OCR" reference aesthetic: crisp white (`#FFFFFF`) and slate (`#1F2232` / `#282C3F`) card surfaces, mint-green primary actions (`#6EE787` / `#7AE582`), pastel yellow/sky/mint document status rows, and periwinkle (`#7E8CE0`) verification checkmarks, with a 1-tap Light/Dark theme switch alongside the `English | हिन्दी | Hinglish` toggle.
- **Why:** Matches the target visual reference while maintaining high outdoor contrast and `>=48px` Android/WebView touch ergonomics.

## ADR-007: Flattened Nullable Structured Schema + `ThinkingLevel.LOW` + Built-In Node Test/Eval Runner
- **Choice:** Flatten optional/blurrable scalar fields in `EXTRACTION_RESPONSE_SCHEMA` with explicit `required` arrays + `nullable: true`, set `ThinkingLevel.LOW` (`maxOutputTokens: 4096`), and run automated unit/API tests (`node --test`) plus a 16-case pure-Node PNG multimodal + prompt-injection Gemini eval (`tests/eval-gemini.ts`).
- **Why:** Prevents constrained-decoding whitespace loops (`MAX_TOKENS`) on partially blurred Indian land records, cuts OCR latency from >13s to ~5–8s, and verifies 100% defense against visual, XML, and indirect OCR prompt injections with zero heavy native test dependencies.

## ADR-008: Multer 2.5.0 Memory-Only Upload Hardening + `--no-invoker-iam-check` Public Cloud Run
- **Choice:** Pin `multer` to `2.5.0` (`@types/multer@^2.3.0`) with `memoryStorage()`, 8 MB ceiling, magic-byte validation, and `buffer.fill(0)` cleanup; expose Cloud Run publicly via `--no-invoker-iam-check` (with `--allow-unauthenticated` fallback).
- **Why:** Eliminates Multer 1.x/early-2.x multipart DoS advisories (`CVE-2026-5079`, `CVE-2026-113872`) and avoids Domain Restricted Sharing org-policy errors on `gcplab.me` projects.

## ADR-009: Phase 6 Day-2 Operations (`CLOUD_LOGGING_ONLY` CI/CD, 5xx Metric Alert & `--dry-run` Teardown)
- **Choice:** Configure `cloudbuild.yaml` with `options.logging: CLOUD_LOGGING_ONLY` and `${COMMIT_SHA:-${_IMAGE_TAG}}` tagging, monitor 5xx errors via `infra/alert-5xx.json` (`run.googleapis.com/request_count`) + LQL runbook (`infra/ops-queries.md`), and default `infra/teardown.sh` to `--dry-run` unless `--confirm` is passed.
- **Why:** Avoids extra Cloud Storage log-bucket permissions in Cloud Build, keeps observability within Cloud Logging/Monitoring free tiers ($0/month), and prevents accidental deletion of the live demo URL before sprint judging finishes.

## ADR-010: Inline `application/pdf` via `inlineData` (No Files API, No Server Rasterization)
- **Choice:** Accept official downloaded land record PDFs (`%PDF-` magic-byte verified, `/Encrypt` password-protected check, max 8 MB) via `multer@2.5.0` `memoryStorage()`, pass bytes directly to `gemini-4-hydrogen` via `inlineData: { mimeType: 'application/pdf' }`, and zero buffers (`buffer.fill(0)`) in `finally` — never using the Gemini Files API or OS binaries like `poppler`/`pdf2pic`.
- **Why:** Preserves strict RAM-only zero persistence (PDFs are never written to disk or persisted on external Google file storage), prevents native dependency bloat so the `node:24-alpine` container stays fast and slim, handles both scanned and digital multi-page RoR PDFs natively, and keeps original PDF filenames out of Cloud Logging.

## ADR-011: Bounded Transient Retry (`503`/`429`) + Optional `GEMINI_FALLBACK_MODEL` -> `MODEL_BUSY`
- **Choice:** Wrap both extraction (`analyze`) and Q&A (`ask`) Gemini calls in `runWithModelResilience()`: retry transient `503`/`UNAVAILABLE` and `429`/`RESOURCE_EXHAUSTED` errors up to 2 times on `gemini-4-hydrogen` with exponential backoff + jitter (`~700ms`, `~1500ms`) under a strict 54s total wall-time budget (headroom inside Cloud Run's 60s limit), optionally try `process.env.GEMINI_FALLBACK_MODEL` once if explicitly configured, never retry non-transient `400`/`401`/`403` errors, and surface clean HTTP `503` `MODEL_BUSY` UX while preserving the selected photo/PDF in memory for 1-tap retry.
- **Why:** Absorbs temporary high-demand spikes gracefully without hardcoding unverified model IDs or leaking raw upstream JSON/keys.
