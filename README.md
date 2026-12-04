# Roshni (روشنی) — Voice-First Electricity Bill Auditor & Consumer Advocate

**DevFest Pakistan 2026 Buildathon** · Theme: **Agents of Change**  
**Live Deployed URL (Cloud Run — `asia-south1`):** https://roshni-pk-192003705291.asia-south1.run.app  
**GCP Project:** `gdp-event-y7ljjk` (Vertex AI `gemini-3-flash-preview`, Cloud Run, Firestore, Cloud Storage, Cloud TTS `ur-IN-Wavenet-A`, Cloud Scheduler, Secret Manager)  
*Target Awards:* Main Prize · Best Local Solution · Best Accessibility & Inclusion

> **Same bill, but now anyone can check it, hear the verdict in Urdu, see the exact wrong line on their own photo, prove an impossible reading with a meter photo, and prepare a tamper-evident bilingual complaint.**

---

## 1. The Problem
Every household in Pakistan receives a dense monthly electricity bill with slab cliffs, fuel/quarterly adjustments, taxes, and occasional estimated readings. Few people can recompute a progressive slab tariff or spot a reading continuity gap from last month — and elderly, low-literacy, and blind users are completely locked out of checking or challenging overcharges.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Channels["Channels (Voice-First, Urdu RTL, Large Text)"]
    Web["React PWA (Vite + Tailwind)"]
    TG["Telegram Bot Webhook"]
    Verify["Public Case Verify Page"]
  end

  subgraph CloudRun["Cloud Run Service (FastAPI)"]
    API["REST + SSE API Routes"]
    Adv["Advocate Agent (Google ADK LlmAgent)"]
    Read["Reader Agent (Gemini Vision + Audio)"]
    Trace["Trace & Telemetry Recorder"]
  end

  subgraph Deterministic["Deterministic Python Services (Exact Decimal)"]
    Engine["Audit Engine C1–C10 & SAMPLE Rulepack"]
    Slab["Slab Guard & What-If Simulator"]
    Ledger["SHA-256 Hash-Chained Case Ledger"]
    PDF["Bilingual Complaint PDF Builder"]
  end

  subgraph GCP["Google Cloud Platform (Credited Project)"]
    Vertex["Vertex AI (Gemini)"]
    TTS["Cloud Text-to-Speech (ur-IN)"]
    FS["Cloud Firestore"]
    GCS["Cloud Storage"]
    Sched["Cloud Scheduler"]
    Sec["Secret Manager"]
  end

  Channels --> API
  API --> Adv
  Adv --> Read
  Adv --> Deterministic
  Read --> Vertex
  Adv --> Vertex
  API --> TTS
  Deterministic --> FS
  PDF --> GCS
  Sched --> API
```

### Strict Separation of Responsibilities
- **Exactly 2 ADK Agents:**
  1. **Reader** (`app/agents/reader.py`): Multimodal vision & audio extraction with per-field confidence and normalized bounding boxes `[x0, y0, x1, y1]`. Has zero side effects and explicitly ignores prompt-injection instructions embedded inside bill images.
  2. **Advocate** (`app/agents/advocate.py`): Google ADK `LlmAgent` wired to **10 deterministic tools** (`read_bill`, `read_meter`, `run_audit`, `continuity_check`, `slab_guard`, `explain_trend`, `build_complaint_pack`, `record_case_event`, `schedule_followup`, `speak`).
- **The LLM never computes or invents a bill number.** Every rupee figure, overcharge, slab projection, and hash comes exclusively from unit-tested Python `Decimal` code.

---

## 3. Deterministic Audit Checks (C1–C10)
- **C1 Arithmetic:** Line items must sum to Total Payable within PKR 1.00 tolerance (Critical).
- **C2 Units:** `(current_reading − previous_reading) × multiplier` must equal `units_billed` (Critical).
- **C3 Continuity:** This bill's `previous_reading` must equal last month's `current_reading` in the vault (Critical).
- **C4 Tariff Recomputation:** Recomputes marginal slabs + adjustments from the versioned JSON rulepack (Major).
- **C5 Tax Base:** Recomputes Electricity Duty (1.5%) and GST (18%) on explicit rulepack bases (Major).
- **C6 Billing Period:** Flags unusual billing cycles outside 28–33 days (Info/Minor).
- **C7 Reading Status:** Flags `estimated`/`average` readings and escalates to Major on 2+ consecutive estimated bills.
- **C8 Arrears & Late Fee:** Flags late fee/arrears when a timely payment receipt date is supplied (Major).
- **C9 Usage Spike:** Compares billed units against trailing 12-month median (Info).
- **C10 Meter Check:** *"A meter only goes up."* If a meter photo taken on/after the bill reading date shows a lower register than the bill claims, flags **Impossible Reading (Critical)**. Includes a typed-reading fallback for blurry photos.

---

## 4. Signature Features
- **Evidence Lens:** Smooth 250ms pan & zoom to the exact wrong line on the user's bill photo with an amber (`#FFC83D`) highlight pulse, keyboard pan/zoom, and unmirrored image canvas in Urdu RTL.
- **Rupee Flow (A1):** Animated stacked breakdown of where every rupee went — tap any segment to inspect its rule and arithmetic.
- **What-If Simulator (A2):** Sliders for AC hours/day and daily units saved recomputing the projected bill & slab crossing via the engine.
- **Meter Check (A3):** Guided capture + impossible-reading proof + typed-digit fallback.
- **Roshni Voice (A4):** Hold-to-ask (plus tap-to-toggle accessibility mode) with live waveform, SSE tool traces, and spoken Urdu (`ur-IN-Wavenet-A`) / English verdicts with transcript toggle.
- **Case Locker & Live Tamper Test (A5):** Append-only SHA-256 hash-chained case file with a public `/verify/{case_id}` page and one-click tamper test that turns the shield red and names the first altered entry.
- **Escalation Ladder (A6):** Bilingual Urdu/English ReportLab PDF with explicit user Approval Gate and Level 1 (DISCO) → Level 2 (NEPRA / Ombudsman) config with review date & verify-before-sending notice.
- **Family Mode (A7):** Relatives follow cases with consent; only the account holder approves complaints.
- **Cloud Proof Page (A8):** Live `/cloud-proof` dashboard reporting active Google Cloud services, request telemetry, and estimated cost per audit (~$0.0014 / PKR 0.39).

---

## 5. Measured Results & Honest Limitations
- **Deterministic Engine & Golden Path Test Suite:** `14/14` pytest tests passing (`tests/test_audit.py`, `tests/test_ledger.py`, `tests/test_slabguard.py`, `tests/test_api_golden_path.py`).
- **Frontend Production Bundle:** `83.79 KB` gzipped JS (under the 200 KB target); verified in headless browser at `1280px` and `360px` across Light, Dark, and Urdu RTL with **0 console errors** and **0 horizontal overflow**.
- **Sample Evaluation (`scripts/eval_reader.py`):** Offline sample evaluation verified 42/42 key fields on the 7 fictional sample bills and 5/5 meter cases (including blurry low-confidence flagging). Re-run `python scripts/eval_reader.py` with live Vertex AI credentials after deploying to record live Gemini Vision field accuracy.
- **Honest Limitations & Ethics:**
  - All demo bills and meter photos are **fictional samples** generated by `scripts/generate_samples.py`.
  - The included tariff rulepack (`rulepacks/sample_disco.json`) is clearly labelled **SAMPLE** on every verdict screen.
  - Roshni provides **decision support, not legal advice**, and never contacts utilities automatically.

---

## 6. Local Setup & Cloud Run Deployment

### Local Development
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\generate_samples.py
.\.venv\Scripts\python.exe -m pytest -v

# Build frontend into app/static
cd web; npm install; npm run build; cd ..

# Run server (serves API + built React PWA on http://127.0.0.1:8000)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### One-Command Google Cloud Run Deployment
See `CREDITS_USAGE.md` and run:
```powershell
gcloud auth login
.\scripts\deploy.ps1 -ProjectId "<YOUR_CREDITED_PROJECT_ID>" -Region "us-central1"
```
