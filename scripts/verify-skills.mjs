/**
 * Checks vendored Claude Code skills against a lock file. Read-only unless --write is passed.
 *
 *   node scripts/verify-skills.mjs            # the project's skills: .claude/skills/ and its skills.lock.json
 *   node scripts/verify-skills.mjs --write    # after an update: record the current file hashes
 *   node scripts/verify-skills.mjs --dir claude-skills/skills --lock claude-skills/skills.lock.json
 *   node scripts/verify-skills.mjs --dir ~/.claude/skills --lock claude-skills/skills.lock.json --allow-extra
 *
 * What it verifies, per skill listed in the lock:
 * - the folder holds exactly the files the lock lists (no symlinks), with the same SHA-256;
 * - SKILL.md frontmatter has a valid `name` equal to the folder name and a description;
 * - a third-party skill has its license file (LICENSE, LICENSE.txt or LICENSE.md) next to it;
 * and, for the whole folder: no skill is installed that the lock does not list (with --allow-extra
 * other folders are only reported, because a personal skills folder also holds the account's and
 * the user's own skills), none of the excluded skills is present and, when the lock lists
 * Impeccable, its launcher is executable and the project settings keep telemetry and the hook off.
 *
 * The skills are data: this script only reads and hashes them, it never runs their code.
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const usage = 'Usage: node scripts/verify-skills.mjs [--dir <skills folder>] [--lock <lock file>] [--allow-extra] [--write]';
const option = (name) => {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  const value = argv[i + 1];
  if (!value || value.startsWith('--')) {
    console.error(`${name} needs a value.\n${usage}`);
    process.exit(2);
  }
  return resolve(value === '~' || value.startsWith('~/') ? join(homedir(), value.slice(1)) : value);
};
for (let i = 0; i < argv.length; i++) {
  if (['--dir', '--lock'].includes(argv[i])) i++;
  else if (!['--allow-extra', '--write'].includes(argv[i])) {
    console.error(`Unknown argument: ${argv[i]}\n${usage}`);
    process.exit(2);
  }
}
const skillsDir = option('--dir') ?? join(root, '.claude', 'skills');
const lockPath = option('--lock') ?? join(skillsDir, 'skills.lock.json');
const write = argv.includes('--write');
const allowExtra = argv.includes('--allow-extra');
const shown = (p) => (p.startsWith(root) ? relative(root, p) || '.' : p);

const problems = [];
const notes = [];
const fail = (msg) => problems.push(msg);

if (!existsSync(skillsDir) || !statSync(skillsDir).isDirectory()) {
  console.error(`Skills folder not found: ${shown(skillsDir)}`);
  process.exit(1);
}
const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

/** Every file under dir, as forward-slash paths relative to dir. Symlinks are reported, not followed. */
function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d)) {
      const p = join(d, entry);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) fail(`${relative(skillsDir, p)}: symlinks are not allowed in vendored skills`);
      else if (st.isDirectory()) walk(p);
      else out.push(relative(dir, p).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Minimal reader for the top-level keys of a SKILL.md frontmatter block: `key: value`, quoted
 * values, and values continued on indented lines (YAML folded style). Enough to validate the
 * fields Claude Code reads; not a general YAML parser.
 */
function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return null;
  const fields = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const top = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (top) {
      key = top[1];
      fields[key] = top[2].replace(/^[|>][-+]?$/, '');
    } else if (key && /^\s+\S/.test(line) && !/^\s+[A-Za-z0-9_-]+:/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    } else if (/^\s+[A-Za-z0-9_-]+:/.test(line)) {
      key = null; // a nested mapping such as metadata: is not needed here
    }
  }
  for (const k of Object.keys(fields)) fields[k] = fields[k].trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
  return fields;
}

const installed = readdirSync(skillsDir).filter((e) => statSync(join(skillsDir, e)).isDirectory());
const rows = [];

for (const [name, entry] of Object.entries(lock.skills)) {
  const dir = join(skillsDir, name);
  if (!existsSync(dir)) {
    fail(`${name}: listed in the lock but not installed`);
    continue;
  }
  if (!lock.sources[entry.source]) fail(`${name}: unknown source "${entry.source}"`);
  const files = listFiles(dir);
  if (write) entry.files = Object.fromEntries(files.map((f) => [f, sha256(join(dir, f))]));
  const expected = entry.files ?? {};
  for (const f of files) {
    if (!(f in expected)) fail(`${name}/${f}: not in the lock`);
    else if (sha256(join(dir, f)) !== expected[f]) fail(`${name}/${f}: SHA-256 differs from the lock`);
  }
  for (const f of Object.keys(expected)) if (!files.includes(f)) fail(`${name}/${f}: missing`);
  for (const f of entry.added ?? []) if (!files.includes(f)) fail(`${name}/${f}: attribution file missing`);
  const custom = lock.sources[entry.source]?.custom === true; // written for this owner, no third-party licence to carry
  if (!custom && !files.some((f) => /^LICEN[CS]E(\.(txt|md))?$/i.test(f))) fail(`${name}: no LICENSE file`);

  const fm = existsSync(join(dir, 'SKILL.md')) ? frontmatter(readFileSync(join(dir, 'SKILL.md'), 'utf8')) : null;
  if (!fm) {
    fail(`${name}: SKILL.md or its frontmatter is missing`);
    continue;
  }
  if (fm.name !== name) fail(`${name}: frontmatter name is "${fm.name}", expected the folder name`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name ?? '') || fm.name.length > 64) fail(`${name}: invalid skill name`);
  if (!fm.description) fail(`${name}: empty description`);
  else if (fm.description.length > 1024) fail(`${name}: description longer than 1024 characters`);
  rows.push({
    skill: name,
    source: entry.source,
    files: files.length,
    invocation: fm['disable-model-invocation'] === 'true' ? 'user only (/name)' : 'automatic or /name',
  });
}

for (const dir of installed) {
  if (lock.skills[dir] || lock.excluded?.[dir]) continue; // excluded folders are handled below
  if (allowExtra) notes.push(dir);
  else fail(`${dir}: installed but not listed in the lock`);
}
for (const dir of Object.keys(lock.excluded ?? {})) {
  if (!installed.includes(dir)) continue;
  if (allowExtra) notes.push(`${dir} (left out of this lock on purpose; installed separately)`);
  else fail(`${dir}: excluded skill is installed`);
}

const launcher = join(skillsDir, 'impeccable', 'scripts', 'impeccable');
if (existsSync(launcher) && (statSync(launcher).mode & 0o111) === 0) fail('impeccable/scripts/impeccable: not executable');

const impeccableConfig = join(root, '.impeccable', 'config.json');
if (lock.skills.impeccable) {
  try {
    const cfg = JSON.parse(readFileSync(impeccableConfig, 'utf8'));
    if (cfg.telemetry !== false) fail('.impeccable/config.json: telemetry must be false');
    if (cfg.hook?.enabled !== false) fail('.impeccable/config.json: hook.enabled must be false');
  } catch (err) {
    fail(`.impeccable/config.json: ${err.message}`);
  }
}

if (write) writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
console.table(rows);
if (notes.length) console.log(`Other folders in ${shown(skillsDir)}, not managed by this lock and left alone: ${[...new Set(notes)].join(', ')}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`\n${rows.length} skills in ${shown(skillsDir)} match ${shown(lockPath)}${write ? ' (hashes recorded)' : ''}.`);
