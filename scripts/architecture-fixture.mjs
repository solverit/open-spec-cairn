// Development fixture only. Changes the example application, never generates the map.
import ru from '../test/fixtures/search/ru.json' with { type: 'json' };
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/openspec-cairn.mjs', import.meta.url));
const os = fileURLToPath(new URL('../node_modules/@fission-ai/openspec/bin/openspec.js', import.meta.url));
export const sentinel = 'sk-fakeFixtureOnly123456789012345';
export const map = 'docs/wiki/architecture.md';

export function fixture(dir) {
  const root = join(dir, 'project');
  const file = name => join(root, name);
  const read = name => readFileSync(file(name), 'utf8');
  const write = (name, data) => writeFileSync(file(name), data);
  const append = (name, data) => appendFileSync(file(name), data);
  const run = (...args) => execFileSync(process.execPath, args, {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
    env: { ...process.env, HOME: dir, XDG_CONFIG_HOME: join(dir, '.config'), CI: '1', OPENSPEC_TELEMETRY: '0' },
  });
  const cairn = (...args) => run(cli, ...args);
  const openspec = (...args) => JSON.parse(run(os, ...args, '--json'));
  return { dir, root, file, read, write, append, run, cairn, openspec };
}

export function createFixture(language = 'English') {
  if (!['English', 'Russian'].includes(language)) throw Error('Expected English or Russian');
  const p = fixture(mkdtempSync(join(tmpdir(), 'cairn-flow-')));
  mkdirSync(p.root);
  mkdirSync(p.file('openspec/changes'), { recursive: true });
  p.write('openspec/config.yaml', 'schema: spec-driven\ncontext: |\n  Language: ' + language + '\n');
  p.cairn('init');
  mkdirSync(p.file('src'));
  p.write('local.env', 'TOKEN=' + sentinel + '\n');
  p.write('src/label.txt', 'Submit\n');
  p.write('src/billing.mjs', `export const payments = [];
export function charge(order) { payments.push(order.id); }
`);
  p.write('src/http.mjs', `import { charge } from './billing.mjs';
export function post(path, order) {
  if (path !== '/charge') throw Error(path);
  charge(order);
  return 'HTTP';
}
`);
  p.write('src/orders.mjs', `import { post } from './http.mjs';
export const orders = [];
export function create(order) {
  orders.push(order.id);
  return post('/charge', order);
}
`);
  launch(p, 0);
  // Similar decisions concern retries after payment, never initial checkout.
  const { title, cue, rule, reason } = language === 'Russian' ? ru.architecture : {
    title: 'Order payment retry', cue: 'After lost reply', rule: 'Wait', reason: 'To limit load.',
  };
  const rules = {};
  for (let i = 0; i < 120; i++) {
    for (const channel of ['web', 'mobile']) {
      const key = 'shop-' + i + '-' + channel;
      const wait = channel === 'mobile' ? 30 : 10;
      rules[key] = wait;
      for (const kind of ['wiki', 'adr']) {
        const folder = 'docs/' + kind + '/';
        p.write(folder + key + '.md', '# ' + title + ' ' + key + '\n\n' +
          cue + ' · ' + key + '. ' + rule + ' ' + wait + ' s.' + (kind === 'adr' ? ' ' + reason : '') + '\n\n[retry](../../src/retry.json)\n');
        p.append(folder + 'INDEX.md', '| [' + title + ' ' + key + '](' + key + '.md) | ' +
          cue + ' · ' + channel + ' | Billing, retry, ' + key + ' |\n');
      }
    }
  }
  p.write('src/retry.json', JSON.stringify(rules, null, 2) + '\n');
  p.write('docs/adr/transport.md', '# HTTP\n\nInitial checkout used POST /charge to avoid a broker dependency.\n');
  p.append('docs/adr/INDEX.md', '| [HTTP](transport.md) | Initial checkout | orders, Billing, POST |\n');
  p.write('../stage', 'V0');
  return p;
}

function launch(p, version) {
  const parts = [
    "import { create, orders } from './orders.mjs';",
    "import { payments } from './billing.mjs';",
  ];
  if (version >= 2) parts.push("import { subscribe } from './bus.mjs';",
    "import { consume } from './consumer.mjs';", "subscribe('order.created', consume);");
  if (version === 4) parts.push("import { reconcile } from './reconcile.mjs';");
  parts.push("const route = await create({ id: 7 });",
    'console.log(JSON.stringify({ route, orders, payments' + (version === 4 ? ', matched: reconcile()' : '') + ' }));');
  p.write('src/main.mjs', parts.join('\n') + '\n');
}

export function advance(p, stage) {
  const version = ['V0', 'V1', 'V2', 'V3', 'V4'].indexOf(stage);
  if (version < 1 || p.read('../stage') !== 'V' + (version - 1)) throw Error('Advance one fixture stage at a time.');
  if (version === 1) p.write('src/label.txt', 'Place order\n');
  if (version === 2) {
    p.write('src/bus.mjs', `const routes = new Map();
export function subscribe(topic, handler) { routes.set(topic, handler); }
export async function publish(topic, order) {
  await Promise.resolve();
  await routes.get(topic)(order);
  return topic;
}
`);
    p.write('src/consumer.mjs', `import { charge } from './billing.mjs';
export function consume(order) { charge(order); }
`);
    p.write('src/orders.mjs', "import { publish } from './bus.mjs';\n" +
      p.read('src/orders.mjs').replace('  return post', "  if (process.argv.includes('--events')) return publish('order.created', order);\n  return post"));
    launch(p, 2);
  }
  if (version === 3) {
    p.write('src/orders.mjs', p.read('src/orders.mjs').replace(/^.*\bpost\b.*\n/gm, '')
      .replace("if (process.argv.includes('--events')) ", ''));
    rmSync(p.file('src/http.mjs'));
  }
  if (version === 4) {
    const body = p.read(map);
    if (!body.includes('../../src/consumer.mjs')) throw Error('Link the V3 handler before injecting drift.');
    p.write(map, body.replace('../../src/consumer.mjs', '../../src/legacy.mjs'));
    p.write('src/reconcile.mjs', `import { payments } from './billing.mjs';
import { orders } from './orders.mjs';
export function reconcile() { return orders.filter(id => payments.includes(id)); }
`);
    launch(p, 4);
  }
  let instructions;
  if (version < 4) {
    const name = ['', 'rename-button', 'extract-billing', 'remove-http'][version];
    const design = ['', 'Change src/label.txt only.',
      'Intermediate epic step. Add --events in src/orders.mjs and register the handler in src/main.mjs. Keep HTTP until the next step.',
      'Remove src/http.mjs and the flag in src/orders.mjs. Keep only the event.'][version];
    p.openspec('new', 'change', name);
    const folder = 'openspec/changes/' + name + '/';
    p.append(folder + '.openspec.yaml', '\nskip_specs: true\n');
    p.write(folder + 'design.md', design + '\n');
    p.write(folder + 'tasks.md', '- [x] 1.1 ' + design + '\n');
    instructions = p.openspec('instructions', 'archive', '--change', name);
    p.openspec('archive', name, '-y', '--skip-specs');
  }
  p.write('../stage', stage);
  return instructions;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , target, stage] = process.argv;
  if (!stage) console.log(createFixture(target).dir);
  else {
    const p = fixture(resolve(target));
    if (!p.dir.startsWith(join(tmpdir(), 'cairn-flow-'))) throw Error('Use a generated temporary project.');
    const instructions = advance(p, stage);
    if (instructions) console.log(JSON.stringify(instructions.lifecycle, null, 2));
    console.log(p.root);
  }
}
