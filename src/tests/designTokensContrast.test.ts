import { describe, expect, it } from 'vitest';
import { resolveThemeToken } from './helpers/themeTokens';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Expected 6-digit hex color, got "${hex}"`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map(v => {
    const srgb = v / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveColor(ref: string): string {
  return ref.startsWith('--') ? resolveThemeToken(ref) : ref.toUpperCase();
}

interface ContrastPair {
  label: string;
  fg: string;
  bg: string;
  minRatio?: number;
}

const PASSING_TEXT_PAIRS: ContrastPair[] = [
  // Primary ink across all surfaces
  { label: 'ink on surface-card', fg: '--color-ink', bg: '--color-surface-card' },
  { label: 'ink on surface-cream', fg: '--color-ink', bg: '--color-surface-cream' },
  { label: 'ink on surface-peach', fg: '--color-ink', bg: '--color-surface-peach' },
  { label: 'ink on surface-peach-strong', fg: '--color-ink', bg: '--color-surface-peach-strong' },
  { label: 'ink on surface-sage', fg: '--color-ink', bg: '--color-surface-sage' },
  { label: 'ink-soft on surface-card', fg: '--color-ink-soft', bg: '--color-surface-card' },
  { label: 'ink-soft on surface-cream', fg: '--color-ink-soft', bg: '--color-surface-cream' },
  { label: 'ink-soft on surface-peach', fg: '--color-ink-soft', bg: '--color-surface-peach' },

  // Accessible muted text across card, cream, peach
  { label: 'muted on surface-card', fg: '--color-muted', bg: '--color-surface-card' },
  { label: 'muted on surface-cream', fg: '--color-muted', bg: '--color-surface-cream' },
  { label: 'muted on surface-peach', fg: '--color-muted', bg: '--color-surface-peach' },

  // Accessible brand-strong terracotta text across card, cream, peach
  { label: 'brand-strong on surface-card', fg: '--color-brand-strong', bg: '--color-surface-card' },
  { label: 'brand-strong on surface-cream', fg: '--color-brand-strong', bg: '--color-surface-cream' },
  { label: 'brand-strong on surface-peach', fg: '--color-brand-strong', bg: '--color-surface-peach' },

  // White text on interactive filled buttons
  { label: 'white on brand-strong CTA', fg: '#FFFFFF', bg: '--color-brand-strong' },
  { label: 'white on ink CTA', fg: '#FFFFFF', bg: '--color-ink' },
  { label: 'white on sage-strong CTA', fg: '#FFFFFF', bg: '--color-sage-strong' },

  // Feasibility verdict & passing status pairs
  { label: 'verdict-comfortable text on bg', fg: '--color-verdict-comfortable', bg: '--color-verdict-comfortable-bg' },
  { label: 'verdict-tight text on bg', fg: '--color-verdict-tight', bg: '--color-verdict-tight-bg' },
  { label: 'verdict-blocker text on bg', fg: '--color-verdict-blocker', bg: '--color-verdict-blocker-bg' },
  { label: 'status-success on surface-card', fg: '--color-status-success', bg: '--color-surface-card' },
  { label: 'status-success on verdict-comfortable-bg', fg: '--color-status-success', bg: '--color-verdict-comfortable-bg' },
  { label: 'white on status-danger CTA', fg: '#FFFFFF', bg: '--color-status-danger' },
];

/**
 * Known sub-4.5:1 text pairs currently used in rendered components.
 * All entries here MUST be removed once fixed in Phase 3 (the test fails if any crosses >= 4.5:1).
 */
const KNOWN_CONTRAST_ISSUES: Array<ContrastPair & { reason: string }> = [
  {
    label: 'muted on surface-peach-strong (~4.22:1)',
    fg: '--color-muted',
    bg: '--color-surface-peach-strong',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'brand-strong on surface-peach-strong (~4.24:1)',
    fg: '--color-brand-strong',
    bg: '--color-surface-peach-strong',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'muted-legacy (#6B7C77) on surface-card (~4.40:1)',
    fg: '--color-muted-legacy',
    bg: '--color-surface-card',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'muted-legacy (#6B7C77) on surface-cream (~4.15:1)',
    fg: '--color-muted-legacy',
    bg: '--color-surface-cream',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'muted-legacy (#6B7C77) on surface-peach (~3.97:1)',
    fg: '--color-muted-legacy',
    bg: '--color-surface-peach',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'brand (#C65B32) on surface-card (~4.25:1)',
    fg: '--color-brand',
    bg: '--color-surface-card',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'brand (#C65B32) on surface-cream (~4.01:1)',
    fg: '--color-brand',
    bg: '--color-surface-cream',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'brand (#C65B32) on surface-peach (~3.84:1)',
    fg: '--color-brand',
    bg: '--color-surface-peach',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'white on brand (#C65B32) button (~4.25:1)',
    fg: '#FFFFFF',
    bg: '--color-brand',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'status-warning (#D97706) on surface-card (~3.19:1)',
    fg: '--color-status-warning',
    bg: '--color-surface-card',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'status-warning (#D97706) on verdict-tight-bg (3.07:1)',
    fg: '--color-status-warning',
    bg: '--color-verdict-tight-bg',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'white on status-warning (#D97706) button (3.19:1)',
    fg: '#FFFFFF',
    bg: '--color-status-warning',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'status-success-bright (#0E8A50) on verdict-comfortable-bg (4.18:1)',
    fg: '--color-status-success-bright',
    bg: '--color-verdict-comfortable-bg',
    reason: 'fixed in Phase 3',
  },
  {
    label: 'white on whatsapp (#25D366) button (1.98:1 -> Phase 3/6e #0B1F1A text 8.64:1)',
    fg: '#FFFFFF',
    bg: '--color-whatsapp',
    reason: 'fixed in Phase 3/6e with dark ink #0B1F1A',
  },
];

/**
 * Genuinely non-text tokens (borders, bevel depths, decorative sage hill fills, scenic gradient stops).
 * No token used for rendered text may appear in this list.
 */
export const EXCLUDED_DECORATIVE_TOKENS = [
  '--color-sage',
  '--color-scenic-mid',
  '--color-scenic-fore',
  '--color-border',
  '--color-border-subtle',
  '--color-border-strong',
  '--color-brand-depth',
  '--color-ink-depth',
  '--color-sage-depth',
  '--color-status-success-depth',
  '--color-status-warning-depth',
  '--color-status-danger-depth',
] as const;

describe('Design System WCAG Contrast Gate', () => {
  it('ensures every semantic text/background token pair meets WCAG 2.1 AA (>= 4.5:1)', () => {
    expect(EXCLUDED_DECORATIVE_TOKENS.length).toBeGreaterThan(0);

    for (const pair of PASSING_TEXT_PAIRS) {
      const fg = resolveColor(pair.fg);
      const bg = resolveColor(pair.bg);
      const ratio = contrastRatio(fg, bg);
      const threshold = pair.minRatio ?? 4.5;

      expect(
        ratio,
        `Contrast failed for "${pair.label}" (${fg} on ${bg}): ${ratio.toFixed(2)}:1 < ${threshold}:1`
      ).toBeGreaterThanOrEqual(threshold);
    }
  });

  it('tracks all current sub-4.5:1 text pairs honestly in KNOWN_CONTRAST_ISSUES until Phase 3 fixes them', () => {
    for (const issue of KNOWN_CONTRAST_ISSUES) {
      const fg = resolveColor(issue.fg);
      const bg = resolveColor(issue.bg);
      const ratio = contrastRatio(fg, bg);

      // Forces removal from KNOWN_CONTRAST_ISSUES once Phase 3 raises contrast >= 4.5:1
      expect(
        ratio,
        `Known issue "${issue.label}" now meets AA (${ratio.toFixed(2)}:1) — move it to PASSING_TEXT_PAIRS.`
      ).toBeLessThan(4.5);
    }
  });
});
