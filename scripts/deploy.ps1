<#
.SYNOPSIS
  One-command Google Cloud setup & Cloud Run deploy for Roshni (DevFest Pakistan 2026 Buildathon).
.EXAMPLE
  .\scripts\deploy.ps1 -ProjectId "your-credited-project-id" -Region "us-central1"
#>
param(
  [Parameter(Mandatory=$true)][string]$ProjectId,
  [string]$Region = "us-central1",
  [string]$ServiceName = "roshni",
  [string]$AdminSecret = "roshni-buildathon-2026"
)

$ErrorActionPreference = "Stop"
$BucketName = "$ProjectId-roshni-media"

Write-Host "=== 1. Setting GCP project: $ProjectId ===" -ForegroundColor Cyan
gcloud config set project $ProjectId

Write-Host "=== 2. Enabling required Google Cloud APIs ===" -ForegroundColor Cyan
gcloud services enable `
  run.googleapis.com `
  cloudbuild.googleapis.com `
  artifactregistry.googleapis.com `
  firestore.googleapis.com `
  secretmanager.googleapis.com `
  cloudscheduler.googleapis.com `
  aiplatform.googleapis.com `
  storage.googleapis.com `
  texttospeech.googleapis.com

Write-Host "=== 3. Creating Firestore database & GCS bucket (if not already present) ===" -ForegroundColor Cyan
gcloud firestore databases create --location=$Region 2>$null
gcloud storage buckets create "gs://$BucketName" --location=$Region 2>$null

Write-Host "=== 4. Storing ADMIN_SECRET in Secret Manager ===" -ForegroundColor Cyan
$exists = gcloud secrets list --filter="name:roshni-admin-secret" --format="value(name)"
if (-not $exists) {
  $AdminSecret | gcloud secrets create roshni-admin-secret --data-file=-
} else {
  $AdminSecret | gcloud secrets versions add roshni-admin-secret --data-file=-
}

Write-Host "=== 5. Writing temporary env.yaml (gitignored) ===" -ForegroundColor Cyan
@"
GOOGLE_CLOUD_PROJECT: "$ProjectId"
GOOGLE_CLOUD_LOCATION: "$Region"
GOOGLE_GENAI_USE_VERTEXAI: "true"
GCS_BUCKET: "$BucketName"
MODEL_FAST: "gemini-2.5-flash"
MODEL_SMART: "gemini-2.5-pro"
USE_LOCAL_STORE: "false"
TTS_URDU_LANGUAGE_CODE: "ur-IN"
TTS_URDU_VOICE: "ur-IN-Wavenet-A"
"@ | Set-Content -Path "env.yaml" -Encoding UTF8

Write-Host "=== 6. Deploying to Cloud Run ===" -ForegroundColor Cyan
gcloud run deploy $ServiceName `
  --source . `
  --region $Region `
  --allow-unauthenticated `
  --min-instances 1 `
  --memory 1Gi `
  --set-secrets ADMIN_SECRET=roshni-admin-secret:latest `
  --env-vars-file env.yaml

$ServiceUrl = gcloud run services describe $ServiceName --region $Region --format="value(status.url)"
Write-Host "=== Deployed URL: $ServiceUrl ===" -ForegroundColor Green

Write-Host "=== 7. Configuring Cloud Scheduler daily 9 AM PKT follow-up job ===" -ForegroundColor Cyan
gcloud scheduler jobs create http roshni-followups `
  --location $Region `
  --schedule "0 9 * * *" `
  --time-zone "Asia/Karachi" `
  --uri "$ServiceUrl/jobs/followups" `
  --http-method POST `
  --headers "X-Roshni-Secret=$AdminSecret" 2>$null

Write-Host "=== Done! Open $ServiceUrl and verify /cloud-proof ===" -ForegroundColor Green
