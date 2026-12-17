import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const TARGET_ROOTS = ['src/components', 'src/screens', 'src/App.tsx'];
const EXCLUDED_FILES = new Set([
  'src/components/DayChipPicker.tsx',
  // Engine files are off-limits per AGENTS.md; recommendations badgeClass/tierBadgeClass strings are unrendered in consumer UI.
  'src/engine/recommendations.ts',
]);

/**
 * Explicit structural patterns that mark a decorative `bg-brand` or `border-brand`/`ring-brand`
 * usage in JSX className attributes (no file:line allowlisting).
 */
const DECORATIVE_BG_BRAND_MARKERS = [
  // Size-limited indicator dots (`h-1.5 w-1.5 rounded-full` / `h-2 w-2 ... rounded-full`)
  /(?=.*\brounded-full\b)(?=.*\b(?:h-1\.5\s+w-1\.5|h-2\s+w-2)\b)/,
  // Horizontal progress bar fill (`h-full bg-brand rounded-full` or `h-2 rounded-full ... shadow-brand/40`)
  /\bh-full\s+bg-brand\s+rounded-full\b/,
  /(?=.*\bh-2\s+rounded-full\b)(?=.*\bshadow-brand\/40\b)/,
];

const DECORATIVE_BORDER_RING_MARKERS = [
  // Only card/tile/container borders and active outline rings (must not be used for text colour)
  /\b(?:border-brand(?:\/[0-9]+)?|hover:border-brand(?:\/[0-9]+)?|ring-brand)\b/,
];

function collectFiles(): string[] {
  const results: string[] = [];
  const walk = (rel: string) => {
    const abs = path.resolve(process.cwd(), rel);
    const stat = fs.statSync(abs);
    if (stat.isFile()) {
      if (/\.(tsx|ts)$/.test(rel) && !EXCLUDED_FILES.has(rel.replace(/\\/g, '/'))) {
        results.push(rel.replace(/\\/g, '/'));
      }
      return;
    }
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      walk(path.join(rel, ent.name));
    }
  };
  for (const r of TARGET_ROOTS) walk(r);
  return results;
}

/** Extracts normalized single-line strings for every `className="..."` and `className={...}` attribute. */
function extractClassExpressions(src: string): Array<{ line: number; expr: string }> {
  const found: Array<{ line: number; expr: string }> = [];
  const re = /className=(?:"([^"]*)"|'([^']*)'|\{(`[\s\S]*?`|[^}]+(?:\{[^}]*\}[^}]*)*)\})/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) !== null) {
    const raw = match[1] ?? match[2] ?? match[3] ?? '';
    const line = src.slice(0, match.index).split(/\r?\n/).length;
    found.push({ line, expr: raw.replace(/\s+/g, ' ').trim() });
  }
  return found;
}

describe('Phase 3 Contrast Token Guards', () => {
  it('forbids text-muted-legacy (including opacity modifiers) in consumer UI', () => {
    const violations: string[] = [];
    for (const rel of collectFiles()) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      if (/\bmuted-legacy\b/.test(src)) {
        violations.push(rel);
      }
    }
    expect(violations, `Found legacy muted token in: ${violations.join(', ')}`).toEqual([]);
  });

  it('forbids text-brand, hover:text-brand, brand-hover-legacy, and non-decorative bg-brand / border-brand', () => {
    const textViolations: string[] = [];
    const bgViolations: string[] = [];
    const borderViolations: string[] = [];

    for (const rel of collectFiles()) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      const lines = src.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\btext-brand(?![\w-])|\btext-brand\/|\bhover:text-brand(?![\w-])|\bbrand-hover-legacy\b/.test(line)) {
          textViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
      });

      for (const { line, expr } of extractClassExpressions(src)) {
        if (/(?:^|[\s"'`:])bg-brand(?![\w/-])/.test(expr)) {
          const isDecorative = DECORATIVE_BG_BRAND_MARKERS.some(pattern => pattern.test(expr));
          if (!isDecorative) {
            bgViolations.push(`${rel}:${line}: ${expr}`);
          }
        }
        if (/\b(?:border-brand|ring-brand)\b/.test(expr)) {
          const isBorderOrRing = DECORATIVE_BORDER_RING_MARKERS.some(pattern => pattern.test(expr));
          if (!isBorderOrRing) {
            borderViolations.push(`${rel}:${line}: ${expr}`);
          }
        }
      }
    }

    expect(textViolations, `Found low-contrast brand text/hover utilities:\n${textViolations.join('\n')}`).toEqual([]);
    expect(bgViolations, `Found non-decorative bg-brand outside dot/bar markers:\n${bgViolations.join('\n')}`).toEqual([]);
    expect(borderViolations, `Found invalid border/ring brand token:\n${borderViolations.join('\n')}`).toEqual([]);
  });

  it('forbids raw chromatic Tailwind colour utilities in consumer UI (palette/verdict tokens only)', () => {
    const rawVerdictColors: string[] = [];
    for (const rel of collectFiles()) {
      const lines = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\b(?:text|bg|border)-(?:indigo|blue|green|emerald|amber|rose|red|yellow|orange|teal|cyan|sky|violet|purple|fuchsia|pink|lime)-[0-9]+/.test(line)) {
          rawVerdictColors.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
      });
    }
    expect(rawVerdictColors, `Found non-token Tailwind colour utilities:\n${rawVerdictColors.join('\n')}`).toEqual([]);
  });
});
