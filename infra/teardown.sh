#!/usr/bin/env bash
# ==============================================================================
# KhetSaathi — Phase 6 Safe GCP Resource Teardown Script (Google Cloud Shell)
# Project: geminisprint26del-4612 | Region: asia-south1 (Mumbai)
#
# SAFETY BY DEFAULT:
#   Running without flags (or with --dry-run) ONLY previews commands and
#   deletes NOTHING. Pass --confirm ONLY after your sprint judging/demo is over!
#
# Usage:
#   Safe preview (default):   bash infra/teardown.sh
#   Explicit dry-run:         bash infra/teardown.sh --dry-run
#   Destructive teardown:     bash infra/teardown.sh --confirm
# ==============================================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-geminisprint26del-4612}"
REGION="${REGION:-asia-south1}"
SERVICE_NAME="${SERVICE_NAME:-khetsaathi}"
AR_REPO="${AR_REPO:-khetsaathi-repo}"
SECRET_NAME="${SECRET_NAME:-khetsaathi-gemini-key}"
ALERT_DISPLAY_NAME="KhetSaathi Cloud Run 5xx Error Spike"
RUNTIME_SA_EMAIL="khetsaathi-runner@${PROJECT_ID}.iam.gserviceaccount.com"
BUILDER_SA_EMAIL="khetsaathi-builder@${PROJECT_ID}.iam.gserviceaccount.com"

MODE="dry-run"
if [[ "${1:-}" == "--confirm" ]]; then
  MODE="confirm"
elif [[ "${1:-}" == "--dry-run" || -z "${1:-}" ]]; then
  MODE="dry-run"
else
  echo "Unknown flag: ${1}"
  echo "Usage: bash infra/teardown.sh [--dry-run | --confirm]"
  exit 1
fi

echo "=============================================================================="
echo "⚠️  WARNING: TEARDOWN TARGETS PROJECT '${PROJECT_ID}' (${REGION})"
echo "   Deleting Cloud Run service '${SERVICE_NAME}' will PERMANENTLY REMOVE"
echo "   your live public demo URL, container images, and Secret Manager key!"
echo "   Do NOT run with --confirm until sprint judging is completely finished."
echo "=============================================================================="

if [[ "${MODE}" == "dry-run" ]]; then
  echo ""
  echo "=== [DRY-RUN PREVIEW MODE] Validating leaf gcloud syntax — NO resources will be deleted ==="
  gcloud help monitoring policies list >/dev/null
  gcloud help monitoring policies delete >/dev/null
  gcloud help run services delete >/dev/null
  gcloud help artifacts repositories delete >/dev/null
  gcloud help secrets delete >/dev/null
  gcloud help iam service-accounts delete >/dev/null
  echo "All leaf teardown gcloud subcommands verified."
  echo ""
  echo "# Preview of commands that WOULD run with --confirm:"
  echo "+ gcloud monitoring policies list --project=${PROJECT_ID} --filter='displayName=\"${ALERT_DISPLAY_NAME}\"' --format='value(name)' --limit=5 --quiet"
  echo "+ gcloud monitoring policies delete <POLICY_NAME> --project=${PROJECT_ID} --quiet"
  echo "+ gcloud run services delete ${SERVICE_NAME} --region=${REGION} --project=${PROJECT_ID} --quiet"
  echo "+ gcloud artifacts repositories delete ${AR_REPO} --location=${REGION} --project=${PROJECT_ID} --quiet"
  echo "+ gcloud secrets delete ${SECRET_NAME} --project=${PROJECT_ID} --quiet"
  echo "+ gcloud iam service-accounts delete ${RUNTIME_SA_EMAIL} --project=${PROJECT_ID} --quiet"
  echo "+ gcloud iam service-accounts delete ${BUILDER_SA_EMAIL} --project=${PROJECT_ID} --quiet"
  echo ""
  echo "Dry-run complete. Nothing was deleted. Pass '--confirm' to execute teardown."
  exit 0
fi

# ------------------------------------------------------------------------------
# Confirmed Execution Path (--confirm)
# ------------------------------------------------------------------------------
echo ""
echo "Proceeding with --confirm teardown in project ${PROJECT_ID}..."

# 1. Delete Cloud Monitoring 5xx Alert Policies (if created)
echo ""
echo "# 1. Check and delete Cloud Monitoring alert policy (${ALERT_DISPLAY_NAME})"
POLICY_NAMES="$(gcloud monitoring policies list \
  --project="${PROJECT_ID}" \
  --filter="displayName=\"${ALERT_DISPLAY_NAME}\"" \
  --format="value(name)" \
  --limit=5 \
  --quiet 2>/dev/null || true)"

if [[ -n "${POLICY_NAMES}" ]]; then
  while IFS= read -r policy_id; do
    [[ -z "${policy_id}" ]] && continue
    echo "+ gcloud monitoring policies delete ${policy_id} --project=${PROJECT_ID} --quiet"
    gcloud monitoring policies delete "${policy_id}" --project="${PROJECT_ID}" --quiet || true
  done <<< "${POLICY_NAMES}"
else
  echo "  -> No matching alert policy found (skipping)."
fi

# 2. Delete Cloud Run Service (removes public URL)
echo ""
echo "# 2. Delete Cloud Run service (${SERVICE_NAME}) in ${REGION}"
if gcloud run services describe "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "+ gcloud run services delete ${SERVICE_NAME} --region=${REGION} --project=${PROJECT_ID} --quiet"
  gcloud run services delete "${SERVICE_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --quiet
else
  echo "  -> Cloud Run service ${SERVICE_NAME} not found (skipping)."
fi

# 3. Delete Artifact Registry Repository & all stored container images
echo ""
echo "# 3. Delete Artifact Registry repository (${AR_REPO}) in ${REGION}"
if gcloud artifacts repositories describe "${AR_REPO}" --location="${REGION}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "+ gcloud artifacts repositories delete ${AR_REPO} --location=${REGION} --project=${PROJECT_ID} --quiet"
  gcloud artifacts repositories delete "${AR_REPO}" --location="${REGION}" --project="${PROJECT_ID}" --quiet
else
  echo "  -> Artifact Registry repository ${AR_REPO} not found (skipping)."
fi

# 4. Delete Secret Manager Secret & all versions
echo ""
echo "# 4. Delete Secret Manager secret (${SECRET_NAME})"
if gcloud secrets describe "${SECRET_NAME}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "+ gcloud secrets delete ${SECRET_NAME} --project=${PROJECT_ID} --quiet"
  gcloud secrets delete "${SECRET_NAME}" --project="${PROJECT_ID}" --quiet
else
  echo "  -> Secret ${SECRET_NAME} not found (skipping)."
fi

# 5. Delete custom Service Accounts (best-effort under lab IAM)
echo ""
echo "# 5. Delete custom service accounts (${RUNTIME_SA_EMAIL}, ${BUILDER_SA_EMAIL})"
for sa_email in "${RUNTIME_SA_EMAIL}" "${BUILDER_SA_EMAIL}"; do
  if gcloud iam service-accounts describe "${sa_email}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
    echo "+ gcloud iam service-accounts delete ${sa_email} --project=${PROJECT_ID} --quiet"
    gcloud iam service-accounts delete "${sa_email}" --project="${PROJECT_ID}" --quiet || \
      echo "  -> Note: Could not delete ${sa_email} under lab permissions (service accounts incur $0.00 cost)."
  else
    echo "  -> Service account ${sa_email} not found (skipping)."
  fi
done

echo ""
echo "=============================================================================="
echo "✅ KHETSAATHI TEARDOWN COMPLETE FOR PROJECT: ${PROJECT_ID}"
echo "=============================================================================="
