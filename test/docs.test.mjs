import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, posix } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const prose = file => read(file).replace(/^```[^\n]*\n[\s\S]*?^```$/gm, '');
const pkg = JSON.parse(read('package.json'));
const files = new Set(['README.md', 'LICENSE', ...pkg.files]);
const reminder = 'integration/agent-instructions.md';
const pages = [...files].filter(file => file.endsWith('.md') && file !== reminder && !file.endsWith('/SKILL.md') && !file.includes('/templates/'));
const isRussian = file => file.endsWith('.ru.md');
const translation = file => isRussian(file)
  ? file.replace(/\.ru\.md$/, '.md')
  : file.replace(/\.md$/, '.ru.md');

// Look up translated sections by their counterpart in the English guide.
function section(file, title) {
  const split = path => read(path).split(/^## /m).slice(1);
  const original = split(isRussian(file) ? translation(file) : file);
  const localized = split(file);
  assert.equal(localized.length, original.length, file);
  const i = original.findIndex(block => block.startsWith(title + '\n'));
  assert.ok(i >= 0, title);
  return localized[i];
}

test('both installation guides ship with matching release prompts', () => {
  const github = new URL(pkg.homepage).pathname;
  const tag = 'v' + pkg.version;
  for (const suffix of ['.md', '.ru.md']) {
    const install = 'INSTALL' + suffix;
    const home = read('README' + suffix);
    assert.ok(files.has(install));
    assert.ok(home.includes(`Read ${install} inside the archive`));
    assert.ok(home.includes(`https://raw.githubusercontent.com${github}/${tag}/${install}`));
    assert.ok(read(install).includes(`https://raw.githubusercontent.com${github}/${tag}/`));
    assert.ok(home.includes(`${pkg.name}-${pkg.version}.zip`));
    assert.ok(read('docs/commands' + suffix).includes(`${pkg.name}-${pkg.version}.tgz`));
  }
});

test('the installed reminder leads to versioned, agent-only updates in both languages', () => {
  const tag = 'v' + pkg.version;
  const github = new URL(pkg.homepage).pathname;
  assert.ok(read(reminder).includes('“Update OpenSpec Cairn”, follow “Update” in `openspec/cairn/README.md`'));
  for (const suffix of ['.md', '.ru.md']) {
    const home = read('README' + suffix);
    const guide = read('openspec/cairn/README' + suffix);
    const instructions = section('INSTALL' + suffix, 'Update an existing installation');
    const update = instructions.split('\n')[0];
    assert.ok(home.includes('\nUpdate OpenSpec Cairn.\n'));
    assert.ok(home.includes('Update OpenSpec Cairn from the provided ZIP.'));
    assert.ok(guide.includes('**OpenSpec Cairn ' + tag + '**'));
    assert.ok(section('openspec/cairn/README' + suffix, 'Update').includes(update));
    assert.ok(guide.includes(`https://api.github.com/repos${github}/releases/latest`));
    assert.ok(guide.includes(`https://raw.githubusercontent.com${github}/<tag>/INSTALL${suffix}`));
    assert.ok(guide.includes(update));
    for (const item of ['**' + tag + '**', 'docs/wiki/', 'docs/adr/', 'openspec/changes/']) {
      assert.ok(instructions.includes(item), item);
    }
  }
});

test('each page links directly to its translation below the title', () => {
  for (const file of pages) {
    const other = translation(file);
    assert.ok(files.has(other), `Missing ${other}`);
    const link = isRussian(file) ? '[English]' : '[Russian]';
    assert.ok(read(file).split('\n')[2].includes(`${link}(${basename(other)})`), file);
  }
});

test('English and Russian guides link to the same resources', () => {
  const targets = file => [...prose(file).matchAll(/\]\(([^)]+)\)/g)]
    .map(([, url]) => url.split('#')[0].replace(/\.ru\.md$/, '.md')).sort();
  for (const file of pages.filter(isRussian)) {
    assert.deepEqual(targets(file), targets(translation(file)), file);
  }
});

test('documentation links resolve in the package and preserve the selected language', () => {
  for (const file of pages) {
    const markdown = prose(file);
    for (const [, url] of markdown.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(url)) continue;
      const [path, anchor] = url.split('#');
      const target = path ? posix.join(dirname(file), path) : file;
      assert.ok(files.has(target), `${file} → ${url}`);
      if (pages.includes(target) && target !== translation(file)) {
        assert.equal(isRussian(file), isRussian(target), `${file} → ${url}`);
      }
      const body = prose(target);
      if (anchor) {
        const ids = [...body.matchAll(/^#+ (.+)$/gm)].map(([, heading]) =>
          heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replaceAll(' ', '-'));
        assert.ok(ids.includes(anchor), `${file} → ${url}`);
      }
    }
  }
});

test('both guides preserve English template structure while allowing localized content', () => {
  function examples(file) {
    return [...read(file).matchAll(/^```(md|text|sh|yaml)\n([\s\S]*?)^```$/gm)]
      .map(([, type, body]) => {
        if (type === 'md' && file.startsWith('docs/guide.')) {
          return body.replace(/^\| \[.+?\]\(catalog-cache\.md\) \| .+? \| .+? \|$/gm, '| […](catalog-cache.md) | … | … |')
            .replace(/^(## Decision|- [A-Za-z]+) — .+$/gm, '$1 — …');
        }
        return body.replaceAll('INSTALL.ru.md', 'INSTALL.md');
      });
  }
  for (const file of pages.filter(isRussian)) {
    const blocks = examples(file);
    assert.doesNotMatch(blocks.join('\n'), /\p{Script=Cyrillic}/u, file);
    assert.deepEqual(blocks, examples(translation(file)), file);
  }
});

test('base instructions are complete and never invoke the optional CLI', () => {
  const artifacts = [...files].filter(f => f.startsWith('openspec/cairn/'));
  assert.equal(artifacts.length, 10);
  for (const path of artifacts) {
    assert.ok(path.endsWith('.md'));
    for (const install of ['INSTALL.md', 'INSTALL.ru.md']) assert.ok(read(install).includes(path));
  }
  for (const path of [...artifacts, reminder, 'integration/lifecycle.yaml', 'INSTALL.md', 'INSTALL.ru.md', 'docs/guide.md', 'docs/guide.ru.md']) {
    assert.doesNotMatch(read(path), /(?:^|[` ])(?:node|npm|npx|openspec-cairn)\s+(?:openspec|init|exec|install|check|find|draft|note|review|test)\b/im, path);
  }
});

test('both installation paths use the same short English reminder outside OpenSpec', () => {
  assert.ok(files.has(reminder));
  const block = read(reminder);
  assert.match(block, /^<!-- openspec-cairn:start -->\n[\s\S]+\n<!-- openspec-cairn:end -->\n$/);
  assert.doesNotMatch(block, /\p{Script=Cyrillic}/u);
  assert.match(block, /docs\/wiki\/INDEX.md.*docs\/adr\/INDEX.md/);
  assert.match(block, /openspec\/cairn\/README.md/);
  for (const suffix of ['.md', '.ru.md']) {
    const install = read('INSTALL' + suffix);
    assert.ok(install.includes(reminder));
    assert.ok(read('README' + suffix).includes('AGENTS.md'));
    const connect = install.split('## 3.')[1].split('## 4.')[0];
    assert.match(connect, /AGENTS\.md/);
    assert.doesNotMatch(connect, /CLAUDE\.md/);
    assert.doesNotMatch(install.split('## ').at(-1), /CLAUDE\.md/);
  }
});

test('ordinary chat and recall both lead to file search across the two indexes', () => {
  const block = read(reminder);
  assert.ok(read('AGENTS.md').includes(block));
  assert.match(block, /missing detail/);
  assert.match(block, /natural-language questions[\s\S]*“Search”/);
  for (const entry of [block, read('integration/lifecycle.yaml').split('cairn-capture:')[0]]) {
    assert.match(entry, /ordinary file search/);
    assert.match(entry, /symptom and a technical synonym/);
    assert.match(entry, /docs\/wiki\/INDEX.md.*docs\/adr\/INDEX.md/);
    assert.match(entry, /five pages/);
  }
  for (const file of ['openspec/cairn/README.md', 'openspec/cairn/README.ru.md']) {
    const body = section(file, 'Search');
    const terms = ['openspec/specs/', 'openspec/changes/archive/', 'proposal.md', 'docs/wiki/INDEX.md', 'docs/adr/INDEX.md'];
    if (!isRussian(file)) terms.push('up to five pages total', 'Never infer intent from implementation', 'focused question');
    else assert.match(body, /\*\*[^*]*\b5\b[^*]*\*\*/);
    for (const term of terms) assert.ok(body.includes(term), file + ' ' + term);
    assert.equal(body.match(/^### /gm).length, 4);
  }
});

test('installed guidance distinguishes evidence, independent outcomes and editorial review', () => {
  for (const [file, patterns] of [
    ['README.md', [/ADRs have no status/, /one row per decision/, /independently/, /direct evidence of both choice and reason/,
      /Only the wiki uses History/, /Before moving and again/, /return only A1/]],
    ['README.ru.md', [/templates\/adr.md/, /templates\/wiki.md/, /cache-catalog.*local-cache.md/,
      /History/, /Evidence.*Git/, /W1.*W2.*A1.*W1.*A1.*W2/]],
    ['skills/cairn-maintain/SKILL.md', [/missing memory.md/, /Before opening new pages/, /original constraint/,
      /only affected items/, /Wiki History only/, /independent paraphrases/]],
  ]) {
    const body = read('openspec/cairn/' + file);
    for (const pattern of patterns) assert.match(body, pattern, file);
    assert.doesNotMatch(body, /check ADR status|mark the status|accepted replacement/i);
  }
  assert.ok(read('openspec/config.yaml').endsWith(read('integration/lifecycle.yaml')));
});

test('Cyrillic is confined to translated guides and Russian search data', () => {
  const allowed = new Set([...pages.filter(isRussian), 'test/fixtures/search/ru.json']);
  const check = file => {
    if (!allowed.has(file)) assert.doesNotMatch(read(file), /\p{Script=Cyrillic}/u, file);
  };
  for (const file of ['AGENTS.md', 'package.json', 'package-lock.json', ...files]) check(file);
  for (const dir of ['.github', 'bin', 'docs', 'integration', 'openspec', 'scripts', 'test']) {
    for (const name of readdirSync(dir, { recursive: true })) {
      if (/\.(md|[cm]?js|sh|json|ya?ml|txt|patch)$/.test(name)) check(posix.join(dir, name));
    }
  }
});

test('both editions use the same English prompts in quotes and callouts', () => {
  for (const file of ['README.md', 'docs/guide.md', 'openspec/cairn/README.md']) {
    const localized = read(translation(file));
    const prompts = [...read(file).matchAll(/^> (.+\?|Review our caching.*|Build a current.*|Sync architecture.*|Audit the payment.*)$|“([^”]+[.?])”/gm)];
    assert.ok(prompts.length >= (file.startsWith('openspec/') ? 1 : 5));
    for (const [, block, inline] of prompts) {
      const phrase = block ? '> ' + block : '“' + inline + '”';
      assert.ok(localized.includes(phrase), phrase);
    }
  }
});
