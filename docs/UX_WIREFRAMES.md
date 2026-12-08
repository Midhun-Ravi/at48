# @48 — UX Simplification & Map-First Wireframe Specification

> **Status:** Design-only stage on branch `design/ux-wireframes` (branched from `feat/visual-polish` at `92f5f5f`). No application code (`src/`), engine logic (`src/engine/`), share-URL format (`src/utils/tripShare.ts`), logo (`public/images/at48-logo.png`), or guest-mode invariants were modified.
> **Brief hashes verified:**
> - `ANTIGRAVITY_UX_WIREFRAMES.md`: `b11166e3d1f0ca2976ae51594d200383aa25ea81fca6a1bf12431d157db0de5b`
> - `ANTIGRAVITY_UX_MAP_ADDENDUM.md`: `52d2e365c0dfae0404f214efb4dc8ec0583083a6b081324b552707ac03551d51`

---

## 0. Locked Product Owner Decisions (Not Re-Opened)

1. **Plan:** Remove `Group/Solo` toggle (`partySize` implies solo when `1`); ask for `organizerName` only at share time on Review.
2. **Origin:** Remove `"Use current location"`; keep the Bengaluru reference baseline (`MG Road, Bengaluru` in corridor model — see UI label discrepancy below).
3. **Compare "Best fit":** Mark ONE `"Best fit"` card using a stated rule shown in one line on the page (after reconciling the `src/engine/recommendations.ts` contradiction in §2.1 below).
4. **Mobile Map:** Collapsible card above the timeline with numbered pins that expands to full screen (extended in Map Addendum Screens A–F).
5. **Navigation:** Use `ProgressBar` step indicator during planning (`/plan`, `/compare`, `/schedule/:id`, `/review/:id`); keep `BottomNav` only on Home (and evaluate dropping `Explore` & `Help` drawers on Home).
6. **Guest Mode:** Option A — guests edit a local, ephemeral copy without ever mutating the organizer's saved trip (`localStorage`), keeping WhatsApp handoff honest and share-URL schema unchanged.

---

## 1. Step 1: Element Inventory (Audited from Current Source)

### 1.1 Shared Shell (`src/App.tsx`, `src/components/BottomNav.tsx`, `src/components/ProgressBar.tsx`)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| Sticky `@48` brand logo + tagline | `App.tsx:54-71` | **KEEP** | Brand identity anchor (`44px` hit target preserved). |
| Header `Destinations` & `How It Works` links (`sm+`) | `App.tsx:74-85` | **KEEP (Home) / REMOVE (Steps 1–4)** | Keeps planning funnel single-purpose once inside `/plan`–`/review`. |
| Header `Plan a Trip` CTA button | `App.tsx:86-94` | **KEEP (Home only) / COLLAPSE (Steps 1–4)** | On `/plan`–`/review`, top CTA competes with per-screen primary CTA; replace with step progress during planning. |
| `ProgressBar` (Steps 1–4) | `InputScreen.tsx:81`, `CompareScreen.tsx:89`, `ScheduleScreen.tsx:530`, `ReviewScreen.tsx:256` | **KEEP** | Decision 5: step indicator replaces floating bottom nav during planning. |
| `BottomNav` (5 tabs + Explore/My Trip/Help modals) | `BottomNav.tsx:31-319` | **REMOVE on Steps 1–4; KEEP/SIMPLIFY on Home** | Decision 5: keeps floating bottom nav only on Home (`Home`, `Plan`; `Explore` & `Help` flagged for removal/simplification; `My Trip` saved trips modal stays reachable if retained or linked). |
| Fallback `*` 404 route (`Page not found.`) | `App.tsx:107-117` | **KEEP** | Preserves safe not-found landing (including removed `/prototype/v2`). |

### 1.2 Screen 1 — Home (`src/screens/HomeScreen.tsx`, `src/components/HowItWorksAnimation.tsx`, `src/components/TrustNote.tsx`)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| Hero eyebrow pill (`Bengaluru Weekend Escapes · 1 to 4 Days`) | `HomeScreen.tsx:20-23` | **KEEP** | Grounded scope cue. |
| Hero `<h1>` (`Road trips, without guesswork.`) | `HomeScreen.tsx:26-31` | **KEEP wording update** | Approved headline: **`"Will you be back by Sunday?"`** |
| Hero supporting paragraph | `HomeScreen.tsx:34-37` | **KEEP (Copy Proposal Placeholder)** | Supporting line awaiting PO approval; wireframe shows `[PROPOSAL PLACEHOLDER: deterministic return-time explanation]`. |
| Primary CTA `Plan Weekend Road Trip →` | `HomeScreen.tsx:41-48` | **KEEP (relabel)** | One primary CTA (`"Plan a weekend"` -> `/plan`). |
| Secondary CTA `How It Works ↓` | `HomeScreen.tsx:50-57` | **REMOVE** | Scroll anchor clutter; 3 static steps follow immediately below hero. |
| Third CTA `Compare Escapes →` | `HomeScreen.tsx:59-66` | **COLLAPSE** | Becomes quiet text link `"See destinations"` (links to `/#destinations` or `/compare` per PO). |
| 4 hero checkmarks (`✓ 100% Free...` etc.) | `HomeScreen.tsx:70-78` | **COLLAPSE** | Reduce visual noise; core buffer/account-free promise moves into the 3 static steps / supporting line. |
| `HowItWorksAnimation` (`Pause`/`Replay`, 4 interactive tabs, mock UI card, `Plan Your Limits →`) | `HomeScreen.tsx:83-85`, `HowItWorksAnimation.tsx:50-503` | **MERGE / REPLACE** | Replace heavy animated 4-step box with **3 compact static steps** (Set limits -> Compare corridors -> Lock schedule & share). |
| Curated Escapes header (`Four verified corridors from Bengaluru` + `Compare All Four in Step 2 →`) | `HomeScreen.tsx:88-105` | **KEEP (honest copy + simplify)** | Remove `"verified"` over-claim; remove extra `"Compare All Four"` primary push. |
| 4 Destination cards (photo, license, name, route, highlights, drive time, `Plan Trip →` CTA) | `HomeScreen.tsx:107-164` | **SIMPLIFY (Browse cards)** | Show photo, license, name, and 1-way drive time for browsing only — remove the 4 competing `Plan Trip →` primary buttons. |
| `TrustNote` expandable box + 4 cards | `HomeScreen.tsx:168`, `TrustNote.tsx:1-88` | **COLLAPSE / MOVE** | Collapse assumptions behind a single compact footer disclosure / Help modal rather than a stacked promo box before bottom CTA. |
| Bottom CTA Banner (`Start Planning Now →`) | `HomeScreen.tsx:171-185` | **REMOVE** | Eliminates duplicate funnel start at page bottom. |

### 1.3 Screen 2 — Plan (`src/screens/InputScreen.tsx` & Pickers)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| `ProgressBar` step 1 | `InputScreen.tsx:81` | **KEEP** | Decision 5 step indicator. |
| Hero badge + heading (`When are we hitting the road?`) + subtitle | `InputScreen.tsx:86-95` | **SIMPLIFY** | Compact step title + 1-line live summary (`Leave Sat 8:00 -> back Sun 8:30 pm`); drop multi-line badge + marketing subtitle. |
| `Planning Mode` (`Group` / `Solo`) toggle | `InputScreen.tsx:102-124`, `GroupSizePicker.tsx:21-30` | **REMOVE** | Decision 1: group size `1` implies solo. |
| `Organizer Name` input + helper caption | `InputScreen.tsx:130-146` | **MOVE** | Decision 1: move to Review (at share time). |
| `OriginPicker` (`Use current location`, GPS status, Demo Origin card, modal) | `InputScreen.tsx:150`, `OriginPicker.tsx:65-177` | **REMOVE GPS / COLLAPSE Origin** | Decision 2: remove `"Use current location"` and modal; keep Bengaluru baseline inside collapsed `"Adjust details"` as a read-only baseline note. *(Note UI vs data mismatch: `OriginPicker.tsx:122` says "Koramangala", `routePlaces.ts:29` & `ReviewScreen.tsx:890` say "MG Road" — flag for PO.)* |
| `MonthCalendarPicker` quick buttons (`This Weekend`, `Next Weekend`) | `MonthCalendarPicker.tsx:236-249` | **KEEP (Top-level WHEN pills)** | Promote `This weekend` / `Next weekend` / `Pick dates` as the primary `WHEN` selector; calendar grid opens when `Pick dates` is chosen. |
| `MonthCalendarPicker` day grid + nav | `MonthCalendarPicker.tsx:207-330` | **COLLAPSE behind `Pick dates`** | Keeps default Plan screen clean and above-the-fold at `375x667`; opens cleanly when custom dates needed (`>=36px` `@320px`, `~40.5px` `@360px`, `~42.5px` `@375px`, `>=44px` `@390px+`). |
| Trip window summary pill (`N Calendar Day(s)`, IST note) | `MonthCalendarPicker.tsx:336-346` | **MERGE** | Merged into single live envelope line: `"Leave Sat 8:00 -> back Sun 8:30 pm (IST)"`. |
| Departure time & Return deadline `<input type="time">` + presets (`06:00/07:00/08:00`, `19:30/20:30/21:30`) | `MonthCalendarPicker.tsx:353-440` | **COLLAPSE** | Move into `"Adjust details"` (collapsed by default with `Sat 08:00` / `Sun 20:30` defaults). |
| Validation error alert (`role="alert"`) | `InputScreen.tsx:165-169`, `MonthCalendarPicker.tsx:447-452` | **KEEP** | Must stay visible inline (`1–4 calendar days`, order validation). |
| `GroupSizePicker` (`−`/`+` stepper, number box, presets `2..12`, vehicle card) | `InputScreen.tsx:172-176`, `GroupSizePicker.tsx:83-166` | **SIMPLIFY / SPLIT** | Keep simple `WHO` stepper (`1..10`) visible by default; move vehicle type breakdown & quick convoy presets (`6/8/10/12`) into `"Adjust details"`. |
| `BudgetPicker` (custom input, 5 chips `₹3k–₹25k`, soft reality check note) | `InputScreen.tsx:179-182`, `BudgetPicker.tsx:55-112` | **SIMPLIFY** | Show concise `BUDGET` optional row (`Default ₹6,000/person · Change`) or compact chip strip without 10-line explanation box. |
| Primary CTA (`Run Reality Check →`) | `InputScreen.tsx:185-193` | **KEEP (relabel)** | Relabel to `"Compare escapes"` (`>= 44px`, above the fold at `375x667`). |

### 1.4 Screen 3 — Compare (`src/screens/CompareScreen.tsx`, `src/components/DestinationGuideModal.tsx`)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| `ProgressBar` step 2 | `CompareScreen.tsx:89` | **KEEP** | Step indicator. |
| Hero pill + `<h1>` + trip summary + `← Edit dates & limits` link | `CompareScreen.tsx:96-113` | **SIMPLIFY** | Keep compact title + 1-line date/edit link + stated `"Best fit"` ranking rule line (Decision 3). |
| Grid header + `"✓ Deterministic Reality Check"` badge | `CompareScreen.tsx:120-129` | **MERGE / COLLAPSE** | Replace generic badge with the explicit 1-line ranking rule. |
| Destination photo, license, verdict chip, name, route km | `CompareScreen.tsx:166-219` | **KEEP (tighten)** | Core card visual & corridor ID. |
| Existing tier badge (`Top Recommendation`, `Quick Escape`, etc.) | `CompareScreen.tsx:209-214` | **MERGE into `"Best fit"`** | Decision 3: only mark ONE `"Best fit"` card; keep Tight/Not Recommended non-colour cues distinct (shield/alert/striped rule). |
| Multi-sentence `whyRecommended` paragraph | `CompareScreen.tsx:226-230` | **REPLACE / COLLAPSE** | Move prose into expandable `"Why this result?"`; show ONE `"Best for"` derived tagline on card front (`[PROPOSAL PLACEHOLDER]` / derived from `destinations.ts`). |
| 3 metrics (`One-Way Drive`, `Sightseeing`, `Return Margin`) | `CompareScreen.tsx:233-286` | **KEEP (compact)** | Tighten to 3 concise numbers (`Drive`, `Free time`, `Buffer`) under a single human headline (`"Back by 6:30 pm, 2h buffer"`). |
| Separate `"On schedule / Narrow buffer / Projected late"` explainer box | `CompareScreen.tsx:289-316` | **MERGE / COLLAPSE** | Headline absorbs the return time + buffer; detailed explanation sits inside `"Why this result?"` expand. |
| Expandable details (`Depart/Return` table, `Daylight vs Evening`, `Drive Breakdown`, `What if drive takes longer?` −15/+15/presets, Bandipur curfew, `Detailed Mathematical Breakdown` button, `Explore Guide` button, `Select & Build Itinerary →`) | `CompareScreen.tsx:319-525` | **KEEP inside Expand + COLLAPSE** | Bandipur / Ooty restriction & blocker reason stay visible on card front (not hidden); delay simulator + math breakdown + Guide stay 1 tap away inside `"Why this result?"`. |
| Footer buttons: `"Why this result? / Trip details"` + `"Explore This Trip →"` | `CompareScreen.tsx:532-554` | **KEEP (1 button + expand)** | Make card have ONE primary button (`"Plan this trip"` / `"Explore This Trip →"`) and quiet `"Why this result?"` expand toggle. |
| Mathematical Breakdown `<Modal>` + `<DestinationGuideModal />` | `CompareScreen.tsx:562-690` | **KEEP** | Preserves deep math transparency & destination guide modal (`"verified"` wording cleaned up in Guide footer). |

### 1.5 Screen 4 — Schedule (`src/screens/ScheduleScreen.tsx`, `src/components/TripMap.tsx`)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| Invalid URL & unknown destination fallbacks | `ScheduleScreen.tsx:85-119` | **KEEP** | Error recovery invariant. |
| `ProgressBar` step 3 | `ScheduleScreen.tsx:530` | **KEEP** | Decision 5 step indicator. |
| Hero block: pill, destination pill, `← Other Destinations`, `Review & Share →` #1, `<h1>` (`What should we explore along the way?`), subtitle, 3 metadata chips + `Edit dates & limits` | `ScheduleScreen.tsx:536-603` | **COLLAPSE** | Reduce 5 stacked blocks before timeline to: header title + step bar + ONE summary line (`Sat 5 Dec 08:00 – Sun 6 Dec 20:30 · 2 people · Edit`). Remove duplicate top `Review & Share →` #1. |
| Transactional `"What Changed?"` Undo bar | `ScheduleScreen.tsx:608-626` | **KEEP** | Essential after Edit/Move/Add/Remove. |
| Sticky verdict card (`<Badge>`, margin, arrival/deadline, blocker pill, `Move Activity / Make Fit`, `Review & Share →` #2, conflict note) | `ScheduleScreen.tsx:629-713` | **MERGE into Compact Top Verdict Line + Bottom Sticky Bar** | Keep compact verdict + buffer line visible once near top (`"Comfortable · back 18:30, 2h planned buffer"`), plus live buffer meter & single `"Review & Share"` CTA pinned in sticky bottom bar. Keep Ooty/Bandipur curfew alert (`:743-750`) visible directly below! |
| Guest banner (`Shared trip preview · Editing is disabled...` + `Edit My Own Copy` + `Review & RSVP →`) | `ScheduleScreen.tsx:715-740` | **UPDATE for Decision 6 (Option A)** | Guests edit a local ephemeral copy cleanly without disabled controls, with organizer protection banner + `"Reset to Shared Plan"`. |
| Route curfew warning (`Night Curfew in Effect` for Ooty / Bandipur) | `ScheduleScreen.tsx:743-750` | **KEEP (visible always)** | Engine invariant: Ooty/Bandipur curfew never hidden. |
| Mobile collapsible map toggle (`Show Map`) + `<TripMap />` (`lg:hidden` + desktop `col-span-5`) | `ScheduleScreen.tsx:753-786`, `1441-1457`, `TripMap.tsx` | **KEEP (enhanced per 3.6 & Addendum)** | Collapsible card above timeline on mobile with numbered pins matching timeline (`1`, `2`...), `"Expand map"` full-screen trigger, caption `"Map shows free-flow times; plan shows +20% buffered times"`. |
| Day tabs (`Day N (k stops)`) + `+ Add Place / Spot` tab + counter (`Day 1 of 2`) | `ScheduleScreen.tsx:809-852` | **KEEP day tabs; MOVE `+ Add Place` out of tabs** | Decision 3.4: `+ Add Place` belongs in free-time/day action or `"More options"`, not masquerading as a day tab. |
| Timeline Category 1 — Stop card (`#n`, `Stop #n` badge, title, optional tag, time, ticket cost, visible `Edit`, `Move`, `Remove`) | `ScheduleScreen.tsx:873-962` | **SIMPLIFY** | Hero card for stops; keep max 2 badge types; `Edit` (or tap duration chip) visible + `Move` & `Remove` inside `...` menu (`>=44px`). |
| Timeline Categories 2, 4b, 5 — Logistics (`DRIVE`, `CHECK_IN`, `MEAL`, `TRANSFER`, `REST`, `PITSTOP`, `WAIT`) | `ScheduleScreen.tsx:965-1129` | **COLLAPSE to single-line rail rows** | Collapse 5 distinct heavy cards into quiet single-line rows on a vertical time rail (`TRANSFER` still opens Adjust modal via compact `"Adjust"` action). |
| Timeline Category 3 — Free time (`Evening Leisure`, `"Use This Time"` CTA) | `ScheduleScreen.tsx:1012-1054` | **KEEP (thin gap + spare-time suggestion)** | Keep as thin dashed gap with spare-time prompt (3.4.1 idea 3: `"1h 15m spare. Stay 45m longer..."`). |
| Tab 2 `Add Place` form (`:1136-1232`) | `ScheduleScreen.tsx:1136-1232` | **MOVE to Sheet/Modal** | Opened from `"Add stop"` / free-time gap or Map Pin flow, never a top Day tab. |
| Drawer 1 (`Verified Highway Pitstops`) & Drawer 2 (`What if the drive takes longer?`) | `ScheduleScreen.tsx:1235-1424` | **COLLAPSE under `"More options"`** | Both collapsed inside one `"More options"` accordion below timeline; relabel `"Verified Highway Pitstops"` -> `"Corridor pitstops"` (`openingHours` / `OSM` evidence kept inside card detail). |
| Footer `Review Trip & Cost Sharing →` #3 | `ScheduleScreen.tsx:1428-1436` | **REMOVE (consolidated into Bottom Sticky Bar)** | Only ONE `"Review & Share"` primary action per screen. |
| 3 Modals (`Move Activity`, `VisitEditor / Use This Time`, `Local Transfer`) + `DestinationGuideModal` | `ScheduleScreen.tsx:1463-1881` | **KEEP + Add Pace-Preset Sheet (`3.4.1`)** | Preserve `Modal` a11y (`role="dialog"`, `dvh`, sticky footer); add Pace Presets + 15m stepper sheet when tapping stop duration. |

### 1.6 Screen 5 — Review (`src/screens/ReviewScreen.tsx`)

| Element | `file:line` | Action | Reason |
|---|---|---|---|
| Invalid URL & unknown destination fallbacks | `ReviewScreen.tsx:69-102` | **KEEP** | Error recovery invariant. |
| `ProgressBar` step 4 | `ReviewScreen.tsx:256` | **KEEP** | Step indicator. |
| Hero status pill + `<h1>` + subtitle + `← Edit Schedule` | `ReviewScreen.tsx:259-314` | **SIMPLIFY** | Slim top header with verdict chip & `"← Edit Schedule"` link; drop bulky multi-box hero + duplicate prose. |
| Guest banner (`Trip Invitation from ...` + `Jump to RSVP ↓`) | `ReviewScreen.tsx:317-332` | **UPDATE for Option A** | Show shared-trip summary + option to open editable local copy cleanly. |
| Critical Schedule Blockers box (`isNotRecommended`) | `ReviewScreen.tsx:335-364` | **KEEP (visible)** | Must stay prominent whenever infeasible or Bandipur warning active. |
| Large photo hero + 4 summary stats (`Organizer`, `Party Size`, `Distance`, `Budget`) | `ReviewScreen.tsx:367-441` | **SLIM DOWN** | Slim compact photo banner + verdict chip (so Primary Share Bar sits immediately visible above fold at `375x667`). |
| 3 Primary Facts (`Expected Home Arrival`, `Return Deadline Margin`, `Estimated Cost Per Traveler`) | `ReviewScreen.tsx:444-489` | **KEEP** | Single compact 3-column strip (`home-by`, `planned buffer`, `cost/person`). |
| `Save & Share Trip` (5 buttons: `Share Trip`, `Save Trip`, `WhatsApp Invite`, `Copy Text Summary`, `WhatsApp Summary`) | `ReviewScreen.tsx:492-560` | **SIMPLIFY into Sticky Bar + Organizer Input + Overflow** | Move **`"WhatsApp invite"`** (primary) + **`"Copy link"`** (secondary) into a **sticky bottom bar** (visible without scrolling at `375x667`); ask `Organizer name (optional)` right above/at share time; collapse `Copy Text Summary` & `WhatsApp Summary` into `"More ways to share"`; **remove `"Save Trip (This Device)"`** (since all trip state lives deterministically in the URL, `"Copy link"` / bookmarking already preserves the full trip; local storage `My Trip` drawer is dropped/hidden during planning under Decision 5). |
| Guest RSVP form (`isGuestView`, `Your Name to RSVP`, WhatsApp RSVP handoff, protection disclosure) | `ReviewScreen.tsx:562-606` | **KEEP** | Honest WhatsApp handoff (`"WhatsApp opened. Send the message there..."`) + guest protection preserved. |
| 4 Accordions (`Vehicle Fleet`, `Day-by-Day Itinerary`, `Route & Planned Places`, `Plain-Text Messaging Summary`) + `Planning Assumptions & Disclosures` | `ReviewScreen.tsx:620-903` | **KEEP (all collapsed by default)** | Clean progressive disclosure; remove `"Verified Schedule"` pill on Accordion 2 (`"Schedule summary"` instead). |

---

## 2. Step 1/2 Engine & Data Audits (No Guessing)

### 2.1 `src/engine/recommendations.ts` Ordering Contradiction Check
**Real sorting logic in `src/engine/recommendations.ts:142-295`:**
1. Destinations are first assigned a **hardcoded `tier` per calendar-day bucket (`numDays`)**:
   - `numDays === 1`: Nandi Hills (`RECOMMENDED`), Mysuru (`TIGHT`), Coorg (`NOT_RECOMMENDED`), Ooty (`NOT_RECOMMENDED`).
   - `numDays === 2`: Mysuru (`RECOMMENDED`), Nandi Hills (`VIABLE`), Coorg (`VIABLE`), Ooty (`TIGHT`).
   - `numDays === 3`: Coorg (`RECOMMENDED`), Ooty (`RECOMMENDED`), Mysuru (`VIABLE`), Nandi Hills (`NOT_RECOMMENDED`).
   - `numDays >= 4`: Ooty (`RECOMMENDED`), Coorg (`RECOMMENDED`), Mysuru (`VIABLE`), Nandi Hills (`NOT_RECOMMENDED`).
2. `evaluateFeasibility()` overrides `tier` only when `rating === 'Not Recommended'` (-> `NOT_RECOMMENDED`) or `rating === 'Tight' && tier === 'RECOMMENDED'` (-> `TIGHT`). A `VIABLE` destination that passes `Comfortable` remains `VIABLE` (weight `2`).
3. `verifiedRecs.sort` (`:288-295`) compares `TIER_ORDER[a.tier] - TIER_ORDER[b.tier]` (`RECOMMENDED=1 < VIABLE=2 < TIGHT=3 < NOT_RECOMMENDED=4`), tie-breaking descending by `destinationSlackMinutes`.

**Contradiction Verdict:** **YES — `recommendations.ts` contradicts the proposed rule** (`"most usable free time among Comfortable options; the rest sorted by drive time"`):
- On a standard 2-day weekend (`Sat 08:00 -> Sun 20:30`), Nandi Hills, Mysuru, and Coorg all evaluate `Comfortable`, and **Nandi Hills** has the shortest drive (62 km) and **most usable destination free time** — yet `recommendations.ts` ranks **Mysuru #1** (`RECOMMENDED=1` beats `VIABLE=2`).
- Remaining destinations sort by hardcoded `tier` then descending `destinationSlackMinutes`, **not** ascending `baselineOneWayDriveMinutes` (e.g., for 3 days, Ooty ~7.75h base drive outranks Mysuru ~3.25h base drive).
- **Wireframe handling:** Wireframes mark one `"Best fit"` card and display the proposed rule (`[ENGINE RULE ALIGNMENT NEEDED: Compare UI currently relies on recommendations.ts TIER_ORDER; wireframes note the exact contradiction until PO approves updating recommendations.ts or updating the UI rule text]`).

### 2.2 `src/data/destinations.ts` Duration & Opening-Hours Audit (`3.4.1`)

| Destination / Activity | `durationMinutes` | `openTime` – `closeTime` | `lastEntryTime` | `openingHoursEvidence` |
|---|---|---|---|---|
| **Nandi Hills** — Viewpoint (`nandi-viewpoint`) | `120` | `06:00` – `18:00` | *Missing* | `official` (2026-10-24) |
| **Nandi Hills** — Bhoga Nandeeshwara Temple (`nandi-temple`) | `60` | `06:00` – `19:00` | *Missing* | `assumption` ("not verified") |
| **Mysuru** — Mysore Palace (`mysuru-palace`) | `150` | `10:00` – `17:30` | **`17:00`** | `official` (2026-10-24) |
| **Mysuru** — Devaraja Market Walk (`mysuru-market`) | `60` | `09:00` – `20:00` | *Missing* | `assumption` ("not verified") |
| **Coorg** — Abbey Falls (`coorg-abbey`) | `90` | `09:00` – `17:00` | *Missing* | `official` (`ticket counter cutoff not verified`) |
| **Coorg** — Raja's Seat (`coorg-raja`) | `60` | `09:00` – `20:00` | *Missing* | `official` (2026-10-24) |
| **Ooty** — Gov. Botanical Garden (`ooty-botanical`) | `120` | `07:00` – `18:30` | *Missing* | `assumption` ("NOT verified") |
| **Ooty** — Doddabetta Peak (`ooty-doddabetta`) | `90` | `09:00` – `18:00` | *Missing* | `assumption` ("unverified") |

**Findings:**
- **Zero activities** contain min/typical/max durations (`Quick look / Take your time / Linger` preset values do not exist in `src/data/`).
- Only **`1` of `8`** activities (`mysuru-palace`) has `lastEntryTime` (`17:00`).
- Only **`4` of `8`** activities have `openingHoursEvidence.level === 'official'`.
- **Wireframe policy:** Presets in the `3.4.1` Pace-Preset sheet (`30m / 60m / 90m` or `-30m / base / +30m` around `durationMinutes`) are labeled **`[ASSUMED PRESETS — NOT IN destinations.ts]`**, and missing `lastEntryTime` fields display `"Last entry not sourced"`.

### 2.3 Existing Source-String Tests That Will Break Under Redesign
Do **not** delete without PO approval. Re-author as behavior tests during implementation:
- `src/tests/calmComparisonRedesign.test.ts` (5 tests: asserts `"Explore This Trip →"`, `"Why this result? / Trip details"`, `"One-Way Drive"`, `"On schedule:"`, etc.)
- `src/tests/calmReviewAndRelease.test.ts` (5 tests: asserts `"Save Trip (This Device)"`, `"WhatsApp Summary"`, `"Copy Text Summary"`, collapsed `<details>`, `"Expected Home Arrival"`, `"Return Deadline Margin"`)
- `src/tests/calmTripWorkspace.test.ts` (7 tests: asserts `"What should we explore along the way?"`, `"Move Activity / Make Fit"`, `"Edit dates & limits"`, `"Verified Highway Pitstops"`, `"Show Map"`, `"Shared trip preview"`)
- `src/tests/finalTwoCorrections.test.ts` (keeps `ReviewScreen` RSVP only; stays compatible if RSVP stays on Review)
- `src/tests/resubmissionFocusSprint.test.ts` (Test 11: asserts `"What if the drive takes longer?"`, `"Save Trip (This Device)"`)
- `src/tests/unifiedWarmExperience.test.ts` (Tests 6, 7, 8: asserts old labels & exact markup substrings across Compare/Schedule/Review; Test 3 `"Prototype V2"` negative guard stays intact)
- `src/tests/a11yStructureGuards.test.ts` (`Test 2` / `Test 4`: asserts specific strings like `OriginPicker` `handleUseCurrentLocation` if OriginPicker GPS is removed, and exact modal `closeLabel` strings)

---

## 3. Core Screens (1–5) & Map Addendum Screens (A–F) Specification

All mockups live in `docs/wireframes/` (`tokens.css`, `index.html`, `home.html`, `plan.html`, `compare.html`, `schedule.html`, `review.html`, `map-planning.html`) and use **only** `@48` design tokens (`--color-surface-cream`, `--color-ink`, `--color-muted`, `--color-brand-strong`, `--color-verdict-*` for verdicts only, `--color-sage-strong`), `>= 12px` typography, `>= 44×44px` interactive tap targets (`375×667`, `390×844`, `1280×800`).

### 3.1 Screens 1–5 Summary & Tap Behavior

| Screen | States Covered (`docs/wireframes/`) | Key Tap Targets (`>= 44×44px`) & Tap Outcome |
|---|---|---|
| **1. Home** (`home.html`) | Default hero + 3 static steps + 4 browse cards | `@48` home (`/`), `Plan a weekend` (`/plan`), `See destinations` (`/#destinations` or `/compare`), `BottomNav` tabs (`Home`, `Plan`). Destination cards are browse-only (`pointer-events` info only). Uses approved `<h1>` `"Will you be back by Sunday?"` + placeholder subtitle. |
| **2. Plan** (`plan.html`) | `default`, `adjust` (Adjust details open + Pick dates calendar preview), `error` (`role="alert"`) | `This weekend` / `Next weekend` / `Pick dates` (`44px`), Party stepper `−` / `+` (`44×44`), `Budget` chips (`44px`), `Adjust details` toggle (`44px`), `Compare escapes` primary CTA (`/compare`, `48px` tall, above fold at `375×667`). |
| **3. Compare** (`compare.html`) | `comfortable` (all Comfortable + Best fit), `mixed` (Tight + Not Recommended + Ooty Bandipur), `expanded` (`Why this result?` open) | `← Edit` (`/plan`), `Why this result?` expand (`44px`), Delay `−15` / `+15` / presets (`44×44`), `Breakdown` & `Guide` modal triggers (`44px`), Single card CTA `"Select destination →"` (`/schedule/:id`). Ooty/Not Recommended carry striped left rule + icon + border token (not colour alone). |
| **4. Schedule** (`schedule.html`) | `default`, `tight`, `blocker`, `multiday` (Day 2 `0 stops`), `ooty` (Bandipur curfew), `guest` (Option A), `long` (5+ stops + budget warning), `variants` (A Presets / B Stepper / C Presets+Meter), `modal-pace`, `modal-move`, `modal-transfer`, `map-expanded`, `map-clustered` | Compact header `Edit` (`44px`), `Expand map` (`44px`), Day tabs (`44px`), Stop card `Duration pill` -> Pace-Preset Sheet (`44px`), Stop `Edit` (`44px`), Stop `...` menu -> Move / Remove (`44×44`), Free-time spare prompt (`Use time` / `Stay 45m longer`), `"More options"` accordion (`44px`), Sticky bottom bar with **Live Buffer Meter** + `"Review & Share →"` (`>= 44px`, above fold at `375×667`). All modals have sticky footers reachable without scrolling at `375×667`. |
| **5. Review** (`review.html`) | `default` (Organizer above fold), `open` (accordions expanded), `guest` (Option A RSVP + editable copy CTA) | `← Edit schedule` (`44px`), Organizer name `<input>` (`>= 44px`), 4 `<details>` summary headers (`>= 44px`), `More ways to share` (`44px`), Sticky bottom bar with **`"WhatsApp invite"`** (primary, `whatsapp` token) + **`"Copy link"`** (secondary, `>= 44px`, above fold at `375×667`). `"Save Trip (This Device)"` removed (redundant with deterministic share URL). |

### 3.2 Map-First Addendum Screens A–F (`docs/wireframes/map-planning.html`)

- **Screen A — Map Planning Screen:** Full-height interactive corridor map (`routePolyline`, `origin` dot `#344F48`, `destination` ringed dot `#B04D27`, numbered Stop pins `1`/`2` matching list, neutral POI pins `#5E6F6A` / `#FFF7F0` — zero verdict green/amber/red on POIs), top interactive summary chips (`Route · Dates · Return by · People`, `44px` min height — tapping opens single-field quick popover/editor), collapsed top-right Search icon (`44×44`), bottom-right `+` / `−` Zoom, Locate-me (visual affordance disabled/flagged against live-GPS constraint — see §5), Layers toggle (`44×44`), `© OpenStreetMap` attribution. Bottom sheet has 3 snap heights: **Peek** (`summary + verdict + buffer`), **Half** (`day selector + stop list`), **Full** (`full itinerary + Move/Add`). Desktop `1280×800`: fixed `380px` left itinerary panel + fluid right map (no chat rail).
- **Screen B — Pin Card:** Overlay card pinned cleanly above Peek/map footer: POI name, type (`Food` / `Fuel & EV` / `Restroom` / `Viewpoint`), `"+12 min detour"`, `"Hours not verified · Data updated: 2026-10-25"`, `"Add stop"` (`primary`, `44px`), `"Directions ↗"` (`secondary`, `44px`), `"Close"` (`44×44`).
- **Screen C — Add-Stop Confirm Sheet:** Stay duration chips (`30m / 45m / 1h / 1.5h / Custom`, `44px`), **mandatory pre-confirm consequence line** computed by `evaluateVisitScheduling` / `evaluateFeasibility`: `"Adds 12 min detour + 45 min stop. Planned buffer 1h 40m → 43m (Tight)"` (verdict badge + colour). Also models **infeasible state** (`Return margin -15m`, non-blocking, suggesting `"Shorten stay to 30m"` / `"Move to Day 2"` / `"Drop optional stop"` — `[COPY PENDING APPROVAL]`) and **Added state** (`"Added ✓ ▾"` menu with `Add again` / `View in plan` / `Remove`).
- **Screen D — Search State:** Collapsed search icon (`44×44`) -> full-width top search bar + close (`44×44`) -> grouped dropdown suggestions (`Typed query` first, then `Places on your route`, `Towns`, `Food & fuel` — `>=44px` rows). Also models **Outside Coverage** (`"That place is outside the area @48 covers today."` `[COPY PENDING APPROVAL]` + nearest covered town button like `Mysuru`), **Empty** (`No matching corridor stops — add a Custom Stop?`), **Loading** skeleton, and **Error** fallback.
- **Screen E — Plan List with Map Linked:** Two-way highlight sync (tap row #2 -> highlights pin #2 and centres smoothly; tap pin #2 -> scrolls row #2 into view with subtle ring highlight). Shows **drive time** between legs (`~30m local transfer`) with optional `"Distances"` toggle (`km` shown alongside time), per-day `+ Add` (`44px`), Undo / Redo (`44×44`), and one `"Open in Maps ↗"` link per day (displaying trimmed-waypoint notice if `>9` waypoints).
- **Screen F — Full-Screen Map:** Full-viewport map (`375×667`, `390×844`, `1280×800`) with top-left `>=44px` `"← Back to plan"` pill, search trigger, zoom/locate/layers/list toggle (`44×44`), category legend (`Start`, `Destination`, `Stop #`, `Pitstop/POI`), OSM attribution.

---

## 4. Map & List Touch-Conflict Resolution (Addendum §8 Requirement)

**Where map & list can conflict on touch:**
1. Dragging upward/downward inside the mobile Bottom Sheet (`Half` state) could accidentally pan the underlying map or fight vertical list scrolling when the list is scrolled midway down.
2. Pinch/pan gestures near the top summary chips or bottom-right map chrome (`Zoom`, `Layers`) could register unintentional map taps or pin clicks.
3. Tapping a clustered POI pin vs adjacent stop pins along NH 275 (`maddur-tiffanys`, `kamat-lokaruchi`, `shivalli-channapatna` — documented `9.5–11.4 px` spacing at `375px`) causes mis-taps.

**Resolution in Wireframes & Implementation Spec:**
- **Strict Drag-Handle Isolation (`Peek` / `Half` / `Full`):** Only the `48px` tall top handle bar (`touch-action: none`) snaps the sheet (`Peek` <-> `Half` <-> `Full`). Inside the sheet body (`overflow-y: auto; overscroll-behavior-y: contain; touch-action: pan-y`), touch scrolls only the list and never drags the sheet height or pans the map behind it.
- **Pointer Barrier on Backdrop / Header Chrome:** Top chips strip and bottom sheet carry `pointer-events: auto` with `stopPropagation` so swiping on chrome never leaks to Leaflet/map canvas; map panning is active strictly in the visible map band between top chips and bottom sheet top edge.
- **Cluster Disambiguation:** Close-together NH 275 pins cluster at overview zoom (`>= 44×44px` invisible hit wrapper per cluster) and expand or list selectable options when tapped instead of overlapping `10px` dots.

---

## 5. Architecture Split & Small-Commit Sequence (Non-Destructive)

Suggested implementation order (`Plan -> Review -> Compare -> Home -> Schedule -> Map-First`):

1. **Commit 1 (`feat(plan): simplify Step 1 defaults & collapsible Adjust details`):** Remove `Group/Solo` toggle (`InputScreen`), move organizer name out, add `This weekend / Next weekend / Pick dates` primary selector + collapsed `"Adjust details"`, live IST envelope readout. Update `ui` tests from string-matching to behavior tests.
2. **Commit 2 (`feat(review): slim header, sticky WhatsApp bar & organizer name at share`):** Add sticky primary share bar (`WhatsApp invite` + `Copy link`), move optional organizer name input to share section, fold redundant actions into `"More ways to share"`, remove `"Save Trip (This Device)"` (update `BottomNav` dependency accordingly).
3. **Commit 3 (`feat(compare): single Best fit badge, stated rule & simplified cards`):** *(Depends on PO decision reconciling `recommendations.ts` sorting rule vs UI rule text.)* Simplify card front to headline + 3 metrics + single CTA; keep Bandipur/Tight non-colour cues and expand details.
4. **Commit 4 (`feat(home): approved headline, 3 static steps & browse destination cards`):** Update `<h1>` to `"Will you be back by Sunday?"` + approved subtitle, replace `HowItWorksAnimation` with 3 static steps, trim to single `"Plan a weekend"` CTA + `"See destinations"` link, keep `BottomNav` only on Home.
5. **Commits 5a–5e (`refactor(schedule): behavior-preserving component split` before UI redesign):**
   - `5a`: Extract `ScheduleHeader.tsx` & `ScheduleVerdictBar.tsx` (zero behavior change).
   - `5b`: Extract `ScheduleTimeline.tsx` & `StopCard.tsx` (zero behavior change).
   - `5c`: Extract `ScheduleModals.tsx` (`Move`, `VisitEditor`, `Transfer`) & `ScheduleMoreOptions.tsx` (`Pitstops`, `DelaySimulator`).
   - `5d`: Apply visual redesign (`1`-line logistics rail, `...` menu on StopCard, Live Buffer Meter + sticky Review footer, spare-time prompts, Guest Option A ephemeral editing).
   - `5e`: Add Pace-Preset sheet (`3.4.1`) once preset durations / sourced `lastEntryTime` rules are approved.
6. **Commits 6a–6c (Map-First Addendum staging):** Production map shell + full-screen/list toggle (`6a`), baked corridor POI layer + Pin Card (`6b`), Add-Stop confirm sheet wired to `evaluateVisitScheduling` + corridor search (`6c`).

---

## 6. Risks, Test Breaks, Unverified Items & Open Questions

### Risks
- **Engine vs UI Rule Mismatch:** Updating Compare copy to claim `"most free time among Comfortable options"` while leaving `src/engine/recommendations.ts` untouched creates a visible contradiction (`Nandi Hills` vs `Mysuru` on 2-day weekends).
- **Guest Mode Option A:** Moving guests from read-only to ephemeral local copy must ensure `guest=1` never writes into the organizer's `savedTrips` `localStorage` keys (`savedTrips.ts`), even if `savedTrips` / `Save Trip` is removed.
- **ScheduleScreen Size:** Building Map Addendum Screens A–F or Pace Presets directly inside `ScheduleScreen.tsx` violates the `AGENTS.md` rule against growing `ScheduleScreen.tsx`; extract components first.
- **Map Constraint Conflict (`Locate-me`):** Addendum §3.3 & §5A borrow a `Locate-me` map control from Mindtrip, **but** `AGENTS.md` & Main Brief §3.6 forbid live GPS/location tracking (`OriginPicker` `"Use current location"` is slated for removal). Do not wire GPS without explicit PO reversal.

### Items That Could Not Be Decided Without Data / PO Approval
1. **Home supporting line copy** below `"Will you be back by Sunday?"` (placeholder shown).
2. **`recommendations.ts` ordering vs Compare `"Best fit"` rule** (change engine ordering, or update Compare's stated rule to match engine's corridor-fit tiers?).
3. **Compare `"best for"` 1-line card tags** (`destinations.ts` has `highlights` in `destinationGuides.ts` / `CANDIDATE_DESTINATIONS`, not a short structured `bestFor` field).
4. **Pace-Preset durations (`Quick look / Take your time / Linger`) & missing `lastEntryTime` (`7` of `8` activities)** — requires either a fixed percentage/minute offset from `durationMinutes` or PO-approved sourced data.
5. **Addendum §6 POI dataset (fuel, EV charging, public restrooms, viewpoints, last-updated snapshot dates)** — currently `src/data/pitstops.ts` contains only `food` entries (`7` restaurants across NH 275 & NH 44); **zero** `fuel`, `EV`, or standalone `restroom` nodes exist in `src/data/`.
6. **Origin baseline wording** (`"Koramangala (demo origin)"` in `OriginPicker.tsx:122` vs `"MG Road, Bengaluru"` in `routePlaces.ts:29` & `ReviewScreen.tsx:890`).
7. **Schedule/Compare `"What if"` / infeasible wording** (Screen C infeasible prompt + Screen D `"outside the area @48 covers today"` wording marked pending approval).
8. **`Locate-me` map button** in Addendum vs `no live GPS` constraint in `AGENTS.md` / Main Brief §1.2 & §3.6.
9. **Compare `"Explore This Trip"` -> should it open Schedule (existing) vs Map-First Planning Screen A?** And does `My Trip` modal leave completely when `BottomNav` drops on Steps 1–4 and `"Save Trip (This Device)"` is removed on Review?

### Unverified in Design Stage
- Real-device touch ergonomics (bottom-sheet drag handle, `320–375px` calendar pitch, iOS Safari `dvh` safe area, VoiceOver/TalkBack navigation).
- Live OSRM / production vector tile rendering latency inside Leaflet vs static SVG/CSS wireframe approximations.
