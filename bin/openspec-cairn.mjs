#!/usr/bin/env node
// Only the optional installer needs the YAML parser. Checks can run from a single file.
import { lstatSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { posix as path } from 'node:path';

const pageDirs = { wiki: 'docs/wiki', adr: 'docs/adr' };
const changes = 'openspec/changes';
const archive = changes + '/archive';
const usage = `OpenSpec Cairn · project memory

openspec-cairn <command>

  init --dry-run                    Preview changes without writing files
  init                              Install the Markdown guides and templates

  find [terms]                      Search records or list them all
  find --index <terms>              Rank up to five topics using only the two indexes
  note <id>                         Add a decision
  review <id>                       Prepare a retrospective before archiving
  maintain [terms]                  Audit indexes and pages without writing
  check [id]                        Check one change or all active records and pages
  draft wiki <topic> <archive> ...  Draft a wiki page
  draft adr <topic> <archive> ...   Draft an architecture decision record

Use an active change name for <id> and a dated directory name for <archive>.
Example — openspec-cairn find --index redis replica
See openspec/cairn/README.md for details.`;
const fields = ['Choice', 'Rationale', 'Alternatives', 'Revisit', 'Evidence'];
const reviewFields = ['OpenSpec', 'Code', 'Tests', 'Review', 'Conclusion'];
const reviewTitle = 'Retrospective';
const reviewHeading = '## ' + reviewTitle;
const placeholder = '…';

function id(name) {
  if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name === 'archive') {
    throw Error('Use a kebab-case identifier. The name "archive" is reserved.');
  }
  return name;
}

// Never traverse symlinks, including those in a parent directory.
function stat(file) {
  let current = '';
  for (const part of file.split('/')) {
    if (!part || part === '.' || part === '..' || /[\\:\0]/.test(part)) throw Error('Invalid path.');
    current = current ? current + '/' + part : part;
    const info = lstatSync(current, { throwIfNoEntry: false });
    if (!info) return;
    if (info.isSymbolicLink()) throw Error(`Symbolic links are not allowed (${current}).`);
    if (current === file) return info;
  }
}
function isProjectRoot() {
  // Git omits the empty changes directory on a fresh checkout.
  const dir = stat(changes);
  if (dir) return dir.isDirectory();
  return stat('openspec/config.yaml')?.isFile() || stat('openspec/config.yml')?.isFile();
}
function entries(dir) {
  return stat(dir) ? readdirSync(dir, { withFileTypes: true }) : [];
}
function records(dir) {
  return entries(dir).filter(e => e.isDirectory() && e.name !== 'archive')
    .map(e => dir + '/' + e.name + '/memory.md').filter(f => stat(f)?.isFile());
}
function pages(kind) {
  const dir = pageDirs[kind];
  return entries(dir).filter(e => e.isFile() && e.name.endsWith('.md') && e.name.toLowerCase() !== 'index.md')
    .map(e => dir + '/' + e.name);
}
function read(file) {
  if (!stat(file)?.isFile()) throw Error(`File not found — ${file}.`);
  const text = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  // Catch common accidental pastes without printing the suspect value.
  const credential = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?)[\w-]{20,}|\bBearer\s+[\w.~-]{16,}/i;
  const transcript = /^(?:user|assistant|system|пользователь|ассистент):\s/im;
  if (credential.test(text) || transcript.test(text)) {
    problem(file, 'Possible secret or chat transcript. Remove sensitive content before sharing.');
  }
  return text;
}

// Index lookups parse Markdown only. Check and maintain also validate the targets.
function readIndex(dir, issue) {
  const index = dir + '/INDEX.md';
  const active = new Map();
  const history = new Map();
  if (!stat(index)) return { active, history };
  const lines = read(index).split('\n');
  const link = /^\[([^\]]+)\]\(([\p{L}\p{M}\p{N}_.-]+\.md)\)$/u;
  const seen = new Set();
  const valid = match => match && match[1].trim() && match[1].trim() !== placeholder &&
    match[2].toLowerCase() !== 'index.md';
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].replace(/\s+/g, '');
    const old = header === '|Historicalpage|Currentpage|';
    if (!old && header !== '|Topic|Whentoread|Keywords|') continue;
    if (seen.has(header)) issue?.(index, 'Duplicate index table.');
    seen.add(header);
    const divider = lines[i + 1]?.trim().split('|').slice(1, -1) ?? [];
    if (divider.length !== (old ? 2 : 3) || divider.some(c => !/^:?-+:?$/.test(c.trim()))) {
      issue?.(index, 'Add a Markdown table separator below the topic headings.');
      continue;
    }
    i++;
    while (lines[i + 1]?.trimStart().startsWith('|')) {
      const cells = lines[++i].trim().split('|').map(cell => cell.trim());
      const page = link.exec(cells[1]);
      const successor = old && link.exec(cells[2]);
      if (cells.length !== (old ? 4 : 5) || cells.at(-1) || !valid(page) ||
          (old ? !valid(successor) : cells.slice(2, 4).some(v => !v || v === placeholder))) {
        issue?.(index + ':' + (i + 1), 'Invalid topic or history row. Use links to sibling Markdown files.');
        continue;
      }
      const file = dir + '/' + page[2];
      if (active.has(file) || history.has(file)) issue?.(index, `Duplicate entry for ${file}.`);
      if (issue && !stat(file)?.isFile()) issue(index, `Missing page ${file}.`);
      if (old) history.set(file, dir + '/' + successor[2]);
      else active.set(file, [page[1], cells[2], cells[3]].join(' — '));
    }
  }
  for (const [file, current] of history) {
    if (!active.has(current)) issue?.(index, `History for ${file} must link directly to an active page.`);
    active.delete(file);
  }
  return { active, history };
}

function find(words) {
  const indexed = words[0] === '--index';
  if (indexed) words = words.slice(1);
  const terms = [...new Set(words.flatMap(w => w.toLowerCase().split(/\s+/)).filter(Boolean))];
  if (indexed && !terms.length) throw Error('Supply search terms after --index.');
  const matches = [];
  const scoreOf = text => terms.filter(t => text.includes(t)).length;
  if (indexed) {
    for (const dir of Object.values(pageDirs)) {
      for (const [file, description] of readIndex(dir).active) {
        const score = scoreOf((path.basename(file, '.md') + ' ' + description).toLowerCase());
        if (score) matches.push({ score, result: `${file}  ${description.slice(0, 200)}` });
      }
    }
    matches.sort((a, b) => b.score - a.score);
    console.log(matches.slice(0, 5).map(m => m.result).join('\n') || 'No indexed matches.');
    return;
  }
  const history = new Map(Object.values(pageDirs).flatMap(dir => [...readIndex(dir).history]));
  for (const [kind, files] of [['Wiki', pages('wiki')], ['ADR', pages('adr')],
    ['Active', records(changes)], ['Archive', records(archive)]]) {
    for (const file of files) {
      const body = read(file);
      const text = (file + '\n' + body).toLowerCase();
      const score = scoreOf(text);
      if (terms.length && !score) continue;
      const lines = body.split('\n');
      const index = Math.max(0, lines.findIndex(line => terms.some(t => line.toLowerCase().includes(t))));
      const label = history.has(file) ? 'History → ' + history.get(file) : kind;
      matches.push({ score, result: `[${label}] ${file}:${index + 1}  ${lines[index].slice(0, 200)}` });
    }
  }
  matches.sort((a, b) => b.score - a.score);
  console.log(matches.map(m => m.result).join('\n') || 'No matches.');
}

function template(labels) {
  return labels.map(label => `- ${label} — ${placeholder}\n`).join('');
}
function active(name) {
  const dir = changes + '/' + id(name);
  if (!stat(dir)?.isDirectory()) throw Error(`No active change named ${name}.`);
  return dir + '/memory.md';
}
function edit(name, review) {
  const file = active(name);
  const exists = stat(file);
  const old = exists ? read(file) : '';
  if (review && !old) return console.log('No notes found. Skip the record if there is nothing new to capture.');
  const lines = old.split('\n');
  const reviewIndex = lines.indexOf(reviewHeading);
  const reviewed = reviewIndex >= 0;
  if (reviewed && review) return console.log(`Update the existing retrospective in ${file}.`);
  const section = review ? reviewHeading : '## Decision — …';
  const block = '\n' + section + '\n\n' + template(review ? reviewFields : fields);
  let body = old || `# Decisions — ${name}\n`;
  if (reviewed) {
    lines.splice(reviewIndex, 0, block);
    body = lines.join('\n');
    // Keep the earlier conclusion for the author to reconcile.
    body = body.replace(/^- Conclusion — (?!…)(.+)$/m, '- Conclusion — …\n  Previous conclusion — $1');
  } else body += block;
  writeFileSync(file, body, { flag: exists ? 'w' : 'wx' });
  console.log(`Complete ${file}. Replace each “…” and check for secrets and chat transcripts.`);
}

function problem(file, message) {
  throw Error(`${file} — ${message}`);
}
function checkFields(file, section, labels) {
  const lines = section.split('\n');
  for (const label of labels) {
    const prefix = '- ' + label + ' — ';
    const values = lines.filter(l => l.startsWith(prefix)).map(l => l.slice(prefix.length).trim());
    if (values.length !== 1 || !values[0] || values[0] === placeholder) {
      problem(file, `Fill in “${label}” once in “${lines[0]}”.`);
    }
    if (label === 'Evidence') {
      const paths = [...values[0].matchAll(/`([^`]+)`/g)].map(m => m[1]);
      if (!paths.length) problem(file, 'Enclose at least one evidence file path in backticks.');
      for (const ref of paths) {
        if (ref.startsWith(path.dirname(file) + '/')) {
          problem(file, 'Use ./ for change artifacts so paths still work after archiving.');
        }
        const target = ref.startsWith('./') ? path.dirname(file) + '/' + ref.slice(2) : ref;
        if (target === file || !stat(target)?.isFile()) problem(file, `Missing or invalid evidence file ${ref}.`);
      }
    }
  }
}
function checkRecord(file) {
  const sections = read(file).split(/^## /m).slice(1);
  const review = sections.pop();
  if (!review?.startsWith(reviewTitle + '\n') || !sections.length) problem(file, 'Include a decision and a final retrospective.');
  for (const section of sections) {
    if (!/^Decision — (?!…\s*(?:\n|$))\S/.test(section)) problem(file, 'Give each decision a title.');
    checkFields(file, section, fields);
  }
  checkFields(file, review, reviewFields);
}
function checkPage(file, body = read(file)) {
  // Shared documentation directories may contain unrelated project pages.
  const sources = [...body.matchAll(/\]\(((?:\.\.\/)*(?:openspec\/)?changes\/archive\/([^/)\n]+)\/memory\.md)\)/g)];
  if (!sources.length && !/^(?:## Limitations and verification$|- Revisit — )/m.test(body)) return false;
  if (!/^# \S/m.test(body) || /^# …\s*$|^…\s*$|^-.+ — …\s*$/m.test(body)) problem(file, 'Complete the template.');
  if (!sources.length) problem(file, 'Link to an archived record.');
  for (const [, link, name] of sources) {
    const record = archive + '/' + name + '/memory.md';
    if (link !== path.relative(path.dirname(file), record)) problem(file, 'Use a relative link to openspec/changes/archive/.');
    if (!stat(record)?.isFile()) problem(file, `Missing archive record for ${name}.`);
  }
  return true;
}
function check(name) {
  const files = name ? [active(name)].filter(f => stat(f)) : records(changes);
  for (const file of files) checkRecord(file);
  const docs = [];
  if (!name) {
    for (const [kind, dir] of Object.entries(pageDirs)) {
      const { active, history } = readIndex(dir, problem);
      for (const file of pages(kind)) {
        if (!checkPage(file)) continue;
        if (!active.has(file) && !history.has(file)) problem(file, `Add a topic row in ${dir}/INDEX.md.`);
        docs.push(file);
      }
    }
  }
  console.log(`Records checked — ${files.length}. Pages checked — ${docs.length}.`);
}

// Advisory inventory only. Semantic review and approved edits belong to the agent.
function maintain(args) {
  const terms = args.filter(a => a !== '--dry-run').flatMap(a => a.toLowerCase().split(/\s+/)).filter(Boolean);
  if (terms.some(t => t.startsWith('-'))) throw Error('Use maintain [terms] for a read-only audit.');
  const findings = new Set();
  const issue = (file, message) => findings.add(`${file} — ${message}`);
  const groups = new Map();
  const sizes = [];
  let historical = 0;
  for (const [kind, dir] of Object.entries(pageDirs)) {
    const { active, history } = readIndex(dir, issue);
    historical += history.size;
    for (const file of pages(kind).sort()) {
      if (history.has(file)) continue;
      const description = (file + ' ' + (active.get(file) ?? '')).toLowerCase();
      if (terms.length && !terms.some(t => description.includes(t))) continue;
      const body = read(file);
      sizes.push({ file, words: body.match(/\S+/g)?.length ?? 0 });
      if (!active.has(file)) issue(file, 'Review for indexing.');
      try {
        checkPage(file, body);
      } catch (error) {
        findings.add(error.message);
      }
      for (const match of body.matchAll(/\]\(([^\s)#?]+)(?:[?#][^)]*)?\)/g)) {
        const href = match[1];
        if (/^(?:[a-z][\w+.-]*:|\/)/i.test(href)) continue;
        const target = path.join(dir, href).replace(/\/$/, '');
        if (target === '.') continue;
        if (target.startsWith('../') || target === '..' || !stat(target)) {
          issue(file, `Check local link on line ${body.slice(0, match.index).split('\n').length}.`);
        }
      }
      const title = body.match(/^# (.+)$/m)?.[1].trim().toLowerCase();
      const content = body.split(/^## Sources\s*$/m)[0].replace(/^# .+$/m, '').replace(/\s+/g, ' ').trim();
      const keys = [];
      if (title && title !== placeholder) keys.push('title/' + title);
      if (kind === 'wiki' && content && !content.includes(placeholder)) {
        keys.push('text/' + createHash('sha256').update(content).digest('hex'));
      }
      for (const key of keys) {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(file);
      }
    }
  }
  for (const [key, files] of groups) {
    if (files.length > 1) findings.add(`Compare matching ${key.split('/')[0]} — ${files.join(', ')}`);
  }
  console.log('Knowledge maintenance report (read-only)');
  console.log(`Pages reviewed — ${sizes.length}. Historical entries skipped — ${historical}.`);
  if (terms.length) console.log('Page scope — matching paths or index entries. Index checks cover both tables.');
  for (const finding of findings) console.log('- ' + finding);
  if (!findings.size) console.log('No structural findings in scope.');
  for (const { file, words } of sizes.sort((a, b) => b.words - a.words).slice(0, 5)) {
    console.log(`Size — ${file} (${words} words)`);
  }
  console.log('Verify claims and conflicts with the Maintain skill before proposing edits. No files changed.');
}

function draft(kind, slug, ...names) {
  if (!Object.hasOwn(pageDirs, kind) || !names.length) throw Error(usage);
  if (slug === 'index') throw Error('The topic "index" is reserved for INDEX.md.');
  const dir = pageDirs[kind];
  const file = dir + '/' + id(slug) + '.md';
  if (stat(file)) problem(file, 'This page already exists. Edit it directly.');
  const sources = [...new Set(names)].map(name => {
    const record = archive + '/' + id(name) + '/memory.md';
    checkRecord(record);
    return `- [${name}](${path.relative(dir, record)})`;
  });
  const content = kind === 'adr'
    ? template(['Status', 'Context', ...fields.slice(0, -1), 'Consequences'])
    : '## When to use this\n\n…\n\n## Limitations and verification\n\n…\n';
  if (!stat(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(file, `# …\n\n${content}\n## Sources\n\n${sources.join('\n')}\n`, { flag: 'wx' });
  console.log(`Complete ${file}, verify its sources and add one topic row in ${dir}/INDEX.md.`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (!command || command === '--help') console.log(usage);
  else if (command === 'init') {
    if (args.length > 1 || (args.length === 1 && args[0] !== '--dry-run')) {
      throw Error('Expected openspec-cairn init [--dry-run].');
    }
    const { install } = await import('./install.mjs');
    install(args.length === 1);
  } else if (!isProjectRoot()) throw Error('Run from the OpenSpec project root.');
  else if (command === 'find') find(args);
  else if (command === 'maintain') maintain(args);
  else if (command === 'draft') draft(...args);
  else if (command === 'check' && args.length <= 1) check(...args);
  else if (['note', 'review'].includes(command) && args.length === 1) edit(args[0], command === 'review');
  else throw Error(usage);
} catch (error) {
  console.error('Cairn:', error.message);
  process.exitCode = 1;
}
