import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('App <main> bottom padding guard (Commit A)', () => {
  it('keeps pb-bottom-nav across the 640-767px band without sm:py-8 overriding it', () => {
    const appSource = fs.readFileSync(
      path.resolve(__dirname, '../App.tsx'),
      'utf8'
    );

    const nonScheduleMainMatch = appSource.match(
      /isScheduleRoute\s*\?\s*'[^']+'\s*:\s*'([^']+)'/
    );
    expect(nonScheduleMainMatch).not.toBeNull();

    const nonScheduleMainClasses = nonScheduleMainMatch![1];
    expect(nonScheduleMainClasses).toContain('max-w-5xl');
    expect(nonScheduleMainClasses).toContain('pb-bottom-nav');
    expect(nonScheduleMainClasses).toContain('md:pb-8');
    expect(nonScheduleMainClasses).not.toContain('sm:py-8');
  });
});
