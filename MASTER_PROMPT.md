You are my lead engineer for a hackathon project. Deadline: Fri 4 Dec 2026, 11:59 PM PKT (it is Wed 2 Dec evening, Karachi time). Work autonomously through every phase, be decisive, and ship a deployed, beautiful, winning product.

EVENT
DevFest Pakistan 2026 Buildathon (GDG Live Pakistan), theme "Agents of Change": rebuild an existing solution with AI agents; agents must do real work at the core; apps without agents are rejected. Judging: Idea & Uniqueness; End-to-End Functionality; UI/UX; Shippability (deployed, working database and backend); Use of Agents (more agent types earn NO extra points). Special awards: Best Local Solution, Best Accessibility & Inclusion. Live judging Sun 6 Dec. Submission: name and description, GitHub repo (compulsory), deployed link, Google Cloud credits proof (screenshot + description of how credits were used), demo video.

GOOGLE CLOUD CREDITS (compulsory, make real use of them)
I HAVE CLAIMED the credits and linked my GCP project to the credited billing account. Project ID: <PASTE PROJECT ID>. Use the credited project for: Gemini via Vertex AI mode (vision, audio, agent reasoning; confirm it is covered by the credits, tell me what to set), Cloud Text-to-Speech (Urdu), Cloud Run, Cloud Build, Firestore, Cloud Storage, Cloud Scheduler, Secret Manager. Keep CREDITS_USAGE.md (service, what for, where in code). Build a "Cloud Proof" page in the app showing the Google Cloud services in use, request counts and per-audit cost estimate from our own traces. Tell me when to take billing/usage screenshots and to set a budget alert.

PRODUCT: Roshni
A voice-first agent that reads an electricity bill (photo or Urdu voice question), audits it with a deterministic engine, speaks the verdict in Urdu, highlights the exact wrong line on the user's own photo (Evidence Lens), tests a meter photo against the bill (Meter Check), warns before slab thresholds (Slab Guard), and prepares a bilingual complaint pack with a hash-chained tamper-evident case file and follow-ups.

SOURCE OF TRUTH
Read fully first: AGENTS.md, docs/02_BUILD_PLAN.md (scope, agents, tools, prompts, engine checks C1-C10, data model, API, schedule, deploy, tests), docs/01_CONCEPT.md, docs/03_UI_PLAN.md (design system, components, screens, microcopy, states, accessibility). 02 wins for backend, 03 wins for UI. Verify current ADK APIs, Gemini model names, Text-to-Speech Urdu voices and gcloud flags from official docs. Then apply the ADDENDA below, which override the docs where they differ.

FIXED CORE
- Exactly 2 ADK (Python) agents: Reader (vision/audio extraction with per-field confidence and bounding boxes) and Advocate (tool-using orchestrator). Everything exact is deterministic code with pytest: audit engine C1-C10, rulepack loader, Slab Guard, case ledger hash chain, complaint PDF.
- The LLM never states a bill number; all figures come from tools.
- Stack: FastAPI, Firestore, Cloud Storage, React + Vite + TypeScript + Tailwind + shadcn/ui built into the backend static folder, Cloud Run, Secret Manager, Cloud Scheduler, Telegram optional.
- Fictional sample bills only (7 layouts/variants with planted errors + 1 clean, 12-month history, 5 meter images). Tariff rulepack is a clearly labelled SAMPLE.

ADDENDA: EXTRA FEATURES (build in this priority after the core works)
A1. Rupee Flow: an animated "where did your money go" breakdown (energy, fixed charges, taxes, adjustments, arrears) as a flowing stacked bar or sankey; tap a segment to see its rule and working.
A2. What-If Simulator: sliders (for example AC hours, units saved per day) that recompute the projected bill via the engine and show the slab effect. Engine numbers only, labelled as projections.
A3. Meter Check upgrade: guided capture, Reader reads digits; engine proves "impossible reading" or computes implied daily use; a typed-reading fallback.
A4. Roshni Voice: hold-to-ask with live waveform; replies as text plus Urdu audio from Text-to-Speech with a friendly, calm persona; cache audio for demo cases. If the Gemini Live API is available and credited, add an optional live voice mode behind a flag, only after the core is stable.
A5. Case Locker: hash-chained case file, public verify page with a tamper test (shield turns red and names the first changed entry).
A6. Escalation ladder: first complaint, then a next-level letter after the deadline; channel details in a config file with source and review date and a "verify before sending" notice.
A7. Family mode: a relative follows a parent's cases with consent; the parent approves.
A8. Cloud Proof page (see credits).

ADDENDA: OUTCLASS UI (this is a judging criterion, treat it as a feature)
- Visual identity: indigo and warm amber on a quiet light background, with amber used only for the Evidence highlight and key moments; dark mode and high-contrast; large type (18px body, 20px in large-text mode), tabular numerals for money, Urdu in Noto Naskh with Noto Nastaliq for big display headings only. Cards 14-22px radius, soft layered shadows, generous spacing. A distinctive display typeface for headings.
- Signature moments, each polished: (1) hold-to-ask mic with waveform; (2) camera guide with spoken guidance and auto-capture; (3) bill scan animation: a light sweep across the photo while fields appear as confidence chips; (4) verdict dial sweep with count-up and the verdict word; (5) Evidence Lens: smooth pan/zoom to the finding and one amber pulse; (6) Rupee Flow; (7) Meter Check "the meter only goes up" explanation; (8) complaint pack preview as a beautiful bilingual document with an approval gate; (9) Case Locker chain with the shield.
- Every screen has skeleton loading, friendly illustrated empty states, error states with retry, toasts with undo, 200-250ms transitions, reduced-motion support, 48px targets, screen-reader labels, RTL mirrored layouts with numerals isolated left-to-right, and a spoken equivalent for every verdict.
- Demo data must look alive: a seeded household with a 12-month history, one red bill, one clean bill, meter photos, and a case with ledger entries.
- Run it in a browser, screenshot at 360px, 768px and 1280px in light, dark and Urdu RTL, compare to docs/03_UI_PLAN.md, and fix spacing, contrast (4.5:1) and overflow. If any screen still looks like a template, redo it. Lighthouse accessibility 90+.

PHASES (after each: run tests, commit, give a 3-line status; target times in PKT)
1. PLAN (now): short plan and the list of things only I can do (tokens, console clicks, billing screenshots). Then continue without waiting unless blocked.
2. FOUNDATION (Wed night): repo layout, FastAPI, Firestore/Storage helpers, models, engine checks C1-C7 with pytest and the SAMPLE rulepack, case ledger, sample data generation (render fictional bills and meter images with code).
3. AGENTS (Wed night to Thu 9 AM): Reader and Advocate with tools, trace recording, SSE chat, eval script reporting honest extraction accuracy, test with `adk web`.
4. FRONTEND CORE (Thu): design system, Home, Capture, Confirm, Progress, Verdict, Evidence Lens, complaint PDF and preview, Cases, Verify, with real API.
5. FIRST DEPLOY (Thu by 2 PM): Cloud Run, Firestore, Storage, Secret Manager, Scheduler, Text-to-Speech; run the golden path on the DEPLOYED URL and report pass/fail. Protect /jobs and /api/demo.
6. WOW FEATURES (Thu afternoon to night): Meter Check, Slab Guard, Rupee Flow, What-If, Voice polish, escalation ladder, Cloud Proof page, family mode if time. FEATURE FREEZE Thu 11 PM.
7. HARDEN AND SUBMISSION PACK (Fri): fix failures, accessibility pass including an eyes-closed screen-reader run of the golden path, README (problem, architecture diagram, setup, deployed URL, agents and tools, measured numbers only, limitations, credits usage), docs/demo-script.md (5 minutes mapped to the judging rubric), a project description, and a checklist of what I must do myself (credits screenshot, billing report screenshot, demo video, form). Ensure no secrets in git history; push to GitHub. Target submission by Fri 6 PM.

RULES
- Deployed URL + real database + golden path is mandatory. Never cut: engine + Evidence Lens, the case ledger verify page, a Meter Check (typed fallback allowed).
- Cut order if short on time: family mode, Telegram, second escalation letter, trend chart, What-If, Slab Guard.
- Never commit secrets; never invent API details; never fake results or accuracy numbers; label sample data and the SAMPLE rulepack; decision support, not legal advice.
- Ask me only when blocked by something only I can do, with exact steps.

Begin with phase 1 now.
