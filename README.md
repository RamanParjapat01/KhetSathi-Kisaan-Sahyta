# KhetSaathi (खेतसाथी)

> **"Photo in, eligibility and fixes out."**  
> Trilingual (`English` | `हिन्दी` | `Hinglish`) AI land record checker and scheme eligibility assistant for Indian farmers — built & deployed on **Google Cloud Run** for **Open Innovation, AI for India (GDG Gemini 4 Sprint)**.

## Status — All 6 Phases Complete ✅
- **Phase 1 (Design):** Architecture, trilingual schema (`en` | `hi` | `hinglish`), Scan-OCR Light/Dark UI spec, and $5/month FinOps model approved.
- **Phase 2 (Bootstrap Infra):** `infra/setup.sh` provisioned APIs, `khetsaathi-runner` runtime SA, `khetsaathi-repo` Artifact Registry (3-image retention), and `khetsaathi-gemini-key` in Secret Manager.
- **Phase 3 (Build Locally):** Full React 19 + Express + `@google/genai` (`gemini-4-hydrogen`) + Photo (JPG/PNG/WebP) & native PDF upload + deterministic 2-scheme rules engine + `nativeBridge` + multi-stage `Dockerfile`.
- **Phase 4 (Test & Eval):** Automated unit/parser/API tests (`npm test`) and live Gemini multimodal, PDF & prompt-injection evaluations (`npm run eval`).
- **Phase 5 (Deploy):** Live on Google Cloud Run in `asia-south1` (`geminisprint26del-4612`).
- **Phase 6 (Operate):** Cloud Logging runbook (`infra/ops-queries.md`), 5xx AlertPolicy (`infra/alert-5xx.json`), CI/CD (`cloudbuild.yaml`), and safe `--dry-run` teardown (`infra/teardown.sh`).

---

## Architecture & Cost Envelope ($5.00/mo Hard Cap)
- **Single Container on Cloud Run (`asia-south1`):** `min-instances=0`, `max-instances=2`, `1 vCPU`, `512Mi` RAM, `--no-invoker-iam-check`.
- **Zero-Exposure AI Key & Transient Resilience:** `@google/genai` (`gemini-4-hydrogen`, `ThinkingLevel.LOW`) runs strictly inside `server/` reading `GOOGLE_API_KEY` from Secret Manager (`khetsaathi-gemini-key:latest`) via `khetsaathi-runner@geminisprint26del-4612.iam.gserviceaccount.com`. Includes bounded retry (`2x` exponential backoff + jitter within a 54s budget) on transient `503`/`429` spikes, optional env-configured `GEMINI_FALLBACK_MODEL`, and clean `MODEL_BUSY` (`503`) 1-tap retry UX without dropping the selected photo/PDF.
- **100% Stateless Privacy & Dual Upload Modes (Photo + PDF):** Explicit **Upload Photo (JPG/PNG/WebP)** vs. **Upload PDF (`.pdf`)** selector on the Scan screen. Patched `multer@2.5.0` RAM-only (`<=8 MB`) upload + magic-byte validation (`%PDF-`, JPEG, PNG, WebP) + encrypted-PDF rejection + `inlineData` native Gemini PDF parsing (zero Files API, zero `poppler`/`pdf2pic`) + `buffer.fill(0)` cleanup; zero Firestore, zero Cloud Storage, zero `localStorage`, and zero filenames or PII in Cloud Logging.
- **Strictly 2 Sprint Deck Schemes:** **Crop Insurance (PMFBY)** and **Input Support** (*transparent illustrative rules badged to verify on your official State Agriculture Portal*).
- **Monthly Cost Envelope:** **$0.00/month** when idle (scales to zero, free-tier Secret Manager/Artifact Registry/Logging) and **~$0.00–$0.25/month** for typical sprint/demo traffic (~500 checks), well inside the **$5.00 USD/month** hard cap.

---

## Project Structure
```text
KhetSathi/
├── client/                     # Mobile-first React 19 Scan-OCR UI + nativeBridge + trilingual i18n
├── server/                     # Express API, stateless @google/genai OCR/Q&A, 2-scheme rulesEngine
├── shared/                     # Unified Trilingual types, 36 States/UTs, 3 sample presets
├── tests/
│   ├── core.test.ts            # Automated unit, parser, PDF/image security & HTTP API tests
│   └── eval-gemini.ts          # 18-case live Gemini multimodal, PDF & prompt-injection eval suite
├── infra/
│   ├── setup.sh                # Phase 2: Idempotent GCP bootstrap
│   ├── ar-cleanup-policy.json  # Artifact Registry 3-image retention policy
│   ├── deploy.sh               # Phase 5: Cloud Build + Cloud Run deploy & live smoke tests
│   ├── ops-queries.md          # Phase 6: Cloud Logging LQL queries & CLI runbook
│   ├── alert-5xx.json          # Phase 6: Cloud Monitoring 5xx MetricThreshold AlertPolicy
│   └── teardown.sh             # Phase 6: Safe cleanup (--dry-run default, requires --confirm)
├── Dockerfile                  # Multi-stage non-root node:24-alpine container (0.0.0.0:$PORT)
├── cloudbuild.yaml             # Phase 6: Automated CI/CD pipeline (CLOUD_LOGGING_ONLY)
├── DECISIONS.md                # Architectural decisions & trade-offs (ADR-001 to ADR-009)
└── README.md                   # Complete setup, test, deploy, ops & APK wrapper guide
```

---

## Local Development, Testing & Evaluation

```powershell
npm install
npm test          # Unit, parser, PDF/image security & HTTP API tests (~2s, 0 API tokens)
npm run eval      # 18-case live Gemini 4 Hydrogen multimodal, PDF & prompt-injection evals
npm run build
npm start         # Local production preview at http://localhost:8080
```

---

## Cloud Deployment & CI/CD (Google Cloud Shell)

### Manual One-Step Deploy (`infra/deploy.sh`)
```bash
chmod +x infra/deploy.sh
bash infra/deploy.sh --dry-run
bash infra/deploy.sh
```

### Automated CI/CD Pipeline (`cloudbuild.yaml`)
Run directly from Cloud Shell or attach to a GitHub Cloud Build Trigger on `^main$`:
```bash
gcloud builds submit --config="cloudbuild.yaml" --project="geminisprint26del-4612" .
```

---

## Day-2 Operations, Alerting & Teardown (Phase 6)

1. **Inspect Live Logs & Zero-PII Audit:** Follow copy-paste queries in [`infra/ops-queries.md`](./infra/ops-queries.md):
   ```bash
   gcloud run services logs read khetsaathi --region="asia-south1" --project="geminisprint26del-4612" --limit=30 --quiet
   ```
2. **Create 5xx Error Spike Alert Policy (`infra/alert-5xx.json`):**
   ```bash
   gcloud monitoring policies create --policy-from-file="infra/alert-5xx.json" --project="geminisprint26del-4612" --quiet
   ```
   *(Then attach your email channel in **Cloud Console → Monitoring → Alerting → Edit notification channels**.)*
3. **Safe Resource Teardown (ONLY after sprint judging completes):**
   ```bash
   chmod +x infra/teardown.sh
   bash infra/teardown.sh --dry-run   # Safe preview (deletes nothing)
   # bash infra/teardown.sh --confirm # Permanently deletes Cloud Run URL, AR repo & Secret
   ```

---

## React Native WebView APK Wrapper Handoff

To wrap KhetSaathi into an Android `.apk` using `react-native-webview`:

1. **Recommended Mode A — Load Deployed Cloud Run HTTPS URL Directly:**
   ```tsx
   <WebView
     source={{ uri: 'https://<YOUR-CLOUD-RUN-SERVICE-URL>' }}
     mediaPlaybackRequiresUserAction={false}
     allowsInlineMediaPlayback
     onMessage={(event) => {
       const msg = JSON.parse(event.nativeEvent.data);
       // Optional native handlers for msg.type:
       // 'PICK_IMAGE' / 'PICK_PDF' -> reply with window.postMessage(JSON.stringify({ type: 'IMAGE_PICKED' | 'PDF_PICKED', base64, mimeType, fileName }))
       // 'START_SPEECH_INPUT' -> reply with { type: 'SPEECH_RESULT', transcript }
       // 'SPEAK_TEXT' / 'STOP_SPEECH' -> native TTS (expo-speech / react-native-tts)
       // 'SHARE_SUMMARY' -> native Android Share sheet with msg.plainText / msg.html
     }}
   />
   ```
2. **Mode B — Bundle Static `dist/public` Assets Inside APK Pointing to Cloud Run API:**
   - Build frontend with `VITE_API_BASE_URL=https://<YOUR-CLOUD-RUN-SERVICE-URL> npm run build:client` (or inject `window.__KHETSAATHI_API_BASE_URL__ = "https://<YOUR-CLOUD-RUN-SERVICE-URL>";` via `injectedJavaScriptBeforeContentLoaded` on `<WebView />`).
   - Never embed `GOOGLE_API_KEY` inside the React Native app or `VITE_*` variables—all Gemini calls remain strictly on Cloud Run.
