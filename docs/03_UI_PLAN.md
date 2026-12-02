DEVFEST PAKISTAN 2026 BUILDATHON · UI AND UX PLAN




Roshni
A voice-first, evidence-first interface that lets anyone check a bill, see
exactly what is wrong, and file a complaint with confidence.




AT A GLANCE

LOOK AND FEEL         Clear indigo and warm amber highlight on a quiet light background; large type,
                      generous spacing, one primary action per screen

PLATFORMS             Responsive web app (PWA) with camera, voice and Telegram; desktop case-file
                      view

LANGUAGES             Urdu (right-to-left), Roman Urdu and English; spoken verdicts

STACK                 React, Vite, TypeScript, Tailwind, shadcn/ui, lucide icons, i18next

SIGNATURE MOMENTS     Hold-to-ask, camera guide, Evidence Lens, Meter Check, spoken verdict,
                      complaint pack, Slab Guard
ROSHNI · UI PLAN                                                                           DevFest Pakistan 2026 Buildathon




1. Design direction
Roshni means light, and the interface should feel like a clear light on something confusing. Indigo gives a
trustworthy, serious base; amber is reserved for the highlight that shows the exact line on the user's bill, so it
becomes the product's signature. The design is voice-first and big-type-first: the person using it may be
elderly, blind or unfamiliar with apps. Every screen has one clear action, every verdict can be heard, and
every claim points to evidence the user can see.

Principles
• Show the line. Every finding links to a highlighted region of the user's own photo and to the arithmetic
   behind it.
• Speak first. Every verdict has an Urdu audio version and a transcript; voice is a first-class input, not an
   add-on.
• One thing at a time. One primary action per screen, in large type, with plain sentences.
• Be honest about doubt. Low-confidence fields are visible and fixable; sample rulepacks are labelled; this
   is decision support.
• Guide the camera. Spoken and visual guidance helps blind and low-vision users capture a readable page
   and meter.
• Calm, not alarming. Findings are neutral, severity is consistent, and the language never accuses anyone.

What "modern" means for this product
• An amber Evidence Lens with smooth pan, zoom and a single highlight pulse.
• A verdict dial and spoken summary that stay in sync with a text transcript.
• Hold-to-ask voice input with a live waveform and instant transcript.
• Large-text and high-contrast modes; dark mode; reduced-motion support.
• Installable PWA with an offline capture queue.
• Live agent steps over server-sent events with a trace sheet.


2. Information architecture and user flows
 Area              Screens                                                Notes

 Check             Home, Capture, Confirm, Progress, Verdict, Evidence,   Linear flow with a persistent progress indicator
                   Meter Check

 Cases             Case list, Complaint pack, Follow-ups, Verify          Status and next action always visible

 History           Bills, 12-month trend, Slab Guard, Why is it high      Chart plus plain-language explanation

 Me                Language, text size, theme, family members, data       Large-text and voice settings first
                   deletion


Household flow: check a bill
1. Open Roshni; tap the mic or camera.
2. Photograph the bill with guidance; confirm any amber fields.
3. Watch the agent steps; hear or read the verdict.
4. Tap Show me where to open the Evidence Lens.
5. If asked, photograph the meter display.
6. Prepare and approve the complaint pack; share it.
7. Track the case and follow-ups.

Blind or low-vision flow
1. Open the app with a screen reader or voice command "Roshni".
2. Spoken camera guidance until auto-capture succeeds.
3. Hear the confirmation of unclear fields and answer by voice.


                                                                                                                      Page 1
ROSHNI · UI PLAN                                                                             DevFest Pakistan 2026 Buildathon



4. Hear the verdict, findings and next step; approve by voice.

Family flow
1. A relative adds a bill on behalf of a parent with their consent.
2. The parent receives a spoken summary and approves any complaint.


3. Design tokens
Tokens are CSS variables, so light mode, dark mode and Tailwind all read from one source. Contrast ratios
below are computed from the hex values using the WCAG formula, not estimated.

 Token                   Light         Dark             Use

 bg                      #F6F7FB       #0D1020          Page background

 surface                 #FFFFFF       #161A33          Cards, sheets, inputs

 ink                     #11142B       #EDEFFA          Primary text

 muted                   #4D557A       #A9B0D6          Secondary text, labels

 border                  #D8DCEB       #2B3160          Dividers and outlines

 primary                 #3B3FBF       #8F95FF          Buttons, links, active states

 primary-strong          #2B2E96       #B9BDFF          Pressed and hover

 critical                #B42318       #F87171          Critical findings, red verdict

 major                   #9A5B00       #FBBF24          Major findings, amber verdict text

 ok                      #0B7A4B       #4ADE9A          Passed checks, green verdict

 evidence                #FFC83D       #FFC83D          Highlight fill on the bill photo (never used for text)

 Pair (text on background)                Colours                          Ratio              Result

 Body text on page                        #11142B on #F6F7FB               16.93 : 1          Passes AA (normal text)

 Secondary text on page                   #4D557A on #F6F7FB               6.77 : 1           Passes AA (normal text)

 Button label on primary                  #FFFFFF on #3B3FBF               7.93 : 1           Passes AA (normal text)

 Primary link on page                     #3B3FBF on #F6F7FB               7.40 : 1           Passes AA (normal text)

 Button label on primary-strong           #FFFFFF on #2B2E96               10.86 : 1          Passes AA (normal text)

 Critical text on page                    #B42318 on #F6F7FB               6.14 : 1           Passes AA (normal text)

 Major text on page                       #9A5B00 on #F6F7FB               5.07 : 1           Passes AA (normal text)

 Pass text on page                        #0B7A4B on #F6F7FB               5.03 : 1           Passes AA (normal text)

 Dark: body text                          #EDEFFA on #0D1020               16.48 : 1          Passes AA (normal text)

 Dark: secondary text                     #A9B0D6 on #0D1020               8.87 : 1           Passes AA (normal text)

 Dark: primary link                       #8F95FF on #0D1020               7.11 : 1           Passes AA (normal text)

 Dark: button label on primary            #0D1020 on #8F95FF               7.11 : 1           Passes AA (normal text)

 Dark: major text                         #FBBF24 on #0D1020               11.31 : 1          Passes AA (normal text)


CSS variables
  :root {
    --bg:#F6F7FB; --surface:#FFFFFF; --ink:#11142B; --muted:#4D557A; --border:#D8DCEB;
    --primary:#3B3FBF; --primary-strong:#2B2E96; --primary-tint:#E6E7FA; --on-primary:#FFFFFF;
    --critical:#B42318; --major:#9A5B00; --ok:#0B7A4B; --evidence:#FFC83D;
    --radius-sm:8px; --radius:14px; --radius-lg:22px;
    --shadow:0 1px 2px rgba(17,20,43,.06), 0 10px 28px rgba(17,20,43,.09);
    --focus:0 0 0 3px rgba(59,63,191,.35);
  }
  :root[data-theme="dark"] {
    --bg:#0D1020; --surface:#161A33; --ink:#EDEFFA; --muted:#A9B0D6; --border:#2B3160;




                                                                                                                        Page 2
ROSHNI · UI PLAN                                                                              DevFest Pakistan 2026 Buildathon



      --primary:#8F95FF; --primary-strong:#B9BDFF; --primary-tint:#1F2450; --on-primary:#0D1020;
      --critical:#F87171; --major:#FBBF24; --ok:#4ADE9A;
  }
  :root[data-size="large"] { font-size:20px; }
  html[dir="rtl"] body { font-family:"Noto Naskh Arabic","Inter",system-ui,sans-serif; line-height:1.9; }
  .num { direction:ltr; unicode-bidi:isolate; font-variant-numeric:tabular-nums; }
  :focus-visible { outline:none; box-shadow:var(--focus); }
  @media (prefers-reduced-motion: reduce) { * { animation-duration:.01ms !important; transition-duration:.01ms !important; } }


Tailwind configuration
  export default {
    content: ['./index.html', './src/**/*.{ts,tsx}'],
    darkMode: ['class', '[data-theme="dark"]'],
    theme: { extend: {
      colors: {
         bg: 'var(--bg)', surface: 'var(--surface)', ink: 'var(--ink)', muted: 'var(--muted)',
         border: 'var(--border)', ok: 'var(--ok)', critical: 'var(--critical)', major: 'var(--major)',
         evidence: 'var(--evidence)',
         primary: { DEFAULT: 'var(--primary)', strong: 'var(--primary-strong)', tint: 'var(--primary-tint)' },
      },
        borderRadius: { md: '14px', lg: '22px' },
        boxShadow: { card: 'var(--shadow)' },
        fontFamily: {
           sans: ['Inter', 'Noto Naskh Arabic', 'system-ui', 'sans-serif'],
           urdu: ['Noto Naskh Arabic', 'serif'],
        },
      } },
  }
Tailwind v3 syntax is shown. If you use Tailwind v4, declare the same tokens with the @theme directive.


4. Typography, Urdu and right-to-left
 Style                   Size and line height             Weight       Use

 Display                 34 / 42 px                       700          Verdict word and score number

 Title                   26 / 34 px                       700          Screen titles

 Heading                 20 / 28 px                       600          Section headings, finding titles

 Body                    18 / 28 px (Urdu 18 / 34)        400          Larger than usual on purpose; 20 px in large-text
                                                                       mode

 Label                   15 / 22 px                       500          Field labels, chips, severity labels

 Numerals                18 px tabular figures, dir=ltr   600          Readings, units, rupees, reference numbers


Fonts and scripts
• Latin and numerals: Inter (variable), self-hosted via fontsource, with tabular numerals for readings and
      amounts.
• Urdu UI text: Noto Naskh Arabic at a larger size and line height for readability.
• Numerals: render meter readings, units, rupee amounts and reference numbers with dir="ltr" and
      isolation so digits never reorder inside Urdu text.
• Large-text mode: root font size 20 px, with layouts that reflow rather than truncate.
• Use font-display: swap and preload only the weights you use.

Right-to-left rules
• Set html lang and dir from the language setting; Urdu uses lang="ur" and dir="rtl".
• Use Tailwind logical utilities only (ms-, me-, ps-, pe-, start-, end-).
• Mirror directional icons and steppers; do not mirror play, check marks or the bill image.
• Keep numbers and rupee amounts left-to-right in isolated spans.
• The Evidence Lens keeps the bill image unmirrored; only the surrounding UI flips.
• Test long Urdu finding sentences and allow 30 to 40 percent text expansion.




                                                                                                                       Page 3
ROSHNI · UI PLAN                                                                                DevFest Pakistan 2026 Buildathon




5. Layout, spacing, elevation and motion
• Breakpoints: 360 (baseline), 640, 1024 (three-column case file), 1280.
• Grid: single column on mobile with 16 px gutters; at 1024 and above, navigation, evidence and findings
  side by side.
• Spacing scale: 4, 8, 12, 16, 24, 32, 48 px.
• Radius and elevation: 14 px cards, 22 px sheets; one soft shadow token; the bill image has a border and
  no shadow.
• Touch targets: at least 48 by 48 px; mic and capture buttons are 80 px.
• Icons: lucide-react at 24 px with a text label for every primary action.
Motion                      Duration and easing               Where it is used

Press feedback              90 ms, ease-out                   Buttons and cards

Screen and sheet            220 ms, ease-out                  Page changes and bottom sheets
transitions

Hold-to-ask waveform        Live, audio-driven                While the mic is held

Agent steps                 200 ms fade and tick              Each step completes

Verdict dial                900 ms ring sweep with            Verdict screen
                            number count-up

Evidence pan and zoom       250 ms ease-in-out, then one      Selecting a finding
                            highlight pulse

Slab Guard gauge            600 ms fill                       History screen

Reduced motion              Instant state changes with a      Applied automatically
                            brief highlight



6. Component library
Component          Variants and states             Behaviour                                    Accessibility

MicButton          Idle, listening, processing     Hold to ask; live waveform; transcript       Also toggle mode; labelled;
                                                   preview                                      announces state

CaptureGuide       Searching, aligned, captured    Edge overlay, tips, spoken guidance,         Spoken instructions; manual
                                                   auto-capture                                 capture; upload alternative

FieldChip          High, medium, low               Shows value and confidence; tap to           Editable input; confidence in
                   confidence; confirmed           edit; read aloud                             text

ProgressTimelin    Pending, active, done, failed   Streams agent steps over SSE                 aria-live polite; list semantics
e

VerdictDial        Sahi, Check karein, Ghalat      Ring, number and word; tap for how it        Text alternative and spoken
                                                   works                                        summary

FindingCard        Critical, Major, Minor, Info,   Title, one-line explanation, rule id, Show   Severity text plus icon
                   Pass                            me where

EvidenceLens       Loading, ready, no-box          Pan and zoom image with amber                Keyboard pan and zoom; finding
                   fallback                        highlight from normalized boxes              text always shown beside it

MeterCapture       Guide, captured, read,          Camera guide for the display; shows          Spoken guidance; typed entry
                   mismatch                        digits read and result                       fallback

WorkingTable       Collapsed, expanded             Line-by-line arithmetic with rulepack        Real table semantics
                                                   name, version and date

ComplaintPrevie    Draft, approved, shared         Bilingual letter, evidence list, approval    Read aloud; clear approve
w                                                  gate                                         button

CaseTimeline       Open, waiting, escalated,       Events from the hash-chained ledger          List semantics; state in text
                   closed                          with verify state

SlabGauge          Safe, near, over                Projection, units left to threshold,         Text and spoken equivalent
                                                   assumptions



                                                                                                                             Page 4
ROSHNI · UI PLAN                                                                                                DevFest Pakistan 2026 Buildathon



Component                  Variants and states                  Behaviour                                       Accessibility

AudioPlayer                Idle, playing, paused                Play, speed, transcript toggle; never           Labelled controls; transcript
                                                                autoplays

DisclaimerBar              Always visible on verdict            Decision support, rulepack name and             Persistent text
                           screens                              version, SAMPLE badge when relevant

TraceSheet                 Closed, open                         Tool calls, inputs, outputs, latency            Focus trap; Escape closes

TextSizeToggle,            Normal, large; Urdu, Roman,          Instant switch of size and direction            Labelled in each language
LanguageToggle             English



7. Screen mockups
These are layout mockups drawn from the component and token specifications. The right-to-left screen uses
Roman Urdu so the mirroring is visible; final strings should be set in Urdu script by a native speaker. All
names, numbers and bills are fictional samples, and the tariff rulepack shown is a SAMPLE.

   9:41                                                9:41                                             9:41


   Roshni                                              Bill photo                                       Check the details


   Apna bill check karein                              Camera view · hold flat, good light                     Previous reading
                                                                                                        P                                      98%
                                                                                                               41,236
   Bill ki photo lein ya bol kar poochein. Hum
   hisaab dobara jaanchte hain.                                                                                Current reading
                                                                                                        C                                      96%
                                                                                                               41,584

                                                                                                               Units billed
                                                                                                        U                                      94%
                                                                                                               348

                                                                                                               Total payable
                                                                                                        T                                      58%
                                                                                                               PKR 11,420
                   Hold and ask
                                                                                                               One field is unclear. Please check
                                                                                                               the total.
                Photograph a bill
                                                              Thora upar, thora left. Page poora
                                                              dikh raha hai.
                                                                                                                     Confirm and check bill
             Photograph the meter
                                                                           Capture
    Urdu     Roman        English                                                                                           Read aloud

                                                                      Upload instead




    Check         Cases         History          Me




            1. Home: hold to ask                                   2. Camera guide                                    3. Confirm fields




                                                                                                                                                Page 5
ROSHNI · UI PLAN                                                                                        DevFest Pakistan 2026 Buildathon



   9:41                                      9:41                                              9:41


   Checking                                  Verdict                                           Evidence


          Reading your bill                                                                     Your bill photo


          Checking arithmetic
                                                                    31
          Matching last month

          Recomputing tariff
                                                         Ghalat: do masle mile
          Preparing verdict
                                                    Possible overcharge PKR 1,860
   Step 3 of 5                                      (engine result)
                                                                                                Reading does not continue
                                                                                                This bill starts at 41,236.
   You can leave this screen. We will keep          Reading does not continue                   Last bill ended at 41,180.
                                              R                                     Critical
   working and tell you.                            Last bill ended 41,180
                                                                                                Gap: 56 units · rule C3
                                                    Energy charge differs
                 Show agent trace             E                                       Major
                                                    SAMPLE rulepack v1                          Bill      Meter       Working


                                                             Show me where                                          Next finding


                                                               Play in Urdu




              4. Agent progress                                 5. Verdict                                  6. Evidence Lens

   9:41                                      9:41                                              9:41


   Meter check                               Complaint ready                                   Slab Guard


    Meter display · 4 1 5 9 2
                                              Letter · Urdu and English
                                              Reading gap of 56 units (rule C3)
                                              Energy charge difference PKR 1,860
                                              Evidence: bill photo, meter photo
                                                                                                                       78%
                                                                                                                           Slab tak

                                             Rulepack                            SAMPLE v1     Is raftaar se mahine ke aakhir tak 214 units.
                                                                                               Agli slab 200 units par shuru.
                                             Case file                         Hash verified
          Meter shows 41,592. Bill claims    Follow-up                           In 15 days     Used                             Left
          41,584 on 3 Nov.                                                                      161                              39
                                                    Review before sending. Not legal
                                                    advice.
    What this means                                                                                    Roz 4 units kam karein to slab se
    Meter only goes up.                                                                                bache rahenge.
    Photo taken 24 Nov: consistent.                        Approve and share
    The 56-unit gap is still unexplained.
                                                                                                                  Remind me daily
                                                                 Edit letter
                 Prepare complaint




                                                                                                Check              Cases          History   Me




                 7. Meter Check                          8. Complaint ready                              9. Slab Guard (dark)




                                                                                                                                             Page 6
ROSHNI · UI PLAN                                                                                  DevFest Pakistan 2026 Buildathon



   9:41                                            9:41                                  9:41


                                       Nateeja     Ask Roshni                            Ammi ke bills


                                                            Yeh bill itna kyun aaya?            Family mode · you can follow,
                                                                                                Ammi approves
                        31                          Pichle 12 mahine mein is mahine
                                                                                                November bill
                                                    ki units sab se zyada hain. Do       N                                      Open
                                                    masle mile.                                 Check karein

             Ghalat: do masle mile                                                              October bill
                                                                                         O                                   Closed
                                                                                                Sahi
              Mumkin ziyadti PKR 1,860
                                                                                                September bill
                                                                                         S                                   Closed
                                                                                                Sahi
               Reading ka silsila toota                     Meter ki photo bhejun?
   Sangeen                                     R
                          Pichla bill 41,180
                                                                                          Cases                   Resolved
                                                    Ji, display seedhi pakar kar photo
   Bara
              Energy charge mein farq
                                               E    lein.
                                                                                          1                       3
                         Namoona rulepack


              Kahan hai, dikhaen                                                                       Add a bill for Ammi




                                                                  Hold and ask




   Check        Cases        History       Main                                           Check          Cases     History       Me




      10. Verdict in right-to-left                           11. Ask by voice                          12. Family mode




                                                                                                                                  Page 7
ROSHNI · UI PLAN                                                                                                   DevFest Pakistan 2026 Buildathon



Desktop and tablet view
                                                                        roshni.example.app



 Roshni                 Evidence · November bill
     Check               Your bill photo (fictional sample)
                                                                                                                           31
     Cases

     History
                                                                                                              Ghalat: do masle mile
     Verify                                                                                     Rule                 Finding               Severity

                                                                                                C3                   Reading gap 56 units Critical
  Urdu     English                                                                              C4                   Energy charge differs Major

                                                                                                C1                   Arithmetic adds up    Pass

                                                                                                C5                   Tax base correct      Pass

                                                                                                case 7a21...c0f4    chain verified


                                                                                                                   Prepare complaint



                        Highlighted: the starting reading does not continue from last month.
                        Confidence 96%.

                         Bill     Meter       Working




Desktop case file: navigation, Evidence Lens, verdict, rule table and case-ledger state



8. Screen specifications
 Screen              Layout                                     Interactions                                  States and notes

 Home                Mic, camera buttons, language              Hold to ask; photograph a bill;               First run: short spoken welcome
                     chips, recent cases                        photograph the meter

 Capture             Camera view with guide                     Auto-capture, manual capture, upload          Too dark or blurry: spoken and
                     overlay and tips                                                                         visual hint

 Confirm             Field list with confidence chips           Edit, read aloud, confirm                     Unclear field: amber chip and
                                                                                                              question

 Progress            Stepper with agent steps                   Leave and return; open trace                  Failure: show failed step with
                                                                                                              retry

 Verdict             Dial, word, possible                       Show me where; play; prepare                  Sahi: show what was checked;
                     overcharge, findings, audio                complaint                                     Info items listed

 Evidence            Image viewer with highlight;               Pan, zoom, next finding, open working         No box: show field and cropped
                     finding text; working                                                                    region

 Meter Check         Camera guide for the display;              Capture, type reading, retake                 Unreadable: ask for typed digits
                     result card

 Complaint           Letter preview, evidence list,             Switch language; edit; approve and            Generating: skeleton; error: retry
                     approval gate                              share

 Cases               List with status and next                  Open, verify, escalate                        Empty: start your first check
                     follow-up

 History             12-month chart, Slab Guard,                Select a month; set daily reminder            Not enough history: explain what
                     drivers                                                                                  is needed

 Verify              Hash chain status and entries              Open an entry                                 Broken chain: red with first
                                                                                                              broken entry




                                                                                                                                                      Page 8
ROSHNI · UI PLAN                                                                    DevFest Pakistan 2026 Buildathon




9. Signature interactions
Hold to ask
The mic button is the biggest control on Home. Holding it shows a live waveform and a transcript preview;
releasing sends the question to the Advocate. A toggle mode serves users who cannot hold a button. The
answer arrives as text and audio, with the transcript always visible.

Camera guide
The capture screen draws an edge guide, shows a one-line tip and, in spoken mode, says things like "thora
upar" or "bilkul theek". It captures automatically when the page is flat, sharp and fully visible, and compresses
the image in the browser before upload. Blind users can complete capture without seeing the screen.

Confirm unclear fields
Each extracted field is a chip with value and confidence. Fields under 0.8 turn amber and are read aloud with
a yes or no prompt. The screen summarizes how many fields need attention. Low-confidence values never
drive a Critical finding until confirmed.

Verdict
The dial sweeps for 900 ms, then the verdict word appears in large type, followed by the possible overcharge
(only when computed by the engine) and an audio summary. A How did we check this sheet lists the rules, the
working and the rulepack name, version and date.

Evidence Lens
Selecting a finding pans and zooms the bill photo to its normalized box over 250 ms and pulses an amber
highlight once. On desktop the image sits between navigation and findings; on mobile it opens as a full-screen
sheet. If no box exists, the field and a cropped region are shown. The finding text and arithmetic are always
beside the image.

Meter Check
The meter capture screen guides the user to frame the display, reads the digits, and shows a plain
explanation: "The meter only goes up." It then states whether the bill reading is possible, with the numbers
and dates, and updates the verdict.

Complaint pack
The preview shows the letter in Urdu and English, the evidence list and the engine working. Approval is a
single, clearly labelled action; nothing is shared before it. After approval a follow-up is scheduled and the case
timeline updates.

Slab Guard
A gauge shows projected month-end units, how many units remain before the next threshold and the
assumptions. A daily reminder can be spoken. It is labelled as a projection.

Trust and honesty cues
The disclaimer bar, rulepack label, SAMPLE badge and confidence values are always visible. The case-ledger
status is shown as Verified or Changed.




                                                                                                             Page 9
ROSHNI · UI PLAN                                                                                  DevFest Pakistan 2026 Buildathon




10. Microcopy bank
Keep sentences short and polite. Have a native Urdu speaker review every string before the demo; the Roman
Urdu below is a starting point for translation into Urdu script.

Moment                   English                                               Roman Urdu

Home title               Check your bill                                       Apna bill check karein

Hold to ask              Hold and ask                                          Dabaein aur poochein

Capture hint             Hold the bill flat in good light.                     Bill ko seedha aur roshni mein rakhein.

Camera guidance          Move up a little. Perfect.                            Thora upar. Bilkul theek.

Low confidence           We are not sure about this. Please check.             Humein yahan yaqeen nahi. Meherbani karke
                                                                               dekh lein.

Progress                 Checking your bill                                    Aap ka bill jaancha ja raha hai

Verdict: green           No problems found. Here is what we checked.           Koi masla nahi mila. Yeh cheezein dekhi gayin.

Verdict: amber           Something may be wrong. Please look at this.          Kuch theek nahi lag raha. Yeh dekh lein.

Verdict: red             We found problems. Here is where.                     Masle mile hain. Yeh raha kahan.

Meter hint               A meter only goes up.                                 Meter sirf aage barhta hai.

Approval                 Review before sending. Nothing is sent until you      Bhejne se pehle dekh lein. Aap ki manzoori ke
                         approve.                                              baghair kuch nahi jayega.

Disclaimer               This is decision support, not legal advice.           Yeh madad hai, qanooni mashwara nahi.

Sample badge             SAMPLE rules                                          Namoona qawaid

Offline                  No internet. Your photos are saved and will           Internet nahi hai. Tasveerein save hain, baad
                         upload later.                                         mein upload hongi.



11. States: loading, empty, error and offline
Screen            Loading                       Empty                        Error                         Offline

Home              Not needed                    First-run welcome            Not applicable                Show recent cases
                                                                                                           from cache

Capture           Camera starting               Permission request with      Permission denied:            Queue upload
                                                explanation                  upload option

Confirm           Reading overlay               No fields: retake            Retake request                Cached fields

Progress          Stepper skeleton              Not applicable               Failed step with retry        Resume when online

Verdict           Skeleton dial                 Sahi: list of checks         Retry with last data          Cached verdict

Evidence          Image skeleton                Select a finding             Crop fallback                 Cached image

Complaint         Generating skeleton           Not ready                    Retry generation              Text version only

History           Chart skeleton                Need more bills              Retry                         Cached chart



12. Accessibility spec and QA
Requirement                 How to meet it                                             How to test

Contrast                    Use only the token pairs verified in section 3             Run Lighthouse and the contrast table;
                                                                                       check dark mode

Target size                 At least 48 by 48 px; 80 px for mic and capture            Manual check on a 360 px phone

Screen reader               Findings, working and verdict are real text; every         Test with TalkBack and NVDA
                            highlight has a description

Eyes-closed run             Golden path completable by voice and spoken                Do the demo path with the screen off
                            feedback




                                                                                                                            Page 10
ROSHNI · UI PLAN                                                                                 DevFest Pakistan 2026 Buildathon



Requirement                How to meet it                                                How to test

Keyboard                   Logical focus order; sheets trap focus; viewer pan and        Tab through every screen
                           zoom by keys

Not colour alone           Severity uses text, icon and colour; highlight uses           View in greyscale
                           border and fill

Motion                     Respect prefers-reduced-motion                                Toggle OS setting

Language and direction     Correct lang and dir; numerals isolated left-to-right         Switch to Urdu and review every screen

Text size                  Large-text mode and 200 percent zoom without                  Zoom and set large system fonts
                           truncation

Forms and errors           Labels, inline errors, no timeouts on uploads                 Submit unreadable images



13. Frontend architecture
Concern               Choice                                 Notes

Framework             React 18, Vite, TypeScript             Static build served by the FastAPI service

Styling               Tailwind CSS with CSS variables        Logical utilities for RTL
                      from tokens.css

Components            shadcn/ui on Radix primitives          Accessible dialogs, sheets, tabs

Icons                 lucide-react                           Consistent stroke

Data                  TanStack Query; Server-Sent Events     Retries and caching
                      for agent steps

Camera and audio      getUserMedia, MediaRecorder,           Auto-capture and hold-to-ask
                      canvas compression, Web Audio for
                      the waveform

Viewer                CSS transforms for pan and zoom        Simple and fast
                      with an overlay layer

Charts                Lightweight SVG chart component        Trend and gauge without heavy libraries

i18n                  i18next with en.json and ur.json;      Lazy-load Urdu resources
                      provider sets lang and dir

PWA                   vite-plugin-pwa with offline shell     Installable and resilient
                      and upload queue


Folder structure
 web/
   index.html vite.config.ts tailwind.config.ts
   src/
      main.tsx App.tsx router.tsx
      styles/         tokens.css globals.css
      i18n/           index.ts en.json ur.json
      lib/            api.ts sse.ts image.ts audio.ts format.ts rtl.ts
      components/
        ui/           Button Card Chip Input Sheet Toast Skeleton EmptyState
        voice/        MicButton.tsx Waveform.tsx AudioPlayer.tsx
          capture/    CaptureGuide.tsx MeterCapture.tsx FieldChip.tsx
          analysis/   ProgressTimeline.tsx TraceSheet.tsx
          verdict/    VerdictDial.tsx FindingCard.tsx WorkingTable.tsx
          evidence/   EvidenceLens.tsx
          case/       ComplaintPreview.tsx CaseTimeline.tsx DisclaimerBar.tsx
          history/    TrendChart.tsx SlabGauge.tsx
        pages/        Home Capture Confirm Progress Verdict Evidence Meter Complaint Cases History Verify
        hooks/        useBill.ts useProgress.ts useLanguage.ts useTheme.ts useTextSize.ts


Performance targets (measure with Lighthouse and the build report)
• Initial JavaScript under 200 KB gzipped; lazy-load the Evidence Lens, charts, audio and Urdu bundle.
• Compress photos in the browser to about 1600 px on the long side before upload.
• Cache generated audio for the demo cases so spoken verdicts start instantly.
• Reserve space for images, the dial and the chart to avoid layout shift.


                                                                                                                           Page 11
ROSHNI · UI PLAN                                                                                 DevFest Pakistan 2026 Buildathon



• Treat these as targets and report only the numbers you actually measure.


14. UI build schedule (PKT)
This schedule slots into the hour-by-hour plan in the build-plan PDF. Owner C is frontend and UX; A and B
support with data and API contracts.

 When               UI task                                                           Owner     Done when

 Wed 2 Dec, 7       Vite project, tokens.css, Tailwind config, fonts, language and    C         Blank app switches language,
 PM                 text-size providers, theme toggle                                           direction, size and theme

 Wed 9 PM           Base components: Button, Card, Chip, Input, Sheet, Toast,         C         Demo page renders all states
                    Skeleton, EmptyState

 Thu 3 Dec, 10      Home with MicButton, Capture with guide, Confirm with             C         Photo to confirmed fields on
 AM                 FieldChip using a mock API                                                  mock data

 Thu noon           ProgressTimeline over SSE; Verdict with VerdictDial and           C and B   Red and green verdicts render
                    FindingCard

 Thu 2 PM           EvidenceLens with highlight overlay and WorkingTable              C and A   Clicking a finding highlights its
                                                                                                region

 Thu 4 PM           MeterCapture and result; ComplaintPreview and CaseTimeline        C and A   Meter result updates verdict;
                                                                                                complaint preview opens

 Thu 7 PM           History with TrendChart and SlabGauge; Cases and Verify           C         Projection and verify state visible
                    pages

 Thu 9 PM           Dark mode, RTL review, large-text mode, empty, error and          C         States from section 11
                    offline states                                                              implemented

 Thu 11 PM          FEATURE FREEZE; accessibility pass; screenshots for README        All       Checklist ticked

 Fri 4 Dec          Visual bug fixes only; test on two real phones and one laptop     C         No visual defects on the golden
                                                                                                path

 Sat 5 Dec          Rehearse on the exact devices; set brightness, language and       All       Three clean runs
                    text size



15. AI prompt cookbook (Antigravity, Gemini or any
coding assistant)
Paste these one at a time. Review every generated component against the accessibility table before
committing. Replace the bracketed parts with your real names.

 Goal                 Prompt

 Project scaffold     Create a Vite React TypeScript project with Tailwind CSS and shadcn/ui. Add the CSS variables from
                      tokens.css (light, [data-theme="dark"], [data-size="large"]) and map them in tailwind.config. Add
                      providers for language (sets html lang and dir; ur = rtl), theme and text size, persisted in localStorage
                      inside try/catch. Use Tailwind logical utilities only. Load Inter and Noto Naskh Arabic via fontsource with
                      font-display swap.

 MicButton and        Build MicButton: hold to record with MediaRecorder, a live Waveform from Web Audio, a toggle mode,
 voice                states idle, listening and processing announced via aria-live, and a transcript preview. Send the audio to
                      POST /api/chat and show the streamed reply as text plus an AudioPlayer with transcript toggle. No
                      autoplay.

 CaptureGuide         Build CaptureGuide using getUserMedia: an edge-guide overlay, a tip line, optional spoken guidance using
                      speech synthesis, auto-capture when the frame is sharp and covers the page (use a simple edge or
                      variance heuristic on a canvas), manual capture, upload fallback, and client-side compression to about
                      1600 px. Provide a MeterCapture variant for a smaller target region.

 FieldChip and        Build FieldChip (value, confidence 0 to 1, amber under 0.8, tap to edit, read aloud) and the Confirm page
 Confirm              listing fields with a summary of how many need attention. Numerals use dir="ltr" spans. All strings from
                      i18n.

 ProgressTimeline     Build ProgressTimeline consuming SSE events { step, status, ms } with pending, active, done and failed
                      states, durations, an aria-live polite region, resume on reconnect and a Show trace button opening
                      TraceSheet.



                                                                                                                             Page 12
ROSHNI · UI PLAN                                                                             DevFest Pakistan 2026 Buildathon



Goal               Prompt

VerdictDial and    Build VerdictDial (SVG ring, 900 ms sweep, count-up, colour by verdict, role="img" with text alternative,
findings           respects prefers-reduced-motion) and FindingCard (severity text plus icon, title, one-line explanation, rule
                   id, Show me where). Add a sheet "How did we check this" with WorkingTable showing line-by-line
                   arithmetic and the rulepack name, version and date.

EvidenceLens       Build EvidenceLens: image viewer with pan and zoom (touch and keyboard), an overlay drawing amber
                   highlight boxes from normalized [x0, y0, x1, y1], focusFinding(id) animating pan and zoom over 250 ms
                   and pulsing once, crop fallback when no box exists, and finding text always beside the image. The image
                   must never be mirrored in RTL.

Complaint and      Build ComplaintPreview (bilingual letter, language toggle, evidence list, approval gate that disables
cases              sharing until approved, read aloud) and CaseTimeline from ledger events with a verify badge that turns
                   red with the first broken entry.

History and Slab   Build TrendChart (12-month SVG bars with the current month highlighted and a threshold line) and
Guard              SlabGauge (projection, units left, assumptions, spoken equivalent). Add a plain-language "Why is it high?"
                   panel fed by the API.



16. Demo-day UI checklist
• Set demo devices to the planned language, theme and text size, brightness high, notifications off, app
  installed.
• Pre-load the fictional household, the red bill, the clean bill and the meter photos; verify the highlights land
  on the intended lines.
• Check the disclaimer bar and SAMPLE badge on every verdict screen.
• Run the eyes-closed screen-reader path at least once before the demo.
• Check every screen at 360 px width, in right-to-left and in large-text mode.
• Make sure no real consumer numbers, names or utility logos appear anywhere.




                                                                                                                        Page 13
