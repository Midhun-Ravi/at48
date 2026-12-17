import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('CompareScreen phone sticky map height guard (R3b Fix 2)', () => {
  it('pins the ResultsMap wrapper to clamp(200px,34dvh,300px) on phones and 480px on lg+ without 40dvh', () => {
    const compareSource = fs.readFileSync(
      path.resolve(__dirname, '../screens/CompareScreen.tsx'),
      'utf8'
    );

    const mapWrapperMatch = compareSource.match(
      /<div className="([^"]+)">\s*<ResultsMap\b/
    );
    expect(mapWrapperMatch).not.toBeNull();

    const mapWrapperClasses = mapWrapperMatch![1];
    expect(mapWrapperClasses).toContain('overflow-hidden');
    expect(mapWrapperClasses).toContain('h-[clamp(200px,34dvh,300px)]');
    expect(mapWrapperClasses).toContain('lg:h-[480px]');
    expect(compareSource).not.toContain('40dvh');
  });
});
