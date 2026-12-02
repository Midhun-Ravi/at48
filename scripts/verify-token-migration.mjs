/**
 * Verifies mechanical hex -> token migration for a commit (default `217d104`, Commit 3)
 * by comparing every Tailwind arbitrary-hex class and SVG attribute in `git diff <commit>~1 <commit>`
 * against its replacement `@theme` token in `src/index.css`.
 *
 * Usage:
 *   node scripts/verify-token-migration.mjs              # checks Commit 3 (217d104)
 *   node scripts/verify-token-migration.mjs <commit-sha> # checks specified commit across components/screens/App/index.html
 *   node scripts/verify-token-migration.mjs --working    # checks unstaged working tree diff vs HEAD
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.argv[2] || '217d104';

const PROP_PATTERN =
  '(?:border-[tblrxy]|divide|bg|text|border|from|via|to|shadow|ring|decoration|outline|fill|stroke)';
const OLD_CLASS_RE = new RegExp(
  `((?:[a-z0-9-]+:)*)(${PROP_PATTERN})-\\[#([0-9A-Fa-f]{6})\\](?:\\/([0-9]+))?`,
  'g'
);

function parseAndResolveTheme(cssPath) {
  const css = fs.readFileSync(cssPath, 'utf8');
  const map = {};
  let searchFrom = 0;
  while (true) {
    const start = css.indexOf('@theme', searchFrom);
    if (start === -1) break;
    const open = css.indexOf('{', start);
    let depth = 0;
    let close = -1;
    for (let i = open; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}' && --depth === 0) {
        close = i;
        break;
      }
    }
    const body = css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const decl of body.split(';')) {
      const idx = decl.indexOf(':');
      if (idx === -1) continue;
      const k = decl.slice(0, idx).trim();
      const v = decl.slice(idx + 1).trim();
      if (k.startsWith('--')) map[k] = v;
    }
    searchFrom = close + 1;
  }

  const resolve = key => {
    let cur = key;
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      if (!(cur in map) || seen.has(cur)) throw new Error(`Cannot resolve token ${cur}`);
      seen.add(cur);
      const val = map[cur];
      const m = val.match(/^var\(\s*(--[a-zA-Z0-9-]+)\s*\)$/);
      if (!m) return /^#[0-9A-Fa-f]{6}$/.test(val) ? val.toUpperCase() : val;
      cur = m[1];
    }
    throw new Error(`Token cycle at ${key}`);
  };

  return { map, resolve };
}

function main() {
  const { map, resolve } = parseAndResolveTheme(path.resolve(process.cwd(), 'src/index.css'));
  const validTokenSuffixes = Object.keys(map)
    .filter(k => k.startsWith('--color-'))
    .map(k => k.slice('--color-'.length))
    .sort((a, b) => b.length - a.length);

  const TOKEN_GROUP_RE = new RegExp(
    `((?:[a-z0-9-]+:)*)(${PROP_PATTERN})-(${validTokenSuffixes.join('|')})(?:\\/([0-9]+))?(?![\\w-])`,
    'g'
  );

  const diffRange = TARGET === '--working' ? 'HEAD' : `${TARGET}~1 ${TARGET}`;
  const diffText = execSync(
    `git diff -U0 ${diffRange} -- src/components/ src/screens/ src/App.tsx index.html`,
    {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    }
  );

  const lines = diffText.split(/\r?\n/);
  let currentFile = '';
  const removed = [];
  const added = [];
  const hunks = [];

  for (const line of lines) {
    if (line.startsWith('+++ b/')) {
      if (removed.length || added.length) {
        hunks.push({ file: currentFile, removed: [...removed], added: [...added] });
        removed.length = 0;
        added.length = 0;
      }
      currentFile = line.slice(6);
    } else if (line.startsWith('@@')) {
      if (removed.length || added.length) {
        hunks.push({ file: currentFile, removed: [...removed], added: [...added] });
        removed.length = 0;
        added.length = 0;
      }
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      removed.push(line.slice(1));
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      added.push(line.slice(1));
    }
  }
  if (removed.length || added.length) {
    hunks.push({ file: currentFile, removed: [...removed], added: [...added] });
  }

  const summary = new Map();
  const specialCases = [];
  const mismatches = [];
  let verifiedPairs = 0;

  for (const h of hunks) {
    if (h.removed.length !== h.added.length) {
      mismatches.push(`${h.file}: hunk line count mismatch (${h.removed.length} vs ${h.added.length})`);
      continue;
    }

    for (let i = 0; i < h.removed.length; i++) {
      const oldLine = h.removed[i];
      const newLine = h.added[i];

      // 1. SVG attribute -> style={{ prop: 'var(--color-...)' }}
      const oldSvg = [...oldLine.matchAll(/\b(fill|stopColor)="#([0-9A-Fa-f]{6})"/g)];
      const newSvg = [...newLine.matchAll(/\b(fill|stopColor):\s*'var\(--color-([a-z0-9-]+)\)'/g)];
      if (oldSvg.length > 0) {
        if (oldSvg.length !== newSvg.length) {
          mismatches.push(`${h.file}: SVG attribute mismatch:\n  - ${oldLine}\n  + ${newLine}`);
          continue;
        }
        for (let j = 0; j < oldSvg.length; j++) {
          const [, attr, rawHex] = oldSvg[j];
          const [newFull, newAttr, tok] = newSvg[j];
          const oldHex = `#${rawHex.toUpperCase()}`;
          const resolved = resolve(`--color-${tok}`);
          if (attr !== newAttr || resolved !== oldHex) {
            mismatches.push(`${h.file}: SVG ${attr}=${oldHex} vs ${newFull} (${resolved})`);
          } else {
            verifiedPairs++;
            const k = `${oldHex} -> --color-${tok}`;
            summary.set(k, (summary.get(k) || 0) + 1);
            specialCases.push({
              file: h.file,
              kind: `SVG style={{ ${attr} }}`,
              oldVal: `${attr}="${oldHex}"`,
              newVal: newFull,
              resolved,
            });
          }
        }
        continue;
      }

      // 2. Tailwind arbitrary-hex utilities
      if (!/#[0-9A-Fa-f]{3,8}/.test(oldLine)) continue;
      if (/\[#[0-9A-Fa-f]{3,8}\]/.test(newLine)) {
        mismatches.push(`${h.file}: raw hex remained in new line: ${newLine}`);
        continue;
      }

      const oldMatches = [...oldLine.matchAll(OLD_CLASS_RE)];
      if (oldMatches.length === 0) {
        mismatches.push(`${h.file}: unparsed raw hex on line: ${oldLine}`);
        continue;
      }

      // Build expected transformed line using exact matched replacement tokens to verify 1:1 structural equality
      const newMatchesAll = [...newLine.matchAll(TOKEN_GROUP_RE)];
      // Match each old match in order to the corresponding replacement token at matching index
      let cursorOld = 0;
      let cursorNew = 0;
      for (const om of oldMatches) {
        const [oldFull, oldVariants, oldProp, rawHex, oldOpacity = ''] = om;
        const oldHex = `#${rawHex.toUpperCase()}`;

        // Locate corresponding new token after cursorNew whose static prefix matches characters before om.index
        const skippedLen = om.index - cursorOld;
        const expectedStart = cursorNew + skippedLen;
        const nm = newMatchesAll.find(m => m.index === expectedStart);

        if (!nm) {
          mismatches.push(
            `${h.file}: missing aligned replacement for ${oldFull} in line:\n  - ${oldLine}\n  + ${newLine}`
          );
          break;
        }

        const [newFull, newVariants, newProp, newTok, newOpacity = ''] = nm;
        const resolved = resolve(`--color-${newTok}`);

        if (
          oldVariants !== newVariants ||
          oldProp !== newProp ||
          oldOpacity !== newOpacity ||
          resolved !== oldHex
        ) {
          mismatches.push(
            `${h.file}: mismatch ${oldFull} -> ${newFull} (resolved ${resolved})`
          );
        } else {
          verifiedPairs++;
          const k = `${oldHex} -> --color-${newTok}`;
          summary.set(k, (summary.get(k) || 0) + 1);

          if (['shadow', 'from', 'via', 'to', 'ring', 'decoration'].includes(oldProp)) {
            specialCases.push({
              file: h.file,
              kind: `${oldProp}-* utility`,
              oldVal: oldFull,
              newVal: newFull,
              resolved,
            });
          }
        }

        cursorOld = om.index + oldFull.length;
        cursorNew = nm.index + newFull.length;
      }
    }
  }

  console.log(`\nVerified ${verifiedPairs} mechanical hex -> token replacements in ${TARGET}:`);
  console.log('Old Hex -> Token                        | Count');
  console.log('----------------------------------------|------');
  for (const [pair, count] of [...summary.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`${pair.padEnd(39)} | ${String(count).padStart(5)}`);
  }

  console.log(`\nNon-plain-colour utilities & SVG attributes (${specialCases.length} occurrences):`);
  for (const sc of specialCases) {
    console.log(`  - ${sc.file}: [${sc.kind}] ${sc.oldVal} -> ${sc.newVal} (resolved ${sc.resolved})`);
  }

  if (mismatches.length > 0) {
    console.error('\nMISMATCHES FOUND:\n' + mismatches.join('\n'));
    process.exit(1);
  }
  console.log('\nPASS: 0 mismatches (100% identical hex, variant, utility prefix, and opacity).');
}

main();
