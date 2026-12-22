#!/usr/bin/env node
// Only the optional installer needs the YAML parser. Checks can run from a single file.
import { lstatSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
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
  find --active <terms>             Search active notes, proposals, designs and tasks
  find --index <terms>              Rank up to five topics using only the two indexes
  note <id>                         Add a decision
  review <id>                       Prepare a retrospective before archiving
  maintain [terms]                  Audit indexes and pages without writing
  evidence <id>                     Inspect evidence paths before archiving
  evidence --archive <archive>      Repeat after moving, include archive commit
  check --pages                     Check pages and indexes independently of active notes
  check [id]                        Check one change or all active records and pages
  draft wiki <topic> <archive> ...  Draft a wiki page
  draft adr <topic> <archive> ...   Draft an architecture decision record

Use an active change name for <id> and a dated directory name for <archive>.
Example — openspec-cairn find --index redis replica
See openspec/cairn/README.md for details.`;
const fields = ['Choice', 'Rationale', 'Alternatives', 'Revisit', 'Evidence'];
const adrHeadings = ['Context', 'Decision', 'Rationale', 'Consequences'];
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
  // Match pasted speaker labels in English and Russian.
  const transcript = /^(?:user|assistant|system|\u043f\u043e\u043b\u044c\u0437\u043e\u0432\u0430\u0442\u0435\u043b\u044c|\u0430\u0441\u0441\u0438\u0441\u0442\u0435\u043d\u0442):\s/im;
  if (credential.test(text) || transcript.test(text)) {
    problem(file, 'Possible secret or chat transcript. Remove sensitive content before sharing.');
  }
  return text;
}

// Index lookups parse Markdown only. Check and maintain also validate the targets.
function readIndex(dir, issue, advisory) {
  const index = dir + '/INDEX.md';
  const active = new Map();
  const history = new Map();
  if (!stat(index)) return { active, history };
  const lines = read(index).split('\n');
  const link = /^\[([^\]]+)\]\(([\p{L}\p{M}\p{N}_.-]+\.md)\)$/u;
  const seen = new Set();
  const adr = dir === pageDirs.adr;
  // Old tables can precede or follow a normal topic row for the same ADR.
  const legacy = new Map();
  function remember(page, terms = []) {
    const file = dir + '/' + page[2];
    if (issue && !stat(file)?.isFile()) issue(index, `Missing page ${file}.`);
    legacy.set(file, [page[1], ...terms].join(' — '));
  }
  const valid = match => match && match[1].trim() && match[1].trim() !== placeholder &&
    match[2].toLowerCase() !== 'index.md';
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].replace(/\s+/g, '');
    const old = header === '|Historicalpage|Currentpage|';
    if (adr && old) {
      advisory?.(index, 'Review legacy ADR links separately. Keep every decision searchable.');
    }
    if (!old && header !== '|Topic|Whentoread|Keywords|') {
      // Read older custom ADR tables without interpreting their other columns.
      if (adr && header.startsWith('|') && /\|(?:status|\u0441\u0442\u0430\u0442\u0443\u0441)\|/i.test(header)) {
        advisory?.(index, 'Review legacy ADR table separately.');
        const columns = lines[i].split('|').map(c => c.trim());
        while (lines[i + 1]?.trimStart().startsWith('|')) {
          const row = lines[++i].split('|').map(v => v.trim());
          const page = row.map(v => link.exec(v)).find(valid);
          if (page) remember(page, row.filter((_, n) => /^(?:Keywords|When to read)$/i.test(columns[n])));
        }
      }
      continue;
    }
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
      if (adr && old) {
        remember(page);
        remember(successor);
        continue;
      }
      if (active.has(file) || history.has(file)) issue?.(index, `Duplicate entry for ${file}.`);
      if (issue && !stat(file)?.isFile()) issue(index, `Missing page ${file}.`);
      if (old) history.set(file, dir + '/' + successor[2]);
      else active.set(file, [page[1], cells[2], cells[3]].join(' — '));
    }
  }
  for (const [file, description] of legacy) {
    if (!active.has(file)) active.set(file, description);
  }
  for (const [file, current] of history) {
    if (!active.has(current)) issue?.(index, `History for ${file} must link directly to an active page.`);
    active.delete(file);
  }
  return { active, history };
}

// A plan may be the only trace of a question that has not been decided yet.
function activeMaterials() {
  const dirs = entries(changes).filter(e => e.isDirectory() && e.name !== 'archive');
  return ['memory', 'proposal', 'design', 'tasks'].map(kind => [
    'Active ' + kind,
    dirs.map(e => `${changes}/${e.name}/${kind}.md`).filter(file => stat(file)?.isFile()),
  ]);
}

// Treat an isolated lookup as a literal fragment. For questions, collect
// evidence per distinct word across both indexes, never from the page bodies.
const questionWords = new Set((
  // Russian function words used only to filter multi-word questions.
  '\u0430 \u0431\u0435\u0437 \u0431\u044b \u0431\u044b\u043b \u0431\u044b\u043b\u0430 ' +
  '\u0431\u044b\u043b\u0438 \u0431\u044b\u043b\u043e \u0431\u0443\u0434\u0435\u0442 \u0432 ' +
  '\u0432\u043e \u0432\u043e\u0442 \u0433\u0434\u0435 \u0434\u043b\u044f \u0434\u043e ' +
  '\u0435\u0433\u043e \u0435\u0441\u043b\u0438 \u0435\u0441\u0442\u044c \u0435\u0449\u0435 ' +
  '\u0436\u0435 \u0437\u0430 \u0437\u0430\u0447\u0435\u043c \u0438 \u0438\u0437 \u0438\u043b\u0438 ' +
  '\u043a\u0430\u043a \u043a\u043e\u0433\u0434\u0430 \u043a\u043e\u0442\u043e\u0440\u044b\u0439 ' +
  '\u043a\u0443\u0434\u0430 \u043b\u0438 \u043c\u043d\u0435 \u043c\u043e\u0436\u043d\u043e ' +
  '\u043c\u043e\u0439 \u043c\u043e\u044f \u043c\u043e\u0438 \u043c\u044b \u043d\u0430 ' +
  '\u043d\u0430\u0434\u043e \u043d\u0435 \u043d\u0435\u0442 \u043d\u043e ' +
  '\u043d\u0443\u0436\u043d\u043e \u043e \u043e\u0442 \u043f\u043e \u043f\u043e\u0441\u043b\u0435 ' +
  '\u043f\u043e\u0447\u0435\u043c\u0443 \u043f\u0440\u0438 \u043f\u0440\u043e \u0441 \u0441\u043e ' +
  '\u0442\u0430\u043a \u0442\u043e \u0442\u043e\u043b\u044c\u043a\u043e \u0443 ' +
  '\u0445\u043e\u0447\u0443 \u0447\u0442\u043e \u044d\u0442\u043e \u044f ' +
  'a an and are as at be can do does for from how i in is it my of on or the this to was what when where why with'
).split(' '));

function normalizeQuery(text) {
  // Fold Cyrillic small letter io to ie in both queries and index rows.
  return text.normalize('NFC').toLowerCase().replaceAll('\u0451', '\u0435');
}

// Keep at least three letters before an inflection. Cyrillic code points
// are written explicitly so visually similar Latin letters cannot match.
const russianEnding = new RegExp(
  '^([\u0430-\u044f]{3,}?)(?:' +
  '\u0438\u044f\u043c\u0438|\u0430\u043c\u0438|\u044f\u043c\u0438|\u044b\u043c\u0438|' +
  '\u0438\u043c\u0438|\u043e\u0433\u043e|\u0435\u0433\u043e|\u043e\u043c\u0443|\u0435\u043c\u0443|' +
  '\u0443\u044e|\u044e\u044e|\u0430\u044f|\u044f\u044f|\u043e\u0435|\u0435\u0435|\u044b\u0435|' +
  '\u0438\u0435|\u044b\u0439|\u0438\u0439|\u043e\u0439|\u0435\u0439|\u043e\u043c|\u0435\u043c|' +
  '\u044b\u043c|\u0438\u043c|\u044b\u0445|\u0438\u0445|\u0430\u0445|\u044f\u0445|\u043e\u0432|' +
  '\u0435\u0432|\u0430\u043c|\u044f\u043c|\u0430\u0442\u044c|\u044f\u0442\u044c|\u0438\u0442\u044c|' +
  '\u0435\u0442\u044c|\u0438\u0442\u0435|\u0430\u0435\u0442|\u0430\u044e\u0442|\u044f\u0435\u0442|' +
  '\u044f\u044e\u0442|\u0430\u043b\u0438|\u0430\u043b\u0430|\u0430\u043b\u043e|\u0430\u043b|' +
  '\u0438\u043b\u0438|\u0438\u043b\u0430|\u0438\u043b\u043e|\u0438\u043b|\u0443\u0442|\u044e\u0442|' +
  '\u0435\u0442|\u0438\u0442|\u0430\u0442|\u044f\u0442|\u0442\u044c|\u0430|\u044f|\u0443|\u044e|' +
  '\u044b|\u0438|\u0435|\u043e|\u044c|\u0439' +
  ')$', 'u'
);

// Only compare ordinary words. A changed digit or separator in a technical
// identifier can name a different API, file or error code.
function wordForm(word) {
  if (/^[\u0430-\u044f]{4,}$/u.test(word)) {
    const stem = word.replace(/(\u0441\u044f|\u0441\u044c)$/u, '').replace(russianEnding, '$1');
    return { word, stem, language: 'ru' };
  }
  if (/^[a-z]{4,}$/.test(word)) {
    return { word, stem: word.replace(/^([a-z]{4,}?)(?:ing|ed|es|s)$/, '$1'), language: 'en' };
  }
}

// One substitution, insertion, deletion or adjacent transposition.
function nearSpelling(a, b) {
  if (a.length > b.length) return nearSpelling(b, a);
  if (a.length < 5 || b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function relatedWord(query, candidate) {
  if (query.language !== candidate.language) return 0;
  if (query.stem === candidate.stem) return 0.85;
  const a = query.word, b = candidate.word;
  if (nearSpelling(a, b)) return 0.65;
  // Weaker support for related verb/noun forms. Avoid tiny common prefixes.
  if (query.language === 'ru') {
    const length = Math.max(5, Math.ceil(0.65 * Math.max(a.length, b.length)));
    if (Math.min(a.length, b.length) >= length && a.slice(0, length) === b.slice(0, length)) return 0.45;
  }
  return 0;
}

function indexedMatches(words) {
  const clean = normalizeQuery(words.join(' '));
  const parts = clean.match(/[\p{L}\p{M}\p{N}_]+(?:[./:-][\p{L}\p{M}\p{N}_]+)*(?:\+\+|#)?/gu) ?? [];
  if (!parts.length) throw Error('Supply search terms after --index.');
  const question = parts.length > 1;
  const cues = parts.filter(word => !questionWords.has(word));
  const terms = [...new Set(question ? cues : parts)];
  const rows = [];
  for (const dir of Object.values(pageDirs)) {
    for (const [file, description] of readIndex(dir).active) {
      const text = normalizeQuery(path.basename(file, '.md') + ' ' + description);
      const tokens = new Set(text.match(/[\p{L}\p{M}\p{N}_]+/gu));
      const forms = question ? [...tokens].map(wordForm).filter(Boolean) : [];
      rows.push({ file, description, text, tokens, forms, score: 0, matched: 0, exact: false });
    }
  }
  for (const term of terms) {
    const form = question && wordForm(term);
    const matches = [];
    for (const row of rows) {
      let strength = row.tokens.has(term) ? 1 : 0;
      if (!strength && (!question || term.length > 2) && row.text.includes(term)) {
        strength = /[./:+#-]/.test(term) ? 1 : 0.55;
      }
      if (form && strength < 1) {
        for (const candidate of row.forms) strength = Math.max(strength, relatedWord(form, candidate));
      }
      if (strength) matches.push({ row, strength });
    }
    // A word shared by almost every page is a weak clue. Repeating the
    // same keyword in several columns never increases its contribution.
    const weight = Math.log((rows.length + 1) / (matches.length + 0.5));
    for (const { row, strength } of matches) {
      row.score += strength * weight;
      row.matched++;
      if (strength === 1) row.exact = true;
    }
  }
  // For a longer question, require some corroboration before suggesting
  // pages solely on approximate spelling. Keep fragments usable on retry.
  if (terms.length >= 3 && !rows.some(r => r.exact || r.matched >= 2)) return [];
  return rows.filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
    .map(r => `${r.file}  ${r.description.slice(0, 200)}`);
}

function find(words) {
  if (words[0] === '--index') {
    console.log(indexedMatches(words.slice(1)).join('\n') || 'No indexed matches.');
    return;
  }
  const activeOnly = words[0] === '--active';
  const parts = (activeOnly ? words.slice(1) : words).flatMap(w => w.toLowerCase().split(/\s+/));
  const terms = [...new Set(parts.filter(Boolean))];
  if (activeOnly && !terms.length) throw Error('Supply search terms after --active.');
  const matches = [];
  const scoreOf = text => terms.filter(t => text.includes(t)).length;
  const history = activeOnly ? new Map() : readIndex(pageDirs.wiki).history;
  const groups = activeOnly ? activeMaterials() : [
    ['Wiki', pages('wiki')], ['ADR', pages('adr')], ['Active', records(changes)], ['Archive', records(archive)],
  ];
  for (const [kind, files] of groups) {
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
// Treat note contents strictly as data. Git pathspecs are literal, even for
// filenames containing wildcard characters or shell metacharacters.
function git(...args) {
  const result = spawnSync('git', ['--literal-pathspecs', ...args], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout : undefined;
}

function evidence(...args) {
  const archived = args[0] === '--archive';
  if (archived) args.shift();
  if (args.length !== 1) throw Error('Expected evidence <id> or evidence --archive <dated-directory>.');
  const file = archived ? archive + '/' + id(args[0]) + '/memory.md' : active(args[0]);
  const body = read(file);
  const phase = archived ? 'after archive' : 'before archive';
  const head = git('rev-parse', '--verify', 'HEAD')?.trim();
  // A shallow boundary can look like the addition of every file in the tree.
  let added;
  if (archived && head && git('rev-parse', '--is-shallow-repository')?.trim() === 'false') {
    const revisions = git('log', '--no-renames', '--diff-filter=A', '--format=%H', '--', file)?.trim();
    if (revisions && !revisions.includes('\n')) added = revisions;
  }
  function inTree(rev, target) {
    if (!rev) return 'unknown';
    const entry = git('ls-tree', '-z', rev, '--', target);
    if (entry === undefined) return 'unknown';
    return /^100[0-7]{3} blob /.test(entry) ? 'present' : 'absent';
  }
  let count = 0;
  let problems = 0;
  for (const section of body.split(/^## /m).slice(1)) {
    const [title, ...lines] = section.split('\n');
    const report = (message, failed = true) => {
      console.log(`[${phase}] ${file} — ${title} — ${message}`);
      if (failed) problems++;
    };
    const evidenceLines = lines.filter(line => line.startsWith('- Evidence — '));
    if (title.startsWith('Decision') && evidenceLines.length !== 1) report('Expected one Evidence field.');
    for (const field of evidenceLines) {
      const paths = evidencePaths(field);
      if (!paths.length || field.split('`').length !== paths.length * 2 + 1) report('Invalid Evidence path delimiters.');
      for (const ref of paths) {
        count++;
        let target, exists;
        try {
          target = evidenceTarget(file, ref);
          exists = stat(target)?.isFile();
        } catch (error) {
          report(`${ref} — ${error.message}`);
          continue;
        }
        const committed = inTree(head, target);
        const index = git('ls-files', '--stage', '-z', '--', target);
        const tracked = index?.split('\0').some(row =>
          /^100[0-7]{3} \w+ 0\t/.test(row) && row.slice(row.indexOf('\t') + 1) === target);
        let staged = index === undefined ? 'unknown' : tracked ? 'present' : 'absent';
        if (tracked && committed !== 'present') {
          // ls-files also lists intent-to-add entries, which a commit omits.
          const delta = git('diff', '--cached', '--no-ext-diff', '--ita-invisible-in-index', '--name-only', '-z', '--', target);
          if (delta === undefined) staged = 'unknown';
          else if (!delta.split('\0').includes(target)) staged = 'absent';
        }
        const original = archived ? ` archive=${inTree(added, target)} (${added ?? 'unverified'})` : '';
        report(`${ref} — worktree=${exists ? 'present' : 'absent'} index=${staged} HEAD=${committed}${original}`,
          !exists || staged !== 'present');
      }
    }
  }
  if (!count) problem(file, 'No Evidence paths found.');
  if (problems) process.exitCode = 1;
}

function evidencePaths(field) {
  return [...field.matchAll(/`([^`]+)`/g)].map(m => m[1]);
}
function evidenceTarget(file, ref) {
  if (ref.startsWith(path.dirname(file) + '/')) {
    problem(file, 'Use ./ for change artifacts so paths still work after archiving.');
  }
  const target = ref.startsWith('./') ? path.dirname(file) + '/' + ref.slice(2) : ref;
  if (target === file) problem(file, `Invalid evidence file ${ref}.`);
  return target;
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
      const paths = evidencePaths(values[0]);
      if (!paths.length || values[0].split('`').length !== paths.length * 2 + 1) {
        problem(file, 'Enclose each evidence file path in its own backticks.');
      }
      for (const ref of paths) {
        if (!stat(evidenceTarget(file, ref))?.isFile()) problem(file, `Missing or invalid evidence file ${ref}.`);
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
// A citation in an immutable ADR may predate the change's move to the archive.
function relocated(target) {
  const match = /^openspec\/changes\/([a-z0-9-]+)\/(.+)$/.exec(target);
  if (!match || match[1] === 'archive') return;
  const candidates = entries(archive)
    .filter(e => e.isDirectory() && /^\d{4}-\d\d-\d\d-/.test(e.name) && e.name.slice(11) === match[1])
    .map(e => archive + '/' + e.name + '/' + match[2]).filter(f => stat(f)?.isFile());
  if (candidates.length === 1) return candidates[0];
}

// A managed map can predate every OpenSpec change. Its evidence is local.
function checkArchitecture(file, body) {
  const start = '<!-- cairn:architecture:start -->';
  const end = '<!-- cairn:architecture:end -->';
  const lines = body.split('\n');
  const first = lines.indexOf(start);
  const last = lines.indexOf(end);
  if (first < 0 || last <= first || body.match(/<!--\s*cairn:architecture/gi)?.length !== 2) {
    problem(file, 'Invalid or duplicate architecture markers.');
  }
  const region = lines.slice(first + 1, last).join('\n');
  if (!/^# \S/m.test(region) || region.includes(placeholder)) problem(file, 'Complete the architecture template.');
  const sections = region.split(/^## /m).slice(1);
  for (const heading of ['When to use this', 'Limitations and verification', 'Sources']) {
    if (sections.filter(s => s.startsWith(heading + '\n')).length !== 1) {
      problem(file, 'Include “' + heading + '” once.');
    }
  }
  if (sections.some(s => !s.slice(s.indexOf('\n') + 1).trim() || !s.includes('\n'))) {
    problem(file, 'Remove or fill empty architecture sections.');
  }
  const links = /\]\(([^\s)#?]+)(?:[?#][^)\n]*)?\)/g;
  const sources = sections.find(s => s.startsWith('Sources\n'));
  if (!sources.match(links)) problem(file, 'Include local evidence under Sources.');
  for (const [, href] of region.matchAll(links)) {
    const ref = decodeURIComponent(href);
    const target = path.join(path.dirname(file), ref);
    if (path.isAbsolute(ref) || /[:\\]/.test(ref) || target.startsWith('../') ||
        target === file || !stat(target)?.isFile()) {
      problem(file, 'Check the relative architecture link to a project file.');
    }
  }
  return true;
}

function checkPage(file, body = read(file)) {
  // Shared documentation directories may contain unrelated project pages.
  const adr = path.dirname(file) === pageDirs.adr;
  if (!adr && /<!--\s*cairn:architecture/i.test(body)) return checkArchitecture(file, body);
  const headings = [...adrHeadings, 'Sources'];
  const sources = [...body.matchAll(/\]\(((?:\.\.\/)*(?:openspec\/)?changes\/((?:archive\/)?[^/)\n]+)\/([^#)\n]+))(?:#[^)\n]*)?\)/g)];
  // Context / Decision / Consequences also occur in unrelated ADR formats.
  const structured = adr && (adrHeadings.every(h => body.includes('\n## ' + h + '\n')) ||
    (sources.length && body.includes('\n## Sources\n') && adrHeadings.filter(h => body.includes('\n## ' + h + '\n')).length >= 3));
  if (!structured && !sources.length && !/^(?:## Limitations and verification$|- Revisit — )/m.test(body)) return false;
  if (!/^# \S/m.test(body) || /^# …\s*$|^…\s*$|^- … — |^-.+ — …\s*$/m.test(body)) problem(file, 'Complete the template.');
  if (!sources.length) problem(file, 'Link to an archived record or other original change evidence.');
  if (structured) {
    const sections = body.split(/^## /m).slice(1);
    for (const heading of headings) {
      const blocks = sections.filter(s => s.startsWith(heading + '\n'));
      if (blocks.length !== 1 || !blocks[0].slice(heading.length).trim()) problem(file, `Complete “${heading}” once.`);
    }
  }
  for (const [, link, name, artifact] of sources) {
    const record = changes + '/' + name + '/' + artifact;
    if (link !== path.relative(path.dirname(file), record)) problem(file, 'Use a relative link to openspec/changes/.');
    if (stat(record)?.isFile() || (adr && relocated(record))) continue;
    if (name.startsWith('archive/')) problem(file, `Missing archive record for ${name.slice(8)} — ${artifact}.`);
    problem(file, `Check moved or missing source ${record}.`);
  }
  return true;
}
function check(name) {
  const pagesOnly = name === '--pages';
  const files = pagesOnly ? [] : name ? [active(name)].filter(f => stat(f)) : records(changes);
  for (const file of files) checkRecord(file);
  const docs = [];
  if (!name || pagesOnly) {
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
    const { active, history } = readIndex(dir, issue, issue);
    historical += history.size;
    for (const file of pages(kind).sort()) {
      if (history.has(file)) continue;
      const description = (file + ' ' + (active.get(file) ?? '')).toLowerCase();
      if (terms.length && !terms.some(t => description.includes(t))) continue;
      const body = read(file);
      if (kind === 'adr' && /^(?:#+ |[-*] )?(?:status|\u0441\u0442\u0430\u0442\u0443\u0441)(?:\s|:)/im.test(body)) {
        issue(file, 'Review legacy metadata against original evidence. Preserve the file.');
      }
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
          const moved = relocated(target);
          if (moved) issue(file, `Source now at ${moved}. ${kind === 'adr' ? 'Preserve the ADR.' : 'Propose a link update.'}`);
          else issue(file, `Check local link on line ${body.slice(0, match.index).split('\n').length}.`);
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
  if (!terms.length) {
    for (const dir of [archive, changes, 'openspec/specs']) {
      for (const entry of entries(dir).filter(e => e.isDirectory() && !(dir === changes && e.name === 'archive'))) {
        const folder = dir + '/' + entry.name;
        const artifact = dir === 'openspec/specs' ? 'spec.md' : 'memory.md';
        console.log(`Inventory — ${folder} (${artifact} ${stat(folder + '/' + artifact)?.isFile() ? 'present' : 'missing'}, content unreviewed)`);
      }
    }
    for (const kind of Object.keys(pageDirs)) {
      for (const page of pages(kind)) console.log('Inventory — ' + page);
    }
  }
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
  if (stat(file)) problem(file, 'This page already exists. Check for an existing answer before adding another page.');
  const sources = [...new Set(names)].map(name => {
    const record = archive + '/' + id(name) + '/memory.md';
    checkRecord(record);
    return `- … — [${name}](${path.relative(dir, record)})`;
  });
  const content = kind === 'adr'
    ? adrHeadings.map(h => `## ${h}\n\n…\n`).join('\n')
    : '## When to use this\n\n…\n\n## Limitations and verification\n\n…\n';
  if (!stat(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(file, `# …\n\n${content}\n## Sources\n\n${sources.join('\n')}\n`, { flag: 'wx' });
  if (kind === 'adr') console.log('Describe one choice already made. Cite the exact decision and evidence of its reason.');
  console.log('In Sources name the exact section and include the verified revision when available.');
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
  else if (command === 'evidence') evidence(...args);
  else if (command === 'check' && args.length <= 1) check(...args);
  else if (['note', 'review'].includes(command) && args.length === 1) edit(args[0], command === 'review');
  else throw Error(usage);
} catch (error) {
  console.error('Cairn:', error.message);
  process.exitCode = 1;
}
