import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveThemeToken } from './helpers/themeTokens';

const SRC_ROOT = path.resolve(__dirname, '..');

/**
 * Permanent allowlist for raw hex colour literals outside `src/index.css` `@theme`:
 * - `src/styles/mapColors.ts`: Leaflet vector layer options (verified against `@theme` in `mapColorsSync.test.ts`)
 * - `public/images/at48-logo.png`: Original brand logo asset (not source code)
 * - `src/components/DayChipPicker.tsx`: Legacy unused component excluded from Phase 1 scope
 * - `src/prototype/**`: Non-consumer `/prototype/v2` route excluded from Phase 1 scope
 * - `index.html <meta name="theme-color">`: HTML meta content cannot resolve CSS var(); guarded to equal `--color-surface-cream` below
 */
export const PERMANENT_HEX_ALLOWLIST = [
  'src/styles/mapColors.ts',
  'public/images/at48-logo.png',
  'src/components/DayChipPicker.tsx',
  'src/prototype/**',
] as const;

/**
 * Temporary allowlist for screens deferred to Phase 1 Commit 4.
 * Emptied in Commit 4b: zero screen files remain allowlisted.
 */
export const PENDING_COMMIT_4_SCREENS_ALLOWLIST = [] as const;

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

    const filesToCheck = [
      ...collectTsFiles('components'),
      ...collectTsFiles('screens'),
      'src/App.tsx',
      'index.html',
    ];
    const violations: string[] = [];

    for (const relPath of filesToCheck) {
      if (allowlistedFiles.has(relPath)) continue;
      const absPath = path.resolve(SRC_ROOT, '..', relPath);
      const lines = fs.readFileSync(absPath, 'utf8').split(/\r?\n/);

      lines.forEach((line, idx) => {
        // HTML <meta name="theme-color"> requires a literal colour (does not evaluate CSS var())
        if (relPath === 'index.html' && /<meta\s+name="theme-color"\s+content="#FFF7F0"\s*\/?>/.test(line)) {
          return;
        }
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

  it('keeps index.html meta theme-color aligned with --color-surface-cream in src/index.css', () => {
    const html = fs.readFileSync(path.resolve(SRC_ROOT, '..', 'index.html'), 'utf8');
    const match = html.match(/<meta\s+name="theme-color"\s+content="(#[0-9A-Fa-f]{6})"\s*\/?>/);
    expect(match).not.toBeNull();
    expect(match![1].toUpperCase()).toBe(resolveThemeToken('--color-surface-cream'));
  });
});
