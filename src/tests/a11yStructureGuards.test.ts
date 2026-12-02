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
        file: 'src/screens/HomeScreen.tsx',
        snippet: 'to="/compare"',
        classCheck: /to="\/compare"\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/components/OriginPicker.tsx',
        snippet: 'onClick={handleUseCurrentLocation}',
        classCheck: /onClick=\{handleUseCurrentLocation\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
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
        snippet: 'to="/plan"',
        classCheck: /to="\/plan"\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/screens/ScheduleScreen.tsx',
        snippet: 'Close move activity dialog',
        classCheck: /aria-label="Close move activity dialog"[\s\S]*?className="[^"]*\bshrink-0\b[^"]*\bh-11\b[^"]*\bw-11\b[^"]*"/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'to={editUrl}',
        classCheck: /to=\{editUrl\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'onClick={handleCopySummary}',
        classCheck: /onClick=\{handleCopySummary\}\s+className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
      {
        file: 'src/screens/ReviewScreen.tsx',
        snippet: 'Open in Google Maps',
        classCheck: /href=\{googleMapsDirectionsUrl\}[\s\S]*?className="[^"]*\bmin-h-\[44px\][^"]*"/,
      },
    ];

    for (const c of checks) {
      const src = readSrc(c.file);
      expect(src, `${c.file} missing "${c.snippet}"`).toMatch(c.classCheck);
    }
  });
});
