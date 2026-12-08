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
  { label: 'white on brand-strong-hover CTA', fg: '#FFFFFF', bg: '--color-brand-strong-hover' },
  { label: 'white on ink CTA', fg: '#FFFFFF', bg: '--color-ink' },
  { label: 'white on sage-strong CTA', fg: '#FFFFFF', bg: '--color-sage-strong' },
  { label: 'whatsapp-ink (#0B1F1A) on whatsapp', fg: '--color-whatsapp-ink', bg: '--color-whatsapp' },
  { label: 'whatsapp-ink (#0B1F1A) on whatsapp-hover', fg: '--color-whatsapp-ink', bg: '--color-whatsapp-hover' },

  // Feasibility verdict pairs
  { label: 'verdict-comfortable text on bg', fg: '--color-verdict-comfortable', bg: '--color-verdict-comfortable-bg' },
  { label: 'verdict-tight text on bg', fg: '--color-verdict-tight', bg: '--color-verdict-tight-bg' },
  { label: 'verdict-blocker text on bg', fg: '--color-verdict-blocker', bg: '--color-verdict-blocker-bg' },
];

/**
 * Accessible UI component & focus-ring non-text contrast pairs (WCAG 2.1 SC 1.4.11 >= 3.0:1).
 */
const UI_BOUNDARY_PAIRS: ContrastPair[] = [
  { label: 'border-strong on surface-card (inputs, selects, unselected chips)', fg: '--color-border-strong', bg: '--color-surface-card', minRatio: 3.0 },
  { label: 'border-strong on surface-cream (weekend cells, page border)', fg: '--color-border-strong', bg: '--color-surface-cream', minRatio: 3.0 },
  { label: 'border-strong on surface-peach (panel inputs, secondary chips)', fg: '--color-border-strong', bg: '--color-surface-peach', minRatio: 3.0 },
  { label: 'border-strong on surface-sage (Schedule free-time dashed box)', fg: '--color-border-strong', bg: '--color-surface-sage', minRatio: 3.0 },
  { label: 'focus-visible ring (brand-strong) on surface-card', fg: '--color-brand-strong', bg: '--color-surface-card', minRatio: 3.0 },
  { label: 'focus-visible ring (brand-strong) on surface-cream', fg: '--color-brand-strong', bg: '--color-surface-cream', minRatio: 3.0 },
];

/**
 * Known sub-4.5:1 text pairs currently used in rendered components.
 * All entries here MUST be removed once fixed in Phase 3 (the test fails if any crosses >= 4.5:1).
 */
const KNOWN_CONTRAST_ISSUES: Array<ContrastPair & { reason: string }> = [];

/**
 * Genuinely non-text tokens (borders, bevel depths, decorative slate/sage hill fills, scenic gradient stops,
 * strong-panel non-text accents/highlights, and decorative route shapes/dots/underline).
 * No token used for rendered text may appear here.
 */
export const EXCLUDED_DECORATIVE_TOKENS = [
  '--color-brand',
  '--color-surface-peach-strong',
  '--color-sage',
  '--color-scenic-mid',
  '--color-scenic-fore',
  '--color-border',
  '--color-border-subtle',
  '--color-border-strong',
  '--color-brand-depth',
  '--color-ink-depth',
] as const;

describe('Design System WCAG Contrast Gate', () => {
  it('ensures every semantic text/background token pair meets WCAG 2.1 AA (>= 4.5:1)', () => {
    expect(EXCLUDED_DECORATIVE_TOKENS.length).toBe(10);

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

  it('ensures every interactive boundary and focus ring meets WCAG 2.1 SC 1.4.11 (>= 3.0:1)', () => {
    for (const pair of UI_BOUNDARY_PAIRS) {
      const fg = resolveColor(pair.fg);
      const bg = resolveColor(pair.bg);
      const ratio = contrastRatio(fg, bg);
      const threshold = pair.minRatio ?? 3.0;

      expect(
        ratio,
        `SC 1.4.11 UI boundary contrast failed for "${pair.label}" (${fg} on ${bg}): ${ratio.toFixed(2)}:1 < ${threshold}:1`
      ).toBeGreaterThanOrEqual(threshold);
    }
  });

  it('has resolved every tracked KNOWN_CONTRAST_ISSUES entry (list is empty)', () => {
    expect(KNOWN_CONTRAST_ISSUES).toEqual([]);
  });
});
