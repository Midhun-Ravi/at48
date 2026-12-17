# @48 Design System

## 1. Design Principles
1. **Calm, warm, trustworthy.** Whitespace and clear hierarchy over heavy borders or visual clutter.
2. **One primary action per screen.** Everything else is secondary or tertiary.
3. **Colour carries meaning.** Green, amber, and red are reserved strictly for deterministic feasibility verdicts and blockers.
4. **Hierarchy through size and weight.** Avoid stacks of tiny badges; let structured typography lead.
5. **Numbers are the product.** Times, buffers, distances, and costs align consistently with tabular numerals (`tabular-nums`).
6. **Honest wording beats clever wording.** Planning assumptions stay visibly labeled as estimates, never guarantees.

---

## 2. Colour Tokens (`src/index.css` `@theme`)

| Token | Value | Contrast / Usage Rule |
|---|---|---|
| `--color-ink` | `#344F48` | Primary text and dark actions (`8.4:1`+ on cream/white) |
| `--color-ink-hover` / `--color-ink-depth` | `#273D37` / `#1A2A26` | Hover state & 3D bevel edge for ink actions |
| `--color-ink-soft` | `#4A5D57` | Secondary card summary copy |
| `--color-muted` | `#5E6F6A` | WCAG AA muted text (`5.31` white, `5.01` cream, `4.79` peach) |
| `--color-brand` | `#C65B32` | Brand terracotta — **large decorative shapes, underline, active borders only** (`4.25:1` on white) |
| `--color-brand-strong` | `#B04D27` | Accessible WCAG AA CTA background & terracotta text (`5.33` white-on-fill, `5.03` cream, `4.82` peach) |
| `--color-brand-strong-hover` | `#973E1C` | Accessible hover shade for primary terracotta buttons (`6.95:1` white-on-fill) |
| `--color-brand-depth` | `#8D3817` | 3D tactile bevel edge for primary terracotta buttons |
| `--color-surface-cream` | `#FFF7F0` | Root canvas background |
| `--color-surface-card` | `#FFFFFF` | Primary card & modal surface |
| `--color-surface-peach` | `#FAF2EB` | Subtle secondary surface / panel fill |
| `--color-surface-peach-strong` | `#F8E1D2` | Highlight pills & gradient accent *(see Known Contrast Issues below)* |
| `--color-surface-peach-active` | `#F2D6C3` | Active pressed tint for ghost buttons |
| `--color-surface-sage` | `#E4ECE5` | Free-time slot tint |
| `--color-border` / `-subtle` / `-strong` | `#EADBCE` / `#D1BFB0` / `#CFBCAC` | Hairline borders and tactile secondary bevels |
| `--color-sage` | `#A3B5A4` | **Decorative only** (`2.0:1`) — scenic hills and verdict indicator dot; never text |
| `--color-sage-strong` / `-hover` / `-pressed` / `-depth` | `#5F7B6B` / `#4E6759` / `#485E52` / `#394C41` | Dark sage controls (`4.63:1` white-on-fill) |
| `--color-scenic-mid` / `--color-scenic-fore` | `#8EA38F` / `#E6D3C3` | **Decorative only** SVG gradient stops in `ScenicBackground` |
| `--color-verdict-comfortable` / `-bg` / `-border` | `#166534` / `#ECFDF5` / `#A7F3D0` | Comfortable feasibility status (`6.77:1`) |
| `--color-verdict-tight` / `-bg` / `-border` | `#92400E` / `#FFFBEB` / `#FDE68A` | Tight margin / curfew warning status (`6.84:1`) |
| `--color-verdict-blocker` / `-bg` / `-border` | `#9F1239` / `#FFF1F2` / `#FECDD3` | Not Recommended / schedule blocker status (`7.30:1`) |
| `--color-whatsapp` / `--color-whatsapp-hover` | `#25D366` / `#20BA5A` | Third-party WhatsApp handoff CTA fill |
| `--color-whatsapp-ink` | `#0B1F1A` | Dark ink text on WhatsApp CTAs (`8.64:1` on `#25D366`, `6.72:1` on `#20BA5A`) |

> [!NOTE]
> **Phase 3 Contrast Gate Status:** `KNOWN_CONTRAST_ISSUES` is now **empty (`[]`)**.
> - `3a`: Self-hosted U+20B9 Rupee WOFF2 (`1.21 kB`) + `latin` (`48.26 kB`) preloaded cleanly.
> - `3b`: `--color-brand-strong` (`#B04D27`), `--color-brand-strong-hover` (`#973E1C`), `--color-whatsapp-ink` (`#0B1F1A`), `--color-status-warning` (`#92400E`), and global `:focus-visible` (`@theme static`).
> - `3c-1` – `3c-4`: `--color-muted` (`#5E6F6A`), `bg-brand-strong` / `text-brand-strong`, `bg-surface-peach` + border pills, `text-ink` stats, verdict-only colours (`HowItWorksAnimation` unified onto `--color-verdict-*`), and removal of `--color-muted-legacy`, `--color-brand-hover-legacy`, and `--color-status-success-bright`.

---

## 3. Legacy Aliases & Removal Schedule

All `--color-warm-*` variables now alias the semantic tokens above via `var(...)`.

| Legacy Token | Resolves To | Target Removal |
|---|---|---|
| `--color-warm-muted` | `var(--color-muted)` (`#5E6F6A`) | **Commit 3c / Phase 5** |
| `--color-warm-terracotta-hover` | `var(--color-brand-strong-hover)` (`#973E1C`) | **Commit 3c / Phase 5** |
| `--color-warm-terracotta` | `var(--color-brand)` | **Phase 3 / Phase 5** (keep `--color-brand` for shapes only) |
| `--color-warm-bg`, `--color-warm-card`, `--color-warm-card-subtle`, `--color-warm-text`, `--color-warm-peach`, `--color-warm-peach-border`, `--color-warm-forest`, `--color-warm-forest-hover`, `--color-warm-sage`, `--color-warm-sage-dark`, `--color-warm-border` | Respective semantic tokens | **Phase 3 / Phase 5** (after components migrate to semantic utilities) |
| `--color-status-success*`, `--color-status-warning*`, `--color-status-danger*` | Legacy tactile variant fills | **Phase 5** (unified in core `Button` / `Badge` components) |

---

## 4. Typography Scale (12px Minimum Floor)

- **Font Family:** Self-hosted `Inter Variable` (`weights 100–900`, `font-display: swap`), bundling ONLY the `latin` subset (`48.26 kB` from `@fontsource-variable/inter`) plus the U+20B9/arrow/check symbols subset (`1.94 kB`, `src/assets/fonts/inter-symbols-wght-normal.woff2`, OFL 1.1; **`50.20 kB` total** vs `133.32 kB` with `latin-ext`), both preloaded in production via `vite.config.ts` with `Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` fallback. Unused Cyrillic/Greek/Vietnamese/`latin-ext` subsets are excluded.
- **Glyph Coverage Notes:** ASCII, `°`, `±`, `·`, `–`, `—`, `•`, `−`, `↓` (`latin` subset) and `₹` (`U+20B9`), `←`, `→`, `↗`, `✓` (`inter-symbols-wght-normal.woff2`) render in `Inter Variable`; `✕`, `▲`, `▼` were replaced by `lucide-react` in Phase 4.
- **Minimum Size & Mobile Input Rule:** No UI text smaller than **`12px` (`0.75rem`)** (raised across commits 2b–2d). All `input`, `select`, and `textarea` elements use `16px` (`1rem`) on phone viewports (`< 768px`) to prevent iOS focus-zoom. Date pills/summaries display `"Sat 5 Dec 2026"` (`formatReadableDateWithYear`), while URL/share/engine state remains strictly ISO (`YYYY-MM-DDTHH:mm`).
- **CSS Cascade Layer Lesson (`@layer base`):** Never write unlayered element resets such as `button, input, select, textarea { font: inherit; }` in Tailwind CSS v4. Unlayered rules override `@layer utilities` and strip Tailwind button sizes/weights (`text-xs`, `font-bold`, etc.). Put base element resets inside `@layer base { ... }`, and scope mobile-only `< 768px` `font-size: 16px` strictly to `input, select, textarea` so buttons retain utility typography.
- **Target Scale:**
  - `12px` (`text-xs`, `1.4` line-height): captions, credits, metadata, form labels
  - `14px` (`text-sm`, `1.5`): body copy, timeline metadata, secondary buttons
  - `16px` (`text-base`, `1.5`): primary body copy, stop titles
  - `18px–20px` (`text-lg` / `text-xl`, `1.35`): card and section headings
  - `24px–30px` (`text-2xl` / `text-3xl`, `1.2`): page titles (`h1`)
  - `tabular-nums`: mandatory on all times (`08:00–11:54 IST`), margins (`+2h`), distances (`145 km`), and INR costs (`₹6,000`).

---

## 5. Planned Layout, Radii, Shadows & Components (Phase 5)

To avoid colliding with Tailwind v4 built-in theme keys (`--radius-sm/md/lg/xl`, `--text-xs--line-height`), Phase 1 defines **no** radius, shadow, or spacing keys in `@theme`. Phase 5 introduces non-colliding component tokens:
- **Radii:** `--radius-control` (`0.75rem`), `--radius-card` (`1rem` / `1.25rem`), `--radius-sheet` (`1.5rem`), `--radius-pill` (`9999px`)
- **Elevation:** `--shadow-card` (`0 1px 2px rgba(52,79,72,0.06)`), `--shadow-floating` (`0 10px 30px -5px rgba(52,79,72,0.14)`)
- **Spacing:** Mobile screen gutter `12px`/`16px`, card padding `16px`/`20px`, touch target minimum `44x44px` on mobile
- **Calendar Hit-Area Limits (`MonthCalendarPicker`):** On the 7-column month grid (`gap-0.5` = `2px` gutter), horizontal column pitch caps non-overlapping `elementFromPoint` hit dimensions: `33.1 x 36 px` at `320px` (`35.1px` pitch, `<360px` floor `>= 36px`), `~40.5 x 44 px` at `360px` (`38.9 x 44 px` visual box, `40.9px` pitch — adjacent cells clip `after:min-w-[44px]`), `~42.5 x 44 px` at `375px` (`41.0 x 44 px` visual box, `43.0px` pitch), and `>= 44 x 44 px` (`44.5 x 44 px`, `45.1px` pitch) from `390px` upward.
- **Core Components (Phase 5):** `Button` (primary, secondary, ghost, destructive), `Badge` (neutral, info, comfortable, tight, blocker), `Card`, `SectionHeader`, `StatBlock`, `Modal` (`role="dialog"`, `aria-modal`, `dvh`, sticky footer, focus trap).
- **Schedule Map Pins (Phase 6d):** Numbered pins (`1`, `2`, `3`...) matching the stop list so clustered pitstops stay cross-referenced without permanent tooltip collisions. Keep the permanent `"Start"` label on the origin pin only.
- **Known Map Limitation (Coorg / Ooty NH 275 Cluster):** With 3 selected pitstops along NH 275 (`maddur-tiffanys`, `kamat-lokaruchi`, `shivalli-channapatna`), the `7px` pitstop markers sit `9.5–11.4 px` apart center-to-center at `375px`/`390px` (edge overlap `1.4–4.5 px`); planned fix is numbered pins and marker clustering in Phase 6d.
- **Known Engine Ranking Quirk (`src/engine/recommendations.ts`):** When a window shifts feasibility to `Tight`, `getDestinationRecommendations` downgrades `RECOMMENDED` destinations to `tier: 'TIGHT'`, while a destination whose baseline trip-length tier is `VIABLE` keeps `tier: 'VIABLE'`. Because sorting checks `TIER_ORDER` (`VIABLE < TIGHT`) before `destinationSlackMinutes`, a `Tight`-feasibility `VIABLE` destination (e.g. Coorg on `Sat 10:00 am → Sun 5:30 pm`) can rank ahead of a `Tight`-feasibility downgraded `RECOMMENDED` destination (e.g. Mysuru) even when Mysuru has more destination slack and an earlier return. Documented in `src/tests/p63ResultsScreenBehaviour.test.ts`.
- **Phase 1 Tip / Phase 2 Diff Baseline:** Phase 1 UI code frozen at `aff6739` (unchanged by the immediately following Phase 1 test-suite commit); lossless Phase 2 comparison baselines (`before-phase2`, `states-phase2`, `computed-styles-phase2` covering `129` views) regenerated from the Phase 1 tip so Phase 2 diffs isolate typography & spacing changes only.

---

## 6. Do / Don't & Approved Colour Exception List
- **Do** use semantic `@theme` colour tokens (`text-ink`, `text-muted`, `bg-surface-peach`, `border-border`, `text-brand-strong`) in every consumer screen and component.
- **Do** preserve a `2px solid var(--color-brand-strong)` focus ring with `2px` offset (`:focus-visible`) on every interactive element.
- **Do** use `src/styles/mapColors.ts` for Leaflet JS `pathOptions` (with the Vitest sync test keeping it aligned to `src/index.css`).
- **Approved Green / Amber / Red Exception List:** Feasibility green, amber, and red/rose are reserved exclusively for:
  1. Deterministic feasibility verdicts (`Comfortable`, `Tight`, `Not Recommended`).
  2. Return-buffer deadline status & timing margins (`+2h safe return buffer`, `narrow margin`, `projected late`, delay shift warnings).
  3. Validation errors & broken/invalid link errors (`Role="alert"`, Move/Edit conflict errors, expired trip-link fallback).
  4. Corridor restrictions (e.g. Bandipur forest night curfew advisory `21:00–06:00`).
  5. Explicit destructive actions (`Remove` stop `×`, `Clear saved`).
  Everything else (metrics like drive time, sightseeing leisure, vehicle count pills, `DEMO ORIGIN`, pitstop count badge, guide category pills) uses neutral ink/surface tokens.
- **Don't** put green/amber/red verdict colours on neutral metrics (drive time, sightseeing hours, vehicle cost).
- **Don't** use `#A3B5A4` (`sage`) or `#C65B32` (`brand`) for small body copy or light-text buttons, and keep `--color-surface-peach-strong` (`#F8E1D2`) for non-text decoration only.
- **Don't** import legacy Coastal Explorer components into consumer routes.
