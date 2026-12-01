import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(__dirname, '..');

/**
 * Permanent allowlist for raw hex colour literals outside `src/index.css` `@theme`:
 * - `src/styles/mapColors.ts`: Leaflet vector layer options (verified against `@theme` in `mapColorsSync.test.ts`)
 * - `public/images/at48-logo.png`: Original brand logo asset (not source code)
 * - `src/components/DayChipPicker.tsx`: Legacy unused component excluded from Phase 1 scope
 * - `src/prototype/**`: Non-consumer `/prototype/v2` route excluded from Phase 1 scope
 */
export const PERMANENT_HEX_ALLOWLIST = [
  'src/styles/mapColors.ts',
  'public/images/at48-logo.png',
  'src/components/DayChipPicker.tsx',
  'src/prototype/**',
] as const;

/**
 * Temporary allowlist for screens deferred to Phase 1 Commit 4.
 * Remove all entries in Commit 4.
 */
export const PENDING_COMMIT_4_SCREENS_ALLOWLIST = [
  'src/screens/CompareScreen.tsx',
  'src/screens/HomeScreen.tsx',
  'src/screens/InputScreen.tsx',
  'src/screens/ReviewScreen.tsx',
  'src/screens/ScheduleScreen.tsx',
] as const;

function collectTsFiles(dirRel: string): string[] {
  const fullDir = path.join(SRC_ROOT, dirRel);
  if (!fs.existsSync(fullDir)) return [];
  const results: string[] = [];

  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = path.posix.join('src', dirRel, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(path.posix.join(dirRel, entry.name)));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(rel);
    }
  }
  return results;
}

describe('Raw Hex Guard', () => {
  it('blocks raw #hex colour literals in src/components/** and src/screens/** outside the explicit allowlist', () => {
    const allowlistedFiles = new Set<string>([
      'src/components/DayChipPicker.tsx',
      ...PENDING_COMMIT_4_SCREENS_ALLOWLIST,
    ]);

    console.info(
      'Raw Hex Guard Allowlist:',
      JSON.stringify({
        permanent: PERMANENT_HEX_ALLOWLIST,
        pendingCommit4Screens: PENDING_COMMIT_4_SCREENS_ALLOWLIST,
      })
    );

    const filesToCheck = [...collectTsFiles('components'), ...collectTsFiles('screens')];
    const violations: string[] = [];

    for (const relPath of filesToCheck) {
      if (allowlistedFiles.has(relPath)) continue;
      const absPath = path.resolve(SRC_ROOT, '..', relPath);
      const lines = fs.readFileSync(absPath, 'utf8').split(/\r?\n/);

      lines.forEach((line, idx) => {
        // Ignore URL fragment anchors or hex-like issue IDs only match CSS/Tailwind color hex literals
        const matches = line.match(/#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})(?![0-9A-Fa-f\w-])/g);
        if (matches) {
          violations.push(`${relPath}:${idx + 1}: ${matches.join(', ')}`);
        }
      });
    }

    expect(
      violations,
      `Found unexpected raw hex colour literal(s):\n${violations.join('\n')}`
    ).toEqual([]);
  });
});
