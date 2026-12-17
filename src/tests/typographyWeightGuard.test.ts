import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../..');

/**
 * Files migrated to the compact @48 typography scale (`max weight 600` on non-numeric copy,
 * `16–18px` max title size). Grows with each Phase 6 commit (`P6-1` -> `P6-7`).
 */
export const MIGRATED_TYPOGRAPHY_FILES = [
  'src/components/ui/Button.tsx',
  'src/components/ui/Badge.tsx',
  'src/components/ui/Modal.tsx',
  'src/components/ProgressBar.tsx',
  'src/App.tsx',
  'src/screens/InputScreen.tsx',
  'src/components/MonthCalendarPicker.tsx',
  'src/screens/CompareScreen.tsx',
  'src/components/ResultsMap.tsx',
  'src/components/ResultsMapCanvas.tsx',
  'src/screens/ScheduleScreen.tsx',
  'src/components/TripMap.tsx',
  'src/components/trip/TripBottomSheet.tsx',
  'src/components/trip/TripHeader.tsx',
  'src/components/trip/TripVerdictBanner.tsx',
  'src/components/trip/TripTimelineDayList.tsx',
  'src/components/trip/OotyCuratedPlacePicker.tsx',
  'src/components/trip/TripAddPlacePanel.tsx',
  'src/components/trip/TripPitstopsAndDriveDrawers.tsx',
  'src/components/trip/MoveActivityModal.tsx',
  'src/components/trip/VisitEditorModal.tsx',
  'src/components/trip/TransferAdjustmentModal.tsx',
  'src/screens/ReviewScreen.tsx',
] as const;

const HEAVY_WEIGHT_RE = /\bfont-(?:bold|extrabold|black)\b/g;
const OVERSIZED_TEXT_RE = /\btext-(?:xl|2xl|3xl|4xl|5xl)\b/g;
const REQUIRED_TYPE_UTILITIES = [
  '@utility type-title-lg',
  '@utility type-title',
  '@utility type-body',
  '@utility type-secondary',
  '@utility type-label',
  '@utility type-num',
] as const;

/** Inspects TypeScript/TSX source text for non-numeric heavy weights and oversized headings. */
export function findTypographyViolations(source: string, relPath: string): string[] {
  const violations: string[] = [];
  const lines = source.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const heavyMatches = line.match(HEAVY_WEIGHT_RE);
    const isFontBoldOnly = heavyMatches?.every(m => m === 'font-bold') ?? false;
    if (heavyMatches && !(isFontBoldOnly && line.includes('type-num'))) {
      violations.push(`${relPath}:${idx + 1}: disallowed weight (${heavyMatches.join(', ')})`);
    }
    const oversizedMatches = line.match(OVERSIZED_TEXT_RE);
    if (oversizedMatches) {
      violations.push(`${relPath}:${idx + 1}: oversized text class (${oversizedMatches.join(', ')})`);
    }
  });

  return violations;
}

describe('P6 Compact Typography & Weight Guard', () => {
  it('defines compact scale utilities in src/index.css without altering Tailwind text defaults', () => {
    const css = fs.readFileSync(path.join(REPO_ROOT, 'src/index.css'), 'utf8');
    for (const util of REQUIRED_TYPE_UTILITIES) {
      expect(css).toContain(util);
    }
    expect(css).not.toMatch(/--text-(?:xs|sm|base|lg|xl|2xl|3xl)\s*:/);
  });

  it('blocks non-numeric font-bold/font-extrabold/font-black and oversized text-* in MIGRATED files', () => {
    const allViolations: string[] = [];
    for (const relPath of MIGRATED_TYPOGRAPHY_FILES) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
      allViolations.push(...findTypographyViolations(content, relPath));
    }

    expect(
      allViolations,
      `Found compact-typography violations in MIGRATED files:\n${allViolations.join('\n')}`
    ).toEqual([]);
  });

  it('detects synthetic font-black / font-bold / text-2xl violations (sanity check on guard helper)', () => {
    expect(findTypographyViolations('<h2 className="font-bold">Title</h2>', 'sample.tsx')).toHaveLength(1);
    expect(findTypographyViolations('<span className="tabular-nums font-bold">2h 30m</span>', 'sample.tsx')).toHaveLength(1);
    expect(findTypographyViolations('<span className="font-extrabold">Badge</span>', 'sample.tsx')).toHaveLength(1);
    expect(findTypographyViolations('<h1 className="text-2xl">Heading</h1>', 'sample.tsx')).toHaveLength(1);
    expect(findTypographyViolations('<span className="type-num font-bold">2h 30m</span>', 'sample.tsx')).toEqual([]);
  });
});
