# Claude Code Prompt — Global Logo Scan Loader (Frontend)

**Repo:** `bhoomitraa-frontend` · **Date:** 20 December 2026 (v2: global component)
**Follow:** `AGENTS.md` and the repo's existing guidelines.
**Reference:** the prototype `soil-test-scan-loader-prototype.html` (attached). Copy its look and motion, not its code.

## 1. Goal

One **global full-screen loader** for the whole app:
- the Bhoomitraa leaf logo;
- a glowing yellow **scan beam** moving up and down over the leaf;
- a title, an optional description, and the pulsing dots.

Every screen passes its own text. The soil test reading screen uses it with "Reading your report… / आपकी रिपोर्ट पढ़ी जा रही है…". The crop timeline uses it with its existing "generating" text. Other screens can use it later.

## 2. Asset

The logo without a printed line is at **`public/images/logo/logo-scan-base.png`**, served as `/images/logo/logo-scan-base.png`. It is 1254 × 1254 px with a transparent background. Use it as is; the beam is drawn in CSS on top.

## 3. The component

- **Location:** `src/components/common/` (for example `LogoScanLoader.tsx`; follow the folder's naming). Truly shared UI only.
- **Props:**
  - `title: string`, required;
  - `description?: string`, the second line (the screen passes the other language here, following the existing bilingual pattern);
  - `scan?: boolean`, default `true` (false shows the logo without the beam, for a still state).

  Text always comes from the caller's message keys; the component has **no text of its own**.
- **Behaviour:**
  - a full-screen overlay above dialogs (the same layer the current loader uses, which already sits above toasts);
  - it cannot be closed by the user while shown;
  - `role="status"` and `aria-live="polite"` on the card, so screen readers announce the title;
  - the logo and the beam are decorative (`alt=""`, `aria-hidden`).
- **Replace the old loader:**
  - use the new component in both places that render `TimelineGeneratingLoader` today (the crop timeline and the timeline dialog, plus the soil test reading loader), each passing its own existing message keys;
  - then **delete `TimelineGeneratingLoader`**, with its import pins and its title/description props;
  - the timeline keeps its current text. Only the icon changes to the logo with the beam.
- **Rules:**
  - no new package or animation library: CSS keyframes only (Tailwind arbitrary values or one small CSS module, following the repo's pattern);
  - `next/image` for the logo;
  - **under `prefers-reduced-motion: reduce`,** the beam and the shine stop, and the beam rests in the middle.
- Do not commit.

## 4. The look (from the prototype)

- **Card and dots:** unchanged from today. White card, rounded 24 px, title 22 px bold, description muted, five green pulsing dots.
- **Logo:** about 120 × 120 px, centred, in place of the old icon circle.
- **Beam:** one element moving vertically, containing a glow band and a core line.
  - **Position:** over the logo, from about 11 % to 89 % of the width. The ends fade out with a horizontal mask (`linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)`).
  - **Glow band:** about 44 px tall, a soft vertical gradient: transparent → `rgba(255,206,40,.22)` in the middle → transparent, lightly blurred.
  - **Core line:** 3 px high, rounded.
    - Horizontal gradient: `#FFB800` → `#FFE066` → `#FFFDF0` (centre) → `#FFE066` → `#FFB800`, with `background-size: 200%`.
    - Glow: `box-shadow: 0 0 4px 1px rgba(255,236,150,.95), 0 0 12px 3px rgba(255,190,0,.7), 0 0 26px 8px rgba(255,160,0,.3)`.
  - **Motion:**
    - the beam travels from about 16 % to 70 % of the logo height and back, staying inside the green corner brackets;
    - 2.2 s, `cubic-bezier(.45,0,.55,1)`, `infinite alternate`.
  - **Shine:** the core's highlight sweeps along the line (`background-position` from 100 % to −100 %, 1.4 s, linear, infinite).

## 5. Step 0 — investigate and plan (no code)

Report with file:line, then **wait for my OK**:
1. Every place that renders `TimelineGeneratingLoader`, and the message keys each passes or uses.
2. What is in `src/components/common` today, and its naming and styling conventions (Tailwind or CSS modules).
3. The overlay layer (z-index) the current loader uses, and how toasts sit relative to it.
4. The plan: the component file, props, call-site changes, the old files to delete, and the tests.

## 6. Tests (node --test)

- The component renders:
  - the logo (correct `src`, empty `alt`);
  - the beam only when `scan` is true;
  - the title, and the description only when given;
  - `role="status"`.
- It has no text of its own: every visible string comes from props.
- The reduced-motion rule exists for the beam and the shine.
- The soil test reading loader passes its own keys; the timeline passes its existing keys.
- `TimelineGeneratingLoader` is gone, and no file imports it.
- The existing timeline and soil test tests still pass, with their pins updated to the new component.

## 7. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual:**
  - upload a soil test report and watch the beam;
  - generate a crop timeline and see the same loader with the timeline text;
  - with reduced motion on in the OS, the beam stays still;
  - check mobile width.

## 8. Final report

- The component, its props and where it is used.
- Deleted files.
- Test and build results.
- A commit message suggestion.
