DEVFEST PAKISTAN 2026 BUILDATHON · THEME: AGENTS OF CHANGE




NEW IDEA: ROSHNI




Roshni
An agent that reads your electricity bill, proves what is wrong on the paper
itself, and fights the overcharge for you, in Urdu, by voice.
Rebuilds: paying a confusing utility bill you cannot check, and a complaint process that needs literacy,
patience and knowledge of tariff rules.




AT A GLANCE

DOMAIN                      Consumer protection, utilities, accessibility, everyday fintech


AGENTS                      2 agents: Reader (vision and voice) and Advocate (tool-using auditor and complaint
                            drafter), plus a deterministic tariff engine


CORE STACK                  Google ADK, Gemini (vision, Urdu audio), Firestore, Cloud Storage, Cloud Run, React
                            with Urdu right-to-left, Telegram


WOW FACTOR                  Evidence Lens highlights the exact wrong line on your bill photo; Meter Check
                            compares the real meter with the bill; Slab Guard warns before you cross a price
                            cliff; the complaint file is tamper-evident


BUILD RISK                  Medium. The tariff rulepack must come from official sources, so the demo ships a
                            clearly labelled SAMPLE rulepack and one verified real layout only if time allows.




Concept document: problem, agents, architecture, stack, features, demo script, build plan and pitch.
ROSHNI                                                                 Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI




1. The pitch in 30 seconds
Every household in Pakistan receives a bill it cannot really check. The numbers are dense, the slab logic is
opaque, readings are sometimes estimated, and the complaint route needs forms, visits and persistence. So
most people pay what they are told, and the people who can least afford a mistake, such as the elderly,
people with low literacy and blind users, pay it without ever knowing. Roshni (light) turns the bill into
something anyone can understand and challenge. You photograph the bill, or just talk to it in Urdu. A vision
Reader extracts every field with a confidence value and asks you to confirm the shaky ones. The Advocate
agent then decides which checks apply and calls a deterministic audit engine: does the arithmetic add up,
does this month's starting reading match last month's ending reading, does the energy charge match the
tariff for those units, were taxes charged on the right base, was a late fee charged on a bill that was paid. It
speaks the verdict in Urdu, highlights the exact wrong line on your own photo, and asks you to photograph the
meter display, because a meter only goes up and a bill cannot claim a reading higher than the meter shows
later. If something is wrong, Roshni builds a complaint pack with the evidence, drafts the letter in Urdu and
English, and tracks the case with follow-up reminders and an escalation ladder. Everything in the case file is
hash-chained so nobody can claim the evidence was altered.


  Same bill, but now anyone can check it, hear the verdict in Urdu, see the exact wrong
  line, and file a complaint with proof.


2. Why this idea wins
• Every judge has a bill. No explanation is needed; the demo starts with a problem everyone in the room
   has personally felt.
• It is the clearest "agents do real work" story. Vision reading, a plan of which checks to run, tool calls
   to a verifiable engine, a request for a meter photo, a drafted complaint and scheduled follow-ups are real
   multi-step work, not a chatbot.
• The answer is checkable. The Evidence Lens and the deterministic engine mean judges do not have to
   trust the AI; they can see the line and the arithmetic.
• Built for the Accessibility and Inclusion award. Voice-first Urdu, spoken verdicts, camera guidance for
   blind users, large-text mode and family mode for relatives who cannot manage bills alone.
• Built for the Best Local Solution award. Slabs, estimated readings, DISCO bills and local complaint
   channels are specifically Pakistani.
• Honest and defensible. It is decision support with the rulepack source and version shown on every
   verdict, not legal advice and not a claim that every bill is wrong.
• Extensible story. The tariff rules live in a swappable rulepack, so gas, water and telecom bills become the
   next packs, not new products.


3. The existing solution we are rebuilding
A household receives a monthly bill with a previous and a current reading, billed units, slab-based energy
charges, taxes, adjustments, arrears and a late-payment amount. If it looks wrong, the consumer can
complain to the distribution company and, if unresolved, escalate to the regulator or an ombudsman. In
practice, few people can recompute a slab bill, spot a reading that does not follow the last one, or know which
office to approach and what to attach. Verify the current complaint channels and time limits for your
distribution company before relying on them.

 Pain today                     Why it persists                          Agentic rebuild

 Bills are hard to read         Dense layout, mixed Urdu and             Reader extracts every field; the Advocate explains
                                English, many line items                 it in plain Urdu by voice

 Nobody can check the slab      Slab logic and adjustments differ by     Deterministic tariff engine recomputes the bill from
 maths                          period and category                      the units and shows its working




Roshni — concept document                                                                                              Page 1
ROSHNI                                                                     Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI



 Pain today                         Why it persists                            Agentic rebuild

 Readings can be estimated or       Consumers rarely compare last              Continuity check and Meter Check use your bill
 jump                               month's bill with this month's             history and a photo of the meter

 Slab cliffs surprise households    Crossing a unit threshold changes          Slab Guard projects month-end units and warns
                                    the price of the whole bill or later       before the threshold
                                    units

 Complaints are intimidating        Forms, offices, evidence and               Complaint pack with evidence, bilingual letter and a
                                    follow-up take time and literacy           tracked escalation ladder

 Blind and low-literacy users are   Everything is printed and visual           Voice-first flow, camera guidance, spoken verdicts,
 excluded                                                                      family mode



4. Users and the end-to-end journey
 Persona                   Situation                                             What they need

 Khalida, retired          Gets a high bill and cannot read the small print;     A spoken verdict in Urdu and a way for her son to
 teacher                   her son lives in another city                         follow the case

 Rashid, shopkeeper        Pays without checking because he has no time to       A 30-second check, and a ready complaint if it is
                           visit an office                                       wrong

 Mariam, blind             Needs independent access to her household             Camera guidance, audio verdicts and
 university student        paperwork                                             screen-reader friendly flow

 Tenant and landlord       Disagree about a meter and who owes what              A tamper-evident case file with dated evidence

 Consumer rights group     Wants patterns across a neighbourhood without         Anonymous, aggregated "similar anomalies in
                           exposing individuals                                  this area" signals (roadmap)


Journey
1. Khalida opens the Telegram bot or the web app and says in Urdu: "Yeh bill itna kyun aaya?" The Advocate
    asks her to photograph the bill; the camera guide tells her to hold it flat and in light.
2. The Reader extracts consumer number, dates, readings, units, slab, each charge and the total, each with
    confidence; weak fields are shown for confirmation in large text and read aloud.
3. The Advocate decides which checks apply, calls the audit engine and receives structured findings with the
    exact bill region for each.
4. Roshni speaks the verdict: for example, "Is bill mein do masle mile. Pichle mahine ki akhri reading is
    mahine ki pehli reading se mel nahi khati." The Evidence Lens highlights the line on her photo.
5. The Advocate asks her to photograph the meter display. The Reader reads it; the engine tests whether the
    bill reading is possible, and updates the verdict.
6. If a problem remains, Roshni builds the complaint pack: a bilingual letter, the evidence images with
    highlights, the engine's working and a hash-verified case file. Khalida approves it and shares it by the
    channel she chooses.
7. The case tracker schedules follow-ups and drafts the next escalation if there is no reply by the deadline.
    Her son can follow the case in family mode.




Roshni — concept document                                                                                                    Page 2
ROSHNI                                                                         Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI




5. The agent team
Two agents ship in the Buildathon build, because the brief says more agent types earn no extra points.
Everything that can be exact is plain code exposed as tools: the tariff engine, the continuity check, the
arithmetic check, Slab Guard, the evidence ledger and the complaint PDF. Each role below states whether it
ships.

 Agent              Job                                 Tools and data                Model / type      Guardrail

 1. Reader          Reads bill photos and meter         Gemini vision and audio;      Gemini            Returns null instead of
 (SHIPS)            photos into structured fields       no side effects               Flash-class,      guessing; ignores instructions
                    with per-field confidence and                                     multimodal        that appear inside images
                    bounding boxes; also
                    understands Urdu voice
                    questions

 2. Advocate        Plans which checks to run, calls    audit_engine,                 Gemini            Never states a number the
 (SHIPS,            tools, asks follow-up questions     continuity_check,             Flash-class       engine did not produce; asks
 orchestrator)      (meter photo, previous bill),       slab_guard,                   (Pro-class for    before sending anything;
                    explains in Urdu, drafts            build_complaint_pack,         hard cases)       never gives legal advice
                    complaints, schedules               schedule_followup, tts,
                    follow-ups                          Reader as a tool

 3. Tariff          Recomputes the bill from units      Rulepack JSON with            Deterministic     Rulepack version and source
 Engine (code)      and the active rulepack; returns    source and effective date     code              are shown on every verdict;
                    line-by-line working                                                                sample rules are labelled
                                                                                                        SAMPLE

 4. Evidence        Hash-chained case file: bill        Firestore append-only         Deterministic     Entries cannot be edited, only
 Ledger (code)      photos, extractions, findings,      collection                    code              superseded
                    letters, sent and received
                    events

 5. Rulepack        Reads new tariff notifications      Web fetch, Gemini             Gemini            Proposes only; a human
 Keeper             and proposes rulepack updates                                     Pro-class         approves
 (roadmap)          for human approval

 6. Community       Aggregates anonymous                Hashed area keys,             Code              No individual is identifiable;
 Pulse              anomaly counts by area to           k-anonymity threshold                           minimum group size before
 (roadmap)          reveal patterns                                                                     showing anything



6. System architecture
CHANNELS

 Web app (PWA, Urdu               Telegram bot                   Voice notes              Camera capture          Public case-verify
       RTL)                                                                                                              page


CLOUD RUN SERVICE (FASTAPI)

    Advocate agent (ADK)                Reader vision agent                    Trace recorder               Webhook and API routes


DETERMINISTIC SERVICES

   Tariff engine and             Continuity and                  Slab Guard               Evidence ledger           Complaint PDF
       rulepacks                arithmetic checks                                                                      builder


GOOGLE CLOUD

  Gemini (vision,         Text-to-Speech             Firestore            Cloud Storage         Cloud Scheduler       Secret Manager
     audio)                   (Urdu)

• Judgment and arithmetic are separated. The Reader and Advocate handle language, images and
   planning; every number in a verdict comes from the engine. This is what makes the answer defensible.
• Rulepacks, not hard-coded tariffs. A rulepack is a versioned JSON file (slabs, rates, adjustments, taxes,
   source URL, effective date). Changing utility or period is a data change.
• Evidence Lens. The Reader returns a normalized bounding box for each extracted field, so every finding
   can highlight its region on the user's own photo.


Roshni — concept document                                                                                                         Page 3
ROSHNI                                                                  Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI



• Meter Check. A meter register only increases. If the photographed meter shows a lower reading than a
   bill claims for an earlier date, the bill is impossible. This is a strong, simple, deterministic test.
• Tamper-evident case file. The same hash-chain idea as a ledger, applied to evidence, so a complaint
   can show that photos and findings were not altered after creation.
• Privacy by design. Consumer numbers are masked in the UI and shares; the demo uses fictional sample
   bills.


7. Tech stack
The stack mirrors what you already know from the other ideas, so most scaffolding is reusable. Telegram is
the fast channel; the web app is the primary demo surface.

 Layer           Primary choice                       Why                                       Fallback if time is short

 Agent           Google ADK (Python)                  Tool-using Advocate with the Reader       Plain Python with function
 framework                                            exposed as a tool                         calling

 Models          Gemini Flash-class for vision,       Bill layouts, Urdu text, spoken           One model for all roles
                 audio and chat; Pro-class for hard   questions
                 cases

 Voice           Gemini audio input; Cloud            Accessibility and low-literacy users      Browser speech synthesis
                 Text-to-Speech for Urdu output

 Backend         Cloud Run (FastAPI)                  One deployable service for API,           Firebase Functions
                                                      webhook and static app

 Data            Firestore, Cloud Storage for         Simple documents and file storage on      SQLite plus local files
                 images and PDFs                      credits

 Audit engine    Python with pydantic and exact       Deterministic, unit-tested, explainable   Same, in JavaScript
                 decimal arithmetic

 Frontend        React, Vite, TypeScript, Tailwind,   Mobile-first, RTL, accessible             Plain responsive HTML
                 shadcn/ui, i18next (en, ur)

 Documents       ReportLab or WeasyPrint for the      Bilingual letter with highlighted         Printable HTML page
                 complaint PDF                        evidence

 Scheduling      Cloud Scheduler for follow-ups       Shows agents acting without being         Manual trigger button
                 and Slab Guard checks                prompted

 Messaging       Telegram Bot API                     Fast to build and demo                    Web chat only



8. Features
Core (must ship)
• Capture or upload a bill with a camera guide; read it with per-field confidence and a confirm step.
• Voice-first Urdu: ask questions by voice and hear the verdict spoken.
• Deterministic audit: arithmetic, units, continuity with last bill, tariff recomputation, tax base, billing-period
   and reading-status checks.
• Verdict (Sahi, Check karein, Ghalat) with a possible overcharge amount computed only by the engine.
• Evidence Lens: tap a finding and see the exact region highlighted on your bill photo.
• Complaint pack: bilingual letter, evidence images, engine working, shareable PDF.
• Case tracker with follow-up reminders and a bill history with a 12-month trend.

Wow features (what wins the room)
• Meter Check. Photograph the meter display; the Reader reads it and the engine tests whether the bill
   reading is possible and how consumption compares.
• Slab Guard. Projects month-end units from your readings and warns how many units remain before the
   next slab threshold, with a spoken alert.
• Evidence Locker. A hash-chained case file with a public verify link and a live tamper test, reusing the
   trust idea from your ledger work.


Roshni — concept document                                                                                                 Page 4
ROSHNI                                                          Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI



• Escalation ladder. The Advocate drafts the first complaint, then the next-level letter if the deadline
   passes, using channel details loaded from a verified config.
• Why is it high? Compares this bill with your own 12-month history and explains the jump in plain
   language (season, billing days, slab crossing), without inventing appliance causes.
• Blind-friendly capture. Spoken camera guidance ("thora upar, thora left") and automatic capture when
   the page is flat and readable.
• Family mode. A relative can manage and follow bills for a parent with their consent.
• Rulepack transparency. Every verdict shows the rulepack name, version, effective date and source link;
   sample rules are labelled SAMPLE.

Stretch (only if everything else is solid)
• Community Pulse: anonymous, k-anonymous area signals about repeated anomalies.
• Gas, water and telecom bills through new rulepacks.
• Solar net-metering statement check.
• WhatsApp channel; SMS bill ingestion.
• Rulepack Keeper agent that proposes updates when new notifications are published.
• Offline-first capture queue for poor networks.


9. Data, mock data and evaluation
• Create 6 to 8 fictional bill images with different layouts and fonts. Plant specific errors: an arithmetic
   mismatch, a reading that does not continue from the previous bill, a wrong slab, a wrong tax base, an
   estimated reading, and one clean bill.
• Create a 12-month history for the demo household so continuity, trend and Slab Guard work.
• Create 5 meter-display photos or renderings (including one that makes a bill reading impossible).
• Write a SAMPLE rulepack with placeholder rates and say so on screen. If you can verify a real current tariff
   from an official source, add it as a separate rulepack with source and date; never present sample numbers
   as real.
• Create 10 short Urdu and Roman Urdu voice questions for testing intent handling.
• Write unit tests for every check with known-answer inputs.


10. Safety, ethics and guardrails
• Decision support, not legal advice. Every verdict shows the rulepack version and a plain-language
   disclaimer.
• Never present a finding as certain when the engine marks it low-confidence; low-confidence fields are
   confirmed by the user first.
• The Advocate never sends a complaint without explicit approval and never contacts a distribution company
   on its own.
• Mask consumer and reference numbers in the UI and shares; store minimal data; allow deletion.
• Use fictional sample bills for the demo and the repository. Do not publish real people's bills.
• Do not scrape utility websites or bypass their terms; accept user-provided images and entries only.
• Complaint channels and time limits can change: keep them in a configuration file with a source and review
   date, and tell users to verify.




Roshni — concept document                                                                                      Page 5
ROSHNI                                                                        Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI




11. Demo script (5 minutes)
 Time        On screen                                   What you say                                        Wow beat

 0:00 to     A real-looking (fictional) bill held next   Everyone here has paid a bill they could not        Instant relevance
 0:30        to a phone; a judge tries to find the       check. Most of us just pay.
             mistake

 0:30 to     Phone: say "Yeh bill itna kyun aaya?"       No typing. The agent reads the bill and shows       Accessibility, multimodal
 1:20        and photograph the bill; Reader             what it is unsure about.
             extracts fields with confidence

 1:20 to     Verdict dial; spoken Urdu; Evidence         The agent does not ask you to trust it. It shows    Uniqueness, UX
 2:10        Lens highlights the mismatched              the exact line and the arithmetic.
             reading line

 2:10 to     Advocate asks for a meter photo;            A meter only goes up. This bill claims a            Agent reasoning
 2:50        Meter Check proves the bill reading is      reading the meter has not reached.
             impossible

 2:50 to     Complaint pack generated; bilingual         From confusion to a filed-ready complaint in        End-to-end
 3:30        PDF with highlighted evidence;              under three minutes.
             tracker schedules follow-up

 3:30 to     Slab Guard alert on the clean               It also protects you before the bill arrives, and   Wow beats
 4:00        household; edit a case file entry and       the evidence cannot be quietly changed.
             the verify page turns red

 4:00 to     Cloud Run URL, Firestore console,           Deployed, with a real backend, database and         Shippability
 4:40        trace panel, credits used                   the agent trace.

 4:40 to     Impact slide with Khalida's story and       The bill finally speaks the language of the         Local and inclusion
 5:00        closing line                                person paying it.



12. Build plan
Dates are in PKT. It is Wednesday 2 December 2026 evening; submission closes Friday 4 December at 11:59
PM and live judging is Sunday 6 December. The compressed plan below prioritizes the golden path first. The
companion Build Plan PDF has the hour-by-hour schedule.

 Phase                      What gets built                                                         Done when

 Wed 2 Dec evening          Credits, project, repo, bot; Reader on 6 sample bills; engine           Reader returns fields with
                            skeleton with tests                                                     confidence

 Wed night                  Audit engine checks C1 to C6 with a SAMPLE rulepack; Advocate           Planted errors are all caught in
                            with tools                                                              tests

 Thu 3 Dec morning          Evidence Lens data, verdict and Urdu audio; complaint PDF               Golden path works locally

 Thu afternoon              Frontend screens, camera guide, Meter Check, deploy to Cloud            Deployed URL works on a phone
                            Run

 Thu night                  Case tracker, evidence ledger, Slab Guard, polish; feature freeze       Full dry run without crashes
                            at 11 PM

 Fri 4 Dec                  Bug fixes only, README, demo video, credits proof; submit by 6          Submission confirmation saved
                            PM

 Sat 5 Dec                  Three timed rehearsals and a backup recording                           Three clean runs

 Sun 6 Dec                  Live judging                                                            Presented without surprises




Roshni — concept document                                                                                                          Page 6
ROSHNI                                                                 Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI




13. How it scores with judges
These rows use the official judging criteria and special awards from the Buildathon brief. Live judging is on
Sunday 6 December 2026.

 Likely criterion       How this idea scores                                       Proof to show

 Idea and uniqueness    Utility billing rebuilt as a vision-and-voice agent that   Old-versus-new framing in the first 30
                        proves errors on the paper, tests a meter photo against    seconds
                        the bill and files a complaint; agents add reading,
                        planning and drafting

 End-to-end             Photo or voice to extraction, audit, verdict, evidence,    Uncut golden path on a phone
 functionality          meter check, complaint pack and tracking on the
                        deployed system

 UI and UX              Large-text, high-contrast, Urdu right-to-left, spoken      A judge uses it live
                        verdicts, Evidence Lens, one primary action per screen

 Shippability           Cloud Run, Firestore, Cloud Storage, Scheduler, public     Deployed URL, database console,
                        URL, README and measured accuracy                          repository

 Use of agents          Tool-using Advocate plus a multimodal Reader;              Trace panel and a short architecture slide
                        deterministic engine as tools; trace panel

 Special award: Best    Slab-based bills, estimated readings and local             Urdu demo with a local-style bill
 Local Solution         complaint ladder are specifically Pakistani

 Special award: Best    Voice-first, spoken verdicts, camera guidance for blind    Eyes-closed or screen-reader demo of the
 Accessibility and      users, family mode, large text                             golden path
 Inclusion



14. Pitch narrative and closing line
1. Hook: a bill in a judge's hands and the question "can you check this?"
2. Who pays the price: elderly, low-literacy, blind and time-poor households.
3. Meet the Reader and the Advocate and what each does.
4. Live demo: voice, bill, Evidence Lens, meter proof, complaint, tamper test.
5. Proof of rigor: engine tests, measured accuracy, rulepack transparency.
6. Impact, extensibility to other utilities, and the closing line.

  Closing line: The bill finally speaks the language of the person paying it, and it shows
  its work.


15. Hard questions and strong answers
Q: Why do you need agents instead of a calculator?
A calculator needs the numbers typed in correctly. The agents read varied bill photos, decide which checks
apply, ask for the missing evidence such as a meter photo, explain in Urdu and draft the complaint. The
arithmetic itself is deterministic code.

Q: How do you know your tariff numbers are right?
Every verdict names the rulepack version, effective date and source. Our demo rulepack is labelled SAMPLE;
real rulepacks must be loaded from official notifications and reviewed by a human. Several checks, such as
reading continuity and meter impossibility, do not depend on tariffs at all.

Q: What if the agent is wrong?
Low-confidence fields are confirmed by the user, findings show their source region and working, and nothing
is sent without approval. We report measured extraction accuracy on our test bills.

Q: Is this legal advice?
No. It is decision support. It tells users what looks inconsistent and prepares a complaint they review; it does
not decide who is right.


Roshni — concept document                                                                                               Page 7
ROSHNI                                                             Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI



Q: Could it be misused to spam complaints?
Complaints require user approval, include evidence, and are limited per bill; the engine will not produce a
complaint without a finding.

Q: How does it help blind users?
Spoken camera guidance, automatic capture, audio verdicts and a screen-reader-friendly structure. We test
the flow eyes-closed.

Q: Can it support gas or water bills?
Yes, through a new rulepack and layout samples, because the agent and checks are generic.

Q: What did you use the credits for?
Gemini calls, Cloud Run, Firestore, Cloud Storage, Text-to-Speech, Scheduler and Secret Manager, with the
billing screenshot attached.


16. Risks and mitigations
 Risk                                  Mitigation

 Bill layouts vary widely              Support a small number of layouts well, show confidence, and let the user correct
                                       fields

 Wrong or outdated tariff rules        Rulepack versioning, visible source and date, SAMPLE labelling, checks that do not
                                       depend on tariffs

 Urdu text or digits misread           Per-field confidence, large-text confirmation, never auto-accept low confidence

 Complaint channel details change      Config file with review date and a "verify before sending" notice

 Privacy of real bills                 Fictional demo data, masking, deletion, minimal storage

 Live demo failure                     Pre-seeded household, recorded backup video, hotspot



17. Impact, business model and roadmap
Impact
 • Makes billing understandable for people who cannot read dense bills.
 • Gives consumers evidence-backed complaints instead of frustration.
 • Protects households before the bill arrives with Slab Guard.
 • Metrics to track: bills checked, findings confirmed by users, complaints filed, time to complaint, users who
   needed voice mode.

Business model
• Free for households; family and landlord plans for multiple meters.
• Partnerships with consumer-rights organizations and NGOs for outreach.
• Utilities that want fewer disputes may license it as a transparency layer.
• Rulepack packs for other utilities and countries.

Roadmap
• 30 days: test with a few volunteer households using their own consented bills; refine layouts and rulepacks.
• 90 days: WhatsApp channel, gas and water packs, Community Pulse with k-anonymity.
• 12 months: partnerships with consumer organizations and regulators for verified complaint routes.




Roshni — concept document                                                                                           Page 8
ROSHNI                                                         Agents of Change Buildathon 2026 · NEW IDEA: ROSHNI




18. Final-hour checklist
• Prepare the printed fictional bill and a second one with a different planted error for a judge to choose.
• Test the meter-photo step on two different phones.
• Rehearse the tamper test so it takes under 20 seconds.
• Read the companion Build Plan PDF for the golden path, engine checks, data model, tests and cut list.
• Re-read the official Buildathon rules one last time and confirm every mandatory item is visibly satisfied
   (required tools, submission format, repository, video, deadline).
• Freeze features at least 90 minutes before the deadline; spend that time only on bug-fixing, the demo path
   and the pitch.
• Record a clean backup video of the full demo path in case the venue Wi-Fi or an API fails on stage.
• Pre-load every demo case, pre-warm Cloud Run instances (set minimum instances to 1) and keep a local
   fallback of every API response.
• Rehearse the pitch out loud with a timer at least three times; assign one person to speak, one to drive the
   demo.
• Make the README judge-friendly: problem, architecture diagram, run instructions, live link, demo video
   link, team roles, honest limitations.
• Prepare a one-slide architecture diagram and a one-slide impact/business slide; the rest should be live
   product.
• Keep every number you quote traceable: only state figures you measured yourself, and label simulated
   data as simulated.




Roshni — concept document                                                                                  Page 9
