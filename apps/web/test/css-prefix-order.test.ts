import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The CSS minifier treats a prefixed property and its standard form as one property and keeps only
 * the last declaration. Written standard-then-prefixed, the build kept `-webkit-backdrop-filter`
 * alone, which Chrome ignores: the bar lost its frosted glass. Prefixed first, standard last.
 */
const roots = [join(__dirname, '..'), join(__dirname, '../../../packages/design-system/src/css')];

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name === 'node_modules' || name === '.next' || name.startsWith('.')) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? cssFiles(path) : name.endsWith('.css') ? [path] : [];
  });
}

describe('CSS prefixes', () => {
  it('never puts a -webkit- property after its standard form', () => {
    const wrong: string[] = [];
    for (const file of roots.flatMap(cssFiles)) {
      const lines = readFileSync(file, 'utf8').split('\n').map((l) => l.trim());
      lines.forEach((line, i) => {
        const std = /^([a-z-]+)\s*:/.exec(line)?.[1];
        const next = /^-webkit-([a-z-]+)\s*:/.exec(lines[i + 1] ?? '')?.[1];
        if (std && std === next) wrong.push(`${file}:${i + 1} ${std}`);
      });
    }
    expect(wrong).toEqual([]);
  });
});
