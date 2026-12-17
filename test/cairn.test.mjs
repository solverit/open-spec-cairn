import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';

const installer = resolve('bin/openspec-cairn.mjs');
const openspec = resolve('node_modules/@fission-ai/openspec/bin/openspec.js');
const guide = 'openspec/cairn/README.md';
const config = 'openspec/config.yaml';

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'cairn-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = file => join(root, file);
  const run = (script, ...args) => {
    const result = spawnSync(process.execPath, [script, ...args], {
      cwd: root, encoding: 'utf8',
      env: { ...process.env, HOME: root, XDG_CONFIG_HOME: path('.config'), OPENSPEC_TELEMETRY: '0', CI: '1' },
    });
    if (result.status !== 0) throw Error(result.stderr || result.stdout || String(result.error));
    return result.stdout.trim();
  };
  return {
    path, run,
    init: (...args) => run(installer, 'init', ...args),
    cairn: (...args) => run(installer, ...args),
    os: (...args) => JSON.parse(run(openspec, ...args, '--json')),
    read: file => readFileSync(path(file), 'utf8'),
    write: (file, contents) => writeFileSync(path(file), contents),
    mkdir: file => mkdirSync(path(file), { recursive: true }),
  };
}

test('dry run, config.yml, custom actions, ordering and repeat installation', t => {
  const p = project(t);
  assert.throws(() => p.init(), /openspec init/);
  p.mkdir('openspec/changes');
  const file = 'openspec/config.yml';
  const original = `# preserve
schema: spec-driven
context: |
  Team conventions
lifecycle:
  actions:
    lint: { instructions: Run lint }
  triggers:
    - { on: change.apply.before, action: lint, mode: suggest }
`;
  p.write(file, original);
  p.init('--dry-run');
  assert.equal(p.read(file), original);
  assert.ok(!existsSync(p.path('docs')));
  assert.ok(!existsSync(p.path(guide)));
  p.init();
  const installed = p.read(file);
  assert.match(installed, /# preserve/);
  assert.equal(parse(installed).context, 'Team conventions\n');
  assert.ok(!existsSync(p.path(config)));
  p.init();
  assert.equal(p.read(file), installed);
  const { actions } = p.os('lifecycle', 'actions', '--at', 'change.apply.before');
  assert.deepEqual(actions.map(a => a.id), ['lint', 'cairn-recall', 'cairn-capture']);
  assert.equal(actions[0].mode, 'suggest');
});

test('a checkout can omit the empty changes directory', t => {
  const p = project(t);
  p.mkdir('openspec');
  p.write(config, 'schema: spec-driven\n');
  assert.deepEqual(p.os('list').changes, []);
  p.init();
  p.cairn('check');
  p.cairn('find');
  p.cairn('maintain');
  assert.throws(() => p.cairn('note', 'missing'), /No active change/);
  assert.ok(!existsSync(p.path('openspec/changes')));
});

test('partial installations run recall before capture and synthesis before maintenance', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.write(config, `lifecycle:
  triggers:
    - { on: change.apply.before, action: cairn-capture, mode: auto }
    - { on: change.archive.completed, action: cairn-maintain, mode: auto }
`);
  p.init();
  const ids = event => p.os('lifecycle', 'actions', '--at', event).actions.map(a => a.id);
  assert.deepEqual(ids('change.apply.before'), ['cairn-recall', 'cairn-capture']);
  assert.deepEqual(ids('change.archive.completed'), ['cairn-synthesize', 'cairn-maintain']);
  assert.match(p.init(), /already installed/);
});

test('rejects conflicts, store pointers and malformed YAML before writing', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  for (const original of [
    'lifecycle: { actions: { cairn-recall: { instructions: Other } } }',
    'lifecycle: { triggers: [{ on: change.create.before, action: cairn-recall, mode: suggest }] }',
    `lifecycle:
  triggers:
    - { on: change.archive.completed, action: cairn-maintain, mode: auto }
    - { on: change.archive.completed, action: cairn-synthesize, mode: auto }`,
    'store: outside', 'schema: [', 'lifecycle: wrong', 'lifecycle: {}\nlifecycle: {}',
  ]) {
    p.write(config, original);
    assert.throws(() => p.init());
    assert.equal(p.read(config), original);
    assert.ok(!existsSync(p.path(guide)));
  }
  p.write(config, '');
  p.mkdir('openspec/cairn');
  p.write(guide, 'local version');
  assert.throws(() => p.init(), /conflict.*update OpenSpec Cairn/);
  assert.equal(p.read(guide), 'local version');
  assert.equal(p.read(config), '');
});

test('no knowledge requires no file, incomplete records fail and traversal is rejected', t => {
  const p = project(t);
  p.mkdir('openspec/changes/one');
  p.init();
  p.cairn('review', 'one');
  p.cairn('check', 'one');
  const record = 'openspec/changes/one/memory.md';
  assert.ok(!existsSync(p.path(record)));
  assert.throws(() => p.cairn('note', '../one'));
  p.cairn('note', 'one');
  assert.throws(() => p.cairn('check', 'one'), /retrospective/);
  p.cairn('review', 'one');
  const before = p.read(record);
  p.cairn('review', 'one');
  assert.equal(p.read(record), before);
  assert.throws(() => p.cairn('check', 'one'), /title/);
  p.write(record, before.replaceAll('…', 'verified'));
  assert.throws(() => p.cairn('check'), /path/);
  p.write(record, p.read(record).replace('Evidence — verified', 'Evidence — `./missing.md`'));
  assert.throws(() => p.cairn('check'), /missing.md/);
  p.write('openspec/changes/one/missing.md', 'test');
  p.cairn('check');
  p.cairn('note', 'one');
  assert.match(p.read(record), /Conclusion — …/);
  assert.match(p.read(record), /Previous conclusion — verified/);
  assert.throws(() => p.cairn('check'));
});

test('suspected secrets and transcripts fail without echoing their contents', t => {
  const p = project(t);
  p.mkdir('openspec/changes/one');
  p.init();
  for (const data of ['user: private message', 'Bearer ' + 'x'.repeat(25), '-----BEGIN PRIVATE KEY-----']) {
    p.write('openspec/changes/one/memory.md', data);
    for (const command of ['check', 'find']) {
      assert.throws(() => p.cairn(command), error =>
        error.message.includes('secret') && !error.message.includes(data));
    }
  }
});

test('refuses symlinks in project paths', { skip: process.platform === 'win32' }, t => {
  const p = project(t);
  p.mkdir('openspec/changes/one');
  p.mkdir('outside');
  symlinkSync(p.path('outside'), p.path('openspec/changes/two'));
  p.init();
  assert.throws(() => p.cairn('note', 'two'), /Symbolic links/);
  assert.ok(!existsSync(p.path('outside/memory.md')));
  rmSync(p.path('docs'), { recursive: true });
  symlinkSync(p.path('outside'), p.path('docs'));
  assert.throws(() => p.init(), /Invalid path docs/);
  assert.throws(() => p.cairn('draft', 'wiki', 'topic', 'one'), /Symbolic links/);
  rmSync(p.path('docs'));
  p.mkdir('docs');
  symlinkSync(p.path('outside'), p.path('docs/wiki'));
  assert.throws(() => p.cairn('draft', 'wiki', 'topic', 'one'), /Symbolic links/);
});

test('existing project documentation remains searchable and independent of Cairn templates', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  for (const kind of ['wiki', 'adr']) {
    p.mkdir('docs/' + kind);
    p.write('docs/' + kind + '/existing.md', '# Existing project documentation\n');
  }
  p.init();
  assert.match(p.cairn('check'), /Pages checked — 0/);
  for (const kind of ['wiki', 'adr']) {
    const file = 'docs/' + kind + '/existing.md';
    assert.ok(p.cairn('find', 'existing').includes(file));
    assert.throws(() => p.cairn('draft', kind, 'existing', 'one'), /already exists/);
    assert.equal(p.read(file), '# Existing project documentation\n');
    const body = p.read('openspec/cairn/templates/' + kind + '.md').split('## Sources')[0];
    p.write(file, body.replaceAll('…', 'Example'));
    assert.throws(() => p.cairn('check'), /Link to an archived record/);
    p.write(file, '# Existing project documentation\n');
  }
});

test('real OpenSpec lifecycle, two archives, synthesis and handover without npm or chat state', t => {
  const p = project(t);
  p.run(openspec, 'init', '--scope', 'project', '--tools', 'codex,claude,opencode', '--no-animation');
  for (const skill of ['propose', 'apply-change', 'archive-change']) {
    assert.match(p.read(`.agents/skills/openspec-${skill}/SKILL.md`), /lifecycle\.before/);
  }
  p.init();
  const create = p.os('instructions', 'create');
  assert.equal(create.lifecycle.before[0].id, 'cairn-recall');
  const archives = [];
  for (const name of ['read-cache', 'write-cache']) {
    p.os('new', 'change', name);
    const dir = 'openspec/changes/' + name;
    p.write(dir + '/.openspec.yaml', p.read(dir + '/.openspec.yaml') + '\nskip_specs: true\n');
    p.write(dir + '/tasks.md', '- [ ] 1.1 Test cache\n');
    p.write(dir + '/design.md', 'One process is available.\n');
    const apply = p.os('instructions', 'apply', '--change', name);
    assert.equal(apply.lifecycle.before[0].id, 'cairn-recall');
    assert.equal(apply.lifecycle.completed[0].id, 'cairn-capture');
    p.cairn('note', name);
    const record = dir + '/memory.md';
    p.write(record, p.read(record).replace('…', 'Cache').replace('…', 'Process memory')
      .replace('…', 'One process').replace('…', 'Redis was rejected due to operating costs')
      .replace('…', 'When adding a second process').replace('…', '`./design.md`'));
    p.write(dir + '/tasks.md', '- [x] 1.1 Test cache\n');
    const { lifecycle } = p.os('instructions', 'archive', '--change', name);
    assert.equal(lifecycle.before[0].id, 'cairn-review');
    assert.deepEqual(lifecycle.completed.map(a => a.id), ['cairn-synthesize', 'cairn-maintain']);
    p.cairn('review', name);
    p.write(record, p.read(record).replace('…', 'design.md').replace('…', 'unchanged')
      .replace('…', 'not run').replace('…', 'unavailable').replace('…', 'Document the limitation'));
    p.cairn('check', name);
    const result = p.os('archive', name, '-y');
    archives.push(result.archive.archivedAs);
  }
  for (const kind of ['wiki', 'adr']) {
    p.cairn('draft', kind, 'cache', ...archives);
    assert.ok(!existsSync(p.path('openspec/cairn/' + kind)));
    const file = 'docs/' + kind + '/cache.md';
    const draft = p.read(file);
    const template = p.read('openspec/cairn/templates/' + kind + '.md');
    const [head, source] = template.trimEnd().split('## Sources\n\n');
    assert.equal(draft, head + '## Sources\n\n' + archives.map(a => source.replaceAll('<archive>', a)).join('\n') + '\n');
    assert.doesNotMatch(draft, /\p{Script=Cyrillic}/u);
    assert.match(draft, /^## Sources$/m);
    if (kind === 'adr') {
      assert.match(draft, /Status — …[\s\S]*Context — …[\s\S]*Consequences — …/);
    } else {
      assert.match(draft, /When to use this[\s\S]*Limitations and verification/);
    }
    for (const name of archives) assert.ok(draft.includes('../../openspec/changes/archive/' + name + '/memory.md'));
    assert.throws(() => p.cairn('check'), /template/);
    p.write(file, draft.replaceAll('…', 'Single-process cache'));
    assert.throws(() => p.cairn('check'), /Add a topic row/);
    const index = 'docs/' + kind + '/INDEX.md';
    p.write(index, p.read(index) + '| [Cache](cache.md) | Adding replicas | Redis, cache |\n');
    assert.throws(() => p.cairn('draft', kind, 'cache', ...archives), /already exists/);
  }
  const fresh = project(t);
  cpSync(p.path('openspec'), fresh.path('openspec'), { recursive: true });
  cpSync(p.path('docs'), fresh.path('docs'), { recursive: true });
  assert.match(fresh.cairn('check'), /Pages checked — 2/);
  assert.match(fresh.cairn('find', 'CACHE'), /Wiki.*\n\[ADR\]/);
  const found = fresh.cairn('find', 'redis');
  assert.match(found, /Archive.*Redis was rejected due to operating costs/);
  assert.match(fresh.read(found.split('] ')[1].split(':')[0]), /When adding a second process/);
  const wiki = 'docs/wiki/cache.md';
  const page = fresh.read(wiki);
  fresh.write(wiki, page.replace('../../openspec/', '../../'));
  assert.throws(() => fresh.cairn('check'), /relative link/);
  fresh.write(wiki, page.replace('/' + archives[0] + '/', '/missing/'));
  assert.throws(() => fresh.cairn('check'), /Missing archive record for missing/);
});

test('installer, CLI and record templates use English', t => {
  const p = project(t);
  const dir = 'openspec/changes/cache-catalog';
  p.mkdir(dir);
  assert.match(p.run(installer, '--help'), /Preview changes/);
  p.init();
  assert.equal(p.init(), 'Cairn is already installed.');
  assert.match(p.cairn('--help'), /Search records/);
  assert.equal(p.cairn('find'), 'No matches.');
  assert.throws(() => p.cairn('note', 'missing'), /No active change named missing/);
  assert.match(p.cairn('note', 'cache-catalog'), /Complete .*memory\.md/);
  p.cairn('review', 'cache-catalog');
  const record = p.read(dir + '/memory.md');
  assert.equal(record, '# Decisions — cache-catalog\n\n' + p.read('openspec/cairn/templates/decision.md')
    + '\n' + p.read('openspec/cairn/templates/retrospective.md'));
  assert.doesNotMatch(record, /\p{Script=Cyrillic}/u);
  assert.match(record, /^# Decisions — cache-catalog$/m);
  assert.match(record, /^## Decision — …$/m);
  assert.match(record, /^## Retrospective$/m);
  assert.deepEqual([...record.matchAll(/^- (.+) — …$/gm)].map(match => match[1]), [
    'Choice', 'Rationale', 'Alternatives', 'Revisit', 'Evidence',
    'OpenSpec', 'Code', 'Tests', 'Review', 'Conclusion',
  ]);
});

for (const file of ['docs/guide.md', 'docs/guide.ru.md']) {
  test(`the example in ${file} passes validation and search`, t => {
    const p = project(t);
    const dir = 'openspec/changes/cache-catalog';
    p.mkdir(dir);
    p.init();
    const guide = readFileSync(file, 'utf8');
    const blocks = [...guide.matchAll(/^```md\n([\s\S]*?)^```$/gm)].map(match => match[1]);
    assert.equal(blocks.length, 3);
    const table = blocks.pop();
    p.write('docs/wiki/INDEX.md', table);
    p.write('docs/wiki/catalog-cache.md', '# Cache');
    assert.match(p.cairn('find', '--index', 'Redis'), /docs\/wiki\/catalog-cache.md/);
    p.write(dir + '/design.md', 'Single process');
    p.write(dir + '/memory.md', blocks.join('\n'));
    p.cairn('check', 'cache-catalog');
    assert.match(p.cairn('find', 'redis'), /Redis/);
  });
}

test('installation includes both agent guides and references existing sections', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  for (const file of ['openspec/cairn/README.md', 'openspec/cairn/README.ru.md']) {
    assert.equal(p.read(file), readFileSync(file, 'utf8'));
  }
  assert.ok(!existsSync(p.path('openspec/cairn/cairn.mjs')));
  for (const kind of ['decision', 'retrospective', 'wiki', 'adr', 'index']) {
    const file = 'openspec/cairn/templates/' + kind + '.md';
    assert.equal(p.read(file), readFileSync(file, 'utf8'));
  }
  assert.deepEqual(parse(p.read(config)).lifecycle, parse(readFileSync('integration/lifecycle.yaml', 'utf8')).lifecycle);
  const skill = 'openspec/cairn/skills/cairn-maintain/SKILL.md';
  assert.equal(p.read(skill), readFileSync(skill, 'utf8'));
  assert.ok(p.read('AGENTS.md').includes('Maintain'));
  const sections = {
    'cairn-recall': 'Search',
    'cairn-capture': 'Decisions',
    'cairn-review': 'Review',
    'cairn-synthesize': 'Synthesis',
    'cairn-maintain': 'Maintain',
  };
  const headings = p.read(guide).split('\n');
  const actions = parse(p.read(config)).lifecycle.actions;
  for (const [action, section] of Object.entries(sections)) {
    assert.ok(actions[action].instructions.includes(guide), action);
    assert.ok(actions[action].instructions.includes(section), action);
    assert.ok(headings.includes('## ' + section), section);
  }
});

test('OpenSpec supplies the current language to all memory writing steps without reinstalling', t => {
  const p = project(t);
  p.run(openspec, 'init', '--scope', 'project', '--tools', 'none', '--language', 'Russian', '--no-animation');
  const original = parse(p.read(config)).context;
  assert.match(original, /^Language: Russian$/m);
  p.init();
  assert.equal(parse(p.read(config)).context, original);
  const name = 'cache-catalog';
  p.os('new', 'change', name);
  const dir = 'openspec/changes/' + name;
  p.write(dir + '/.openspec.yaml', p.read(dir + '/.openspec.yaml') + '\nskip_specs: true\n');
  p.write(dir + '/tasks.md', '- [ ] 1.1 Test cache\n');
  p.write(dir + '/design.md', 'One process');
  const instructions = op => p.os('instructions', op, '--change', name);
  const apply = instructions('apply');
  assert.equal(apply.context, original);
  const archive = instructions('archive');
  assert.equal(archive.context, original);
  const writing = [
    apply.lifecycle.before.find(action => action.id === 'cairn-capture'),
    ...apply.lifecycle.completed, ...archive.lifecycle.before, ...archive.lifecycle.completed,
  ];
  for (const action of writing) {
    assert.match(action.instructions, /artifact language in the current OpenSpec context/);
    assert.match(action.instructions, /default English/);
    assert.match(action.instructions, /template headings and field labels in English/);
  }

  // Supply an example of agent-authored prose. The helper validates structure only.
  const blocks = [...readFileSync('docs/guide.ru.md', 'utf8').matchAll(/^```md\n([\s\S]*?)^```$/gm)];
  const record = blocks.slice(0, 2).map(match => match[1]).join('\n');
  assert.match(record, /^- Rationale — \p{Script=Cyrillic}/mu);
  p.write(dir + '/memory.md', record);
  p.cairn('check', name);
  p.write(config, p.read(config).replaceAll('Russian', 'Spanish'));
  const next = instructions('archive');
  assert.match(next.context, /^Language: Spanish$/m);
  assert.deepEqual(next.lifecycle, archive.lifecycle);
  assert.equal(p.read(dir + '/memory.md'), record);
  assert.match(p.cairn('find', 'redis'), /Alternatives — .*Redis/);
});

test('CI uses a single CLI file with no installer, npm dependencies or project scripts', t => {
  const p = project(t);
  const dir = 'openspec/changes/cache-catalog';
  p.mkdir(dir);
  cpSync(installer, p.path('check.mjs'));
  assert.match(p.run('check.mjs', 'check'), /Records checked — 0/);
  p.write(dir + '/memory.md', '## Decision — …\n');
  assert.throws(() => p.run('check.mjs', 'check'), /final retrospective/);
  const example = readFileSync('docs/guide.md', 'utf8');
  const blocks = [...example.matchAll(/^```md\n([\s\S]*?)^```$/gm)];
  p.write(dir + '/memory.md', blocks.slice(0, 2).map(m => m[1]).join('\n'));
  p.write(dir + '/design.md', 'Evidence');
  assert.match(p.run('check.mjs', 'check'), /Records checked — 1/);
  assert.ok(!existsSync(p.path('openspec/cairn')));
});

test('indexes belong to the project and survive installation with custom sections', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.mkdir('docs/adr');
  const custom = '# Architecture\n\n| Date | Name |\n| --- | --- |\n| April | Example |\n';
  p.write('docs/adr/INDEX.md', custom);
  p.init();
  assert.equal(p.read('docs/adr/INDEX.md'), custom);
  const index = 'docs/wiki/INDEX.md';
  const empty = p.read(index);
  assert.equal(empty, p.read('openspec/cairn/templates/index.md').replace('<kind>', 'Wiki'));
  assert.ok(readFileSync(index, 'utf8').startsWith(empty));
  const row = '| [Кэш](cache.md) | Меняется число реплик | Redis, реплика |\n';
  p.write(index, empty + row);
  assert.equal(p.init(), 'Cairn is already installed.');
  assert.equal(p.read(index), empty + row);
  assert.throws(() => p.cairn('check'), /Missing page/);
  p.write('docs/wiki/cache.md', '# Project document');
  p.cairn('check');
  assert.match(p.cairn('find', '--index', 'РЕПЛИКА'), /Кэш/);
  assert.throws(() => p.cairn('draft', 'wiki', 'index', 'one'), /reserved/);
  for (const bad of [row + row, row.replace('cache.md', '../cache.md'),
    row.replace('cache.md', 'INDEX.md'), row.replace('Redis, реплика', '…')]) {
    p.write(index, empty + bad);
    assert.throws(() => p.cairn('check'), /INDEX.md/);
  }
  p.write(index, empty + row.replace('cache.md', 'new.md'));
  assert.equal(p.cairn('find', '--index', 'redis').split(' ')[0], 'docs/wiki/new.md');
});

test('indexed recall ranks and limits results across 100 pages without reading page bodies or archives', t => {
  const p = project(t);
  const archive = 'openspec/changes/archive/2026-03-01-cache';
  p.mkdir(archive);
  p.init();
  const before = p.os('instructions', 'create');
  const recall = before.lifecycle.before[0].instructions;
  assert.match(recall, /docs\/wiki\/INDEX.md.*docs\/adr\/INDEX.md/);
  // A full-text read of any record would trigger the transcript safeguard.
  const body = 'user: do not read this body\n' + 'x'.repeat(10000);
  p.write(archive + '/memory.md', body);
  for (const kind of ['wiki', 'adr']) {
    const dir = 'docs/' + kind;
    let index = p.read(dir + '/INDEX.md');
    for (let i = 0; i < 50; i++) {
      const term = i === 49 ? 'Redis' : 'unrelated';
      p.write(dir + '/topic-' + i + '.md', body);
      index += '| [Page ' + i + '](topic-' + i + '.md) | Scaling | replica, ' + term + ' |\n';
    }
    p.write(dir + '/INDEX.md', index);
  }
  assert.deepEqual(p.os('instructions', 'create'), before);
  const hits = p.cairn('find', '--index', 'redis', 'replica').split('\n');
  assert.equal(hits.length, 5);
  assert.match(hits[0], /^docs\/wiki\/topic-49.md /);
  assert.match(hits[1], /^docs\/adr\/topic-49.md /);
  assert.equal(p.cairn('find', '--index', 'REDIS').split('\n').length, 2);
  assert.equal(p.cairn('find', '--index', 'missing'), 'No indexed matches.');
  assert.throws(() => p.cairn('find', '--index'), /Supply search terms/);
  assert.throws(() => p.cairn('find', 'redis'), /transcript/);
  rmSync(p.path('docs/wiki/INDEX.md'));
  assert.match(p.cairn('find', '--index', 'redis'), /^docs\/adr\//);
});

const reminder = readFileSync('integration/agent-instructions.md', 'utf8');

test('init previews and creates both root instruction files from the packaged reminder', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  const preview = p.init('--dry-run');
  for (const file of ['AGENTS.md', 'CLAUDE.md']) {
    assert.ok(preview.includes('+ ' + file));
    assert.ok(!existsSync(p.path(file)));
  }
  assert.equal(p.init(), preview);
  for (const file of ['AGENTS.md', 'CLAUDE.md']) assert.equal(p.read(file), reminder);
  assert.equal(p.init(), 'Cairn is already installed.');
});

test('init appends and refreshes only the managed block, preserving BOM, CRLF and surrounding rules', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  const team = '\uFEFF# Команда\r\n\r\nСначала запусти тесты.';
  const old = '<!-- openspec-cairn:start -->\nOld guidance\n<!-- openspec-cairn:end -->';
  const claude = '# Build\n\n' + old + '\n\n# Deploy\nKeep this.';
  p.write('AGENTS.md', team);
  p.write('CLAUDE.md', claude);
  const preview = p.init('--dry-run');
  assert.match(preview, /~ AGENTS.md\n~ CLAUDE.md/);
  assert.equal(p.read('AGENTS.md'), team);
  assert.equal(p.read('CLAUDE.md'), claude);
  p.init();
  assert.equal(p.read('AGENTS.md'), team + '\r\n\r\n' + reminder.replaceAll('\n', '\r\n'));
  assert.equal(p.read('CLAUDE.md'), claude.replace(old, reminder.trimEnd()));
  assert.equal(p.init(), 'Cairn is already installed.');
  p.write('AGENTS.md', '\uFEFF' + old);
  p.init();
  assert.equal(p.read('AGENTS.md'), '\uFEFF' + reminder.trimEnd());
  assert.equal(p.init(), 'Cairn is already installed.');
});

test('ambiguous reminder boundaries stop installation before any writes', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.write('AGENTS.md', 'Team rules');
  const start = '<!-- openspec-cairn:start -->';
  const end = '<!-- openspec-cairn:end -->';
  for (const bad of [start, end, end + '\n' + start, reminder + reminder,
    'Team rule ' + reminder, reminder.trimEnd() + ' extra text']) {
    p.write('CLAUDE.md', bad);
    assert.throws(() => p.init(), /markers in CLAUDE.md/);
    assert.equal(p.read('CLAUDE.md'), bad);
    assert.equal(p.read('AGENTS.md'), 'Team rules');
    for (const path of ['docs', config, guide]) assert.ok(!existsSync(p.path(path)));
  }
});

test('init leaves linked project instructions untouched', { skip: process.platform === 'win32' }, t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.write('AGENTS.md', 'Shared rules');
  symlinkSync('AGENTS.md', p.path('CLAUDE.md'));
  assert.throws(() => p.init(), /Invalid path CLAUDE.md/);
  assert.equal(p.read('AGENTS.md'), 'Shared rules');
  assert.ok(!existsSync(p.path(guide)));
});

test('Maintain audits in scope, reports compaction candidates and leaves all sources intact', t => {
  const p = project(t);
  p.mkdir('openspec/changes/archive/cache');
  p.init();
  const index = 'docs/wiki/INDEX.md';
  const original = p.read(index);
  const a = 'docs/wiki/cache-a.md';
  const b = 'docs/wiki/cache-b.md';
  const adr = 'docs/adr/storage.md';
  const record = 'openspec/changes/archive/cache/memory.md';
  const inputs = {
    [record]: 'Original evidence',
    [index]: original + '| [Cache](cache-a.md) | Scale | Redis |\n| [Missing](lost.md) | Test | lost |\n',
    [a]: '# Cache\n\nCheck price on two replicas.\n## Sources\n- [cache](../../' + record + ')\n',
    [b]: '# Cache\n\nCheck price on two replicas.\n## Sources\n- [broken](../../openspec/changes/archive/gone/memory.md)\n',
    [adr]: '# Storage\n\nSee [evidence](missing.md).\n',
  };
  for (const [file, body] of Object.entries(inputs)) p.write(file, body);
  const audit = p.cairn('maintain');
  for (const expected of ['Pages reviewed — 3', 'Compare matching text', 'Compare matching title',
    'Missing page docs/wiki/lost.md', 'Missing archive record for gone', 'Check local link',
    'Review for indexing', 'No files changed']) assert.ok(audit.includes(expected), audit);
  const scoped = p.cairn('maintain', 'redis');
  assert.match(scoped, /Pages reviewed — 1/);
  assert.doesNotMatch(scoped, /storage.md|cache-b.md/);
  assert.equal(p.cairn('maintain', '--dry-run'), audit);
  assert.throws(() => p.cairn('maintain', '--apply'), /read-only/);
  for (const [file, body] of Object.entries(inputs)) assert.equal(p.read(file), body);
});

test('approved consolidation keeps historical pages and ADRs accessible outside active recall', t => {
  const p = project(t);
  p.mkdir('openspec/changes/archive/source');
  p.init();
  const record = 'openspec/changes/archive/source/memory.md';
  p.write(record, 'Original evidence');
  for (const kind of ['wiki', 'adr']) {
    const dir = 'docs/' + kind;
    const index = dir + '/INDEX.md';
    const old = dir + '/old.md';
    const current = dir + '/current.md';
    const body = '# Local cache\nReason for old choice\n[Evidence](../../' + record + ')\n';
    p.write(old, body);
    p.write(current, '# Shared cache\n[Evidence](../../' + record + ')\n');
    const active = p.read(index) + '| [Shared](current.md) | Scale | Redis |\n';
    const history = '\n## History\n\n| Historical page | Current page |\n| --- | --- |\n';
    const link = '| [Local](old.md) | [Shared](current.md) |\n';
    p.write(index, active + history + link);
    p.cairn('check');
    assert.equal(p.cairn('find', '--index', 'local'), 'No indexed matches.');
    assert.ok(p.cairn('find', '--index', 'redis').includes(current));
    assert.ok(p.cairn('find', 'Reason').includes('[History → ' + current + '] ' + old));
    assert.ok(!p.cairn('maintain').includes(old));
    assert.equal(p.read(old), body);
    for (const invalid of [link + link, link.replace('current.md', 'old.md'),
      link.replace('current.md', 'gone.md'), link.replace('old.md', '../outside.md')]) {
      p.write(index, active + history + invalid);
      assert.throws(() => p.cairn('check'), /INDEX.md/);
    }
    p.write(index, active + '| [Local](old.md) | Old | local |\n' + history + link);
    assert.throws(() => p.cairn('check'), /Duplicate entry/);
    p.write(index, active + history + link);
  }
  assert.equal(p.read(record), 'Original evidence');
  assert.match(p.cairn('maintain'), /Historical entries skipped — 2/);
});
