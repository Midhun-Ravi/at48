import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatCalendarDayAriaLabel } from '../components/MonthCalendarPicker';

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

describe('Phase 3 Accessibility & Touch-Target Guards (3d & 3e)', () => {
  it('calendar day accessible name always includes visible day number and avoids bare role="grid" without gridcell rows', () => {
    for (let day = 1; day <= 31; day++) {
      const dd = day < 10 ? `0${day}` : `${day}`;
      const dateStr = `2026-12-${dd}`;
      expect(formatCalendarDayAriaLabel(dateStr, day, false, false)).toContain(String(day));
      expect(formatCalendarDayAriaLabel(dateStr, day, true, false)).toContain(String(day));
      expect(formatCalendarDayAriaLabel(dateStr, day, false, true)).toContain(String(day));
      expect(formatCalendarDayAriaLabel(dateStr, day, true, true)).toContain(String(day));
    }

    const calSrc = readSrc('src/components/MonthCalendarPicker.tsx');
    expect(calSrc).toContain('aria-label={formatCalendarDayAriaLabel(');
    if (calSrc.includes('role="grid"')) {
      expect(calSrc).toContain('role="gridcell"');
    }
  });

  it('keeps >= 44px hit-target classes on every fixed sub-24px control across components and screens', () => {
    const checks: Array<{ file: string; snippet: string; classCheck: RegExp }> = [
      {
        file: 'src/screens/InputScreen.tsx',
        snippet: 'See results primary CTA min-44',
        classCheck: /<TactileButton[\s\S]{0,160}touchTarget="min-44"[\s\S]{0,160}See results →/,
      },
      {
        file: 'src/screens/InputScreen.tsx',
        snippet: 'See an example trip min-44',
        classCheck: /to=\{exampleTripUrl\}[\s\S]{0,120}className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/components/MonthCalendarPicker.tsx',
        snippet: 'TIME_PRESETS_DEP',
        classCheck: /handleDepTimeChange\(preset\)\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/components/MonthCalendarPicker.tsx',
        snippet: 'TIME_PRESETS_RET',
        classCheck: /handleRetTimeChange\(preset\)\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/screens/CompareScreen.tsx',
        snippet: 'to="/"',
        classCheck: /to="\/"[\s\S]{0,80}className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/components/trip/MoveActivityModal.tsx',
        snippet: 'Close move activity dialog',
        classCheck: /closeLabel="Close move activity dialog"/,
      },
      {
        file: 'src/components/ui/Modal.tsx',
        snippet: 'Modal close button 44x44',
        classCheck: /min-h-\[44px\][^"]*min-w-\[44px\][\s\S]{0,160}aria-label=\{closeLabel\}|aria-label=\{closeLabel\}[\s\S]{0,160}min-h-\[44px\][^"]*min-w-\[44px\]/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'to={editUrl}',
        classCheck: /to=\{editUrl\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'Copy Text Summary min-44',
        classCheck: /touchTarget="min-44"[\s\S]{0,120}onClick=\{handleCopySummary\}/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'Open in Maps',
        classCheck: /href=\{googleMapsDirectionsUrl\}[\s\S]*?className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
    ];

    for (const c of checks) {
      const src = readSrc(c.file);
      expect(src, `${c.file} missing "${c.snippet}"`).toMatch(c.classCheck);
    }
  });
});

describe('Phase 4 Icon Accessibility & Pictograph Guards (Components & Screens)', () => {
  const MIGRATED_FILES = [
    'src/components/AppHeaderNav.tsx',
    'src/components/HelpSheetModal.tsx',
    'src/components/SavedTripsModal.tsx',
    'src/components/BudgetPicker.tsx',
    'src/components/DestinationGuideModal.tsx',
    'src/components/GroupSizePicker.tsx',
    'src/components/MonthCalendarPicker.tsx',
    'src/components/ResultsMap.tsx',
    'src/components/ResultsMapCanvas.tsx',
    'src/components/TripMap.tsx',
    'src/components/TrustNote.tsx',
    'src/components/trip/MoveActivityModal.tsx',
    'src/components/trip/OotyCuratedPlacePicker.tsx',
    'src/components/trip/TransferAdjustmentModal.tsx',
    'src/components/trip/TripAddPlacePanel.tsx',
    'src/components/trip/TripBottomSheet.tsx',
    'src/components/trip/TripHeader.tsx',
    'src/components/trip/TripPitstopsAndDriveDrawers.tsx',
    'src/components/trip/TripTimelineDayList.tsx',
    'src/components/trip/TripVerdictBanner.tsx',
    'src/components/trip/VisitEditorModal.tsx',
    'src/screens/InputScreen.tsx',
    'src/screens/CompareScreen.tsx',
    'src/screens/ScheduleScreen.tsx',
    'src/screens/ReviewScreen.tsx',
  ];

  it('uses named tree-shaken lucide-react imports with aria-hidden="true" and zero UI emojis across components and screens', () => {
    const pictographRe = /[\u{1F300}-\u{1FAFF}\u{2139}\u{21A9}\u{23F0}-\u{23F3}\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2715}-\u{27BF}\uFE0F▲▼]/u;

    for (const rel of MIGRATED_FILES) {
      const src = readSrc(rel);
      expect(src, `${rel} still contains pictograph emoji or ▲/▼/↩/ℹ glyph`).not.toMatch(pictographRe);
      expect(src, `${rel} must not barrel-import lucide-react`).not.toMatch(/import\s+\*\s+as\s+\w+\s+from\s+['"]lucide-react['"]/);

      const importMatch = src.match(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/);
      if (!importMatch) continue;

      const iconNames = importMatch[1]
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      for (const icon of iconNames) {
        const tagRe = new RegExp(`<${icon}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'g');
        const tags = src.match(tagRe) || [];
        expect(tags.length, `${rel} imports unused icon ${icon}`).toBeGreaterThan(0);
        for (const tag of tags) {
          expect(tag, `${rel}: <${icon}> must be decorative (aria-hidden="true")`).toContain('aria-hidden="true"');
        }
      }
    }
  });

  it('requires accessible names on icon-only buttons and aria-expanded on accordions across components and screens', () => {
    const modalSrc = readSrc('src/components/ui/Modal.tsx');
    expect(modalSrc).toContain('aria-label={closeLabel}');
    expect(modalSrc).toContain('role="dialog"');
    expect(modalSrc).toContain('aria-modal="true"');
    expect(modalSrc).toContain('aria-labelledby={titleId}');
    expect(modalSrc).toMatch(/\btitle:\s*React\.ReactNode\s*;/);
    expect(modalSrc).toMatch(/\bcloseLabel:\s*string\s*;/);

    const modalConsumerFiles = [
      'src/components/HelpSheetModal.tsx',
      'src/components/SavedTripsModal.tsx',
      'src/components/DestinationGuideModal.tsx',
      'src/screens/CompareScreen.tsx',
      'src/components/trip/MoveActivityModal.tsx',
      'src/components/trip/VisitEditorModal.tsx',
      'src/components/trip/TransferAdjustmentModal.tsx',
    ];
    for (const rel of modalConsumerFiles) {
      const src = readSrc(rel);
      const modalOpens = src.match(/<Modal\b[\s\S]*?(?=\n\s*(?:footer=\{|headerHero=\{|>))/g) || [];
      expect(modalOpens.length, `${rel} expected <Modal usages`).toBeGreaterThan(0);
      for (const block of modalOpens) {
        expect(block, `${rel}: <Modal> must pass title= for aria-labelledby`).toMatch(/\btitle=/);
        expect(block, `${rel}: <Modal> must pass closeLabel=`).toMatch(/\bcloseLabel=/);
      }
    }

    const helpModal = readSrc('src/components/HelpSheetModal.tsx');
    expect((helpModal.match(/closeLabel="Close"/g) || []).length).toBe(1);
    const savedModal = readSrc('src/components/SavedTripsModal.tsx');
    expect((savedModal.match(/closeLabel="Close"/g) || []).length).toBe(1);
    expect(savedModal).toContain('aria-label="Delete saved trip"');

    const guideModal = readSrc('src/components/DestinationGuideModal.tsx');
    expect(guideModal).toContain('closeLabel="Close Guide"');

    const cal = readSrc('src/components/MonthCalendarPicker.tsx');
    expect(cal).toContain('aria-label="Previous month"');
    expect(cal).toContain('aria-label="Next month"');

    const trustNote = readSrc('src/components/TrustNote.tsx');
    expect(trustNote).toContain('aria-expanded={expanded}');
    expect(trustNote).toContain('<ChevronDown');

    const compare = readSrc('src/screens/CompareScreen.tsx');
    expect(compare).toContain('closeLabel="Close mathematical breakdown"');
    expect(compare).toContain('aria-expanded={showBestFitRule}');

    const timeline = readSrc('src/components/trip/TripTimelineDayList.tsx');
    expect(timeline).toContain('aria-label={`Remove ${entry.label}`}');
    expect(timeline).toContain('aria-label={`Remove rest buffer: ${entry.label}`}');
    const moveModal = readSrc('src/components/trip/MoveActivityModal.tsx');
    const visitModal = readSrc('src/components/trip/VisitEditorModal.tsx');
    const transferModal = readSrc('src/components/trip/TransferAdjustmentModal.tsx');
    expect(moveModal).toContain('closeLabel="Close move activity dialog"');
    expect(
      ((visitModal + transferModal).match(/closeLabel="Close dialog"/g) || []).length
    ).toBe(2);
    const drawers = readSrc('src/components/trip/TripPitstopsAndDriveDrawers.tsx');
    expect(drawers).toContain('aria-expanded={isPitstopsOpen}');
    expect(drawers).toContain('aria-expanded={isDelayScenarioOpen}');

    for (const rel of [
      'src/components/AppHeaderNav.tsx',
      'src/components/HelpSheetModal.tsx',
      'src/components/SavedTripsModal.tsx',
      'src/components/trip/MoveActivityModal.tsx',
      'src/components/trip/OotyCuratedPlacePicker.tsx',
      'src/components/trip/TransferAdjustmentModal.tsx',
      'src/components/trip/TripAddPlacePanel.tsx',
      'src/components/trip/TripHeader.tsx',
      'src/components/trip/TripPitstopsAndDriveDrawers.tsx',
      'src/components/trip/TripTimelineDayList.tsx',
      'src/components/trip/TripVerdictBanner.tsx',
      'src/components/trip/VisitEditorModal.tsx',
      'src/screens/CompareScreen.tsx',
      'src/components/ResultsMap.tsx',
      'src/components/ResultsMapCanvas.tsx',
      'src/screens/ReviewScreen.tsx',
      'src/screens/ScheduleScreen.tsx',
    ]) {
      const src = readSrc(rel);
      expect(src, `${rel} should not truncate content text`).not.toMatch(/\btruncate\b|\bline-clamp-\d+\b|\btext-ellipsis\b/);
    }
  });
});
