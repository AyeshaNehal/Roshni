# Roshni: standing rules for the coding agent

Project: Roshni, entry for DevFest Pakistan 2026 Buildathon (theme "Agents of Change"). Specs: docs/01_CONCEPT.md, docs/02_BUILD_PLAN.md, docs/03_UI_PLAN.md, plus the ADDENDA in the master prompt. 02 wins for backend/scope; 03 wins for UI.

Hard rules
1. Agents do the real work: exactly 2 ADK agents (Reader, Advocate). The audit engine, slab guard, ledger and complaint PDF are deterministic, unit-tested code exposed as tools. The LLM never produces a bill number.
2. Google Cloud credits are claimed. Use the credited project for Gemini (Vertex AI mode, confirm it is covered), Text-to-Speech, Cloud Run, Cloud Build, Firestore, Cloud Storage, Cloud Scheduler, Secret Manager. Keep CREDITS_USAGE.md updated and expose a Cloud Proof page in the app.
3. Deployed URL + real database + working golden path is mandatory.
4. Fictional sample bills only. Tariff rulepack is labelled SAMPLE unless verified from an official source with a date. Decision support, not legal advice.
5. Never commit secrets. Verify current ADK/Gemini/gcloud details from docs, not memory.
6. UI must be outclass: follow docs/03_UI_PLAN.md and the UI addenda; every screen has loading, empty and error states; accessible, RTL Urdu, large-text mode.
7. Cut order if short on time: family mode, Telegram, second escalation letter, trend chart, what-if simulator, Slab Guard. NEVER cut: deployed golden path, engine + Evidence Lens, Meter Check or typed meter reading, case ledger verify page.
8. Tell me when you need an action only I can do, with exact steps.
