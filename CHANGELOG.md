# Changelog

## 2.7.1 (release) — 31 Dec 2026

- Removed callsign from credits (privacy).
- Version label is V2.7.1 · single-file build `Science_Math_Adventure_V2.7.1.html`

## 2.7.0 (release)

Added the Gyroscope Lab as a first-class Science & Math Adventure lab.

- Lab button opens a Science Labs hub with Chain Reaction Lab and Gyroscope Lab
- Gyroscope Lab uses Val’s audited right-handed 3D engine: orbit camera, `(e_theta, e_phi, e_r)` basis, `τ = r × W`, `Ω_p = ±mgr/(I_s ω_s)` for CCW and CW spin, live `|Ω_p × L_s − τ| = 0` check, and rotor spin by the right-hand rule
- Kid-friendly “Why Doesn't It Fall Over?” red-dot explanation stays in front; Easy keeps equations behind a peek toggle, Intermediate/Advanced open the Basic Equations card
- Complete Newton force balance: optional `f_c = m Ω_p² r sin θ` arrow and equation
- Fast-spin steady-precession label, safe spin floor `ω_s ≥ 30 rad/s`, and a separate `ω_s = 0` No Spin / Tip Over mode
- Short gyroscope check awards up to 3 stars and feeds Score / Streak; old `sciMathAdventureV2` saves keep Chain Reaction stars
- Light and Dark canvas colours, touch-safe orbit dragging, and the animation loop stops when leaving the lab
- Follow-up polish: Spin again restores the pre-tip tilt, `f_c` and `L_s` arrows stay on canvas, quiz Next stays hidden until an answer, and Parent Report lists Gyroscope Lab stars
- Visual tweaks: larger default `f_c` arrow, `L_s` tip stays inside the canvas through a full turn, and Learning Level buttons wrap on narrow phones
- Version label is V2.7.0 · single-file build `Science_Math_Adventure_V2.7.0.html`

## 2.6.6 (release)

Shipped the Chemistry category for ages 6–12 as the main release.

- New **Chemistry** category with age-appropriate lineups (states of matter stay in Science — no duplicate)
  - **Young Explorer (6–8):** Mixtures (with sort-the-mix lab), Acids & Bases (gentle kitchen science + safety)
  - **Big Explorer (9–12):** Atoms & Molecules (with H₂O lab), Chemical Changes, plus Acids & Bases
- Questions teach real ideas with short explainers after answers (not trivia-only)
- Chemistry Medal + Molecule Rookie stickers; accordion nav picks up Chemistry automatically
- Acids & Bases copy scrubbed for ages 6–12: kitchen-safe analogies, adult supervision, protective gear, “never taste chemicals” — no graphic injury or drinking-as-wrong-answer options
- Version label is V2.6.6 · single-file build `Science_Math_Adventure_V2.6.6.html`

## 2.6.5 (release)

Shipped sticky-bar removal so the victory cat stays fully visible.

- Removed the sticky bottom age/score bar — it duplicated the header badge and footer score UI and covered the victory-cat animation
- Header age badge (Young ↔ Big) and Score / Streak footer stay as the single source of truth
- Toast returns to the top of the screen; phone layout no longer reserves bottom padding for a dock
- Keeps V2.6.4 phone polish (accordion section menu, compact short-landscape header, kid-facing type ≥12px) without the bottom dock
- Version label is V2.6.5 · single-file build `Science_Math_Adventure_V2.6.5.html`

## 2.6.4 (release)

Shipped phone/iPad QA polish as the main release.

- Sticky bottom age badge + score while playing (Young ↔ Big always reachable)
- Section menu uses accordion categories + horizontal pill scroll on phone; Lab only from the top Lab button
- Compact header in short landscape (≤500px height); Dark theme moved into Settings on phone
- Kid-facing copy (tile blurbs, chip ⇄, lab subtitles) at least ~12px; sticker hint no longer letter-spaced
- Toast sits above the sticky bar and ignores taps; Settings stacks Progress / theme / RESET; About & gear meet 44px taps
- After first-visit onboarding (“Start exploring!”), the page scrolls back to the top so age tiles stay first
- Name modal denser in short landscape
- Includes V2.6.0–2.6.3: ages 6–12 adventures, Decimals & Percent, Electricity, My Progress, daily streak, onboarding, clickable header badge, top age tiles
- Version label is V2.6.4 · single-file build `Science_Math_Adventure_V2.6.4.html`

## 2.6.3 (release)

Shipped ages **6–12** kids education upgrade as the main release.

- Age adventure chooser is **large tiles at the top** (Young Explorer 6–8 vs Big Explorer 9–12), above the section menu — pick first, then sections
- Welcome screen shortened for phones; utility buttons compacted; denser phone / tablet layout
- Header age badge still toggles Young ↔ Big; Settings keeps a parent control
- Includes V2.6.0–2.6.2: band-specific section menus, Decimals & Percent, Electricity, My Progress, daily streak, onboarding, clickable header badge
- Version label is V2.6.3 · single-file build `Science_Math_Adventure_V2.6.3.html`

## 2.6.2

- Header age badge next to the player greeting is **clickable** — tap to toggle Young Explorer ↔ Big Explorer (rebuilds the section menu). No Settings needed
- Welcome-page age toggle still works the same way
- Version label is V2.6.2

## 2.6.1

- Age band is a clear toggle on the **welcome** page (Young Explorer 6–8 vs Big Explorer 9–12)
- Switching bands changes the **section lineup** for Math, Geometry, Science, Astronomy, and Physics — not only the questions inside the same sections
- Copy explains that each band is a different adventure with different sections; Smart Mix uses only the active band’s sections
- Settings age control remains as a secondary parent option
- Version label is V2.6.1

## 2.6.0

- Target ages clarified as **6–12** (Young Explorer ~6–8, Big Explorer ~9–12)
- Age band choice on first start (and in Settings) scales Smart Mix weighting, welcome suggestions, and Intermediate seeding for Big Explorer topics
- New Math topic: **Decimals & Percent** (tenths, hundredths, simple percent — computed answers with short explainers)
- New Science topic: **Electricity** with a circuit lab demo and fixed questions that teach closed/open circuits, conductors, and safety
- **My Progress** parent/teacher report (also in Settings) with copyable summary; daily play streak; new stickers
- First-visit onboarding, skip link, Escape to close modals, number keys 1–4 for multiple choice
- Schema 5 localStorage fields: ageBand, onboarded, dailyStreak (progress reset still keeps name, score, stickers, lab stars, sound, theme, and age band)
- Tests updated for V2.6.0; version label is V2.6.0

## 2.5.1

- Shapes, Angles, Perimeter, and Triangle Area moved from Math to Geometry. Math now has 11 topics. Geometry has 2D Shapes, Angles, Perimeter, Triangle Area, Measure, and 3D Shapes
- The two Angles topics are one Geometry Angles topic with the angle sizes and questions from both. Math Shapes is merged into 2D Shapes. Questions that were the same in both are kept once
- Saved progress migrates on load (schema 4): answered questions carry over, the merged level is the higher of the two, the larger completion count and any medal are kept
- Tests: 32 unit, 9 browser, and the contrast audit (0 violations). New tests cover the menu structure, merged pools, and the migration
- Version label is V2.5.1

## 2.5.0

- Answered questions are remembered for each player on this device and are not asked again. Math questions are generated from signatures. Fixed fact lists are at least twice as long as in 2.4.0 and do not recycle. A finished list says “You've answered every question here! No more questions”
- Every quiz section has Easy, Intermediate, and Advanced. Three first-try corrects in a row leave Easy, four leave Intermediate, and two missed questions in a row step Advanced or Intermediate down. The Chain Reaction Lab keeps its own 9-level stars
- New Geometry section: 2D shapes, angles, measuring, and 3D solids, with diagrams that follow the light and dark themes
- Settings includes Reset progress for a parent or teacher. It clears answered questions and levels and keeps the name, score, stickers, lab stars, sound, and theme
- Version label is V2.5.0

## 2.4.0

- Light and dark themes, contrast pass, and the page scrolls to the question on a phone

## 2.3.3

- Finished Chain Reaction Lab levels fill the overall progress bar

## 2.3.2

- About window and optional support note

## 2.3.1

- Chain Reaction Lab quiz answers and finished builds update the score bar

## 2.3.0

- Chain Reaction Lab
