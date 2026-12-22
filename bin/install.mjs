import { isDeepStrictEqual } from 'node:util';
import { lstatSync, readFileSync, mkdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { isMap, isSeq, parse, parseDocument } from 'yaml';

const { actions, triggers } = parse(
  readFileSync(new URL('../integration/lifecycle.yaml', import.meta.url), 'utf8')
).lifecycle;
const files = [
  'README.md', 'README.ru.md', 'skills/cairn-maintain/SKILL.md',
  'skills/cairn-architecture/SKILL.md', 'templates/architecture.md',
  'templates/decision.md', 'templates/retrospective.md', 'templates/wiki.md', 'templates/adr.md', 'templates/index.md',
];
const reminder = readFileSync(new URL('../integration/agent-instructions.md', import.meta.url), 'utf8').trimEnd();

function mergeReminder(file, source) {
  const eol = source.match(/\r?\n/)?.[0] ?? '\n';
  const block = reminder.replace(/\r?\n/g, eol);
  const markers = [...source.matchAll(/<!--\s*openspec-cairn:/gi)];
  if (!markers.length) {
    const gap = !source || source === '\uFEFF' || source.endsWith(eol + eol) ? '' :
      source.endsWith(eol) ? eol : eol + eol;
    return source + gap + block + eol;
  }
  // Refuse ambiguous boundaries before writing anything to the project.
  const start = '<!-- openspec-cairn:start -->';
  const end = '<!-- openspec-cairn:end -->';
  const from = source.indexOf(start);
  const to = source.indexOf(end);
  if (markers.length !== 2 || from < 0 || to < from ||
      (from > 0 && source[from - 1] !== '\n' && source.slice(0, from) !== '\uFEFF') ||
      source[to - 1] !== '\n' || !/^(?:\r?\n|$)/.test(source.slice(to + end.length))) {
    throw Error(`Invalid or duplicate Cairn markers in ${file}. Check the start and end lines.`);
  }
  if (source.slice(from, to + end.length).replaceAll('\r\n', '\n') !== reminder.replaceAll('\r\n', '\n')) {
    throw Error(`Reminder conflict in ${file}. Compare local edits with the original release before updating OpenSpec Cairn.`);
  }
  return source;
}

function mergeConfig(source) {
  const doc = parseDocument(source);
  if (doc.errors.length || doc.warnings.length) throw Error('Check the YAML syntax in the OpenSpec configuration.');
  if (doc.contents === null) doc.contents = doc.createNode({});
  if (!isMap(doc.contents)) throw Error('The configuration must be a YAML mapping.');
  if (doc.has('store')) throw Error('Cairn requires a local OpenSpec project without a store pointer.');
  let changed = false;
  function collection(parent, key, initial, valid) {
    if (parent.get(key) == null) {
      parent.set(key, doc.createNode(initial));
      changed = true;
    }
    const node = parent.get(key);
    if (!valid(node)) throw Error(`Invalid format for ${key}.`);
    return node;
  }
  const lifecycle = collection(doc, 'lifecycle', {}, isMap);
  const defs = collection(lifecycle, 'actions', {}, isMap);
  const hooks = collection(lifecycle, 'triggers', [], isSeq);
  const existing = doc.toJS().lifecycle;
  for (const [name, definition] of Object.entries(actions)) {
    if (!defs.has(name)) {
      defs.set(name, doc.createNode(definition));
      changed = true;
    } else if (!isDeepStrictEqual(existing.actions[name], definition)) {
      throw Error(`Conflict in lifecycle.actions.${name}. Compare the instructions before installing. To upgrade, ask your agent to update OpenSpec Cairn.`);
    }
  }
  // Fill gaps from right to left so a partial installation keeps the order
  // of each event's actions without moving the project's own triggers.
  for (const [event, required] of Map.groupBy(triggers, t => t.on)) {
    let before = hooks.items.length;
    for (const trigger of required.reverse()) {
      const matches = t => t?.on === event && t.action === trigger.action;
      const index = existing.triggers.findIndex(matches);
      if (index === -1) {
        hooks.items.splice(before, 0, doc.createNode(trigger));
        existing.triggers.splice(before, 0, trigger);
        changed = true;
      } else {
        if (existing.triggers.findLastIndex(matches) !== index || !isDeepStrictEqual(existing.triggers[index], trigger)) {
          throw Error(`Conflicting trigger for ${event} / ${trigger.action}.`);
        }
        if (index >= before) throw Error(`Conflicting Cairn trigger order for ${event}. Check integration/lifecycle.yaml.`);
        before = index;
      }
    }
  }
  return changed ? doc.toString({ lineWidth: 0 }) : source;
}

function exists(path, directory = false) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return false;
  if (directory ? !stat.isDirectory() : !stat.isFile()) throw Error(`Invalid path ${path}. Check the file type and remove any symbolic links.`);
  return true;
}

export function install(dryRun) {
  const hasChanges = exists('openspec', true) && exists('openspec/changes', true);
  const configs = ['openspec/config.yaml', 'openspec/config.yml'].filter(p => exists(p));
  if (!hasChanges && !configs.length) {
    throw Error('Run openspec init first, then run this command from the project root.');
  }
  if (configs.length > 1) throw Error('Keep only one OpenSpec configuration file (config.yaml or config.yml).');
  const config = configs[0] ?? 'openspec/config.yaml';
  const original = configs.length ? readFileSync(config, 'utf8') : '';
  const next = mergeConfig(original);
  exists('openspec/cairn', true);
  const additions = new Map();
  exists('openspec/cairn/templates', true);
  exists('openspec/cairn/skills', true);
  exists('openspec/cairn/skills/cairn-maintain', true);
  exists('openspec/cairn/skills/cairn-architecture', true);
  for (const file of files) {
    const path = 'openspec/cairn/' + file;
    const data = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    if (!exists(path)) additions.set(path, data);
    else if (readFileSync(path, 'utf8') !== data) throw Error(`File conflict at ${path}. The existing file is unchanged. To upgrade, ask your agent to update OpenSpec Cairn.`);
  }
  // Indexes belong to the project. Seed missing ones without comparing or replacing user content.
  exists('docs', true);
  const index = readFileSync(new URL('../openspec/cairn/templates/index.md', import.meta.url), 'utf8');
  for (const [dir, label] of [['docs/wiki', 'Wiki'], ['docs/adr', 'ADR']]) {
    exists(dir, true);
    const file = dir + '/INDEX.md';
    if (!exists(file)) additions.set(file, index.replace('<kind>', label));
  }
  const updates = new Map();
  const instructions = 'AGENTS.md';
  const present = exists(instructions);
  const source = present ? new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(instructions)) : '';
  const merged = mergeReminder(instructions, source);
  if (merged !== source) (present ? updates : additions).set(instructions, merged);
  if (next !== original) (configs.length ? updates : additions).set(config, next);
  for (const path of additions.keys()) console.log('+', path);
  for (const path of updates.keys()) console.log('~', path);
  if (!updates.size && !additions.size) console.log('Cairn is already installed.');
  if (dryRun) return;
  for (const [path, data] of additions) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data, { flag: 'wx' });
  }
  for (const [file, data] of updates) {
    const temp = file + '.' + randomUUID();
    try {
      writeFileSync(temp, data, { flag: 'wx', mode: lstatSync(file).mode });
      renameSync(temp, file);
    } finally {
      rmSync(temp, { force: true });
    }
  }
}
