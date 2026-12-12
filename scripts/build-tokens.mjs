// Regenerates packages/design-system/src/css/tokens.css from tokens.ts (Node ≥ 22.18 strips TS types natively).
import { writeFileSync } from 'node:fs';
import { tokensToCss } from '../packages/design-system/src/tokens.ts';

const target = new URL('../packages/design-system/src/css/tokens.css', import.meta.url);
writeFileSync(target, tokensToCss());
console.log('tokens.css written');
