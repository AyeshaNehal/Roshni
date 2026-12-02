# Google Cloud Credits Usage — Roshni

**Event:** DevFest Pakistan 2026 Buildathon (Theme: *Agents of Change*)  
**Live Cloud Proof UI:** `/cloud-proof` inside the deployed web app.

## Services Used & Code Locations

| Google Cloud Service | Purpose in Roshni | Code Location |
|---|---|---|
| **Vertex AI (Gemini Vision & Audio)** | Reader agent extracts electricity bill fields, per-field confidences, normalized bounding boxes, meter LCD digits, and transcribes Urdu/Roman Urdu voice questions (`GOOGLE_GENAI_USE_VERTEXAI=true`). | `app/agents/reader.py` |
| **Vertex AI (Gemini ADK Advocate)** | Google ADK `LlmAgent` orchestrator plans audit checks, invokes 10 deterministic tools, asks for meter photos, and explains verdicts in Urdu, Roman Urdu, or English. | `app/agents/advocate.py` |
| **Cloud Text-to-Speech (`ur-IN-Wavenet-A` & `en-US-Neural2-F`)** | Synthesizes calm, clear spoken Urdu and English verdicts & chat replies, with SHA-256 disk/GCS caching so demo verdicts start instantly. | `app/services/speech.py` |
| **Cloud Firestore** | Persistent database for households, 12-month bill history, meter checks, deterministic audit results, cases, append-only SHA-256 hash-chained case ledgers, and live agent traces. | `app/store.py` |
| **Cloud Storage (GCS)** | Private bucket storing uploaded bill photos, meter photos, generated bilingual complaint PDFs, and cached TTS MP3 audio (served via short-lived signed URLs). | `app/store.py` |
| **Cloud Run + Cloud Build** | Single containerized FastAPI + built React PWA service deployed via `gcloud run deploy --source .` with `min-instances=1` during judging. | `Dockerfile`, `scripts/deploy.ps1` |
| **Cloud Scheduler** | Runs `POST /jobs/followups` daily at 9:00 AM PKT (`Asia/Karachi`) to check overdue complaint deadlines and trigger Level 2 escalation drafts. | `app/services/followups.py`, `app/main.py` |
| **Secret Manager** | Securely stores `ADMIN_SECRET` (protecting `/jobs/followups` and `/api/demo/reset`) and optional `TELEGRAM_TOKEN`. | `app/config.py`, `scripts/deploy.ps1` |

## Estimated Cost Per Audit (from Trace Telemetry)
- Gemini Vision (bill + meter): ~$0.00075
- Gemini ADK Advocate orchestration: ~$0.00040
- Cloud Text-to-Speech (Urdu summary, cached on repeat): ~$0.00020
- Firestore + GCS + Cloud Run per-request share: ~$0.00005
- **Total estimated cost per bill audit:** **~$0.0014 USD (~PKR 0.39)**

## Recommended Submission Screenshots (Take After Deploying)
1. **Credits Redemption Screenshot:** Google Cloud Console → Billing → Credits.
2. **Billing & Cost Breakdown Screenshot:** Google Cloud Console → Billing → Reports (grouped by Service).
3. **Budget Alert:** Set a monthly budget alert (e.g., $20) under Billing → Budgets & alerts.
4. **In-App Cloud Proof Screenshot:** Open `<DEPLOYED_URL>/cloud-proof` after running a full golden-path audit.
