import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_CSS_PATH = path.resolve(__dirname, '../../index.css');

function readIndexCss(cssContent?: string): string {
  return cssContent ?? fs.readFileSync(DEFAULT_CSS_PATH, 'utf8');
}

/**
 * Extracts the `@theme { ... }` block from `src/index.css` and returns a raw map of
 * CSS custom property names (e.g. `--color-brand`) to their declared values.
 */
export function parseThemeTokens(cssContent?: string): Record<string, string> {
  const css = readIndexCss(cssContent);
  const tokens: Record<string, string> = {};
  let searchFrom = 0;
  let foundAny = false;

  while (true) {
    const themeStart = css.indexOf('@theme', searchFrom);
    if (themeStart === -1) break;
    foundAny = true;

    const openBrace = css.indexOf('{', themeStart);
    if (openBrace === -1) {
      throw new Error('Malformed @theme block in src/index.css');
    }

    let depth = 0;
    let closeBrace = -1;
    for (let i = openBrace; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') {
        depth--;
        if (depth === 0) {
          closeBrace = i;
          break;
        }
      }
    }

    if (closeBrace === -1) {
      throw new Error('Unterminated @theme block in src/index.css');
    }

    const body = css
      .slice(openBrace + 1, closeBrace)
      .replace(/\/\*[\s\S]*?\*\//g, '');

    for (const decl of body.split(';')) {
      const trimmed = decl.trim();
      if (!trimmed) continue;
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx === -1) continue;
      const name = trimmed.slice(0, colonIdx).trim();
      const value = trimmed.slice(colonIdx + 1).trim();
      if (name.startsWith('--')) {
        tokens[name] = value;
      }
    }

    searchFrom = closeBrace + 1;
  }

  if (!foundAny) {
    throw new Error('Could not find @theme block in src/index.css');
  }

  return tokens;
}

/**
 * Resolves a `@theme` custom property (following `var(--other-token)` chains)
 * into its final literal value, normalizing hex literals to uppercase `#RRGGBB`.
 */
export function resolveThemeToken(tokenName: string, cssContent?: string): string {
  const tokens = parseThemeTokens(cssContent);
  const visited = new Set<string>();
  let current = tokenName;

  for (let step = 0; step < 12; step++) {
    if (!(current in tokens)) {
      throw new Error(`Theme token "${current}" is not defined in src/index.css @theme`);
    }
    if (visited.has(current)) {
      throw new Error(`Circular var() reference detected for "${current}"`);
    }
    visited.add(current);

    const rawValue = tokens[current];
    const varMatch = rawValue.match(/^var\(\s*(--[a-zA-Z0-9-]+)\s*\)$/);
    if (!varMatch) {
      return /^#[0-9a-fA-F]{6}$/.test(rawValue) ? rawValue.toUpperCase() : rawValue;
    }
    current = varMatch[1];
  }

  throw new Error(`Token resolution exceeded max depth for "${tokenName}"`);
}
