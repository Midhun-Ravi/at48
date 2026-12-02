import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const TARGET_ROOTS = ['src/components', 'src/screens', 'src/App.tsx'];
const EXCLUDED_FILES = new Set(['src/components/DayChipPicker.tsx']);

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

const DECORATIVE_BG_BRAND_FILES = new Set([
  'src/components/HowItWorksAnimation.tsx',
  'src/components/ProgressBar.tsx',
  'src/screens/CompareScreen.tsx',
  'src/screens/HomeScreen.tsx',
  'src/screens/InputScreen.tsx',
  'src/screens/ReviewScreen.tsx',
  'src/screens/ScheduleScreen.tsx',
]);

function isDecorativeBgBrandLine(line: string): boolean {
  return (
    /\b(?:h-1\.5\s+w-1\.5|h-2\s+w-2|h-full\s+bg-brand)\b/.test(line) ||
    line.includes('shadow-brand/40') ||
    line.includes("isNotRecommended ? 'bg-rose-600'")
  );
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

  it('forbids text-brand, hover:text-brand, bg-brand-hover-legacy, and non-decorative bg-brand outside explicit decorative allowlist', () => {
    const textViolations: string[] = [];
    const bgViolations: string[] = [];
    for (const rel of collectFiles()) {
      const lines = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\btext-brand(?![\w-])|\btext-brand\/|\bhover:text-brand(?![\w-])|\bbrand-hover-legacy\b/.test(line)) {
          textViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
        }
        if (/(?:^|[\s"'`:])bg-brand(?![\w/-])/.test(line)) {
          if (!DECORATIVE_BG_BRAND_FILES.has(rel) || !isDecorativeBgBrandLine(line)) {
            bgViolations.push(`${rel}:${idx + 1}: ${line.trim()}`);
          }
        }
      });
    }
    expect(textViolations, `Found low-contrast brand text/hover utilities:\n${textViolations.join('\n')}`).toEqual([]);
    expect(bgViolations, `Found non-decorative bg-brand outside allowlist:\n${bgViolations.join('\n')}`).toEqual([]);
  });
});
