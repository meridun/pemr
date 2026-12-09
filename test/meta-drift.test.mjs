import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cavemanHookMatchesL1,
  CLARIFICATION_MARKER,
  CLARIFICATION_MARKER_FILES,
  CLARIFICATION_MENTION_ANCHOR,
  exceedsLineCap,
  extraInstanceKeys,
  extraKeyTables,
  extractKeyRegion,
  extractProfileKeyRows,
  extractProfileOptionalKeys,
  extractProfileRequiredKeys,
  extractCavemanHookRule,
  extractCavemanSection,
  extractRefs,
  fileLineCount,
  filesMissingMarker,
  findIndexEolViolations,
  findInstancePaths,
  findKeyTables,
  instanceNeutralityErrors,
  isTextContent,
  L1_LINE_CAP,
  missingOptionalKeys,
  NON_KEY_PLACEHOLDERS,
  nonBlankTemplateValues,
  PROFILE_EXAMPLE_DOCS,
  PROFILE_OPTIONAL_KEY_DOCS,
  readSdlcTextFiles,
  referenceSources,
  SKILL_LINE_CAP,
  splitTableRow,
  unboundRequiredKeys,
  undefinedKeyRefs,
} from '../scripts/check-meta-drift.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const RULE = 'Terse by default. No recap unless asked.';
const l1 = `# L1\n\n## Tone\n\nx\n\n## Caveman mode\n\nTerse by default. No recap\nunless asked.\nWired as a hook.\n\n## graphify\n\ny\n`;
const settings = (rule) => ({
  hooks: {
    UserPromptSubmit: [
      {
        hooks: [
          {
            type: 'command',
            command: `echo '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"Caveman mode: ${rule}"}}'`,
          },
        ],
      },
    ],
  },
});

test('extractCavemanSection returns only the caveman section', () => {
  const section = extractCavemanSection(l1);
  assert.match(section, /Terse by default/);
  assert.doesNotMatch(section, /graphify/);
  assert.equal(extractCavemanSection('# nothing here'), null);
});

test('extractCavemanHookRule pulls the rule text after the prefix', () => {
  assert.equal(extractCavemanHookRule(settings(RULE)), RULE);
  assert.equal(extractCavemanHookRule({ hooks: {} }), null);
});

test('cavemanHookMatchesL1 is whitespace-insensitive and detects drift', () => {
  assert.equal(cavemanHookMatchesL1(l1, settings(RULE)), true);
  assert.equal(cavemanHookMatchesL1(l1, settings('Terse by default. No recap ever.')), false);
});

test('findIndexEolViolations reports i/crlf and i/mixed paths only', () => {
  const records = [
    'i/lf    w/crlf  attr/text=auto eol=lf\tREADME.md',
    'i/crlf  w/crlf  attr/                \tdocs/win file.md',
    'i/mixed w/mixed attr/                \tscripts/mixed.mjs',
    'i/none  w/none  attr/                \tempty.txt',
    'i/-text w/-text attr/                \timage.png',
    '',
  ];
  assert.deepEqual(findIndexEolViolations(records.join('\0')), [
    'docs/win file.md',
    'scripts/mixed.mjs',
  ]);
  assert.deepEqual(findIndexEolViolations(''), []);
});

const lines = (n) => `${Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n')}\n`;

test('fileLineCount ignores one trailing newline and treats CRLF like LF', () => {
  assert.equal(fileLineCount('a\nb\nc\n'), 3);
  assert.equal(fileLineCount('a\nb\nc'), 3);
  assert.equal(fileLineCount('a\r\nb\r\nc\r\n'), 3);
  assert.equal(fileLineCount(''), 1);
});

test('exceedsLineCap passes at the limit and fails one line over', () => {
  assert.equal(exceedsLineCap(lines(L1_LINE_CAP), L1_LINE_CAP), false);
  assert.equal(exceedsLineCap(lines(L1_LINE_CAP + 1), L1_LINE_CAP), true);
});

test('line caps match the limits the doc tiers state', () => {
  assert.equal(L1_LINE_CAP, 100);
  assert.equal(SKILL_LINE_CAP, 400);
});

test('the live L1 file is within the L1 cap', () => {
  const raw = readFileSync(new URL('../.github/copilot-instructions.md', import.meta.url), 'utf8');
  assert.equal(exceedsLineCap(raw, L1_LINE_CAP), false, `L1 is ${fileLineCount(raw)} lines`);
});

test('filesMissingMarker returns only entries lacking the marker', () => {
  const entries = [
    { path: 'a.md', text: 'x [NEEDS CLARIFICATION: q? Recommended: r] y' },
    { path: 'b.md', text: 'no marker here' },
    { path: 'c.md', text: 'see [NEEDS CLARIFICATION:' },
  ];
  assert.deepEqual(filesMissingMarker(entries, CLARIFICATION_MARKER), ['b.md']);
  assert.deepEqual(filesMissingMarker([], CLARIFICATION_MARKER), []);
});

test('filesMissingMarker matches the literal prefix, not a near miss', () => {
  const entries = [
    { path: 'no-colon.md', text: 'a [NEEDS CLARIFICATION] b' },
    { path: 'lower.md', text: 'a [needs clarification: q] b' },
  ];
  assert.deepEqual(filesMissingMarker(entries, CLARIFICATION_MARKER), ['no-colon.md', 'lower.md']);
});

test('CLARIFICATION_MARKER_FILES lists the README and the intake and design lanes', () => {
  assert.equal(CLARIFICATION_MARKER, '[NEEDS CLARIFICATION:');
  assert.deepEqual(CLARIFICATION_MARKER_FILES, [
    'sdlc/README.md',
    'sdlc/lanes/intake.md',
    'sdlc/lanes/design.md',
  ]);
});

test('the live core files carry the clarification marker', () => {
  const entries = CLARIFICATION_MARKER_FILES.map((p) => ({
    path: p,
    text: readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'),
  }));
  assert.equal(entries.length, 3);
  assert.deepEqual(filesMissingMarker(entries, CLARIFICATION_MARKER), []);
});

test('CLARIFICATION_MENTION_ANCHOR is the mention-rule phrase', () => {
  assert.equal(CLARIFICATION_MENTION_ANCHOR, 'mention, not a marker');
});

test('the live core files state the mention rule', () => {
  const entries = CLARIFICATION_MARKER_FILES.map((p) => ({
    path: p,
    text: readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'),
  }));
  assert.equal(entries.length, 3);
  assert.deepEqual(filesMissingMarker(entries, CLARIFICATION_MENTION_ANCHOR), []);
});

const PROFILE_FIXTURE = [
  '# Profile',
  '',
  'Required:',
  '',
  '| Key | Value |',
  '|---|---|',
  '| `BINDING` | `gh-issue` |',
  '',
  'Optional — an unbound key means the step is skipped:',
  '',
  '| Key | Value | Meaning |',
  '|---|---|---|',
  '| `DOCS_ROOT` | `docs/` | docs root |',
  '| `MIGRATE_DOWN_CMD` / `MIGRATE_UP_CMD` | | roll back / forward |',
  '| `SCHEMA_DUMP` | | dump |',
  '',
  '## Variation points',
  '',
  '| `NOT_A_KEY` | x |',
].join('\n');

test('extractProfileOptionalKeys reads the Optional table, both names of a two-name cell', () => {
  assert.deepEqual(extractProfileOptionalKeys(PROFILE_FIXTURE), [
    'DOCS_ROOT',
    'MIGRATE_DOWN_CMD',
    'MIGRATE_UP_CMD',
    'SCHEMA_DUMP',
  ]);
});

test('missingOptionalKeys reports a dropped key and matches whole words only', () => {
  const keys = ['DOCS_ROOT', 'LINT_RATCHET_CMD'];
  assert.deepEqual(missingOptionalKeys(keys, '| `DOCS_ROOT` | x |\n| `LINT_RATCHET_CMDX` | y |'), [
    'LINT_RATCHET_CMD',
  ]);
  assert.deepEqual(missingOptionalKeys(keys, '| `DOCS_ROOT` | `LINT_RATCHET_CMD` |'), []);
});

test('missingOptionalKeys honours the skeleton down/up/dump alias', () => {
  const keys = ['MIGRATIONS_DIR', 'MIGRATE_DOWN_CMD', 'MIGRATE_UP_CMD', 'SCHEMA_DUMP'];
  assert.deepEqual(missingOptionalKeys(keys, '| optional: MIGRATIONS_DIR (+ down/up/dump) · X |'), []);
  assert.deepEqual(missingOptionalKeys(keys, '| optional: MIGRATIONS_DIR · X |'), [
    'MIGRATE_DOWN_CMD',
    'MIGRATE_UP_CMD',
    'SCHEMA_DUMP',
  ]);
});

test('missingOptionalKeys reports every key when the region is absent', () => {
  assert.deepEqual(missingOptionalKeys(['A_KEY', 'B_KEY'], null), ['A_KEY', 'B_KEY']);
});

test('extractKeyRegion stops at the end line after the table, and is null without a start', () => {
  const region = { start: /^Optional/, end: /^\s*$/ };
  const text = 'x\nOptional keys:\n\n| `A_KEY` |\n| `B_KEY` |\n\n| `C_KEY` |\n';
  assert.equal(extractKeyRegion(text, region), 'Optional keys:\n\n| `A_KEY` |\n| `B_KEY` |');
  assert.equal(extractKeyRegion('nothing here', region), null);
});

test('the live docs list every optional key in sdlc/PROFILE.md (rule 8)', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const keys = extractProfileOptionalKeys(read('sdlc/PROFILE.md'));
  assert.ok(keys.includes('LINT_RATCHET_CMD') && keys.includes('TOKEN_TOOL'), keys.join(','));
  assert.equal(PROFILE_OPTIONAL_KEY_DOCS.length, 3);
  for (const doc of PROFILE_OPTIONAL_KEY_DOCS) {
    const missing = missingOptionalKeys(keys, extractKeyRegion(read(doc.path), doc));
    assert.deepEqual(missing, [], `${doc.path} misses ${missing.join(', ')}`);
  }
});

const TEMPLATE_FIXTURE = [
  '# SDLC profile: <PROJECT>',
  '',
  'Required:',
  '',
  '| Key | Value | Meaning |',
  '|---|---|---|',
  '| `BINDING` | | which binding |',
  '| `PROJECT` | <project name> | name |',
  '',
  'Optional — an unbound key is skipped:',
  '',
  '| Key | Value | Meaning |',
  '|---|---|---|',
  '| `MIGRATE_DOWN_CMD` / `MIGRATE_UP_CMD` | | roll back / forward |',
  '| `DOCS_ROOT` |  | docs root |',
  '',
  '## Variation points',
].join('\n');

test('extractProfileKeyRows returns key rows with trimmed values, skipping header and separator', () => {
  assert.deepEqual(extractProfileKeyRows(TEMPLATE_FIXTURE, 'Required'), [
    { keys: ['BINDING'], value: '' },
    { keys: ['PROJECT'], value: '<project name>' },
  ]);
  assert.deepEqual(extractProfileKeyRows(TEMPLATE_FIXTURE, 'Optional'), [
    { keys: ['MIGRATE_DOWN_CMD', 'MIGRATE_UP_CMD'], value: '' },
    { keys: ['DOCS_ROOT'], value: '' },
  ]);
  assert.deepEqual(extractProfileKeyRows('no tables', 'Required'), []);
});

test('extractProfileRequiredKeys and extractProfileOptionalKeys read their own table only', () => {
  assert.deepEqual(extractProfileRequiredKeys(TEMPLATE_FIXTURE), ['BINDING', 'PROJECT']);
  assert.deepEqual(extractProfileOptionalKeys(TEMPLATE_FIXTURE), ['MIGRATE_DOWN_CMD', 'MIGRATE_UP_CMD', 'DOCS_ROOT']);
});

test('nonBlankTemplateValues accepts empty and wholly-<…> values, flags anything else', () => {
  assert.deepEqual(nonBlankTemplateValues(TEMPLATE_FIXTURE), []);
  const filled = TEMPLATE_FIXTURE.replace('| `BINDING` | |', '| `BINDING` | `gh-issue` |')
    .replace('| `DOCS_ROOT` |  |', '| `DOCS_ROOT` | <root> or docs/ |');
  assert.deepEqual(nonBlankTemplateValues(filled), ['BINDING', 'DOCS_ROOT']);
  const twoPlaceholders = TEMPLATE_FIXTURE.replace('<project name>', '<a> <b>');
  assert.deepEqual(nonBlankTemplateValues(twoPlaceholders), ['PROJECT']);
});

test('extraInstanceKeys names instance keys the template does not define', () => {
  const instance = TEMPLATE_FIXTURE.replace('| `DOCS_ROOT` |  |', '| `DOCS_ROOT` | `docs/` |\n| `EXTRA_KEY` | x |')
    .replace('| `PROJECT` |', '| `PROJECT` · `OTHER_KEY` |');
  assert.deepEqual(extraInstanceKeys(TEMPLATE_FIXTURE, instance), ['OTHER_KEY', 'EXTRA_KEY']);
  assert.deepEqual(extraInstanceKeys(TEMPLATE_FIXTURE, TEMPLATE_FIXTURE), []);
});

test('findInstancePaths flags drive, home-directory and .github/ paths with their line', () => {
  const text = [
    'Repository: `C:/Claude/acme`',
    'or C:\\work\\acme on another box',
    'clone to /home/dev/acme or /Users/dev/acme',
    'see `.github/agents/verifier.agent.md`',
  ].join('\n');
  assert.deepEqual(findInstancePaths(text), [
    { line: 1, match: 'C:/' },
    { line: 2, match: 'C:\\' },
    { line: 3, match: '/home/' },
    { line: 3, match: '/Users/' },
    { line: 4, match: '.github/' },
  ]);
});

test('findInstancePaths ignores URLs, prose colons, placeholders and relative paths', () => {
  const text = [
    'See https://github.com/acme/repo/blob/main/docs and file:///tmp/x.',
    'Ratio 3:1, a note: /path stays, Stage: `stage:verify`, key:value, a:b/c.',
    'Repository: `<REPO_PATH>`; run node <REPO_PATH>/sdlc/bindings/gh-issue/sdlc.mjs',
    'docs/home/x, a/Users/x, the github/ dir and agents/sdlc-worker.agent.md',
    'drive 1:/ is no drive, a/b/c and and/or are prose, mnt/c/x and x/mnt/c/ are relative',
  ].join('\n');
  assert.deepEqual(findInstancePaths(text), []);
});

test('findInstancePaths flags Git Bash, WSL, home-relative, bare-drive and .github\\ paths', () => {
  const cases = [
    ['/c/Users/x', '/c/Users/'],
    ['cd /c/Users/dev/acme', '/c/Users/'],
    ['`/d/Program Files/acme`', '/d/Program Files'],
    ['(/c/Users/x)', '/c/Users/'],
    ['wsl: /mnt/c/work/acme', '/mnt/c/'],
    ['clone into ~/acme', '~/'],
    ['the drive C:/', 'C:/'],
    ['the drive C:\\ then text', 'C:\\'],
    ['"C:/"', 'C:/'],
    ['(C:\\)', 'C:\\'],
    ['<C:/>', 'C:/'],
    ['see .github\\agents\\verifier.agent.md', '.github\\'],
    ['/c/work/acme', '/c/work/'],
  ];
  for (const [line, match] of cases) {
    assert.deepEqual(findInstancePaths(line), [{ line: 1, match }], line);
  }
  const nonMatches = [
    'https://x', 'file:///x', 'note: /x', 'a:b', '1:/', 'a/b/c', 'x~/y',
    'use /a/ as regex', 'GET /a/b', 'split(/a/)', "'/x/'", 'the /x/ flag', 'endpoint /v/1',
    'x/c/Users/y',
  ];
  for (const line of nonMatches) {
    assert.deepEqual(findInstancePaths(line), [], line);
  }
});

test('splitTableRow splits on unescaped pipes outside code spans', () => {
  assert.deepEqual(splitTableRow('| `A` | v |'), ['', ' `A` ', ' v ', '']);
  assert.deepEqual(splitTableRow('| `A` \\| `B` | v |'), ['', ' `A` \\| `B` ', ' v ', '']);
  assert.deepEqual(splitTableRow('| `A` | `x | y` | m |'), ['', ' `A` ', ' `x | y` ', ' m ', '']);
  assert.deepEqual(splitTableRow('| `A` | ``a ` | b`` | m |'), ['', ' `A` ', ' ``a ` | b`` ', ' m ', '']);
  assert.deepEqual(splitTableRow('| a`b | c |'), ['', ' a`b ', ' c ', '']);
});

test('extractProfileKeyRows keeps an escaped pipe in the Key cell from shifting the Value', () => {
  const text = 'Required:\n\n| Key | Value | Meaning |\n|---|---|---|\n| `A_KEY` \\| `B_KEY` | `filled` | m |\n';
  assert.deepEqual(extractProfileKeyRows(text, 'Required'), [{ keys: ['A_KEY', 'B_KEY'], value: '`filled`' }]);
  assert.deepEqual(nonBlankTemplateValues(text), ['A_KEY', 'B_KEY']);
});

test('unboundRequiredKeys names template Required keys missing, empty or placeholder-only in the instance', () => {
  const instance = TEMPLATE_FIXTURE.replace('| `BINDING` | |', '| `BINDING` | `gh-issue` |').replace(
    '| `PROJECT` | <project name> |',
    '| `PROJECT` | acme |',
  );
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, instance), []);
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, TEMPLATE_FIXTURE), ['BINDING', 'PROJECT']);
  const dropped = instance.replace('| `PROJECT` | acme | name |\n', '');
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, dropped), ['PROJECT']);
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, ''), ['BINDING', 'PROJECT']);
});

test('instanceNeutralityErrors: with .sdlc/PROFILE.md, sdlc/PROFILE.md is a template (scanned, blank)', () => {
  const filledProfile = TEMPLATE_FIXTURE.replace('| `BINDING` | |', '| `BINDING` | `C:/work/acme` |');
  const files = [
    { path: 'sdlc/PROFILE.md', text: filledProfile },
    { path: 'sdlc/lanes/x.md', text: 'ok' },
  ];
  const errors = instanceNeutralityErrors(files, true);
  assert.equal(errors.length, 2, errors.join('\n'));
  assert.match(errors[0], /^sdlc\/PROFILE\.md:\d+: names "C:\/"/);
  assert.match(errors[1], /^sdlc\/PROFILE\.md: the Value cell of BINDING is filled/);
  assert.deepEqual(instanceNeutralityErrors([{ path: 'sdlc/PROFILE.md', text: TEMPLATE_FIXTURE }], true), []);
});

test('instanceNeutralityErrors: without .sdlc/PROFILE.md, a filled sdlc/PROFILE.md is exempt; other files are not', () => {
  const filledProfile = TEMPLATE_FIXTURE.replace('| `BINDING` | |', '| `BINDING` | `C:/work/acme` |');
  const files = [
    { path: 'sdlc/PROFILE.md', text: filledProfile },
    { path: 'sdlc/lanes/x.md', text: 'see `.github/agents/x.agent.md`' },
  ];
  const errors = instanceNeutralityErrors(files, false);
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.match(errors[0], /^sdlc\/lanes\/x\.md:1: names "\.github\/"/);
});

test('rule 2 scans the instance profile, and its pemr-* names resolve', async () => {
  const sources = (await referenceSources()).map((f) => f.split('\\').join('/'));
  assert.ok(sources.some((f) => f.endsWith('/.sdlc/PROFILE.md')), sources.join(','));
  const instance = readFileSync(new URL('../.sdlc/PROFILE.md', import.meta.url), 'utf8');
  const refs = [...extractRefs(instance)];
  assert.ok(refs.includes('pemr-doc-tiers'), refs.join(','));
  for (const ref of refs) {
    const asSkill = existsSync(new URL(`../.github/skills/${ref}/SKILL.md`, import.meta.url));
    const asAgent = existsSync(new URL(`../.github/agents/${ref}.agent.md`, import.meta.url));
    assert.ok(asSkill || asAgent, ref);
  }
});

test('the live sdlc/ tree is instance-neutral and the template blank (rule 9)', async () => {
  const files = await readSdlcTextFiles(path.join(REPO_ROOT, 'sdlc'), REPO_ROOT);
  assert.ok(files.length > 10, files.map((f) => f.path).join(','));
  for (const f of files) {
    assert.deepEqual(findInstancePaths(f.text), [], f.path);
  }
  const template = readFileSync(new URL('../sdlc/PROFILE.md', import.meta.url), 'utf8');
  assert.ok(extractProfileRequiredKeys(template).includes('REPO_PATH'));
  assert.deepEqual(nonBlankTemplateValues(template), []);
  assert.deepEqual(instanceNeutralityErrors([{ path: 'sdlc/PROFILE.md', text: template }], true), []);
});

test('the live .sdlc/PROFILE.md names no key the template lacks and binds every Required key (rule 8)', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const instance = read('.sdlc/PROFILE.md');
  assert.ok(extractProfileOptionalKeys(instance).includes('VERIFY_STANCE'));
  assert.deepEqual(extraInstanceKeys(read('sdlc/PROFILE.md'), instance), []);
  assert.deepEqual(unboundRequiredKeys(read('sdlc/PROFILE.md'), instance), []);
});

// Issue #108: guard-coverage gaps.

test('findInstancePaths flags any Git Bash drive path, machine POSIX roots and UNC paths (#108)', () => {
  const cases = [
    ['/c/work/acme', '/c/work/'],
    ['cd /opt/acme', '/opt/'],
    ['\\\\srv\\share\\x', '\\\\srv\\share'],
    ['//host/share', '//host/share'],
    ['data in /var/lib/acme', '/var/'],
  ];
  for (const [line, match] of cases) {
    assert.deepEqual(findInstancePaths(line), [{ line: 1, match }], line);
  }
  const nonMatches = [
    '#!/usr/bin/env node', '/tmp/x', '/dev/null', '// a/b comment', 'https://h/x', 'file:///x',
    'etc. and so on', 'a/opt/b',
  ];
  for (const line of nonMatches) {
    assert.deepEqual(findInstancePaths(line), [], line);
  }
});

test('isTextContent is false only when the first 8000 bytes hold a NUL', () => {
  assert.equal(isTextContent(Buffer.from('plain text\n')), true);
  assert.equal(isTextContent(Buffer.from([0x61, 0x00, 0x62])), false);
  assert.equal(isTextContent(Buffer.concat([Buffer.alloc(8000, 0x61), Buffer.from([0])])), true);
});

test('readSdlcTextFiles reads every text file under sdlc/, and rule 9 flags their paths (AC 1)', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'meta-drift-'));
  try {
    mkdirSync(path.join(tmp, 'sdlc', 'lanes'), { recursive: true });
    mkdirSync(path.join(tmp, 'sdlc', 'tools'), { recursive: true });
    writeFileSync(path.join(tmp, 'sdlc', 'lanes', 'x.md'), 'clone to /c/work/acme\nthen cd /opt/acme\n');
    writeFileSync(path.join(tmp, 'sdlc', 'tools', 'x.ps1'), 'Set-Location C:\\work\\x\n');
    writeFileSync(path.join(tmp, 'sdlc', 'x.bin'), Buffer.from([0x43, 0x3a, 0x2f, 0x00, 0x01]));
    const files = await readSdlcTextFiles(path.join(tmp, 'sdlc'), tmp);
    assert.deepEqual(files.map((f) => f.path).sort(), ['sdlc/lanes/x.md', 'sdlc/tools/x.ps1']);
    const errors = instanceNeutralityErrors(files, true);
    assert.equal(errors.length, 3, errors.join('\n'));
    assert.ok(errors.some((e) => e.startsWith('sdlc/lanes/x.md:1: names "/c/work/"')), errors.join('\n'));
    assert.ok(errors.some((e) => e.startsWith('sdlc/lanes/x.md:2: names "/opt/"')), errors.join('\n'));
    assert.ok(errors.some((e) => e.startsWith('sdlc/tools/x.ps1:1: names "C:\\"')), errors.join('\n'));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('undefinedKeyRefs flags a <KEY> the template does not define (AC 2)', () => {
  assert.deepEqual(NON_KEY_PLACEHOLDERS, ['KEY', 'N', 'LANE', 'OUTCOME', 'ASSOCIATION']);
  const files = [
    { path: 'sdlc/lanes/x.md', text: 'run <BINDING> then\nuse <NOT_A_KEY> and <DOCS_ROOT>' },
    { path: 'sdlc/y.md', text: '<KEY> <N> <LANE> <OUTCOME> <ASSOCIATION> <issue#> <run-id> <MIGRATE_UP_CMD>' },
  ];
  assert.deepEqual(undefinedKeyRefs(files, TEMPLATE_FIXTURE), [
    { path: 'sdlc/lanes/x.md', line: 2, key: 'NOT_A_KEY' },
  ]);
});

test('the live sdlc/ tree names only template-defined <KEY>s (rule 10)', async () => {
  const files = await readSdlcTextFiles(path.join(REPO_ROOT, 'sdlc'), REPO_ROOT);
  const template = readFileSync(new URL('../sdlc/PROFILE.md', import.meta.url), 'utf8');
  assert.ok(files.length > 10);
  assert.deepEqual(undefinedKeyRefs(files, template), []);
});

const EXTRA_TABLE_INSTANCE = [
  TEMPLATE_FIXTURE.replace('| `BINDING` | |', '| `BINDING` | `gh-issue` |').replace(
    '| `PROJECT` | <project name> |',
    '| `PROJECT` | acme |',
  ),
  '',
  '## More keys',
  '',
  '| Key | Value |',
  '|---|---|',
  '| `SNEAKY_KEY` | x |',
].join('\n');

test('findKeyTables finds every table whose header starts with Key', () => {
  const tables = findKeyTables(EXTRA_TABLE_INSTANCE);
  assert.deepEqual(tables.map((t) => t.line), [5, 12, 21]);
  assert.deepEqual(tables[2].rows, [{ keys: ['SNEAKY_KEY'], value: 'x' }]);
  assert.deepEqual(findKeyTables(PROFILE_FIXTURE).map((t) => t.line), [5, 11]);
});

test('rule 8 flags an extra key table in the instance and reads its keys (AC 3)', () => {
  assert.deepEqual(extraKeyTables(EXTRA_TABLE_INSTANCE), [21]);
  assert.deepEqual(extraKeyTables(TEMPLATE_FIXTURE), []);
  assert.deepEqual(extraInstanceKeys(TEMPLATE_FIXTURE, EXTRA_TABLE_INSTANCE), ['SNEAKY_KEY']);
});

test('rule 8 treats a placeholder-only Required value as unbound (AC 3)', () => {
  const bound = EXTRA_TABLE_INSTANCE;
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, bound), []);
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, bound.replace('| `PROJECT` | acme |', '| `PROJECT` | <x> |')), ['PROJECT']);
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, bound.replace('| `PROJECT` | acme |', '| `PROJECT` | `<x>` |')), ['PROJECT']);
  assert.deepEqual(unboundRequiredKeys(TEMPLATE_FIXTURE, bound.replace('| `PROJECT` | acme |', '| `PROJECT` | `node <x>/y` |')), []);
});

test('the live example profiles name every template key (rule 8, AC 4)', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const template = read('sdlc/PROFILE.md');
  const keys = [...extractProfileRequiredKeys(template), ...extractProfileOptionalKeys(template)];
  assert.deepEqual(PROFILE_EXAMPLE_DOCS.map((d) => d.path), [
    // pemr: the Azure DevOps example profiles are not carried.
    'docs/Development_SdlcProfileExample.md',
  ]);
  for (const doc of PROFILE_EXAMPLE_DOCS) {
    const missing = missingOptionalKeys(keys, extractKeyRegion(read(doc.path), doc));
    assert.deepEqual(missing, [], `${doc.path} misses ${missing.join(', ')}`);
  }
  const doc = PROFILE_EXAMPLE_DOCS[0];
  const dropped = read(doc.path).replace(/GARDEN_FINDINGS/g, 'GARDEN_X');
  assert.deepEqual(missingOptionalKeys(keys, extractKeyRegion(dropped, doc)), ['GARDEN_FINDINGS']);
});
