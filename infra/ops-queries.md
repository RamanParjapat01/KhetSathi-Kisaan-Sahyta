# KhetSaathi — Phase 6 Cloud Logging Queries & CLI Runbook

Target Project: `geminisprint26del-4612` | Region: `asia-south1` | Service: `khetsaathi`

> **Zero-PII Verification Note:** `server/index.ts` and `server/gemini.ts` emit structured JSON logs containing **only** operational metadata (`requestId`, `source`, `detectedStateCode`, `ownersCount`, `missingFieldsCount`, `nameMatchStatus`, `confidence`, `stage`, `httpStatus`, `errorName`, `finishReason`, `rawTextLength`, `latencyMs`). Farmer photos, owner names, Aadhaar names, Bank Passbook names, and `GOOGLE_API_KEY` values are **never** written to `stdout`/`stderr`.

---

## 1. Quick Cloud Run Tail / Recent Logs (CLI)

Read the latest 30 service logs directly in Google Cloud Shell:

```bash
gcloud run services logs read khetsaathi --region="asia-south1" --project="geminisprint26del-4612" --limit=30 --quiet
```

---

## 2. Startup & `/api/health` Readiness Checks

**Logs Explorer LQL Filter:**
```text
resource.type="cloud_run_revision" AND
resource.labels.service_name="khetsaathi" AND
resource.labels.location="asia-south1" AND
((log_id("run.googleapis.com/stdout") AND jsonPayload.message="server_started") OR
 (log_id("run.googleapis.com/requests") AND httpRequest.requestUrl:"/api/health"))
```

**Single-Line Cloud Shell CLI Command:**
```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="khetsaathi" AND resource.labels.location="asia-south1" AND ((log_id("run.googleapis.com/stdout") AND jsonPayload.message="server_started") OR (log_id("run.googleapis.com/requests") AND httpRequest.requestUrl:"/api/health"))' --project="geminisprint26del-4612" --limit=20 --format="table(timestamp,severity,httpRequest.status,jsonPayload.message,jsonPayload.geminiKeyConfigured)" --quiet
```

---

## 3. Application & Container Errors (`severity>=ERROR`)

**Logs Explorer LQL Filter:**
```text
resource.type="cloud_run_revision" AND
resource.labels.service_name="khetsaathi" AND
resource.labels.location="asia-south1" AND
severity>=ERROR
```

**Single-Line Cloud Shell CLI Command:**
```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="khetsaathi" AND resource.labels.location="asia-south1" AND severity>=ERROR' --project="geminisprint26del-4612" --limit=25 --format="json(timestamp,severity,jsonPayload.message,jsonPayload.stage,jsonPayload.reason,jsonPayload.errorName,jsonPayload.errorMessage,jsonPayload.finishReason,jsonPayload.latencyMs)" --quiet
```

---

## 4. Gemini OCR / Q&A Latency & `analyze_failed` Diagnostics

**Logs Explorer LQL Filter:**
```text
resource.type="cloud_run_revision" AND
resource.labels.service_name="khetsaathi" AND
resource.labels.location="asia-south1" AND
log_id("run.googleapis.com/stdout") AND
(jsonPayload.message="analyze_completed" OR jsonPayload.message="analyze_failed" OR jsonPayload.message="ask_completed" OR jsonPayload.message="ask_failed")
```

**Single-Line Cloud Shell CLI Command:**
```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="khetsaathi" AND resource.labels.location="asia-south1" AND log_id("run.googleapis.com/stdout") AND (jsonPayload.message="analyze_completed" OR jsonPayload.message="analyze_failed" OR jsonPayload.message="ask_completed" OR jsonPayload.message="ask_failed")' --project="geminisprint26del-4612" --limit=25 --format="table(timestamp,severity,jsonPayload.message,jsonPayload.source,jsonPayload.detectedStateCode,jsonPayload.nameMatchStatus,jsonPayload.stage,jsonPayload.latencyMs)" --quiet
```

---

## 5. HTTP 4xx & 5xx Gateway Requests

**Logs Explorer LQL Filter:**
```text
resource.type="cloud_run_revision" AND
resource.labels.service_name="khetsaathi" AND
resource.labels.location="asia-south1" AND
log_id("run.googleapis.com/requests") AND
httpRequest.status>=400
```

**Single-Line Cloud Shell CLI Command:**
```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="khetsaathi" AND resource.labels.location="asia-south1" AND log_id("run.googleapis.com/requests") AND httpRequest.status>=400' --project="geminisprint26del-4612" --limit=25 --format="table(timestamp,httpRequest.requestMethod,httpRequest.status,httpRequest.latency,httpRequest.requestUrl)" --quiet
```

---

## 6. Live Zero-PII & Zero-Secret Log Audit Check

Run this check in Cloud Shell to confirm zero `AIza` keys or Aadhaar/Passbook field names appear in recent application stdout logs:

```bash
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="khetsaathi" AND log_id("run.googleapis.com/stdout") AND (SEARCH("AIza") OR SEARCH("aadhaarName") OR SEARCH("bankPassbookName"))' --project="geminisprint26del-4612" --limit=5 --format="json" --quiet
```
*(Expected output: `[]` — empty array confirming zero secret or PII leakage.)*

---

## 7. Cloud Monitoring 5xx Alert Policy Setup (`infra/alert-5xx.json`)

1. **Validate CLI help & create the GA AlertPolicy in Cloud Shell:**
   ```bash
   gcloud help monitoring policies create >/dev/null
   gcloud monitoring policies create --policy-from-file="infra/alert-5xx.json" --project="geminisprint26del-4612" --quiet
   ```
2. **Attach an Email Notification Channel (Important):**
   - `infra/alert-5xx.json` intentionally has no hardcoded `notificationChannels` IDs so it remains portable across projects, and `gcloud beta monitoring channels` is still in **Preview/beta**.
   - After creating the policy (or directly in Console), open **Google Cloud Console → Monitoring → Alerting → Policies → "KhetSaathi Cloud Run 5xx Error Spike" → Edit → Notifications** and attach your email notification channel so incidents notify you immediately.
3. **Managed Lab (`devstar4612@gcplab.me`) Permission Fallback:**
   - If the `gcplab.me` lab role denies `monitoring.alertPolicies.create` (`PERMISSION_DENIED`), your service still runs normally—you can monitor 5xx responses at zero cost via the **Section 5** `gcloud logging read` command above or view built-in charts under **Cloud Console → Cloud Run → `khetsaathi` → Metrics**.
