import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('App <main> bottom padding guard (Navigation N2)', () => {
  it('uses symmetric pb-8 without retired BottomNav clearance utilities or sm:py-8 override', () => {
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
    expect(nonScheduleMainClasses).toContain('pb-8');
    expect(nonScheduleMainClasses).not.toContain('pb-bottom-nav');
    expect(nonScheduleMainClasses).not.toContain('sm:py-8');
    expect(appSource).not.toContain('BottomNav');
  });
});
