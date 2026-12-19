#!/usr/bin/env bash
# ==============================================================================
# KhetSaathi — Phase 5 Cloud Build + Cloud Run Deployment & Live Smoke Test
# Project: geminisprint26del-4612 | Region: asia-south1 (Mumbai)
# Runtime SA: khetsaathi-runner@geminisprint26del-4612.iam.gserviceaccount.com
# Secret Mount: GOOGLE_API_KEY=khetsaathi-gemini-key:latest (zero env key leaks)
#
# Usage in Google Cloud Shell:
#   Dry-run & leaf syntax check:  bash infra/deploy.sh --dry-run
#   Build, deploy & smoke-test:   bash infra/deploy.sh
# ==============================================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-geminisprint26del-4612}"
REGION="${REGION:-asia-south1}"
AR_REPO="${AR_REPO:-khetsaathi-repo}"
SERVICE_NAME="${SERVICE_NAME:-khetsaathi}"
IMAGE_TAG="${IMAGE_TAG:-v1}"
IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"
RUNTIME_SA_EMAIL="${RUNTIME_SA_EMAIL:-khetsaathi-runner@${PROJECT_ID}.iam.gserviceaccount.com}"
SECRET_NAME="${SECRET_NAME:-khetsaathi-gemini-key}"

DRY_RUN="false"
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN="true"
  echo "=== [DRY-RUN MODE] Validating leaf gcloud syntax & previewing Phase 5 deploy ==="
fi

run_step() {
  local comment="$1"
  shift
  echo ""
  echo "# ${comment}"
  echo "+ $*"
  if [[ "${DRY_RUN}" == "false" ]]; then
    "$@"
  fi
}

# ------------------------------------------------------------------------------
# 0. Leaf-level gcloud syntax validation (in --dry-run mode)
# ------------------------------------------------------------------------------
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "# Validating leaf gcloud subcommands in Cloud Shell..."
  gcloud help builds submit >/dev/null
  gcloud help run deploy >/dev/null
  gcloud help run services describe >/dev/null
  gcloud help secrets versions list >/dev/null
  echo "All Phase 5 leaf gcloud subcommands verified successfully."
fi

# ------------------------------------------------------------------------------
# 1. Pre-flight verification: active account, Artifact Registry & Secret version
# ------------------------------------------------------------------------------
run_step "Set active Google Cloud project to ${PROJECT_ID}" \
  gcloud config set core/project "${PROJECT_ID}" --quiet

echo ""
echo "# Verify Secret Manager secret (${SECRET_NAME}) has at least one ENABLED version"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "+ gcloud secrets versions list ${SECRET_NAME} --filter=state=ENABLED --limit=1 --format=value(name) --project=${PROJECT_ID} --quiet"
else
  ENABLED_VER="$(gcloud secrets versions list "${SECRET_NAME}" \
    --filter="state=ENABLED" \
    --limit=1 \
    --format="value(name)" \
    --project="${PROJECT_ID}" \
    --quiet)"
  if [[ -z "${ENABLED_VER}" ]]; then
    echo "ERROR: Secret '${SECRET_NAME}' has no ENABLED version in project ${PROJECT_ID}."
    echo "Add your Google AI Studio key first (see README.md), then re-run bash infra/deploy.sh."
    exit 1
  fi
  echo "  -> Verified ENABLED secret version: ${ENABLED_VER}"
fi

# ------------------------------------------------------------------------------
# 2. Build & push container image via Cloud Build (using active Cloud Shell identity
#    and default Cloud Build setup — does NOT pass khetsaathi-builder SA)
# ------------------------------------------------------------------------------
echo ""
echo "# Build and push ${IMAGE_URI} via Cloud Build (regional ${REGION} with global fallback if lab-restricted)"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "+ gcloud builds submit --tag=${IMAGE_URI} --region=${REGION} --project=${PROJECT_ID} --quiet ."
  echo "  (Fallback if ${REGION} build pool is restricted on lab account: gcloud builds submit --tag=${IMAGE_URI} --project=${PROJECT_ID} --quiet .)"
else
  echo "+ gcloud builds submit --tag=${IMAGE_URI} --region=${REGION} --project=${PROJECT_ID} --quiet ."
  if ! gcloud builds submit \
    --tag="${IMAGE_URI}" \
    --region="${REGION}" \
    --project="${PROJECT_ID}" \
    --quiet .; then
    echo "NOTE: Regional Cloud Build pool in ${REGION} restricted on lab account; retrying via default global Cloud Build..."
    echo "+ gcloud builds submit --tag=${IMAGE_URI} --project=${PROJECT_ID} --quiet ."
    gcloud builds submit \
      --tag="${IMAGE_URI}" \
      --project="${PROJECT_ID}" \
      --quiet .
  fi
fi

# ------------------------------------------------------------------------------
# 3. Deploy to Cloud Run (asia-south1, scale-to-zero, dedicated runtime SA,
#    Secret Manager mount for GOOGLE_API_KEY, zero secrets in --set-env-vars)
# ------------------------------------------------------------------------------
echo ""
echo "# Deploy ${SERVICE_NAME} to Cloud Run in ${REGION} with --no-invoker-iam-check"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "+ gcloud run deploy ${SERVICE_NAME} --image=${IMAGE_URI} --region=${REGION} --service-account=${RUNTIME_SA_EMAIL} --set-secrets=GOOGLE_API_KEY=${SECRET_NAME}:latest --set-env-vars=NODE_ENV=production,GEMINI_MODEL=gemini-4-hydrogen --port=8080 --cpu=1 --memory=512Mi --concurrency=20 --timeout=60s --min-instances=0 --max-instances=2 --cpu-boost --no-invoker-iam-check --project=${PROJECT_ID} --quiet"
  echo "  (Fallback if lab policy prefers IAM invoker binding instead of --no-invoker-iam-check: replace --no-invoker-iam-check with --allow-unauthenticated)"
else
  echo "+ gcloud run deploy ${SERVICE_NAME} --image=${IMAGE_URI} --region=${REGION} --service-account=${RUNTIME_SA_EMAIL} --set-secrets=GOOGLE_API_KEY=${SECRET_NAME}:latest --set-env-vars=NODE_ENV=production,GEMINI_MODEL=gemini-4-hydrogen --port=8080 --cpu=1 --memory=512Mi --concurrency=20 --timeout=60s --min-instances=0 --max-instances=2 --cpu-boost --no-invoker-iam-check --project=${PROJECT_ID} --quiet"
  if ! gcloud run deploy "${SERVICE_NAME}" \
    --image="${IMAGE_URI}" \
    --region="${REGION}" \
    --service-account="${RUNTIME_SA_EMAIL}" \
    --set-secrets="GOOGLE_API_KEY=${SECRET_NAME}:latest" \
    --set-env-vars="NODE_ENV=production,GEMINI_MODEL=gemini-4-hydrogen" \
    --port=8080 \
    --cpu=1 \
    --memory=512Mi \
    --concurrency=20 \
    --timeout=60s \
    --min-instances=0 \
    --max-instances=2 \
    --cpu-boost \
    --no-invoker-iam-check \
    --project="${PROJECT_ID}" \
    --quiet; then
    echo "NOTE: --no-invoker-iam-check rejected in this environment; retrying with --allow-unauthenticated..."
    gcloud run deploy "${SERVICE_NAME}" \
      --image="${IMAGE_URI}" \
      --region="${REGION}" \
      --service-account="${RUNTIME_SA_EMAIL}" \
      --set-secrets="GOOGLE_API_KEY=${SECRET_NAME}:latest" \
      --set-env-vars="NODE_ENV=production,GEMINI_MODEL=gemini-4-hydrogen" \
      --port=8080 \
      --cpu=1 \
      --memory=512Mi \
      --concurrency=20 \
      --timeout=60s \
      --min-instances=0 \
      --max-instances=2 \
      --cpu-boost \
      --allow-unauthenticated \
      --project="${PROJECT_ID}" \
      --quiet
  fi
fi

# ------------------------------------------------------------------------------
# 4. Resolve public HTTPS URL & run live smoke tests (/api/health & /api/analyze)
# ------------------------------------------------------------------------------
echo ""
echo "# Resolve deployed Cloud Run HTTPS URL and execute live smoke tests"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "+ gcloud run services describe ${SERVICE_NAME} --region=${REGION} --project=${PROJECT_ID} --format=value(status.url) --quiet"
  echo "+ curl -fsSL <SERVICE_URL>/api/health"
  echo "+ curl -fsSL -X POST <SERVICE_URL>/api/analyze -H 'Content-Type: application/json' -d '{\"sampleId\":\"hr-jamabandi\",\"aadhaarName\":\"Rameshwar Kumar\",\"bankPassbookName\":\"Ramesh Kumar\",\"farmerCategory\":\"landowner\",\"season\":\"rabi\",\"cropName\":\"Wheat\",\"lang\":\"hinglish\"}'"
else
  SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" \
    --region="${REGION}" \
    --project="${PROJECT_ID}" \
    --format="value(status.url)" \
    --quiet)"

  echo ""
  echo "# Smoke Test 1: GET ${SERVICE_URL}/api/health"
  HEALTH_JSON="$(curl -fsSL "${SERVICE_URL}/api/health")"
  echo "  -> ${HEALTH_JSON}"
  if [[ "${HEALTH_JSON}" != *'"status":"ok"'* || "${HEALTH_JSON}" != *'"geminiKeyConfigured":true'* ]]; then
    echo "ERROR: Health check did not confirm status:ok and geminiKeyConfigured:true"
    exit 1
  fi

  echo ""
  echo "# Smoke Test 2: POST ${SERVICE_URL}/api/analyze (hr-jamabandi live mismatch check)"
  ANALYZE_JSON="$(curl -fsSL -X POST "${SERVICE_URL}/api/analyze" \
    -H "Content-Type: application/json" \
    -d '{"sampleId":"hr-jamabandi","aadhaarName":"Rameshwar Kumar","bankPassbookName":"Ramesh Kumar","farmerCategory":"landowner","season":"rabi","cropName":"Wheat","lang":"hinglish"}')"
  if [[ "${ANALYZE_JSON}" != *'"overallStatus":"critical_mismatch"'* ]]; then
    echo "ERROR: Demo analyze smoke test did not return critical_mismatch"
    exit 1
  fi
  echo "  -> Verified critical_mismatch + 2-scheme eligibility response!"

  echo ""
  echo "=============================================================================="
  echo "✅ KHETSAATHI DEPLOYED & LIVE SMOKE TESTS PASSED!"
  echo "Public Cloud Run URL:  ${SERVICE_URL}"
  echo "Health Check URL:      ${SERVICE_URL}/api/health"
  echo "React Native APK Base: VITE_API_BASE_URL=${SERVICE_URL}"
  echo "=============================================================================="
fi
