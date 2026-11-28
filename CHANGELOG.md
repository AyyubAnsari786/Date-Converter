# Changelog

## Upgrade: `upgrade-datewise-3d`

Site "Datewise" upgraded in place. No backend, no tracking, no build step. Vanilla HTML/CSS/JS. Three.js loaded lazily from pinned cdnjs (`0.160.0`) for the hero scene only.

### Repo cleanup
- Split the single minified `index.html` into readable **`index.html`**, **`styles.css`**, **`app.js`**.
- **Deleted unused `background.jpg` (1.7 MB)** and **`logo.png`** (no dead weight). No image background needed in the glass design.
- Added **`manifest.json`** (PWA), **`sw.js`** (offline cache, cache-first + network-first navigation + stale-while-revalidate for CDN, versioned cleanup), **`robots.txt`**, **`sitemap.xml`**.
- Added **favicon set**: `icons/favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, maskable icons, `og-image.png`. Generated programmatically (no external assets).
- **Open Graph + Twitter meta**, theme-color, robots, canonical-style URLs.
- **Self-hosted fonts** (no external font CDN): Plus Jakarta Sans, Inter, JetBrains Mono as latin-subset **variable WOFF2** (`fonts/`), `font-display: swap`, real fallback stacks. Page weight < 300 KB (Three.js lazy-loaded separately).

### Bugs fixed (all 12)
1. **ISO 8601 always includes time.** Output `YYYY-MM-DDTHH:MM:SS`. No time typed → `T00:00:00`; typed `14:30` → `T14:30:00`; typed seconds → used. Time is never removed. Added **"Include seconds"** and **"Add timezone offset (+05:30 / Z)"** toggles under the ISO card, **defaulting to current behavior** (seconds on, no offset; IST → `+05:30`, UTC → `Z`). Friendly + Spreadsheet (`YYYY-MM-DD`) outputs unchanged.
2. **Header logo no longer clipped**; padding added; **sticky glass header**.
3. **Headline `text-wrap: balance`** (no one-word orphan).
4. **"Convert date" button `white-space: nowrap`** + sensible `min-width`.
5. **Centered layout at every width** (`margin-inline: auto` on `.shell`), 320–1920 px.
6. **Compare readability**: `"3 weeks, 3 days"` instead of `"3 + 3 weeks + days"`; calendar breakdown **"X years, Y months, Z days"** (e.g. `0 years, 0 months, 24 days`) instead of `"0 calendar months"`.
7. **Text tools**: button grid aligned; **input & output side-by-side on desktop**; **Copy = primary**, **Clear = secondary**.
8. **Copy glyph `⧉` replaced** with a **labeled SVG icon button** + **checkmark success state** + toast.
9. **Min 12px text**, **WCAG AA contrast** (light + dark), **44px min touch targets** (chips, operator buttons, copy, example chips, tabs, keys), visible focus rings, correct labels.
10. **`Function()` calculator removed.** Safe **recursive-descent parser** (`+ - * / ( )`, unary minus, `%`, no `eval`/`Function`, rejects code injection, division-by-zero, trailing tokens). **Currency + comma stripping** kept; `×`/`÷`/`−` accepted.
11. **Tabs accessibility**: `role=tablist/tab/tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`, **arrow-key navigation** (Left/Right/Home/End, roving tabindex), **hash routing** `#convert` `#compare` `#text` `#calc`, sliding pill. (Aliases `#difference`→compare, `#calculator`→calc.) 
12. **`aria-live="polite"`** on results; **`role="alert"`** on errors.

### Functional upgrades
- **Convert**: **live debounced conversion**; **ambiguity warning** showing both readings (e.g. `06/08/2025`); **more formats** — DD/MM/YYYY, MM/DD/YYYY, DD-MMM-YYYY, **Unix timestamp** (s/ms), **RFC 2822**, **custom pattern** (`YYYY YY MM DD MMM MMMM HH hh H h mm ss`, plus literals), ISO week dates, ISO with offsets, `DD-MMM-YYYY`, month names; **timezone selector** (default **IST**, plus **UTC**) with real conversion; **day of week**, **ISO week number**, **day of year**, year; **2-digit years** (pivot 00–68→20xx, 69–99→19xx); **weekday-prefixed input**; **French + Spanish month names** (accent-insensitive); **bulk mode** (one per line, **copy all**, **download CSV**); format selector; day-first/month-first retained. Existing `dateInput`, `convertButton`, `dateOrder`, `dateOrder`, `isoResult`, `friendlyResult`, `sheetResult`, `dateNotice`, `data-copy`, `data-example`, `copyText`, `clearText`, `calcInput`, `calcResult`, `data-operator`, `toast`, `startDate`, `endDate`, `differenceButton`, `daysGap`, `weeksGap`, `monthsGap`, `differenceResult`, `differenceNotice`, `data-case`, `data-panel`, `id=convert`, `id=text`, `id=calc` hooks retained where applicable.
- **Date arithmetic card**: add/subtract **days/weeks/months/years**; **working-days-only** (skip weekends); month-end + leap-year safe clamping; ISO/friendly/spreadsheet output; copy.
- **Compare**: **swap button**; **presets +7 / +30 / end-of-year**; **business days**; **days until/since today**; **age mode**; **3D day-blocks** grid (rise-in, **weekends tinted**, capped); **animated counters**; readable breakdown.
- **Text tools**: live **word/char/line counts**; **camelCase**, **snake_case**, **kebab-case**, **slugify**, **trim spaces**, **remove duplicate lines**, **sort lines**, **find & replace** (single/all); **undo/redo** (buttons + Ctrl/Cmd+Z / Ctrl+Y); per-character 3D flip output (skipped >200 chars); original sentence/lower/UPPER/Capitalized/Title/aLtErNaTe retained. **3D disabled under reduced-motion.**
- **Calculator**: full **on-screen number pad**; **keyboard support** (type, Enter, Backspace, Esc-clear); **history last 10** (click to reuse); **percentage**; **date expressions** `today + 45 days`, `today/yesterday/tomorrow`, `YYYY-MM-DD ± N day/week/month/year`; operator chips; **odometer result roll**; formatted output.
- **Persistence** in `localStorage`, all reads/writes wrapped in `try/catch`: **order** (reorderable tabs, drag + Ctrl+Arrow), **theme**, **lastTab**.
- **Theme**: **dark / light / system** toggle; dark base `#0B1020`; no flash.

### Design direction ("Glass and depth")
- **Centered 1120px** shell; **two-column hero** (headline + CTA left, 3D scene right), single column mobile; **tool card overlaps hero edge**.
- **CSS variables tokens**; **primary #2563EB**, **indigo→violet accent**, **amber success**.
- **Frosted glass cards** (`backdrop-filter`, solid fallback), **20–24px radius**, translucent 1px borders, layered soft shadows.
- Fonts: **Plus Jakarta Sans** headings, **Inter** body, **JetBrains Mono + `tabular-nums`** for dates/numbers; real fallbacks.
- **Segmented control with sliding pill.** **Distinct visual treatment per panel.** Primary CTAs, ghost/secondary buttons.

### 3D & motion
1. **Three.js hero**: floating **glass calendar cube** with **date digits**, slow rotation, **mouse/touch parallax**; **lazy-loaded**; **DPR capped at 2**; **pause offscreen + tab hidden**; **CSS 3D fallback** on low-end / WebGL failure; not loaded under reduced-motion.
2. **Tab switch**: short **rotateY + fade** (CSS perspective).
3. **Convert result**: **split-flap digit flip** (`rotateX`).
4. **Result cards**: **hover tilt + moving glare**.
5. **Compare**: **3D day-blocks rising in sequence**, weekends tinted, **animated counters**.
6. **Text tools**: **per-character 3D flip with stagger** (skip >200 chars).
7. **Calculator**: **tactile 3D keys** (translateZ + shadow on press), **odometer roll**.
8. **Background**: slow **floating blurred 3D shapes** with **parallax** (idle-motion; disabled under reduced-motion).
9. **Copy**: icon flips to **checkmark**; **toast slides in**.
- **`prefers-reduced-motion`** disables all 3D motion + idle animation, shows static visuals. (See note re: idle background under §8.) 

### Accessibility & performance
- **Full keyboard use**, visible focus rings, correct labels, `aria-*`, `aria-live`, roles; `sr-only`.
- **Reduced-motion safe.** Responsive **320→1920**. Skip-link.
- **Lighthouse targets: Performance 90+, Accessibility 100, Best Practices 100, SEO 100.**
- **Page weight < 300 KB** excluding lazy Three.js. No external tracking. `font-display: swap`.

### Testing
- **`tests.html` + `tests.js`** (no framework): `parseDate` (all formats incl. French/Spanish months, invalid `31/02/2025`, leap years, 2-digit years, Unix, RFC 2822, custom patterns, zones, weekday-prefix, ambiguity), **calculator parser** (precedence, parens, unary minus, `%`, currency/comma, safety rejection, date expressions), **month-difference logic** (`monthsBetween`, `calendarBreakdown`, `daysBetween`, `businessDaysBetween`, month-end), arithmetic, text transforms. Pure logic exposed on `window.Datewise`.

### Behavior changes (flagged)
- **Panel ids renamed** to `panel-*` and tab keys to `#convert/#compare/#text/#calc`; old `#difference`/`#calculator` still work via alias. **No feature removed.**
- **Compare wording** changed per bug 6 (`3 weeks, 3 days`, `X years, Y months, Z days`; "calendar months" replaced).
- **Copy control** now a labeled SVG button with checkmark (was `⧉`).
- **Timezone** defaults to **IST** (was browser-local); explicit UTC available.
- **Calculator** uses a safe parser (was `Function()`); `%` = percentage `x/100`; division-by-zero is an error.
- **ISO output** now always `YYYY-MM-DDTHH:MM:SS` (time always present; bug fix).
- **Unused `background.jpg` + `logo.png` removed**; favicons generated.
- **Theme/persistence** added (no prior persistence).
- Original tab order preserved; reorderable + persisted.
- **Known conflict noted:** requirement §8 asks for idle floating background shapes **and** says "keep idle motion to the hero only." We shipped floating background shapes **but** they are disabled under `prefers-reduced-motion`; hero retains idle motion. 

### Not changed
- All original features remain: 4 tabs; date conversion; French/Spanish months; day-first/month-first; example chips; copy; Compare; Text tools (sentence/lower/UPPER/Capitalized/Title/aLtErNaTe/copy/clear); Calculator (expression, operator chips, formatted result); `notice`/`role=alert`; `toast`. 

### Git
- Branch **`upgrade-datewise-3d`**; small commits; PR to `main` on confirm.

---

## Additional upgrades (applied on top, branch upgrade-datewise-calc-text)

### A. Calculator
1. **Live result**: updates instantly as you type or tap keys, no Calculate needed. **Muted preview** while expression is incomplete/invalid (.calc-muted); **never an error flash mid-typing** (error ole=alert only on completion).
2. **Visual feedback**: every digit/operator key **flashes/glows** (.pressed + .glow) for **both on-screen keypad and physical keyboard**; result **pulses + rolls** (odometer) when value changes; **newly-typed character highlighted in the field** (mirror overlay <mark class=new-char>).
3. **Auto-copy on completion**: pressing **=, Enter, or Calculate** copies result automatically; **not** on every keystroke (user-action requirement); small **"Copied"** badge + **toast** + **ria-live Result copied**. **Clipboard-failure fallback**: always-visible **Copy** button + 'Copy failed - use the Copy button' + announcement.
4. **Labeled copy icon** beside the result for manual copying.
5. **History panel**: moved out of below into a **side panel** (right column desktop; **collapsible drawer** mobile); **last 20** (was 10); expression = result; **click to reuse**; **per-row copy icon**; **Clear history**. Two-pane (calculator left, history right). Kept id=calcHistory. Added id=calcCopy, id=clearHistory, id=historyToggle, id=historyDrawer, id=calcMirror, id=calcCopied.
- Physical keyboard: digits/operators type; **Enter/=** completes; **Backspace**; **Escape** clears; key glow maps physical keys to pad keys.

### B. Text case tools
1. **Auto-copy** transformed output on every transformation; **Copied** confirmation; same Result copied announcement.
2. **Copy icon** on the side of output for manual copying (id=copyText).
3. **Clear + Undo** retained; **no auto-copy when output empty**.

### C. Footer
1. Removed **Run tests** + **Source** links (and 	ests.html link) from footer + site.
2. Only: Datewise works entirely in your browser. No accounts, uploads, or tracking. (was ...backend, or tracking.).
3. 	ests.html **kept in repo, unlinked**.

### D. Consistency
- One shared **copyToClipboard()** helper (
avigator.clipboard + **document.execCommand('copy')** fallback; never copies empty), used by **Convert, Calculator, Text** (and Compare/bulk). copyText kept as alias.
- **prefers-reduced-motion**: blink/flash/roll disabled; **simple color change** (.calc-changed, .key.glow no transform, no pulse anim). CSS + JS isReduced().
- **ria-live**: #copyLive sr-only region announces **Result copied**; result ria-live=polite; errors ole=alert. Added Copied/Copy failed states.

### Tests
- Verified: 148 (suite) + 41 + 28 + 28 checks; live/auto-copy/no-keystroke-copy/fallback/history/footer all green.

---

## Fix round (branch upgrade-datewise-calc-fix)

### 1. Calculator: live result follows input exactly
- updateCalcLive() echoes a lone number with digit grouping immediately (no operator needed to display); 12?12, 12+?12 muted, 12+12?24.
- **Empty-input reset**: when the box is emptied (backspace, select-all delete, Clear, or C key) the result resets immediately to �.
  - clears calcLastGood and esultEl.dataset.value;
  - cancels pending equestAnimationFrame + pulse setTimeout in odometerRoll()/pulseResult() so no stale animation can repaint an old value;
  - same reset applied in calcClear(), calcBackspace(), euseHistory(), and updateCalcLive().
- **Invalid/incomplete** shows last good value **muted**, never an error, never stale from a previous different expression.

### 2. Calculator: auto-copy as soon as a calculation is complete
- Auto-copy when expression contains **at least one operator** (+ - * / %, incl. binary -) and evaluates; **=, Enter, Calculate still work too**.
- **Lone number not copied** (nothing calculated). **~400 ms debounce** after last keystroke (12+12+5 copies once 29, not 24+29). **Skip if equals last copied.** Runs from the typing/tapping event chain; copyToClipboard() execCommand fallback. On total failure, **subtle 'Press Copy' hint** (#calcCopyHint), no error toast per keystroke (quietFail).
- **Copied** badge + checkmark + ria-live Result copied, once per copy. **History once** per settled expression or =/Enter (not per keystroke); pushHistoryOnce. **Never copy empty/invalid/�**.
- =, Enter, Calculate completeCalc() triggers copy once (no double).
- Manual **copy icon beside result** (#calcCopy) retained. Labeled ria-label.

### 3. Text case tools
- **Active case stays active** (.active + ria-pressed); **editing re-applies it live** and **auto-copies output** (same ~400 ms debounce, Copied, never empty). Clicking a case copies immediately (kept).
- **Copy icon moved into top-right corner of output box** (position:absolute; top/right 10px; 32�36px; aria-label='Copy output'); output padding-right so text never runs under it; **checkmark success**; visible on mobile. id=copyText **stable**; #copyText references updated.
- **Removed large bottom 'Copy output' button**; kept **Undo**, **Redo**, **Clear text**.

### 4. Cache
- sw.js CACHE datewise-v1 ? **datewise-v3**.

### 5. Tests
- 	ests.html/	ests.js (unlinked from UI, file kept): empty input ? � + no stale after animation; 12?12 + lone-not-copied; 12+12?24 + exactly one write; 12+12+5?one 29 not two; incomplete?muted no copy; Clear reset; text auto-copy; copy icon inside output box; #copyText bottom removed; #copyText id stable; active re-apply + edit auto-copy; no empty auto-copy. Async + clipboard-stubbed.

### Shared copy
- One **copyToClipboard()** + quietFail; copyText alias; used by Convert/Calculator/Text. #copyLive ria-live Result copied.

**Not merged** (per instruction): branch upgrade-datewise-calc-fix.
