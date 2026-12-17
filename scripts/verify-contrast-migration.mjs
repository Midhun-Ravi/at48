/**
 * Rule-based Phase 3c contrast-migration applier and verifier.
 * Ensures every token replacement in Phase 3c follows explicit old -> new rules,
 * prints exact counts per rule, and verifies 0 unmapped replacements remain.
 *
 * Usage:
 *   node scripts/verify-contrast-migration.mjs --stage=3c-1 --check    # verify git diff vs HEAD or commit
 *   node scripts/verify-contrast-migration.mjs --stage=3c-1 --apply    # apply exact rules cleanly
 *   node scripts/verify-contrast-migration.mjs --stage=3c-2 --commit=HEAD
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isDecorativeBrandLine = line =>
  /\b(?:h-1\.5\s+w-1\.5|h-2\s+w-2|h-full\s+bg-brand)\b/.test(line) ||
  line.includes('shadow-brand/40') ||
  line.includes("isNotRecommended ? 'bg-rose-600'");

const STAGES = {
  '3c-1': {
    description: 'muted-legacy -> muted (including /60 and /80 opacity modifiers)',
    rules: [
      { id: 'placeholder-muted-legacy-60', pattern: /\bplaceholder:text-muted-legacy\/60\b/g, replacement: 'placeholder:text-muted' },
      { id: 'text-muted-legacy-80', pattern: /\btext-muted-legacy\/80\b/g, replacement: 'text-muted' },
      { id: 'text-muted-legacy', pattern: /(?<=^|[\s"'`:])text-muted-legacy(?![\w/-])/g, replacement: 'text-muted' },
    ],
    forbiddenAfter: [/\bmuted-legacy\b/],
  },
  '3c-2': {
    description: 'text-brand, hover:text-brand, and filled bg-brand buttons/pills -> brand-strong (+brand-strong-hover), keeping decorative dots/bars',
    rules: [
      { id: 'group-hover-bg-brand-hover-legacy', pattern: /\bgroup-hover:bg-brand-hover-legacy\b/g, replacement: 'group-hover:bg-brand-strong-hover' },
      { id: 'hover-bg-brand-hover-legacy', pattern: /\bhover:bg-brand-hover-legacy\b/g, replacement: 'hover:bg-brand-strong-hover' },
      { id: 'hover-text-brand-hover-legacy', pattern: /\bhover:text-brand-hover-legacy\b/g, replacement: 'hover:text-brand-strong-hover' },
      { id: 'hover-text-brand', pattern: /\bhover:text-brand(?![\w-])\b/g, replacement: 'hover:text-brand-strong' },
      { id: 'selection-bg-brand', pattern: /\bselection:bg-brand(?![\w-])\b/g, replacement: 'selection:bg-brand-strong' },
      { id: 'text-brand-70', pattern: /\btext-brand\/70\b/g, replacement: 'text-brand-strong' },
      { id: 'text-brand', pattern: /(?<=^|[\s"'`:])text-brand(?![\w/-])/g, replacement: 'text-brand-strong' },
      {
        id: 'bg-brand-filled',
        pattern: /(?<=^|[\s"'`:])bg-brand(?![\w/-])/g,
        replacement: 'bg-brand-strong',
        skipIf: isDecorativeBrandLine,
      },
    ],
    forbiddenAfter: [/\btext-brand(?![\w-])/, /\bhover:text-brand(?![\w-])/, /\bbrand-hover-legacy\b/, /\btext-brand\//],
  },
  '3c-3': {
    description: 'strong-peach pills -> surface-peach + border + text-brand-strong; stat values -> text-ink; peach-strong decorative only',
    rules: [
      {
        id: 'home-hero-pill',
        pattern: /bg-surface-peach-strong border border-border px-4 py-1\.5 text-xs font-bold text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-4 py-1.5 text-xs font-bold text-brand-strong',
      },
      {
        id: 'bottomnav-explore-idea-pill',
        pattern: /bg-surface-peach-strong text-brand-strong border border-border/g,
        replacement: 'bg-surface-peach text-brand-strong border border-border',
      },
      {
        id: 'bottomnav-organizer-pill',
        pattern: /bg-surface-peach-strong px-2 py-0\.5 text-xs font-bold text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-2 py-0.5 text-xs font-bold text-brand-strong',
      },
      {
        id: 'groupsize-top-pill',
        pattern: /bg-surface-peach-strong px-2\.5 py-1 text-xs font-bold text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-2.5 py-1 text-xs font-bold text-brand-strong',
      },
      {
        id: 'groupsize-suv-badge',
        pattern: /bg-surface-peach-strong text-ink border-border/g,
        replacement: 'bg-white text-ink border-border',
      },
      {
        id: 'explainer-header-pill',
        pattern: /bg-surface-peach-strong px-3 py-1 text-xs font-black tracking-wider text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-3 py-1 text-xs font-black tracking-wider text-brand-strong',
      },
      {
        id: 'explainer-step-bar',
        pattern: /bg-surface-peach-strong\/80 -z-0/g,
        replacement: 'bg-surface-peach -z-0',
      },
      {
        id: 'explainer-time-pill',
        pattern: /bg-surface-peach-strong px-2 py-0\.5 text-xs font-extrabold text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-2 py-0.5 text-xs font-extrabold text-brand-strong',
      },
      {
        id: 'explainer-day-pill',
        pattern: /text-brand-strong bg-surface-peach-strong px-2 py-0\.5 rounded/g,
        replacement: 'text-brand-strong bg-surface-peach border border-border px-2 py-0.5 rounded',
      },
      {
        id: 'explainer-free-window-tint',
        pattern: /border-dashed border-brand bg-surface-peach-strong\/30/g,
        replacement: 'border-dashed border-brand bg-surface-peach',
      },
      {
        id: 'calendar-weekend-header',
        pattern: /text-brand-strong bg-surface-peach-strong\/40 font-black/g,
        replacement: 'text-brand-strong bg-surface-peach font-black',
      },
      {
        id: 'calendar-range-cell',
        pattern: /bg-surface-peach-strong text-brand-strong rounded-none/g,
        replacement: 'bg-surface-peach text-brand-strong border-y border-border rounded-none',
      },
      {
        id: 'calendar-days-pill',
        pattern: /bg-surface-peach-strong px-2\.5 py-0\.5 text-xs font-black text-brand-strong/g,
        replacement: 'bg-surface-peach border border-border px-2.5 py-0.5 text-xs font-black text-brand-strong',
      },
      {
        id: 'calendar-dep-text',
        pattern: /text-surface-peach-strong uppercase tracking-tighter/g,
        replacement: 'text-white uppercase tracking-tighter',
      },
      {
        id: 'calendar-ret-text',
        pattern: /text-surface-sage uppercase tracking-tighter/g,
        replacement: 'text-white uppercase tracking-tighter',
      },
      {
        id: 'calendar-preset-unselected',
        pattern: /bg-border text-muted hover:bg-border-strong/g,
        replacement: 'bg-surface-peach text-ink border border-border hover:bg-surface-peach-strong/60',
      },
      {
        id: 'tripmap-category-badge',
        pattern: /'bg-surface-peach-strong text-brand-strong'/g,
        replacement: "'bg-surface-peach border border-border text-brand-strong'",
      },
      {
        id: 'trustnote-icon-box',
        pattern: /bg-surface-peach-strong text-brand-strong text-xs/g,
        replacement: 'bg-white border border-border text-brand-strong text-xs',
      },
      {
        id: 'schedule-day-tab-active',
        pattern: /border-brand bg-surface-peach-strong text-ink/g,
        replacement: 'border-brand bg-surface-peach text-ink',
      },
      {
        id: 'compare-photo-pill',
        pattern: /text-surface-peach-strong uppercase tracking-wider bg-white\/20/g,
        replacement: 'text-white uppercase tracking-wider bg-black/55',
      },
      {
        id: 'stat-compare-card',
        pattern: /text-base sm:text-lg font-black text-brand-strong/g,
        replacement: 'text-base sm:text-lg font-black text-ink',
      },
      {
        id: 'stat-compare-expanded',
        pattern: /<span className="text-brand-strong font-black">\{formatDuration\(totalSlack\)\}<\/span>/g,
        replacement: '<span className="text-ink font-black">{formatDuration(totalSlack)}</span>',
      },
      {
        id: 'stat-compare-delay-delta',
        pattern: /text-xs font-extrabold text-brand-strong/g,
        replacement: 'text-xs font-extrabold text-ink',
      },
      {
        id: 'stat-compare-transfer-delta',
        pattern: /<strong className="text-brand-strong">\{whyModalData\.adj/g,
        replacement: '<strong className="text-ink">{whyModalData.adj',
      },
      {
        id: 'stat-compare-transfer-drive',
        pattern: /<span className="text-brand-strong">\{formatDuration\(whyModalData\.feasibility\.outboundDriveMinutes\)\}<\/span>/g,
        replacement: '<span className="text-ink">{formatDuration(whyModalData.feasibility.outboundDriveMinutes)}</span>',
      },
      {
        id: 'stat-schedule-delay-delta',
        pattern: /min-w-12 text-center text-xs font-black text-brand-strong/g,
        replacement: 'min-w-12 text-center text-xs font-black text-ink',
      },
      {
        id: 'stat-review-headline-cost',
        pattern: /text-lg sm:text-xl font-black text-brand-strong/g,
        replacement: 'text-lg sm:text-xl font-black text-ink',
      },
      {
        id: 'stat-review-fleet-cost',
        pattern: /<strong className="text-brand-strong font-black">₹\{r\.estimatedCostPerPersonINR/g,
        replacement: '<strong className="text-ink font-black">₹{r.estimatedCostPerPersonINR',
      },
      {
        id: 'stat-explainer-usable-daylight',
        pattern: /text-xs font-black text-brand-strong">([0-9]+h [0-9]+m)/g,
        replacement: 'text-xs font-black text-ink">$1',
      },
    ],
    forbiddenAfter: [
      /\btext-surface-peach-strong\b/,
      /\bbg-border\s+text-muted\b/,
    ],
  },
  '3c-4': {
    description: 'Verdict-only colour: neutralise non-verdict emerald/amber/rose/sage-strong, consolidate verdict/error/restriction/destructive onto verdict tokens',
    rules: [
      // 1. Neutralise non-verdict greens/ambers & low-contrast sage-strong text
      {
        id: 'neutral-bottomnav-explore-dot',
        pattern: /bg-emerald-600 animate-pulse/g,
        replacement: 'bg-brand animate-pulse',
      },
      {
        id: 'neutral-bottomnav-explore-label',
        pattern: /text-xs font-bold uppercase tracking-wider text-emerald-800/g,
        replacement: 'text-xs font-bold uppercase tracking-wider text-brand-strong',
      },
      {
        id: 'neutral-groupsize-single-car',
        pattern: /bg-emerald-50 text-status-success-bright border-emerald-200/g,
        replacement: 'bg-white text-ink border-border',
      },
      {
        id: 'neutral-groupsize-multi-tempo',
        pattern: /bg-amber-50 text-status-warning border-amber-200/g,
        replacement: 'bg-white text-ink border-border',
      },
      {
        id: 'neutral-origin-demo-pill',
        pattern: /bg-emerald-100 text-emerald-800 border border-emerald-300/g,
        replacement: 'bg-white text-ink border border-border',
      },
      {
        id: 'neutral-tripmap-stops-pill',
        pattern: /bg-emerald-50 border border-emerald-200 px-2\.5 py-0\.5 text-xs font-bold text-emerald-800/g,
        replacement: 'bg-surface-peach border border-border px-2.5 py-0.5 text-xs font-bold text-ink',
      },
      {
        id: 'neutral-guide-category-green',
        pattern: /'bg-emerald-50 text-emerald-800 border-emerald-200'/g,
        replacement: "'bg-surface-peach text-ink border-border'",
      },
      {
        id: 'neutral-guide-category-amber',
        pattern: /'bg-amber-50 text-amber-800 border-amber-200'/g,
        replacement: "'bg-surface-peach text-ink border-border'",
      },
      {
        id: 'neutral-guide-skip-box',
        pattern: /border-amber-200 bg-amber-50 p-4 space-y-2 text-xs text-amber-900/g,
        replacement: 'border-border bg-surface-peach p-4 space-y-2 text-xs text-ink',
      },
      {
        id: 'neutral-guide-skip-heading',
        pattern: /text-amber-900(?=">Skip-It)/g,
        replacement: 'text-ink',
      },
      {
        id: 'neutral-guide-skip-heading-class',
        pattern: /font-bold flex items-center gap-1\.5 text-amber-900/g,
        replacement: 'font-bold flex items-center gap-1.5 text-ink',
      },
      {
        id: 'neutral-guide-skip-list',
        pattern: /space-y-1 list-disc list-inside text-amber-800/g,
        replacement: 'space-y-1 list-disc list-inside text-muted',
      },
      {
        id: 'neutral-explainer-budget-cap',
        pattern: /text-status-success font-bold">₹6,000/g,
        replacement: 'text-ink font-bold">₹6,000',
      },
      {
        id: 'neutral-explainer-traffic-pill',
        pattern: /text-status-success bg-emerald-50 border border-emerald-200 px-2 py-0\.5/g,
        replacement: 'text-ink bg-surface-peach border border-border px-2 py-0.5',
      },
      {
        id: 'neutral-explainer-edited-chip',
        pattern: /text-status-success bg-emerald-50 px-1\.5 py-0\.2 rounded border border-emerald-200/g,
        replacement: 'text-ink bg-surface-peach px-1.5 py-0.2 rounded border border-border',
      },
      {
        id: 'neutral-compare-reality-pill',
        pattern: /bg-surface-peach border border-border px-3 py-1 text-xs font-bold text-sage-strong/g,
        replacement: 'bg-surface-peach border border-border px-3 py-1 text-xs font-bold text-ink',
      },
      {
        id: 'neutral-schedule-leisure-tag',
        pattern: /bg-surface-sage px-1\.5 py-0\.5 text-xs font-bold text-sage-strong/g,
        replacement: 'bg-surface-sage px-1.5 py-0.5 text-xs font-bold text-ink',
      },
      {
        id: 'neutral-schedule-edit-eyebrow',
        pattern: /text-xs font-bold text-sage-strong uppercase tracking-wider/g,
        replacement: 'text-xs font-bold text-brand-strong uppercase tracking-wider',
      },
      {
        id: 'neutral-review-whatsapp-opened',
        pattern: /<p className="text-xs font-semibold text-emerald-800">/g,
        replacement: '<p className="text-xs font-semibold text-ink">',
      },

      // 2. Unify HowItWorksAnimation verdicts & buffer statuses onto Compare verdict tokens
      {
        id: 'verdict-explainer-comfortable-badge',
        pattern: /rounded bg-emerald-100 text-emerald-800 text-xs font-black px-1\.5 py-0\.5/g,
        replacement: 'rounded bg-verdict-comfortable text-white text-xs font-black px-1.5 py-0.5',
      },
      {
        id: 'verdict-explainer-tight-badge',
        pattern: /rounded bg-amber-100 text-amber-800 text-xs font-black px-1\.5 py-0\.5/g,
        replacement: 'rounded bg-verdict-tight text-white text-xs font-black px-1.5 py-0.5',
      },
      {
        id: 'verdict-explainer-verified-safe',
        pattern: /rounded bg-emerald-100 text-emerald-800 px-2 py-0\.5 text-xs font-black/g,
        replacement: 'rounded bg-verdict-comfortable text-white px-2 py-0.5 text-xs font-black',
      },
      {
        id: 'verdict-explainer-feasible-pill',
        pattern: /bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-black text-status-success/g,
        replacement: 'bg-verdict-comfortable-bg border border-verdict-comfortable-border px-3 py-1 text-xs font-black text-verdict-comfortable',
      },
      {
        id: 'verdict-explainer-margin-good',
        pattern: /text-status-success(?=[" ])/g,
        replacement: 'text-verdict-comfortable',
      },
      {
        id: 'verdict-explainer-margin-tight',
        pattern: /text-status-warning(?=[" ])/g,
        replacement: 'text-verdict-tight',
      },

      // 3. Consolidate Compare, Review, Schedule, Input, Calendar, BottomNav exception states onto verdict tokens
      {
        id: 'verdict-compare-pill-comfortable',
        pattern: /'bg-ink\/95 text-white'/g,
        replacement: "'bg-verdict-comfortable text-white'",
      },
      {
        id: 'verdict-compare-pill-tight',
        pattern: /'bg-amber-800\/95 text-white'/g,
        replacement: "'bg-verdict-tight text-white'",
      },
      {
        id: 'verdict-compare-pill-blocker',
        pattern: /'bg-rose-900\/95 text-white'/g,
        replacement: "'bg-verdict-blocker text-white'",
      },
      {
        id: 'verdict-compare-pill-dot',
        pattern: /isComfortable \? 'bg-sage' : isTight \? 'bg-amber-300' : 'bg-rose-400'/g,
        replacement: "isComfortable ? 'bg-sage' : isTight ? 'bg-verdict-tight-border' : 'bg-verdict-blocker-border'",
      },
      {
        id: 'verdict-review-hero-comfortable',
        pattern: /'bg-emerald-600 text-white border-emerald-700'/g,
        replacement: "'bg-verdict-comfortable text-white border-verdict-comfortable'",
      },
      {
        id: 'verdict-review-hero-tight',
        pattern: /'bg-amber-500 text-white border-amber-600'/g,
        replacement: "'bg-verdict-tight text-white border-verdict-tight'",
      },
      {
        id: 'verdict-review-hero-blocker',
        pattern: /'bg-rose-600 text-white border-rose-700'/g,
        replacement: "'bg-verdict-blocker text-white border-verdict-blocker'",
      },
      {
        id: 'verdict-review-step-pill-tight',
        pattern: /'bg-amber-100 text-amber-900 border-amber-200'/g,
        replacement: "'bg-verdict-tight-bg text-verdict-tight border-verdict-tight-border'",
      },
      {
        id: 'verdict-review-step-pill-blocker',
        pattern: /'bg-rose-100 text-rose-800 border-rose-200'/g,
        replacement: "'bg-verdict-blocker-bg text-verdict-blocker border-verdict-blocker-border'",
      },
      {
        id: 'verdict-review-step-dot',
        pattern: /isNotRecommended \? 'bg-rose-600' : isTight \? 'bg-amber-600' : 'bg-brand'/g,
        replacement: "isNotRecommended ? 'bg-verdict-blocker' : isTight ? 'bg-verdict-tight' : 'bg-brand'",
      },
      {
        id: 'verdict-review-hero-wash-tight',
        pattern: /'bg-gradient-to-b from-amber-50\/80 via-surface-peach to-surface-cream border-amber-300'/g,
        replacement: "'bg-gradient-to-b from-verdict-tight-bg via-surface-peach to-surface-cream border-verdict-tight-border'",
      },
      {
        id: 'verdict-review-hero-wash-blocker',
        pattern: /'bg-gradient-to-b from-rose-50\/90 via-surface-peach to-surface-cream border-rose-300'/g,
        replacement: "'bg-gradient-to-b from-verdict-blocker-bg via-surface-peach to-surface-cream border-verdict-blocker-border'",
      },
      {
        id: 'verdict-schedule-bar-comfortable',
        pattern: /'bg-emerald-50 text-emerald-800 border border-emerald-300'/g,
        replacement: "'bg-verdict-comfortable-bg text-verdict-comfortable border border-verdict-comfortable-border'",
      },
      {
        id: 'verdict-schedule-bar-tight',
        pattern: /'bg-amber-50 text-amber-800 border border-amber-300'/g,
        replacement: "'bg-verdict-tight-bg text-verdict-tight border border-verdict-tight-border'",
      },
      {
        id: 'verdict-schedule-bar-blocker',
        pattern: /'bg-red-50 text-red-800 border border-red-300'/g,
        replacement: "'bg-verdict-blocker-bg text-verdict-blocker border-verdict-blocker-border'",
      },
      {
        id: 'verdict-schedule-blocker-badge',
        pattern: /bg-rose-50 text-rose-800 border border-rose-300/g,
        replacement: 'bg-verdict-blocker-bg text-verdict-blocker border border-verdict-blocker-border',
      },
      {
        id: 'verdict-modal-fits-chip',
        pattern: /'bg-emerald-100 text-emerald-800'/g,
        replacement: "'bg-verdict-comfortable-bg text-verdict-comfortable'",
      },
      {
        id: 'verdict-modal-blocked-chip',
        pattern: /'bg-rose-100 text-rose-800'/g,
        replacement: "'bg-verdict-blocker-bg text-verdict-blocker'",
      },
      {
        id: 'restriction-compare-curfew-box',
        pattern: /border-amber-200 bg-amber-50 p-2\.5 text-xs text-amber-800/g,
        replacement: 'border-verdict-tight-border bg-verdict-tight-bg p-2.5 text-xs text-verdict-tight',
      },
      {
        id: 'restriction-tripmap-curfew-box',
        pattern: /bg-amber-50 border border-amber-200 p-2 text-amber-800/g,
        replacement: 'bg-verdict-tight-bg border border-verdict-tight-border p-2 text-verdict-tight',
      },
      {
        id: 'restriction-schedule-curfew-banner',
        pattern: /border-amber-200 bg-amber-50\/90 p-3 text-xs text-amber-900/g,
        replacement: 'border-verdict-tight-border bg-verdict-tight-bg p-3 text-xs text-verdict-tight',
      },
      {
        id: 'error-broken-link-box',
        pattern: /border-red-200 bg-red-50 p-6 text-center text-red-800/g,
        replacement: 'border-verdict-blocker-border bg-verdict-blocker-bg p-6 text-center text-verdict-blocker',
      },
      {
        id: 'error-broken-link-heading',
        pattern: /text-xl font-bold text-red-900/g,
        replacement: 'text-xl font-bold text-verdict-blocker',
      },
      {
        id: 'error-input-alert',
        pattern: /bg-red-50 p-3\.5 border border-red-200 text-xs text-red-700/g,
        replacement: 'bg-verdict-blocker-bg p-3.5 border border-verdict-blocker-border text-xs text-verdict-blocker',
      },
      {
        id: 'error-calendar-duration',
        pattern: /bg-red-50 p-2 text-xs font-bold text-red-700 border border-red-200/g,
        replacement: 'bg-verdict-blocker-bg p-2 text-xs font-bold text-verdict-blocker border border-verdict-blocker-border',
      },
      {
        id: 'error-schedule-move-conflict',
        pattern: /bg-red-50 border border-red-200 p-2 text-xs leading-relaxed text-red-800/g,
        replacement: 'bg-verdict-blocker-bg border border-verdict-blocker-border p-2 text-xs leading-relaxed text-verdict-blocker',
      },
      {
        id: 'error-review-blocker-panel',
        pattern: /border-2 border-rose-300 bg-rose-50\/70 p-4 sm:p-5 text-rose-950/g,
        replacement: 'border-2 border-verdict-blocker-border bg-verdict-blocker-bg p-4 sm:p-5 text-verdict-blocker',
      },
      {
        id: 'error-review-blocker-divider',
        pattern: /text-rose-800 pt-1 border-t border-rose-200/g,
        replacement: 'text-verdict-blocker pt-1 border-t border-verdict-blocker-border',
      },
      {
        id: 'destructive-schedule-remove-stop',
        pattern: /border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50/g,
        replacement: 'border-verdict-blocker-border text-xs font-bold text-verdict-blocker hover:bg-verdict-blocker-bg',
      },
      {
        id: 'destructive-schedule-remove-pitstop',
        pattern: /border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50/g,
        replacement: 'border-verdict-blocker-border text-xs font-bold text-verdict-blocker hover:bg-verdict-blocker-bg',
      },
      {
        id: 'destructive-bottomnav-clear',
        pattern: /text-red-600 hover:bg-red-50/g,
        replacement: 'text-verdict-blocker hover:bg-verdict-blocker-bg',
      },
      // Text & inline token sweep for consolidated verdict/buffer/error shades
      { id: 'verdict-text-emerald-700-800', pattern: /\btext-emerald-(?:700|800)\b/g, replacement: 'text-verdict-comfortable' },
      { id: 'verdict-text-amber-700-800', pattern: /\btext-amber-(?:700|800)\b/g, replacement: 'text-verdict-tight' },
      { id: 'verdict-text-rose-700-900', pattern: /\btext-rose-(?:700|800|900)\b/g, replacement: 'text-verdict-blocker' },
      { id: 'verdict-text-red-600-800', pattern: /\btext-red-(?:600|700|800)\b/g, replacement: 'text-verdict-blocker' },
    ],
    forbiddenAfter: [
      /\btext-(?:emerald|amber|rose|red)-[0-9]+/,
      /\bbg-(?:emerald|amber|rose|red)-[0-9]+/,
      /\bborder-(?:emerald|amber|rose|red)-[0-9]+/,
      /\bstatus-success-bright\b/,
    ],
  },
};

function getTargetFiles() {
  const dirs = ['src/components', 'src/screens', 'src/App.tsx'];
  const out = [];
  const walk = p => {
    const abs = path.resolve(process.cwd(), p);
    const st = fs.statSync(abs);
    if (st.isFile()) {
      if (/\.(tsx|ts)$/.test(abs) && !abs.endsWith('DayChipPicker.tsx')) out.push(abs);
      return;
    }
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      walk(path.join(p, ent.name));
    }
  };
  for (const d of dirs) walk(d);
  return out;
}

function main() {
  const stageArg = process.argv.find(a => a.startsWith('--stage='));
  const applyMode = process.argv.includes('--apply');
  const commitArg = process.argv.find(a => a.startsWith('--commit='));
  const stageName = stageArg ? stageArg.slice('--stage='.length) : null;

  if (!stageName || !(stageName in STAGES)) {
    console.error(`Specify --stage=${Object.keys(STAGES).join('|')}`);
    process.exit(1);
  }
  const stage = STAGES[stageName];
  const counts = Object.fromEntries(stage.rules.map(r => [r.id, 0]));
  const files = getTargetFiles();

  const applyRulesToLine = line => {
    let updated = line;
    for (const rule of stage.rules) {
      if (rule.skipIf && rule.skipIf(line)) continue;
      const matches = updated.match(rule.pattern);
      if (matches) {
        counts[rule.id] += matches.length;
        updated = updated.replace(rule.pattern, rule.replacement);
      }
    }
    return updated;
  };

  if (applyMode) {
    let changedFiles = 0;
    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8');
      const lines = src.split(/\r?\n/);
      const updated = lines.map(applyRulesToLine).join(src.includes('\r\n') ? '\r\n' : '\n');
      if (updated !== src) {
        fs.writeFileSync(file, updated, 'utf8');
        changedFiles++;
      }
    }
    console.log(`Applied stage ${stageName} across ${changedFiles} files:`);
    for (const [id, c] of Object.entries(counts)) console.log(`  Rule ${id}: ${c} replacements`);
    return;
  }

  // Verify diff (working tree or commit)
  const range = commitArg ? `${commitArg.slice('--commit='.length)}~1 ${commitArg.slice('--commit='.length)}` : 'HEAD';
  const diff = execSync(`git diff -U0 ${range} -- src/components/ src/screens/ src/App.tsx`, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  const hunks = [];
  let curFile = '';
  let removed = [];
  let added = [];
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+++ b/')) {
      if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });
      removed = [];
      added = [];
      curFile = line.slice(6);
    } else if (line.startsWith('@@')) {
      if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });
      removed = [];
      added = [];
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      removed.push(line.slice(1));
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      added.push(line.slice(1));
    }
  }
  if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });

  const unmapped = [];
  for (const h of hunks) {
    if (h.removed.length !== h.added.length) {
      unmapped.push({ file: h.file, reason: `line count mismatch (-${h.removed.length}/+${h.added.length})` });
      continue;
    }
    for (let i = 0; i < h.removed.length; i++) {
      const simulated = applyRulesToLine(h.removed[i]);
      if (simulated !== h.added[i]) {
        unmapped.push({ file: h.file, removed: h.removed[i], added: h.added[i], simulated });
      }
    }
  }

  // Check forbidden patterns in target files
  const leftovers = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    for (const re of stage.forbiddenAfter) {
      const m = src.match(re);
      if (m) leftovers.push({ file: path.relative(process.cwd(), file), match: m[0] });
    }
  }

  console.log(`Verification for stage ${stageName} (${stage.description}):`);
  for (const [id, c] of Object.entries(counts)) console.log(`  Rule ${id}: ${c} verified replacements`);
  console.log(`  Unmapped replacements: ${unmapped.length}`);
  console.log(`  Forbidden leftovers:   ${leftovers.length}`);
  if (unmapped.length || leftovers.length) {
    console.error('UNMAPPED:', JSON.stringify(unmapped, null, 2));
    console.error('LEFTOVERS:', JSON.stringify(leftovers, null, 2));
    process.exit(1);
  }
}

main();
