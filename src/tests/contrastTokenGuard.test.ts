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
});
