import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import ru from './fixtures/search/ru.json' with { type: 'json' };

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
    assert.match(lifecycle.completed[0].instructions, /outcome per source decision.*independently.*one already made architectural choice.*index every ADR directly/);
    assert.match(lifecycle.completed[1].instructions, /without page edits.*wiki pages only/);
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
      assert.deepEqual(draft.match(/^## .+$/gm), ['## Context', '## Decision', '## Rationale', '## Consequences', '## Sources']);
      assert.doesNotMatch(draft, /Status/i);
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
  const row = ru.cache.row;
  p.write(index, empty + row);
  assert.equal(p.init(), 'Cairn is already installed.');
  assert.equal(p.read(index), empty + row);
  assert.throws(() => p.cairn('check'), /Missing page/);
  p.write('docs/wiki/cache.md', '# Project document');
  p.cairn('check');
  assert.ok(p.cairn('find', '--index', ru.cache.query).includes(ru.cache.title));
  assert.throws(() => p.cairn('draft', 'wiki', 'index', 'one'), /reserved/);
  for (const bad of [row + row, row.replace('cache.md', '../cache.md'),
    row.replace('cache.md', 'INDEX.md'), row.replace(ru.cache.keywords, '…')]) {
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

test('init previews and creates only AGENTS.md from the packaged reminder', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  const preview = p.init('--dry-run');
  assert.ok(preview.includes('+ AGENTS.md'));
  assert.doesNotMatch(preview, /CLAUDE\.md/);
  assert.ok(!existsSync(p.path('AGENTS.md')));
  assert.equal(p.init(), preview);
  assert.equal(p.read('AGENTS.md'), reminder);
  assert.ok(!existsSync(p.path('CLAUDE.md')));
  assert.equal(p.init(), 'Cairn is already installed.');
});

test('init appends once and protects local edits to the managed block, preserving BOM, CRLF and surrounding rules', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  const team = '\uFEFF# Team\r\n\r\nRun tests first.';
  const old = '<!-- openspec-cairn:start -->\nOld guidance\n<!-- openspec-cairn:end -->';
  const claude = '# Build\n\n' + old + '\n\n# Deploy\nKeep this.';
  p.write('AGENTS.md', team);
  p.write('CLAUDE.md', claude);
  const preview = p.init('--dry-run');
  assert.match(preview, /~ AGENTS\.md/);
  assert.doesNotMatch(preview, /CLAUDE\.md/);
  assert.equal(p.read('AGENTS.md'), team);
  assert.equal(p.read('CLAUDE.md'), claude);
  p.init();
  assert.equal(p.read('AGENTS.md'), team + '\r\n\r\n' + reminder.replaceAll('\n', '\r\n'));
  assert.equal(p.read('CLAUDE.md'), claude);
  assert.equal(p.init(), 'Cairn is already installed.');
  p.write('AGENTS.md', '\uFEFF' + old);
  assert.throws(() => p.init(), /Reminder conflict/);
  assert.equal(p.read('AGENTS.md'), '\uFEFF' + old);
  p.write('AGENTS.md', '\uFEFF' + reminder.trimEnd());
  p.init();
  assert.equal(p.read('AGENTS.md'), '\uFEFF' + reminder.trimEnd());
  assert.equal(p.init(), 'Cairn is already installed.');
});

test('a malformed legacy reminder in CLAUDE.md is outside the installation', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  const legacy = '# Team rules\n<!-- openspec-cairn:start -->\nUnfinished local edit';
  p.write('CLAUDE.md', legacy);
  assert.doesNotMatch(p.init('--dry-run'), /CLAUDE\.md/);
  p.init();
  assert.equal(p.read('AGENTS.md'), reminder);
  assert.equal(p.read('CLAUDE.md'), legacy);
  assert.equal(p.init(), 'Cairn is already installed.');
});

test('ambiguous reminder boundaries stop installation before any writes', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.write('CLAUDE.md', 'Team rules');
  const start = '<!-- openspec-cairn:start -->';
  const end = '<!-- openspec-cairn:end -->';
  for (const bad of [start, end, end + '\n' + start, reminder + reminder,
    'Team rule ' + reminder, reminder.trimEnd() + ' extra text']) {
    p.write('AGENTS.md', bad);
    assert.throws(() => p.init(), /markers in AGENTS.md/);
    assert.equal(p.read('AGENTS.md'), bad);
    assert.equal(p.read('CLAUDE.md'), 'Team rules');
    for (const path of ['docs', config, guide]) assert.ok(!existsSync(p.path(path)));
  }
});

test('init leaves linked project instructions untouched', { skip: process.platform === 'win32' }, t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.write('team.md', 'Shared rules');
  symlinkSync('team.md', p.path('AGENTS.md'));
  assert.throws(() => p.init(), /Invalid path AGENTS.md/);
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

test('approved wiki consolidation keeps original pages outside active recall', t => {
  const p = project(t);
  p.mkdir('openspec/changes/archive/source');
  p.init();
  const record = 'openspec/changes/archive/source/memory.md';
  p.write(record, 'Original evidence');
  const dir = 'docs/wiki';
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
  assert.ok(p.cairn('maintain').includes('Inventory — ' + old));
  assert.ok(!p.cairn('maintain').includes('Size — ' + old));
  assert.equal(p.read(old), body);
  for (const invalid of [link + link, link.replace('current.md', 'old.md'),
    link.replace('current.md', 'gone.md'), link.replace('old.md', '../outside.md')]) {
    p.write(index, active + history + invalid);
    assert.throws(() => p.cairn('check'), /INDEX.md/);
  }
  p.write(index, active + '| [Local](old.md) | Old | local |\n' + history + link);
  assert.throws(() => p.cairn('check'), /Duplicate entry/);
  p.write(index, active + history + link);
  assert.equal(p.read(record), 'Original evidence');
  assert.match(p.cairn('maintain'), /Historical entries skipped — 1/);
});

function repository(p) {
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Cairn', '-c', 'user.email=test@example.org',
    '-c', 'commit.gpgsign=false', ...args], { cwd: p.path('.'), encoding: 'utf8' }).trim();
  git('init', '-q');
  return git;
}

test('evidence checks every literal path before and after the move, distinguishing Git trees', t => {
  const p = project(t);
  const git = repository(p);
  const dir = 'openspec/changes/queue';
  const name = '2026-03-01-queue';
  const dest = 'openspec/changes/archive/' + name;
  p.mkdir(dir);
  p.mkdir('openspec/changes/archive');
  p.write(dir + '/design.md', 'original');
  p.write('receipt.js', 'test');
  p.write('two words', 'data');
  const note = [
    '## Decision — Deliver',
    '- Evidence — `./design.md`, `receipt.js`, `two words`, `missing.js`',
    '## Decision — Verify',
    '- Evidence — `$(touch executed)` `*.js` `new.js`',
  ].join('\n');
  p.write(dir + '/memory.md', note);
  git('add', '.');
  git('commit', '-qm', 'before');
  p.write('new.js', 'new');
  const inspect = (...args) => spawnSync(process.execPath, [installer, 'evidence', ...args], { cwd: p.path('.'), encoding: 'utf8' });
  const first = inspect('queue');
  assert.equal(first.status, 1);
  assert.equal(first.stdout.trim().split('\n').length, 7);
  assert.match(first.stdout, /before archive.*changes\/queue\/memory.md.*Deliver.*missing.js.*worktree=absent/);
  assert.match(first.stdout, /Verify.*new.js.*worktree=present index=absent HEAD=absent/);
  assert.match(first.stdout, /\*\.js.*index=absent HEAD=absent/);
  assert.ok(!existsSync(p.path('executed')));
  git('add', '-N', 'new.js');
  assert.match(inspect('queue').stdout, /new.js.*index=absent/);
  git('add', 'new.js');
  const valid = note.split(', `missing.js`')[0] + ', `new.js`';
  p.write(dir + '/memory.md', valid);
  assert.match(p.cairn('evidence', 'queue'), /new.js.*index=present HEAD=absent/);
  renameSync(p.path(dir), p.path(dest));
  git('add', '-A');
  assert.match(p.cairn('evidence', '--archive', name), /after archive.*\.\/design.md.*index=present HEAD=absent archive=unknown/);
  // Simulate a pre-existing archive with a bad citation.
  p.write(dest + '/memory.md', valid + ', `never.js`');
  git('add', '.');
  git('commit', '-qm', 'archive');
  git('rm', '-q', 'receipt.js');
  git('commit', '-qm', 'later');
  const after = inspect('--archive', name);
  assert.equal(after.status, 1);
  assert.match(after.stdout, /receipt.js.*HEAD=absent archive=present/);
  assert.match(after.stdout, /never.js.*HEAD=absent archive=absent/);
  assert.match(after.stdout, /design.md.*HEAD=present archive=present/);
  assert.equal(git('status', '--porcelain'), '');
});

test('legacy ADR tables remain searchable and do not assign a successor or suppress original pages', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const index = 'docs/adr/INDEX.md';
  const old = 'docs/adr/old.md';
  const content = '# Offline\n- Status — Proposed\nLocal wording\n';
  p.write(old, content);
  p.write('docs/adr/network.md', '# Network');
  p.write('docs/adr/clock.md', '# Clock\n## Context\nLocal\n## Decision\nUse UTC\n## Consequences\nConvert for display\n');
  const rows = p.read(index) + '| [Network](network.md) | Reconnect | online |\n' +
    '\n## History\n\n| Historical page | Current page |\n| --- | --- |\n| [Offline](old.md) | [Network](network.md) |\n' +
    '\n| Topic | Status | Keywords |\n| --- | --- | --- |\n| [Clock](clock.md) | Proposed | drift |\n';
  p.write(index, rows);
  assert.match(p.cairn('find', '--index', 'offline'), /old.md/);
  assert.match(p.cairn('find', '--index', 'drift'), /clock.md/);
  assert.equal(p.cairn('find', '--index', 'Proposed'), 'No indexed matches.');
  assert.match(p.cairn('find', 'wording'), /^\[ADR\] docs\/adr\/old.md/);
  assert.match(p.cairn('maintain'), /legacy ADR links[\s\S]+legacy metadata/);
  p.cairn('check');
  assert.equal(p.read(old), content);
  assert.equal(p.read(index), rows);
});

test('full audit lists all 23 archives including four without notes, plus active changes, specs and pages', t => {
  const p = project(t);
  const git = repository(p);
  for (let n = 1; n <= 23; n++) {
    const dir = 'openspec/changes/archive/2026-03-' + String(n).padStart(2, '0') + '-part-' + n;
    p.mkdir(dir);
    p.write(dir + '/design.md', 'Plan a delivery');
    p.write(dir + '/tasks.md', '- [x] Deliver');
    if (n > 4) p.write(dir + '/memory.md', '# Decisions — part-' + n);
  }
  p.mkdir('openspec/specs/delivery');
  p.write('openspec/specs/delivery/spec.md', 'Check the destination');
  p.mkdir('openspec/changes/enable');
  p.write('openspec/changes/enable/tasks.md', '- [x] 6.3 Support the previous format');
  p.init();
  p.write('docs/wiki/setup.md', '# Setup');
  git('add', '.');
  git('commit', '-qm', 'before audit');
  const audit = p.cairn('maintain');
  const entries = audit.split('\n').filter(line => line.startsWith('Inventory — openspec/changes/archive/'));
  assert.equal(entries.length, 23);
  assert.equal(entries.filter(line => line.includes('memory.md missing')).length, 4);
  assert.match(audit, /changes\/enable.*unreviewed/);
  assert.match(audit, /specs\/delivery.*spec.md present/);
  assert.match(audit, /Inventory — docs\/wiki\/setup.md/);
  assert.doesNotMatch(p.cairn('maintain', 'setup'), /part-23/);
  assert.equal(git('status', '--porcelain'), '');
});

test('approved wiki link repair leaves ADR citations intact and ambiguous archive IDs unresolved', t => {
  const p = project(t);
  const git = repository(p);
  const dir = 'openspec/changes/limits';
  const moved = 'openspec/changes/archive/2026-03-02-limits';
  p.mkdir(dir);
  p.mkdir('openspec/changes/archive');
  p.write(dir + '/design.md', 'A retry must share the operation limit to prevent double spending.');
  p.init();
  const page = '# Retry\n[Choice](../../' + dir + '/design.md#limit)\n';
  for (const kind of ['wiki', 'adr']) {
    const index = 'docs/' + kind + '/INDEX.md';
    p.write('docs/' + kind + '/retry.md', page);
    p.write(index, p.read(index) + '| [Retry](retry.md) | Handoff | limit |\n');
  }
  p.cairn('check');
  renameSync(p.path(dir), p.path(moved));
  git('add', '.');
  git('commit', '-qm', 'archive');
  const audit = p.cairn('maintain');
  assert.match(audit, /2026-03-02-limits\/design.md.*Preserve the ADR/);
  assert.match(audit, /Propose a link update/);
  assert.equal(git('status', '--porcelain'), '');
  assert.throws(() => p.cairn('check'), /missing source/);
  p.write('docs/wiki/retry.md', page.replace(dir, moved));
  p.cairn('check');
  assert.equal(git('diff', '--name-only'), 'docs/wiki/retry.md');
  cpSync(p.path(moved), p.path(moved.replace('03-02', '03-05')), { recursive: true });
  assert.throws(() => p.cairn('check'), /missing source/);
  assert.equal(p.read('docs/adr/retry.md'), page);
});

// Simulate editorial work with fixed answers. These are checks on the resulting
// documents, indexes and handoff, not a claim that the CLI can infer intent.
test('epic handoff keeps three linked choices and an independent one directly searchable', t => {
  const p = project(t);
  const git = repository(p);
  const archive = '2026-03-01-recover-jobs';
  const base = 'openspec/changes/archive/' + archive;
  p.mkdir(base);
  p.init();
  const index = 'docs/adr/INDEX.md';
  const choices = [
    ['balance', 'Worker retry', 'A lost reply let the next worker spend twice.',
      'Reserve centrally by job ID.', 'Retries must share the same limit.', 'New reservations require a connection.'],
    ['leases', 'Offline reservation', 'A warehouse loses connectivity.',
      'Allow one prepaid offline lease per job.', 'Prepayment prevents reuse during an outage.',
      'Only the connection requirement in [Worker retry](balance.md) changes. The limit stays shared.'],
    ['expiry', 'Lease expiration', 'Abandoned leases held funds indefinitely.',
      'Reclaim a lease after reconciliation.', 'Late receipts must be counted before reuse.',
      'Only the duration of [Offline reservation](leases.md) changes.'],
    ['outbox', 'SQLite receipt', 'An injected insert failure lost the receipt after a debit.',
      'Commit the debit and receipt in one SQLite transaction.', 'Rollback prevents an unmatched debit.',
      'A failed insert also cancels the debit.'],
  ];
  const other = [
    ['replay', 'Lost acknowledgment', '', 'Compare receipt fingerprints.', 'Detect a duplicate before retrying.'],
    ['repeat', 'Second worker', '', 'Reuse the job balance.', 'A retry must not reset the limit.'],
    ['client', 'Desktop tools', '', 'A manual client has no batch tools.', 'Reason unknown.'],
    ['planning', 'Queue weights', '', 'Weights are still under discussion.', 'No selection yet.'],
    ['trace', 'Trace command', '', 'Use the existing trace command.', 'Verification is unchanged.'],
  ];
  const decisions = [...choices, ...other];
  p.write(base + '/design.md', decisions.map(([, title, context, choice, why]) =>
    [title, context, choice, why].join(' ')).join('\n'));
  const record = '# Decisions — recover-jobs\n' + decisions.map(([, title,, choice, why]) =>
    `\n## Decision — ${title}\n\n- Choice — ${choice}\n- Rationale — ${why}\n- Alternatives — None recorded.\n- Revisit — Unknown.\n- Evidence — \`./design.md\`\n`
  ).join('') + '\n## Retrospective\n\n- OpenSpec — See design.\n- Code — Retry path.\n- Tests — Unverified.\n- Review — Unavailable.\n- Conclusion — Verify retry behavior.\n';
  p.write(base + '/memory.md', record);
  const outcomes = new Map([
    ['balance', 'balance.md — shared limit'], ['leases', 'leases.md — connection exception'],
    ['expiry', 'expiry.md — reconciliation boundary'], ['outbox', 'outbox.md — atomic debit'],
    ['replay', 'recovery.md — compare fingerprints'], ['repeat', 'balance.md — same limit, second source'],
    ['client', 'Missing reason for tool boundary'], ['planning', 'Defer to design'],
    ['trace', 'No new finding, check unchanged'],
  ]);
  assert.deepEqual([...outcomes.keys()], decisions.map(([key]) => key));
  assert.equal(record.match(/^## Decision/gm).length, outcomes.size);
  git('add', '.');
  git('commit', '-qm', 'epic still open');
  const probes = [
    ['worker retry', 'job_id', 'balance', 'share the same limit'],
    ['warehouse outage', 'lease_id', 'leases', 'Prepayment prevents reuse'],
    ['late receipts', 'reconcile_at', 'expiry', 'before reuse'],
    ['unmatched debit', 'budget_outbox', 'outbox', 'Rollback prevents'],
  ];
  for (const [, term] of probes) assert.equal(p.cairn('find', '--index', term), 'No indexed matches.');
  assert.equal(git('status', '--porcelain'), '');

  const originals = new Map();
  for (const [slug, title, ...sections] of choices) {
    p.cairn('draft', 'adr', slug, archive);
    const file = 'docs/adr/' + slug + '.md';
    const values = [title, ...sections, title];
    let body = p.read(file).replaceAll('…', () => values.shift());
    if (slug === 'balance') body += '- Same choice in “Second worker”.\n';
    if (slug === 'outbox') body += '- [Recovery](../wiki/recovery.md)\n';
    p.write(file, body);
    originals.set(file, body);
    const [cue, identifier] = probes.find(([, , key]) => key === slug);
    p.write(index, p.read(index) + `| [${title}](${slug}.md) | ${cue} | ${identifier} |\n`);
  }
  p.cairn('draft', 'wiki', 'recovery', archive);
  const wiki = 'docs/wiki/recovery.md';
  const wikiIndex = 'docs/wiki/INDEX.md';
  p.write(wiki, p.read(wiki).replace('…', 'Recovery').replace('…', 'Lost reply')
    .replace('…', 'Compare receipt fingerprints before retrying. See [SQLite receipt](../adr/outbox.md).')
    .replace('…', 'Lost acknowledgment'));
  p.write(wikiIndex, p.read(wikiIndex) + '| [Recovery](recovery.md) | Missing acknowledgment | fingerprint |\n');
  p.cairn('check');
  assert.doesNotMatch(p.read(index), /History|Status|Proposed|Accepted/i);
  assert.throws(() => p.cairn('draft', 'adr', 'balance', archive), /already exists/);
  assert.equal(p.read(index).match(/^\| \[/gm).length, 4);
  for (const [file, body] of originals) {
    assert.equal(p.read(file), body);
    assert.doesNotMatch(body, /Status|Proposed|Accepted/i);
  }
  assert.equal(p.read(base + '/memory.md'), record);
  const fresh = project(t);
  for (const dir of ['openspec', 'docs']) cpSync(p.path(dir), fresh.path(dir), { recursive: true });
  for (const [cue, term, slug, reason] of [...probes,
    ['missing acknowledgment', 'fingerprint', 'recovery', 'Compare receipt fingerprints']]) {
    const file = (slug === 'recovery' ? 'docs/wiki/' : 'docs/adr/') + slug + '.md';
    for (const query of [cue, term]) {
      const results = fresh.cairn('find', '--index', query).split('\n');
      assert.ok(results.length <= 5 && results.some(line => line.startsWith(file + ' ')), query);
      assert.ok(fresh.read(file).includes(reason));
      assert.ok(fresh.read(file).includes(base + '/memory.md'));
    }
  }
  // Hold out different phrasing from the exact row cues. A miss must stay visible.
  assert.match(fresh.cairn('find', '--index', 'Can a worker spend twice?'), /balance.md/);
  assert.match(fresh.cairn('find', '--index', 'lost SQLite write'), /outbox.md/);
  assert.equal(fresh.cairn('find', '--index', 'disconnected terminals'), 'No indexed matches.');
  assert.match(fresh.read('docs/adr/expiry.md'), /\(leases.md\)/);
  assert.match(fresh.read('docs/adr/leases.md'), /\(balance.md\)/);
  assert.doesNotMatch(fresh.read('docs/adr/outbox.md'), /leases.md|balance.md/);
  assert.doesNotMatch(fresh.cairn('maintain'), /Check local link/);
});

test('full audit rehearsal applies only selected text and rows and revisits a changed source separately', t => {
  const p = project(t);
  const git = repository(p);
  p.mkdir('openspec/changes');
  p.init();
  const index = 'docs/wiki/INDEX.md';
  const items = ['retry', 'catalog', 'tools'].map((topic, i) => {
    const file = 'docs/wiki/' + topic + '.md';
    const source = topic + '.txt';
    const row = `| [${topic}](${topic}.md) | setup | ${topic} |\n`;
    p.write(file, '# ' + topic + '\nCheck setup.\n');
    p.write(source, 'Check setup twice.');
    p.write(index, p.read(index) + row);
    return { id: 'W' + (i + 1), file, source, row, text: p.read(source) };
  });
  git('add', '.');
  git('commit', '-qm', 'baseline');
  p.cairn('maintain');
  assert.equal(git('status', '--porcelain'), '');
  const selected = items.slice(0, 2);
  // Two runs of the editorial example, with and without a changed basis.
  for (const changed of [false, true]) {
    if (changed) p.write(items[1].source, 'Only check on launch.');
    const revisit = [];
    for (const item of selected) {
      if (p.read(item.source) !== item.text) {
        revisit.push(item.id);
        continue;
      }
      p.write(item.file, p.read(item.file).replace('Check setup.', item.text));
      p.write(index, p.read(index).replace(item.row, item.row.replace('setup', 'repeat setup')));
    }
    assert.deepEqual(revisit, changed ? ['W2'] : []);
    assert.deepEqual(git('diff', '--name-only', '--', 'docs').split('\n').sort(),
      [index, ...selected.slice(0, changed ? 1 : 2).map(item => item.file)].sort());
    assert.ok(p.read(index).includes(items[2].row));
    if (changed) assert.ok(p.read(index).includes(items[1].row));
    p.cairn('check');
    git('restore', '--', 'docs');
  }
});

test('indexed questions prefer whole identifiers and avoid accidental short substrings', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const wiki = 'docs/wiki/INDEX.md';
  const adr = 'docs/adr/INDEX.md';
  for (let i = 0; i < 6; i++) {
    p.write(wiki, p.read(wiki) + ru.short.setup.replace('{id}', i));
  }
  assert.equal(p.cairn('find', '--index', ru.short.transfer), 'No indexed matches.');
  assert.match(p.cairn('find', '--index', ru.short.fragment), /setup/);
  assert.equal(p.cairn('find', '--index', ru.short.number), 'No indexed matches.');
  p.write(adr, p.read(adr) + ru.short.routes);
  const hits = p.cairn('find', '--index', '«launch»?').split('\n');
  assert.equal(hits.length, 5);
  assert.match(hits[0], /^docs\/adr\/routes.md/);
});

test('page checks remain available during an unrelated unfinished change', t => {
  const p = project(t);
  p.mkdir('openspec/changes/planning');
  p.init();
  p.cairn('note', 'planning');
  assert.throws(() => p.cairn('check'), /retrospective/);
  assert.match(p.cairn('check', '--pages'), /Records checked — 0/);
  const index = 'docs/adr/INDEX.md';
  p.write(index, p.read(index) + '| [Missing](missing.md) | Retry | receipt |\n');
  assert.throws(() => p.cairn('check', '--pages'), /Missing page/);
  assert.throws(() => p.cairn('check'), /retrospective/);
});

test('targeted fallback locates plans without notes and never reads the archive or page bodies', t => {
  const p = project(t);
  p.mkdir('openspec/changes/queue');
  p.mkdir('openspec/changes/archive/older');
  p.init();
  p.write('openspec/changes/queue/design.md', ru.active.design);
  p.write('openspec/changes/queue/tasks.md', ru.active.tasks);
  p.write('openspec/changes/queue/proposal.md', ru.active.proposal);
  p.write('openspec/changes/archive/older/memory.md', 'user: must not read');
  p.write('docs/wiki/old.md', 'user: must not read');
  assert.equal(p.cairn('find', '--index', ru.active.priority), 'No indexed matches.');
  const result = p.cairn('find', '--active', ru.active.uppercase);
  assert.match(result, /\[Active design\].*queue\/design.md:2/);
  assert.ok(result.includes(ru.active.design.split('\n')[1]));
  assert.match(result, /\[Active tasks\].*queue\/tasks.md/);
  assert.match(p.cairn('find', '--active', ru.active.question), /\[Active proposal\]/);
  assert.throws(() => p.cairn('find', '--active'), /Supply search terms/);
});

test('multi-word Russian questions distinguish a lost reply from an offline terminal', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const index = 'docs/wiki/INDEX.md';
  p.write(index, p.read(index) +
    ru.terminal.offline +
    ru.terminal.retry +
    ru.terminal.balance);
  const search = phrase => p.cairn('find', '--index', phrase);
  assert.match(search(ru.terminal.lostReply), /^docs\/wiki\/retry.md/);
  assert.doesNotMatch(search(ru.terminal.lostReply), /offline.md/);
  assert.match(search(ru.terminal.noNetwork), /offline.md/);
  assert.match(search(ru.terminal.disconnected), /offline.md/);
  assert.doesNotMatch(search(ru.terminal.disconnected), /retry.md/);
  assert.match(search(ru.terminal.change), /balance.md/);
  assert.match(search(ru.terminal.transfer), /balance.md/);
  assert.equal(search(ru.terminal.fragment), 'No indexed matches.');
});

test('natural questions rank distinctive evidence above repeated general words in both indexes', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const wiki = 'docs/wiki/INDEX.md';
  const adr = 'docs/adr/INDEX.md';
  for (let n = 0; n < 8; n++) {
    p.write(wiki, p.read(wiki) + ru.rank.report.replace('{id}', n));
  }
  p.write(adr, p.read(adr) + ru.rank.period);
  const search = phrase => p.cairn('find', '--index', phrase);
  assert.match(search(ru.rank.recalculation), /^docs\/adr\/period.md/);
  assert.match(search(ru.rank.quarter), /^docs\/adr\/period.md/);
  assert.match(search(ru.rank.plain), /report-0/);
  assert.equal(search(ru.rank.stopWords), 'No indexed matches.');
  assert.equal(search(ru.rank.unknown), 'No indexed matches.');
});

test('common typing mistakes in words do not relax technical identifiers', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const index = 'docs/wiki/INDEX.md';
  p.write(index, p.read(index) +
    ru.identifier.row +
    '| [Maintenance](service.md) | Restarting workers | maintenance-window |\n');
  const search = phrase => p.cairn('find', '--index', phrase);
  for (const word of ru.identifier.typos) {
    assert.match(search(ru.identifier.where + word + '?'), /checks.md/);
  }
  assert.match(search('How do I restart a wroker?'), /service.md/);
  assert.match(search(ru.identifier.known), /checks.md/);
  assert.equal(search(ru.identifier.unknown), 'No indexed matches.');
  assert.equal(search(ru.identifier.http), 'No indexed matches.');
});

test('one loose clue cannot trigger a long question without corroboration', t => {
  const p = project(t);
  p.mkdir('openspec/changes');
  p.init();
  const index = 'docs/wiki/INDEX.md';
  p.write(index, p.read(index) + ru.schedule.row);
  const search = phrase => p.cairn('find', '--index', phrase);
  assert.equal(search(ru.schedule.unrelated), 'No indexed matches.');
  assert.match(search(ru.schedule.launch), /timer.md/);
  assert.match(search(ru.schedule.process), /timer.md/);
  assert.match(search(ru.schedule.fragment), /timer.md/);
});
