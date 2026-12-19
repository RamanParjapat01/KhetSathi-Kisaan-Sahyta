#!/usr/bin/env bash
# ==============================================================================
# KhetSaathi — Phase 2 Idempotent GCP Infrastructure Bootstrap (Google Cloud Shell)
# Target Project: geminisprint26del-4612 | Region: asia-south1 (Mumbai)
# Usage:
#   Dry-run & CLI syntax check:  bash infra/setup.sh --dry-run
#   Apply idempotent bootstrap:  bash infra/setup.sh
# ==============================================================================
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-geminisprint26del-4612}"
REGION="${REGION:-asia-south1}"
AR_REPO="khetsaathi-repo"
SECRET_NAME="khetsaathi-gemini-key"
RUNTIME_SA_NAME="khetsaathi-runner"
BUILDER_SA_NAME="khetsaathi-builder"
BUDGET_DISPLAY_NAME="khetsaathi-5usd-monthly-cap"

RUNTIME_SA_EMAIL="${RUNTIME_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
BUILDER_SA_EMAIL="${BUILDER_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLEANUP_POLICY_FILE="${SCRIPT_DIR}/ar-cleanup-policy.json"

DRY_RUN="false"
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN="true"
  echo "=== [DRY-RUN MODE] Validating leaf gcloud syntax & previewing commands ==="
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
# 0. Pre-flight leaf-command syntax verification (runs in --dry-run mode)
# ------------------------------------------------------------------------------
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "# Verifying gcloud CLI availability and leaf subcommand syntax..."
  gcloud version
  gcloud help services enable >/dev/null
  gcloud help iam service-accounts create >/dev/null
  gcloud help artifacts repositories create >/dev/null
  gcloud help artifacts repositories set-cleanup-policies >/dev/null
  gcloud help secrets create >/dev/null
  gcloud help secrets add-iam-policy-binding >/dev/null
  gcloud help secrets versions add >/dev/null
  gcloud help billing budgets create >/dev/null
  echo "All leaf gcloud subcommands verified successfully."
fi

# ------------------------------------------------------------------------------
# 1. Configure active project and default Cloud Run region
# ------------------------------------------------------------------------------
run_step "Set active Google Cloud project to ${PROJECT_ID}" \
  gcloud config set core/project "${PROJECT_ID}" --quiet

run_step "Set default Cloud Run region to ${REGION} (Mumbai)" \
  gcloud config set run/region "${REGION}" --quiet

# ------------------------------------------------------------------------------
# 2. Enable only the required Google Cloud APIs
# ------------------------------------------------------------------------------
run_step "Enable Cloud Run, Artifact Registry, Cloud Build, Secret Manager, IAM, Billing Budgets & Observability APIs" \
  gcloud services enable \
    run.googleapis.com \
    artifactregistry.googleapis.com \
    cloudbuild.googleapis.com \
    secretmanager.googleapis.com \
    iam.googleapis.com \
    cloudresourcemanager.googleapis.com \
    billingbudgets.googleapis.com \
    logging.googleapis.com \
    monitoring.googleapis.com \
    --project="${PROJECT_ID}" \
    --quiet

# ------------------------------------------------------------------------------
# 3. Create dedicated least-privilege Service Accounts (idempotent)
# ------------------------------------------------------------------------------
echo ""
echo "# Check if Cloud Run runtime service account (${RUNTIME_SA_EMAIL}) already exists"
if [[ "${DRY_RUN}" == "false" ]] && gcloud iam service-accounts describe "${RUNTIME_SA_EMAIL}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "  -> Exists: ${RUNTIME_SA_EMAIL} (skipping create)"
else
  run_step "Create dedicated least-privilege Cloud Run runtime service account (${RUNTIME_SA_NAME})" \
    gcloud iam service-accounts create "${RUNTIME_SA_NAME}" \
      --display-name="KhetSaathi Cloud Run Runtime SA" \
      --description="Least-privilege runtime identity for KhetSaathi (Secret Manager read-only on single key)" \
      --project="${PROJECT_ID}" \
      --quiet
fi

echo ""
echo "# Check if Cloud Build deployer service account (${BUILDER_SA_EMAIL}) already exists"
if [[ "${DRY_RUN}" == "false" ]] && gcloud iam service-accounts describe "${BUILDER_SA_EMAIL}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "  -> Exists: ${BUILDER_SA_EMAIL} (skipping create)"
else
  run_step "Create dedicated least-privilege Cloud Build service account (${BUILDER_SA_NAME})" \
    gcloud iam service-accounts create "${BUILDER_SA_NAME}" \
      --display-name="KhetSaathi Cloud Build Deployer SA" \
      --description="Least-privilege CI/CD identity for building container images and deploying Cloud Run" \
      --project="${PROJECT_ID}" \
      --quiet
fi

# ------------------------------------------------------------------------------
# 4. Datastores & Cloud Storage Buckets (Intentional Zero-Persistence Guardrail)
# ------------------------------------------------------------------------------
echo ""
echo "# Skipping app Cloud Storage buckets and Firestore/SQL datastores by design (ADR-003):"
echo "# Farmer land records and Aadhaar/Passbook names are processed 100% in RAM ($0.00 storage cost)."

# ------------------------------------------------------------------------------
# 5. Create Artifact Registry Docker repository + free-tier cleanup policy
# ------------------------------------------------------------------------------
echo ""
echo "# Check if Artifact Registry Docker repository (${AR_REPO}) exists in ${REGION}"
if [[ "${DRY_RUN}" == "false" ]] && gcloud artifacts repositories describe "${AR_REPO}" --location="${REGION}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "  -> Exists: ${AR_REPO} in ${REGION} (skipping create)"
else
  run_step "Create Artifact Registry Docker repository (${AR_REPO}) in ${REGION}" \
    gcloud artifacts repositories create "${AR_REPO}" \
      --repository-format=docker \
      --location="${REGION}" \
      --description="Docker images for KhetSaathi Cloud Run web + API service" \
      --project="${PROJECT_ID}" \
      --quiet
fi

run_step "Preview Artifact Registry cleanup policy (--dry-run) to keep latest 3 images (<0.5 GB free tier)" \
  gcloud artifacts repositories set-cleanup-policies "${AR_REPO}" \
    --location="${REGION}" \
    --policy="${CLEANUP_POLICY_FILE}" \
    --project="${PROJECT_ID}" \
    --dry-run \
    --quiet

run_step "Apply Artifact Registry cleanup policy (--no-dry-run) on ${AR_REPO}" \
  gcloud artifacts repositories set-cleanup-policies "${AR_REPO}" \
    --location="${REGION}" \
    --policy="${CLEANUP_POLICY_FILE}" \
    --project="${PROJECT_ID}" \
    --no-dry-run \
    --quiet

# ------------------------------------------------------------------------------
# 6. Create empty Secret Manager secret + resource-scoped IAM binding ONLY
#    (NEVER place any API key value inside scripts, env vars, or repo files!)
# ------------------------------------------------------------------------------
echo ""
echo "# Check if Secret Manager secret (${SECRET_NAME}) already exists"
if [[ "${DRY_RUN}" == "false" ]] && gcloud secrets describe "${SECRET_NAME}" --project="${PROJECT_ID}" --quiet >/dev/null 2>&1; then
  echo "  -> Exists: ${SECRET_NAME} (skipping create)"
else
  run_step "Create empty Secret Manager secret (${SECRET_NAME}) with automatic replication" \
    gcloud secrets create "${SECRET_NAME}" \
      --replication-policy="automatic" \
      --labels="app=khetsaathi,env=prod" \
      --project="${PROJECT_ID}" \
      --quiet
fi

run_step "Grant runtime SA (${RUNTIME_SA_NAME}) secretAccessor ONLY on secret ${SECRET_NAME}" \
  gcloud secrets add-iam-policy-binding "${SECRET_NAME}" \
    --member="serviceAccount:${RUNTIME_SA_EMAIL}" \
    --role="roles/secretmanager.secretAccessor" \
    --project="${PROJECT_ID}" \
    --quiet

# ------------------------------------------------------------------------------
# 7. Bind least-privilege CI/CD roles to khetsaathi-builder SA
# ------------------------------------------------------------------------------
run_step "Grant builder SA (${BUILDER_SA_NAME}) writer access ONLY on Artifact Registry repo ${AR_REPO}" \
  gcloud artifacts repositories add-iam-policy-binding "${AR_REPO}" \
    --location="${REGION}" \
    --member="serviceAccount:${BUILDER_SA_EMAIL}" \
    --role="roles/artifactregistry.writer" \
    --project="${PROJECT_ID}" \
    --quiet

run_step "Grant builder SA (${BUILDER_SA_NAME}) permission to attach ONLY runtime SA (${RUNTIME_SA_NAME})" \
  gcloud iam service-accounts add-iam-policy-binding "${RUNTIME_SA_EMAIL}" \
    --member="serviceAccount:${BUILDER_SA_EMAIL}" \
    --role="roles/iam.serviceAccountUser" \
    --project="${PROJECT_ID}" \
    --quiet

run_step "Grant builder SA (${BUILDER_SA_NAME}) Cloud Logging write access for build logs" \
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${BUILDER_SA_EMAIL}" \
    --role="roles/logging.logWriter" \
    --condition=None \
    --quiet

run_step "Grant builder SA (${BUILDER_SA_NAME}) Storage Object Viewer for Cloud Build source staging" \
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${BUILDER_SA_EMAIL}" \
    --role="roles/storage.objectViewer" \
    --condition=None \
    --quiet

run_step "Grant builder SA (${BUILDER_SA_NAME}) Cloud Run Admin to deploy public service (--no-invoker-iam-check)" \
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${BUILDER_SA_EMAIL}" \
    --role="roles/run.admin" \
    --condition=None \
    --quiet

# ------------------------------------------------------------------------------
# 8. Configure $5/month Hard-Cap Cloud Billing Budget Alerts (50%, 90%, 100%)
# ------------------------------------------------------------------------------
echo ""
echo "# Resolve linked Billing Account and Project Number for ${PROJECT_ID}"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "+ gcloud billing projects describe ${PROJECT_ID} --format='value(billingAccountName)' --quiet"
  echo "+ gcloud billing budgets create --billing-account=<BILLING_ACCOUNT_ID> --display-name=${BUDGET_DISPLAY_NAME} --budget-amount=5USD --filter-projects=projects/<PROJECT_NUMBER> --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0 --quiet"
else
  PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format="value(projectNumber)" --quiet)"
  BILLING_ACCOUNT_NAME="$(gcloud billing projects describe "${PROJECT_ID}" --format="value(billingAccountName)" --quiet || true)"
  BILLING_ACCOUNT_ID="${BILLING_ACCOUNT_NAME#billingAccounts/}"

  if [[ -z "${BILLING_ACCOUNT_ID}" ]]; then
    echo "WARNING: Could not read billingAccountName for ${PROJECT_ID}. Verify billing is linked in Cloud Console."
  else
    EXISTING_BUDGET="$(gcloud billing budgets list \
      --billing-account="${BILLING_ACCOUNT_ID}" \
      --filter="displayName=${BUDGET_DISPLAY_NAME}" \
      --limit=1 \
      --format="value(name)" \
      --quiet 2>/dev/null || true)"

    if [[ -n "${EXISTING_BUDGET}" ]]; then
      echo "  -> Exists: Budget ${BUDGET_DISPLAY_NAME} (${EXISTING_BUDGET}) (skipping create)"
    else
      CURRENCY_CODE="$(gcloud billing accounts describe "${BILLING_ACCOUNT_ID}" --format="value(currencyCode)" --quiet 2>/dev/null || echo "USD")"
      if [[ "${CURRENCY_CODE}" == "INR" ]]; then
        BUDGET_AMOUNT="425INR"
        echo "  -> Detected INR billing account; setting budget cap to ${BUDGET_AMOUNT} (~5 USD)."
      else
        BUDGET_AMOUNT="5${CURRENCY_CODE}"
      fi

      echo "# Create monthly project budget (${BUDGET_AMOUNT}) with alerts at 50%, 90%, and 100%"
      echo "+ gcloud billing budgets create --billing-account=${BILLING_ACCOUNT_ID} --display-name=${BUDGET_DISPLAY_NAME} --budget-amount=${BUDGET_AMOUNT} --filter-projects=projects/${PROJECT_NUMBER} --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0 --quiet"
      if ! gcloud billing budgets create \
        --billing-account="${BILLING_ACCOUNT_ID}" \
        --display-name="${BUDGET_DISPLAY_NAME}" \
        --budget-amount="${BUDGET_AMOUNT}" \
        --filter-projects="projects/${PROJECT_NUMBER}" \
        --threshold-rule=percent=0.5 \
        --threshold-rule=percent=0.9 \
        --threshold-rule=percent=1.0 \
        --quiet; then
        echo "NOTE: Billing account ${BILLING_ACCOUNT_ID} did not allow CLI budget creation (common on shared Sprint credit accounts)."
        echo "      You can confirm/view project credit alerts at: https://console.cloud.google.com/billing"
      fi
    fi
  fi
fi

# ------------------------------------------------------------------------------
# 9. Pause & Print Exact Manual Command to Add Gemini API Key Version
# ------------------------------------------------------------------------------
echo ""
echo "=============================================================================="
echo "PHASE 2 INFRA BOOTSTRAP COMPLETE FOR PROJECT: ${PROJECT_ID} (${REGION})"
echo "=============================================================================="
echo "IMPORTANT: Secret '${SECRET_NAME}' was created EMPTY with zero API key values in code."
echo "Run the commands below manually in Cloud Shell to store your Google AI Studio"
echo "Gemini API key securely (hidden input, no trailing newline, no bash_history leak):"
echo ""
echo "  read -r -s -p 'Paste Google AI Studio API Key: ' GEMINI_KEY && echo"
echo "  printf '%s' \"\${GEMINI_KEY}\" | gcloud secrets versions add ${SECRET_NAME} \\"
echo "    --data-file=- \\"
echo "    --project=\"${PROJECT_ID}\" \\"
echo "    --quiet"
echo "  unset GEMINI_KEY"
echo ""
echo "Verify a secret version is ENABLED (without printing the secret value):"
echo "  gcloud secrets versions list ${SECRET_NAME} --project=\"${PROJECT_ID}\" --limit=5"
echo "=============================================================================="
