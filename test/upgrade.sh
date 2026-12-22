#!/bin/sh
# Offline rehearsal of INSTALL.md from v0.1.0 or a supplied 0.2.0 preview. Test fixtures only.
set -eu
: "${1:?Pass the path to the new base ZIP}"
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
export HOME="$root/home" XDG_CONFIG_HOME="$root/home/.config" OPENSPEC_TELEMETRY=0 CI=1 NO_COLOR=1
mkdir "$HOME" "$root/old" "$root/project"
unzip -q "$1" -d "$root/new"
if [ -n "${3:-}" ]; then
  unzip -q "$3" -d "$root/old"
  grep -q 'OpenSpec Cairn v0.2.0' "$root/old/openspec/cairn/README.md"
else
  case "${2:-}" in
    --base-only) git archive v0.1.0 openspec/cairn integration > "$root/old.tar" ;;
    '') git archive v0.1.0 openspec/cairn integration bin/openspec-cairn.mjs > "$root/old.tar" ;;
    *) echo 'Expected --base-only or no second argument' >&2; exit 2 ;;
  esac
  tar xf "$root/old.tar" -C "$root/old"
fi
cli=$PWD/bin/openspec-cairn.mjs
cd "$root/project"
openspec init --scope project --tools none --language Russian --no-animation
openspec new change retry --json >/dev/null
printf '\nskip_specs: true\n' >> openspec/changes/retry/.openspec.yaml
echo '- [x] 1.1 Test retry' > openspec/changes/retry/tasks.md
echo '# Custom setting' >> openspec/config.yaml
cp openspec/config.yaml "$root/prefix"
cp -R "$root/old/openspec/cairn" openspec/
cat "$root/old/integration/lifecycle.yaml" >> openspec/config.yaml
with_local_rules() {
  echo '# Local rules'
  cat "$1/integration/agent-instructions.md"
  echo 'Keep this'
}
with_local_rules "$root/old" > "$root/old-rules"
cp "$root/old-rules" AGENTS.md
cp "$root/old-rules" CLAUDE.md
echo "Local edit in the retired file" >> CLAUDE.md
cp CLAUDE.md "$root/claude-before"
mkdir -p docs/wiki docs/adr openspec/changes/archive/2026-03-01-first
echo 'Evidence' > openspec/changes/archive/2026-03-01-first/memory.md
echo '# Team wiki' > docs/wiki/INDEX.md
cat > docs/adr/INDEX.md <<'END'
# Team decisions

| Topic | When to read | Keywords |
| --- | --- | --- |
| [Retry](retry.md) | reconnect | token |

## History

| Historical page | Current page |
| --- | --- |
| [Original](original.md) | [Retry](retry.md) |
END
echo '# Retry' > docs/adr/retry.md
printf '# Original\n- Status — Proposed\nLocal edit\n[Evidence](../../openspec/changes/archive/2026-03-01-first/memory.md)\n' > docs/adr/original.md
snapshot() {
  find docs openspec/changes -type f -exec cksum {} \; | sort
}
snapshot > "$root/before"
openspec instructions archive --change retry --json > "$root/old.json"
if [ -n "${3:-}" ]; then
  grep -q 'outcome per source decision' "$root/old.json"
else
  grep -q 'wiki or draft' "$root/old.json"
  if [ "${2:-}" != --base-only ]; then
    node "$root/old/bin/openspec-cairn.mjs" find --index original | grep -q 'No indexed matches'
  fi
  grep -q 'OpenSpec Cairn v0.1.0' openspec/cairn/README.md
fi
grep -q 'OpenSpec Cairn v0.3.0' "$root/new/openspec/cairn/README.md"
# This fixture has a verbatim lifecycle suffix. Verify the whole baseline
# before copying any file, including the managed AGENTS.md block.
cat "$root/prefix" "$root/old/integration/lifecycle.yaml" > "$root/baseline"
preflight() {
  cmp "$root/baseline" openspec/config.yaml &&
  cmp "$root/old-rules" AGENTS.md &&
  diff -r "$root/old/openspec/cairn" openspec/cairn
}
sed 's/Project knowledge/Local guidance/' "$root/old-rules" > AGENTS.md
if preflight > "$root/conflicts"; then exit 1; fi
grep -q AGENTS.md "$root/conflicts"
cp "$root/old-rules" AGENTS.md
echo 'Local template edit' >> openspec/cairn/templates/adr.md
if preflight > "$root/conflicts"; then exit 1; fi
grep -q 'Local template edit' "$root/conflicts"
cmp "$root/baseline" openspec/config.yaml
# Restore only the synthetic edit and rehearse a clean update.
cp "$root/old/openspec/cairn/templates/adr.md" openspec/cairn/templates/
preflight
with_local_rules "$root/new" > "$root/new-rules"
sed -e "/^<!-- openspec-cairn:start -->$/r $root/new/integration/agent-instructions.md" \
    -e '/^<!-- openspec-cairn:start -->$/,/^<!-- openspec-cairn:end -->$/d' AGENTS.md > "$root/edited"
cp "$root/edited" AGENTS.md
cmp "$root/new-rules" AGENTS.md
grep -q 'technical synonym' AGENTS.md
mkdir -p openspec/cairn/skills/cairn-architecture
for file in templates/architecture.md skills/cairn-architecture/SKILL.md README.ru.md templates/adr.md templates/wiki.md skills/cairn-maintain/SKILL.md; do
  cp "$root/new/openspec/cairn/$file" "openspec/cairn/$file"
done
cat "$root/prefix" "$root/new/integration/lifecycle.yaml" > openspec/config.yaml
cp "$root/new/openspec/cairn/README.md" openspec/cairn/
diff -r "$root/new/openspec/cairn" openspec/cairn
openspec instructions archive --change retry --json > "$root/new.json"
grep -q 'outcome per source decision' "$root/new.json"
grep -q 'architectural rationale independently' "$root/new.json"
grep -q 'History is for wiki pages only' "$root/new.json"
grep -q 'run Sync' "$root/new.json"
grep -q 'architecture Audit' "$root/new.json"
grep -q 'Language: Russian' "$root/new.json"
if grep -qi 'status' openspec/cairn/templates/adr.md; then exit 1; fi
grep -q 'original.md' docs/adr/INDEX.md
openspec instructions create --json > "$root/create.json"
grep -q 'technical synonym' "$root/create.json"
if [ "${2:-}" != --base-only ]; then
  node "$cli" find --index original | grep -q 'docs/adr/original.md'
  node "$cli" maintain | grep -q 'legacy metadata'
  node "$cli" init --dry-run | grep -q 'already installed'
fi
cmp "$root/claude-before" CLAUDE.md
snapshot > "$root/after"
cmp "$root/before" "$root/after"
echo 'Offline update rehearsal passed.'
