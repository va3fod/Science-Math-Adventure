# Science & Math Adventure — by Val, VA3FOD

Science & Math Adventure is an interactive science and math learning game for kids (ages 6–12). This is a single-file web app you can open in any browser, on your phone, tablet, or computer, including offline.

[Play now on GitHub Pages](https://va3fod.github.io/Science-Math-Adventure/)

More apps by Val: [Val apps hub](https://va3fod.github.io/)

**Current release: V2.7.0.** Ages **6–12** with two adventures (Young Explorer 6–8 / Big Explorer 9–12), adventure tiles above the section menu, **Chemistry**, Decimals & Percent, Electricity, parent Progress report, and a phone-friendly welcome (scrolls home after onboarding). **V2.7.0** adds the **Gyroscope Lab**. **V2.6.6** adds Chemistry with different Young/Big topic lineups. **V2.6.5** removes the sticky bottom age/score bar so the victory cat stays fully visible. **V2.5.1** moved geometry topics into Geometry; **V2.5.0** added no-repeat questions, Easy / Intermediate / Advanced levels, and Geometry diagrams.

## What's new in V2.7

- **Gyroscope Lab:** a 3D spinning-wheel toy. Watch the red dot, flip CCW/CW spin, try No Spin / Tip Over, and peek at the fast-spin equations
- Lab button opens a Science Labs hub so Chain Reaction Lab and Gyroscope Lab are both easy to find
- Easy keeps the kid explanation in front; Intermediate and Advanced open the equations and the live `|Ω_p × L_s − τ|` check
- Optional `f_c` pivot-friction arrow completes Newton’s force balance

## What's new in V2.6

- **Young Explorer (6–8)** and **Big Explorer (9–12)** show **different section menus** (not just harder questions)
- Pick with large **tiles at the top**, or tap the age badge next to your name (⇄). Score and streak stay in the footer (no sticky bottom dock)
- Phone menu uses **accordion categories** and horizontal section pills; short landscape gets a compact header
- New Math: **Decimals & Percent**. New Science: **Electricity** (circuit lab + explainers)
- New **Chemistry:** Young gets Mixtures + gentle Acids & Bases; Big gets Atoms & Molecules, Chemical Changes, and Acids & Bases (states of matter stay in Science)
- **My Progress** report for parents/teachers, daily streak, first-visit onboarding, denser phone/tablet layout

## Features

- **Ages 6–12** with two adventures: **Young Explorer (~6–8)** and **Big Explorer (~9–12)**. Pick with the **tiles at the top**, or tap the age badge next to your name — that switches the **topic menu** (different sections per band). Smart Mix and progress use the active band’s sections
- **Decimals & Percent** (Math) and **Electricity** (Science, with a tap-the-switch circuit lab) teach real ideas with short explainers after answers
- **My Progress** report for parents and teachers (copyable summary), plus a **daily play streak**
- First-visit **onboarding**, skip-to-content link, Escape closes dialogs, and keys **1–4** pick multiple-choice answers
- **No repeated questions.** An answered question stays answered on this device, including after the browser is closed
- **Adaptive levels** on every quiz section: Easy, Intermediate, and Advanced. The current level is shown on the lesson and on each question
- **Geometry:** 2D Shapes, Angles, Perimeter, Triangle Area, Measure (perimeter, area, and circles), and 3D Shapes, with inline diagrams
- **Math:** counting, comparing numbers, addition, subtraction, place value, multiplication, division, multiples, word problems, fractions (same fractions and adding fractions), and **decimals & percent**
- **Science and space:** living things, states of matter, magnets, **electricity** (circuits lab), the water cycle, planets, sun/moon/stars, day and night, and a **Moon Phases** lab
- **Chemistry:** mixtures and gentle acids/bases for Young Explorers; atoms & molecules, chemical changes, and acids/bases for Big Explorers (with short explainers + mini labs)
- **Physics labs:** gears, pulleys, levers, gravity, forces, and simple machines
- **Chain Reaction Lab:** 9 physics-puzzle levels. Each one is *learn → quiz → build → reflect*: a short lesson, a quick quiz that unlocks the build stage, then place ramps, bouncy pads and springs so a ball sets off a chain reaction (dominoes, seesaws, bells and baskets). Earn up to 3 stars per level. Lab quiz answers and finished builds count on the Score / Streak bar, and finished lab levels fill the overall progress bar. The lab keeps its own 9-level star system and does not use the quiz Easy / Intermediate / Advanced levels
- **Gyroscope Lab:** a 3D gyroscope on a stand. A fast spin turns gravity’s tip-over push sideways, so the toy walks in a circle. Stop the spin and it tips over. Easy shows the red-dot story first; Intermediate and Advanced open the fast-spin equations, including `f_c`. A short check can earn up to 3 stars
- **Light and Dark themes:** a sun/moon button in the header switches the whole app, including labs, geometry diagrams, and canvas drawings. On a first visit it follows the device setting; after that it remembers your choice on this device
- Colours are chosen to stay readable in both themes (WCAG AA contrast)
- On a phone or tablet, picking a topic or starting a question jumps the view to the lesson or the answer box, so you do not have to scroll to find it
- Enter a **player name** (saved only in this browser)
- **Auto-next** after a correct answer
- **Sounds** with a mute button
- Stickers, streaks, a Smart Mix Quiz, and fireworks
- Progress is saved **locally in the browser only** — nothing is uploaded
- A tiny, anonymous **visit counter** (no cookies, no personal data) is shown in the credit line
- A small **About** button at the bottom of the page explains the app and how to send an optional Interac e-Transfer tip
- **Settings → Reset progress** lets a parent or teacher clear answered questions and put every section back to Easy

## How levels move

Each quiz section remembers its own level. A new section starts at Easy.

| From | What happens |
| --- | --- |
| Easy | 3 correct answers in a row moves up to Intermediate. Easy never drops |
| Intermediate | 4 correct answers in a row moves up to Advanced. 2 missed questions in a row moves down to Easy |
| Advanced | Advanced never rises. 2 missed questions in a row moves down to Intermediate |

These thresholds are the constants `LEVEL_UP_STREAK` (`{1: 3, 2: 4, 3: 0}`) and `LEVEL_DOWN_STREAK` (`{1: 0, 2: 2, 3: 2}`).

A question counts as a **correct** only when it is right on the **first try**. A miss that the player then fixes clears both streaks and counts as neither. A question whose answer is shown counts as one wrong. Number questions and questions with 4 choices allow 2 tries, so the first miss does not count yet. Questions with 2 or 3 choices show the answer after 1 miss, and that counts as the wrong.

Moving up shows: “Wonderful! You moved up to Intermediate. These questions will be a little more challenging.” Moving down shows: “That's okay! You moved to Easy. Extra practice will make you strong.” The badge on the question updates immediately, and the same note is shown once on the next question.

## Questions that do not repeat

Progress is stored in this browser under the key `sciMathAdventureV2`.

- **Math and measuring questions are generated.** Each concrete question has a signature such as `add|3|5`. The level is not part of the signature, so the same sum will not return at Intermediate after it was answered at Easy. Easy addition is 100 questions (1–10 plus 1–10). Easy subtraction is 77 questions. The old Shapes topic has 16 questions and then stops. Generator history keeps the newest 1,200 signatures (`GENERATOR_SEEN_CAP`). Older generator signatures can return after that cap; fixed questions are not dropped
- **Science, space, physics facts, and a small Geometry bank are fixed lists.** Each item has a stable id. Those lists are at least twice as long as in V2.4.0, and each level of each list has questions. A finished fixed list does not start over
- When a section and level has nothing left, the page says **“You've answered every question here! No more questions”** and offers another level or another section
- A player who already had a V2.4.0 “seen” list keeps those questions blocked, so updating the page does not immediately repeat them

### Fixed questions per section and level

Geometry practice is mostly generated (shapes, side lengths, angles, perimeter, area, volume). The counts below are the extra curated facts in that section. Gears and levers also add generated number questions on top of the fixed counts.

| Section | Easy | Intermediate | Advanced | Total |
| --- | ---: | ---: | ---: | ---: |
| 2D Shapes (curated) | 4 | 5 | 1 | 10 |
| Angles (curated) | 3 | 2 | 3 | 8 |
| Measure (curated) | 2 | 3 | 2 | 7 |
| 3D Shapes (curated) | 2 | 4 | 4 | 10 |
| Living Things | 28 | 28 | 28 | 84 |
| Solid, Liquid, Gas | 36 | 36 | 36 | 108 |
| Magnets | 26 | 26 | 28 | 80 |
| Water Cycle | 26 | 26 | 28 | 80 |
| Planets | 19 | 17 | 18 | 54 |
| Sun, Moon & Stars | 36 | 36 | 39 | 111 |
| Day & Night | 28 | 28 | 28 | 84 |
| Moon Phases | 25 | 25 | 23 | 73 |
| Gears (facts) | 10 | 10 | 11 | 31 |
| Pulleys | 27 | 27 | 28 | 82 |
| Levers (facts) | 9 | 9 | 10 | 28 |
| Gravity | 26 | 26 | 28 | 80 |
| Push & Pull | 28 | 28 | 29 | 85 |
| Simple Machines | 28 | 28 | 29 | 85 |
| Mixtures | 9 | 6 | 3 | 18 |
| Acids & Bases | 8 | 6 | 4 | 18 |
| Atoms & Molecules | 6 | 7 | 5 | 18 |
| Chemical Changes | 8 | 6 | 4 | 18 |

## What moved in V2.5.1

Shapes, Angles, Perimeter, and Triangle Area are geometry, so they now live in the Geometry section. Nothing was dropped.

- **Angles:** the old Math Angles and the Geometry Angles are one topic. It keeps every angle size from both (Easy now also has 20°, 40°, 100°, 140°, 160° from the old Math topic, plus 45° and 135° from Geometry), the triangle questions, and the curated facts
- **2D Shapes:** the old Math Shapes (name, sides, and corners of a circle, triangle, square, rectangle, pentagon, and hexagon) joined 2D Shapes. A question that was the same in both is kept once, so it is not asked twice
- **Perimeter** and **Triangle Area** moved over as their own topics with all their questions
- **Saved progress carries over.** When the page loads it merges the old history into the new topics, once, on this device. Answered questions stay answered. For the two merged topics the level is the higher of the two old levels, and its in-progress streak comes with it. Completion counts use the larger of the two, and a medal on either old topic becomes the merged topic's medal. Name, score, stickers, theme, and sound are untouched

## Geometry facts used in the questions

Diagrams use the theme colours, so the shapes and labels stay readable in light and dark.

- Triangle side names: equilateral (all sides equal), isosceles (at least two sides equal), scalene (all different). An equilateral triangle is a special isosceles triangle; if all three sides match, the most exact name is equilateral
- Angles: acute (under 90°), right (90°), obtuse (over 90° and under 180°). The angles in any triangle add up to 180°
- Perimeter is the distance around. Rectangle area is length × width. Triangle area is (base × height) ÷ 2
- Circles at the advanced level use π = 3.14. Circumference = 2 × π × radius. Area = π × radius × radius
- Solids: cube 6 faces, 12 edges, 8 vertices; cuboid the same with rectangle faces; sphere 0 flat faces, 0 edges, 0 vertices; cylinder 3 faces, 2 edges, 0 vertices; cone 2 faces, 1 edge, 1 vertex; square pyramid 5 faces, 8 edges, 5 vertices; triangular pyramid 4 faces, 6 edges, 4 vertices; triangular prism 5 faces, 9 edges, 6 vertices
- Volume: cube = side × side × side; cuboid = length × width × height; cylinder at the advanced level = π × radius × radius × height

## Reset progress

Settings is in the top row. A parent or teacher types `RESET` (capital or small letters both work) and presses Reset progress.

That clears answered questions, sets every quiz section back to Easy, and clears topic medals and topic progress. It keeps the player name, score, best score, stickers, Chain Reaction Lab stars, Gyroscope Lab stars, daily streak, age band, sound, and theme.

## How to use

- Open it in your browser on a phone, tablet, or computer: [https://va3fod.github.io/Science-Math-Adventure/](https://va3fod.github.io/Science-Math-Adventure/)
- Or download [`index.html`](./index.html) and open it locally — no install, and it works offline once downloaded.

The newest build is always attached to the [latest release](https://github.com/va3fod/Science-Math-Adventure/releases/latest) (currently v2.7.0, as `Science_Math_Adventure_V2.7.0.html`).

## Tests

The page is one classic script, so the tests open it in Chrome and call the game from the page.

```
npm test
npm run test:e2e
npm run test:contrast
```

`npm test` covers generators, no-repeat storage, level moves, geometry, age bands (6–12), decimals/percent, electricity + chemistry explainers, gyroscope physics, and the parent report. `npm run test:e2e` covers Geometry, menus (including Decimals, Electricity & Chemistry), levels, reset, Chain Reaction Lab, and Gyroscope Lab. `npm run test:contrast` checks welcome, Geometry, level notes, exhaustion, and Settings in light and dark.

## Screenshots

Welcome screen on a computer:

![Science & Math Adventure welcome screen on a desktop browser](screenshots/desktop-welcome.png)

Welcome screen on a phone:

![Science & Math Adventure welcome screen on a phone](screenshots/phone-welcome.png)

Geometry on a phone, light theme:

![Geometry practice: an isosceles triangle with side labels, Easy level, light theme](screenshots/geometry-light-phone.png)

Geometry on a phone, dark theme:

![Geometry practice: an isosceles triangle with side labels, Easy level, dark theme](screenshots/geometry-dark-phone.png)

Moving up to Intermediate:

![Level-up message after three correct addition answers](screenshots/level-up-phone.png)

Math and Geometry menu on a phone (V2.5.1):

![The topic menu on a phone: Math with 11 topics and Geometry with 2D Shapes, Angles, Perimeter, Triangle Area, Measure, and 3D Shapes](screenshots/menu-math-geometry-phone.png)

Chain Reaction Lab (Grand Machine level, mid-run):

![Chain Reaction Lab: a spring, dominoes, a seesaw and a bell in a physics puzzle](screenshots/desktop-chain-reaction-lab.png)

Chain Reaction Lab level select on a phone:

![Chain Reaction Lab level select with 9 levels and stars](screenshots/phone-chain-reaction-lab-menu.png)

Moon Phases lab:

![Interactive Moon Phases lab with Earth, the Moon, and a phase slider](screenshots/desktop-moon-lab.png)

Gyroscope Lab:

![Gyroscope Lab: a 3D spinning wheel walking in a circle on a stand](screenshots/desktop-gyro-lab.png)

## Credit

Made by Val, VA3FOD.

## Source and rights

All rights reserved.
