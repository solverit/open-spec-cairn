import test from 'node:test';
import ru from './fixtures/search/ru.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { createFixture, advance, map, sentinel } from '../scripts/architecture-fixture.mjs';

const index = 'docs/wiki/INDEX.md';
const sample = name => readFileSync('test/fixtures/architecture/' + name + '.txt', 'utf8');
const [initial, event, reconciled] = sample('rows').trimEnd().split('\n');
const skill = 'openspec/cairn/skills/cairn-architecture/SKILL.md';

function project(t, language) {
  const p = createFixture(language);
  t.after(() => rmSync(p.dir, { recursive: true, force: true }));
  return p;
}

// Include untracked and newly created files. No snapshots inside the project.
function snapshot(p) {
  return Object.fromEntries(readdirSync(p.root, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile()).map(e => {
      const file = e.parentPath + '/' + e.name;
      return [file.slice(p.root.length + 1), readFileSync(file, 'base64')];
    }));
}

test('installer delivers the same architecture files, rejects conflicts and never bootstraps', t => {
  const p = project(t, 'English');
  for (const file of [skill, 'openspec/cairn/templates/architecture.md']) {
    assert.equal(p.read(file), readFileSync(file, 'utf8'));
  }
  assert.ok(p.read('AGENTS.md').includes(skill));
  assert.ok(!existsSync(p.file(map)));
  const before = snapshot(p);
  assert.match(p.cairn('init'), /already installed/);
  assert.deepEqual(snapshot(p), before);
  p.append(skill, 'Local annotation\n');
  const edited = snapshot(p);
  assert.throws(() => p.cairn('init'), /File conflict/);
  assert.deepEqual(snapshot(p), edited);
  rmSync(p.file('openspec/cairn/skills/cairn-architecture'), { recursive: true });
  symlinkSync(p.file('src'), p.file('openspec/cairn/skills/cairn-architecture'));
  assert.throws(() => p.cairn('init'), /Invalid path/);
  assert.ok(!existsSync(p.file('src/SKILL.md')));
});

test('check accepts scoped pointers and detects broken regions, links, missing rows and placeholders', t => {
  const p = project(t, 'English');
  const check = () => p.cairn('check', '--pages');
  p.write(map, '# Team overview\n');
  const before = snapshot(p);
  check();
  assert.deepEqual(snapshot(p), before);
  p.write('docs/design.md', '# Existing design\n');
  const pointer = `Team preface
<!-- cairn:architecture:start -->
# Orders

## When to use this
Local checkout

## Limitations and verification
Inspect create in [Orders](../../src/orders.mjs).

## Sources
- [Team overview](../design.md)
<!-- cairn:architecture:end -->
Team notes
`;
  p.write(map, pointer);
  assert.throws(check, /Add a topic row/);
  const row = '| [Orders](architecture.md) | Local checkout | orders, create |\n';
  p.append(index, row);
  assert.match(check(), /Pages checked — 1/);
  for (const [from, to, expected] of [
    ['architecture:end', 'architecture:start', /markers/],
    ['<!-- cairn:architecture:start -->', '', /markers/],
    ['Team notes', '<!-- cairn:architecture:end -->', /markers/],
    ['## Sources', '## References', /Sources/],
    ['Local checkout', '', /empty/],
    ['Local checkout', '…', /template/],
    ['../design.md', '../../../outside', /relative/],
    ['../design.md', 'https://example.org/doc', /relative/],
    ['../design.md', 'architecture.md', /relative/],
    ['[Team overview](../design.md)', 'No evidence', /local evidence/],
    ['../../src/orders.mjs', '../../src/missing.mjs', /relative/],
    ['Local checkout', sentinel, /Possible secret/],
  ]) {
    p.write(map, pointer.replace(from, to));
    assert.throws(check, error => expected.test(error.message) && !error.message.includes(sentinel));
  }
  p.write(map, pointer.replaceAll('\n', '\r\n'));
  check();
  p.append(index, row);
  assert.throws(check, /Duplicate entry/);
  assert.equal(p.read(map), pointer.replaceAll('\n', '\r\n'));
});

test('V0–V4 executable routes, archive instructions, recorded example maps and 481 competing pages', t => {
  const p = project(t);
  const check = () => p.cairn('check', '--pages');
  const run = (...args) => JSON.parse(p.run('src/main.mjs', ...args));
  const baseline = snapshot(p);
  const adr = p.read('docs/adr/transport.md');
  const originalIndex = p.read(index);
  const checkout = { route: 'HTTP', orders: [7], payments: [7] };
  const publish = { ...checkout, route: 'order.created' };
  assert.deepEqual(run(), checkout);
  assert.equal(Object.keys(baseline).filter(f => /^docs\/(wiki|adr)\/(?!INDEX)/.test(f)).length, 481);
  assert.deepEqual(snapshot(p), baseline);

  // Replay captured agent outputs to validate their facts and compatibility.
  // This is not an implementation of the agent or a test of its judgment.
  function example(name, row) {
    const body = sample(name + '.md');
    p.write(map, body);
    p.write(index, originalIndex + row + '\n');
    assert.ok(!body.includes(sentinel));
    assert.match(check(), /Pages checked — 1/);
    assert.equal(p.read('docs/adr/transport.md'), adr);
    return body;
  }
  assert.match(example('bootstrap', initial), /Orders.*Billing.*POST \/charge/);
  const before = snapshot(p);
  const { lifecycle, context } = advance(p, 'V1');
  assert.match(context, /Language: English/);
  assert.equal(lifecycle.before[0].id, 'cairn-review');
  assert.deepEqual(lifecycle.completed.map(a => a.id), ['cairn-synthesize', 'cairn-maintain']);
  assert.ok(lifecycle.before[0].instructions.includes(skill));
  assert.match(lifecycle.completed[0].instructions, /run Sync.*Only then defer/);
  assert.match(lifecycle.completed[1].instructions, /architecture Audit.*without writing/);
  assert.deepEqual(run(), checkout);
  assert.equal(p.read(map), sample('bootstrap.md'));
  assert.equal(p.read(index), originalIndex + initial + '\n');
  assert.notEqual(snapshot(p)['src/label.txt'], before['src/label.txt']);

  advance(p, 'V2');
  assert.deepEqual(run(), checkout);
  assert.deepEqual(run('--events'), publish);
  const v2 = example('v2', event);
  assert.match(v2, /POST \/charge/);
  assert.match(v2, /--events.*order\.created/);

  advance(p, 'V3');
  assert.throws(check, /relative architecture link/);
  for (const args of [[], ['--events']]) assert.deepEqual(run(...args), publish);
  const v3 = example('v3', event);
  assert.doesNotMatch(v3, /HTTP|--events|\/charge/);
  assert.match(v3, /Orders -->\|order\.created\| Bus/);
  assert.ok(readdirSync(p.file('openspec/changes/archive')).some(entry => entry.endsWith('-extract-billing')));

  advance(p, 'V4');
  assert.deepEqual(run(), { ...publish, matched: [7] });
  const drift = snapshot(p);
  assert.throws(check, /relative architecture link/);
  const report = p.cairn('maintain', 'architecture');
  assert.match(report, /Check local link/);
  assert.ok(!report.includes(sentinel));
  assert.deepEqual(snapshot(p), drift);

  p.write(map, p.read(map).replace('src/legacy.mjs', 'src/consumer.mjs'));
  assert.equal(p.read(map), v3);
  assert.match(p.read('src/main.mjs'), /reconcile\(\)/);
  assert.doesNotMatch(p.read(map), /reconcile/);
  check();
  assert.match(example('v4', reconciled), /reconcile\.mjs/);
  const after = snapshot(p);
  for (const [name, data] of Object.entries(baseline)) {
    if (name.startsWith('docs/') && name !== index) assert.equal(after[name], data, name);
  }
  const first = p.cairn('find', '--index', 'How does an order reach payment and where is the handler?');
  assert.ok(first.startsWith(map));
  assert.deepEqual(snapshot(p), after);
});

test('Russian checkout and retry queries distinguish 481 competing pages', t => {
  const p = project(t, 'Russian');
  p.write(map, sample('v4.md'));
  p.append(index, ru.architecture.row + '\n');
  const before = snapshot(p);
  for (const query of ru.architecture.queries) {
    const results = p.cairn('find', '--index', query).trim().split('\n');
    assert.ok(results.length <= 5 && results[0].startsWith(map));
  }
  const ambiguous = p.cairn('find', '--index', ru.architecture.ambiguous);
  const rules = JSON.parse(p.read('src/retry.json'));
  for (const channel of ['web', 'mobile']) {
    const key = 'shop-117-' + channel;
    assert.ok(ambiguous.includes('docs/wiki/' + key + '.md'));
    assert.ok(p.read('docs/wiki/' + key + '.md').includes(rules[key] + ' s.'));
  }
  assert.notEqual(rules['shop-117-web'], rules['shop-117-mobile']);
  assert.deepEqual(snapshot(p), before);
});
