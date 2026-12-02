/**
 * Rule-based Phase 3c contrast-migration applier and verifier.
 * Ensures every token replacement in Phase 3c follows explicit old -> new rules,
 * prints exact counts per rule, and verifies 0 unmapped replacements remain.
 *
 * Usage:
 *   node scripts/verify-contrast-migration.mjs --stage=3c-1 --check    # verify git diff vs HEAD or commit
 *   node scripts/verify-contrast-migration.mjs --stage=3c-1 --apply    # apply exact rules cleanly
 *   node scripts/verify-contrast-migration.mjs --stage=3c-2 --commit=HEAD
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isDecorativeBrandLine = line =>
  /\b(?:h-1\.5\s+w-1\.5|h-2\s+w-2|h-full\s+bg-brand)\b/.test(line) ||
  line.includes('shadow-brand/40') ||
  line.includes("isNotRecommended ? 'bg-rose-600'");

const STAGES = {
  '3c-1': {
    description: 'muted-legacy -> muted (including /60 and /80 opacity modifiers)',
    rules: [
      { id: 'placeholder-muted-legacy-60', pattern: /\bplaceholder:text-muted-legacy\/60\b/g, replacement: 'placeholder:text-muted' },
      { id: 'text-muted-legacy-80', pattern: /\btext-muted-legacy\/80\b/g, replacement: 'text-muted' },
      { id: 'text-muted-legacy', pattern: /(?<=^|[\s"'`:])text-muted-legacy(?![\w/-])/g, replacement: 'text-muted' },
    ],
    forbiddenAfter: [/\bmuted-legacy\b/],
  },
  '3c-2': {
    description: 'text-brand, hover:text-brand, and filled bg-brand buttons/pills -> brand-strong (+brand-strong-hover), keeping decorative dots/bars',
    rules: [
      { id: 'group-hover-bg-brand-hover-legacy', pattern: /\bgroup-hover:bg-brand-hover-legacy\b/g, replacement: 'group-hover:bg-brand-strong-hover' },
      { id: 'hover-bg-brand-hover-legacy', pattern: /\bhover:bg-brand-hover-legacy\b/g, replacement: 'hover:bg-brand-strong-hover' },
      { id: 'hover-text-brand-hover-legacy', pattern: /\bhover:text-brand-hover-legacy\b/g, replacement: 'hover:text-brand-strong-hover' },
      { id: 'hover-text-brand', pattern: /\bhover:text-brand(?![\w-])\b/g, replacement: 'hover:text-brand-strong' },
      { id: 'selection-bg-brand', pattern: /\bselection:bg-brand(?![\w-])\b/g, replacement: 'selection:bg-brand-strong' },
      { id: 'text-brand-70', pattern: /\btext-brand\/70\b/g, replacement: 'text-brand-strong' },
      { id: 'text-brand', pattern: /(?<=^|[\s"'`:])text-brand(?![\w/-])/g, replacement: 'text-brand-strong' },
      {
        id: 'bg-brand-filled',
        pattern: /(?<=^|[\s"'`:])bg-brand(?![\w/-])/g,
        replacement: 'bg-brand-strong',
        skipIf: isDecorativeBrandLine,
      },
    ],
    forbiddenAfter: [/\btext-brand(?![\w-])/, /\bhover:text-brand(?![\w-])/, /\bbrand-hover-legacy\b/, /\btext-brand\//],
  },
};

function getTargetFiles() {
  const dirs = ['src/components', 'src/screens', 'src/App.tsx'];
  const out = [];
  const walk = p => {
    const abs = path.resolve(process.cwd(), p);
    const st = fs.statSync(abs);
    if (st.isFile()) {
      if (/\.(tsx|ts)$/.test(abs)) out.push(abs);
      return;
    }
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      walk(path.join(p, ent.name));
    }
  };
  for (const d of dirs) walk(d);
  return out;
}

function main() {
  const stageArg = process.argv.find(a => a.startsWith('--stage='));
  const applyMode = process.argv.includes('--apply');
  const commitArg = process.argv.find(a => a.startsWith('--commit='));
  const stageName = stageArg ? stageArg.slice('--stage='.length) : null;

  if (!stageName || !(stageName in STAGES)) {
    console.error(`Specify --stage=${Object.keys(STAGES).join('|')}`);
    process.exit(1);
  }
  const stage = STAGES[stageName];
  const counts = Object.fromEntries(stage.rules.map(r => [r.id, 0]));
  const files = getTargetFiles();

  const applyRulesToLine = line => {
    let updated = line;
    for (const rule of stage.rules) {
      if (rule.skipIf && rule.skipIf(line)) continue;
      const matches = updated.match(rule.pattern);
      if (matches) {
        counts[rule.id] += matches.length;
        updated = updated.replace(rule.pattern, rule.replacement);
      }
    }
    return updated;
  };

  if (applyMode) {
    let changedFiles = 0;
    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8');
      const lines = src.split(/\r?\n/);
      const updated = lines.map(applyRulesToLine).join(src.includes('\r\n') ? '\r\n' : '\n');
      if (updated !== src) {
        fs.writeFileSync(file, updated, 'utf8');
        changedFiles++;
      }
    }
    console.log(`Applied stage ${stageName} across ${changedFiles} files:`);
    for (const [id, c] of Object.entries(counts)) console.log(`  Rule ${id}: ${c} replacements`);
    return;
  }

  // Verify diff (working tree or commit)
  const range = commitArg ? `${commitArg.slice('--commit='.length)}~1 ${commitArg.slice('--commit='.length)}` : 'HEAD';
  const diff = execSync(`git diff -U0 ${range} -- src/components/ src/screens/ src/App.tsx`, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  const hunks = [];
  let curFile = '';
  let removed = [];
  let added = [];
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+++ b/')) {
      if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });
      removed = [];
      added = [];
      curFile = line.slice(6);
    } else if (line.startsWith('@@')) {
      if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });
      removed = [];
      added = [];
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      removed.push(line.slice(1));
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      added.push(line.slice(1));
    }
  }
  if (removed.length || added.length) hunks.push({ file: curFile, removed: [...removed], added: [...added] });

  const unmapped = [];
  for (const h of hunks) {
    if (h.removed.length !== h.added.length) {
      unmapped.push({ file: h.file, reason: `line count mismatch (-${h.removed.length}/+${h.added.length})` });
      continue;
    }
    for (let i = 0; i < h.removed.length; i++) {
      const simulated = applyRulesToLine(h.removed[i]);
      if (simulated !== h.added[i]) {
        unmapped.push({ file: h.file, removed: h.removed[i], added: h.added[i], simulated });
      }
    }
  }

  // Check forbidden patterns in target files
  const leftovers = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    for (const re of stage.forbiddenAfter) {
      const m = src.match(re);
      if (m) leftovers.push({ file: path.relative(process.cwd(), file), match: m[0] });
    }
  }

  console.log(`Verification for stage ${stageName} (${stage.description}):`);
  for (const [id, c] of Object.entries(counts)) console.log(`  Rule ${id}: ${c} verified replacements`);
  console.log(`  Unmapped replacements: ${unmapped.length}`);
  console.log(`  Forbidden leftovers:   ${leftovers.length}`);
  if (unmapped.length || leftovers.length) {
    console.error('UNMAPPED:', JSON.stringify(unmapped, null, 2));
    console.error('LEFTOVERS:', JSON.stringify(leftovers, null, 2));
    process.exit(1);
  }
}

main();
