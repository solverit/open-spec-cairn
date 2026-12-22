#!/bin/sh
# Exercise the release with a standalone OpenSpec executable and no JS toolchain.
set -eu
: "${1:?Pass the path to the base ZIP}"
root=$(mktemp -d)
trap '/bin/rm -r "$root"' EXIT
mkdir "$root/bin" "$root/home" "$root/project"
for tool in openspec mkdir cp cat grep sed unzip cmp; do
  ln -s "$(command -v "$tool")" "$root/bin/$tool"
done
export PATH="$root/bin" HOME="$root/home" XDG_CONFIG_HOME="$root/home/.config"
export OPENSPEC_TELEMETRY=0 CI=1 NO_COLOR=1
for tool in node npm npx; do
  if command -v "$tool"; then exit 1; fi
done
unzip -q "$1" -d "$root/base"
cd "$root/project"
openspec init --scope project --tools none --language Russian --no-animation
cp openspec/config.yaml "$root/original.yaml"
cp -R "$root/base/openspec/cairn" openspec/
printf '# Team guidance\n\n' > "$root/team"
cat "$root/team" "$root/base/integration/agent-instructions.md" > AGENTS.md
grep -q 'docs/wiki/INDEX.md.*docs/adr/INDEX.md' AGENTS.md
grep -q 'technical synonym' AGENTS.md
grep -q 'natural-language questions' AGENTS.md
grep -q 'Update OpenSpec Cairn' AGENTS.md
grep -q 'cairn-architecture/SKILL.md' AGENTS.md
test -s openspec/cairn/skills/cairn-architecture/SKILL.md
test -s openspec/cairn/templates/architecture.md
test ! -e docs/wiki/architecture.md
test ! -e CLAUDE.md
grep -q '^## Update$' openspec/cairn/README.md
grep -q '^## Update an existing installation$' "$root/base/INSTALL.md"
mkdir -p docs/wiki docs/adr
sed 's/<kind>/Wiki/' openspec/cairn/templates/index.md > docs/wiki/INDEX.md
sed 's/<kind>/ADR/' openspec/cairn/templates/index.md > docs/adr/INDEX.md
printf '\n' >> openspec/config.yaml
cat "$root/base/integration/lifecycle.yaml" >> openspec/config.yaml
openspec lifecycle actions | grep -q cairn-synthesize
openspec instructions create --json > "$root/create"
grep -q cairn-recall "$root/create"
grep -q 'technical synonym' "$root/create"
grep -q 'docs/wiki/INDEX.md.*docs/adr/INDEX.md' "$root/create"
openspec new change cache-catalog --json >/dev/null
dir=openspec/changes/cache-catalog
printf '\nskip_specs: true\n' >> "$dir/.openspec.yaml"
printf '%s\n' '- [ ] 1.1 Test cache' > "$dir/tasks.md"
printf 'One process\n' > "$dir/design.md"
openspec instructions apply --change cache-catalog --json > "$root/apply"
grep -q 'Language: Russian' "$root/apply"
grep -q cairn-capture "$root/apply"
templates=openspec/cairn/templates
# Simulate the agent's file edits with ordinary text tools.
{
  printf '# Decisions — cache-catalog\n\n'
  sed 's/Choice — …/Choice — Process memory/;s/Alternatives — …/Alternatives — Redis/;s/Evidence — …/Evidence — `.\/design.md`/;s/…/Example/g' "$templates/decision.md"
} > "$dir/memory.md"
printf '%s\n' '- [x] 1.1 Test cache' > "$dir/tasks.md"
openspec instructions archive --change cache-catalog --json > "$root/instructions"
grep -q 'run Sync' "$root/instructions"
grep -q 'architecture Audit' "$root/instructions"
grep -q cairn-review "$root/instructions"
grep -q cairn-maintain "$root/instructions"
grep -q "outcome per source decision" "$root/instructions"
grep -q "architectural rationale independently" "$root/instructions"
grep -q "History is for wiki pages only" "$root/instructions"
if grep -qi "status" openspec/cairn/templates/adr.md; then exit 1; fi
test -s openspec/cairn/skills/cairn-maintain/SKILL.md
printf '\n' >> "$dir/memory.md"
sed 's/…/Example/g' "$templates/retrospective.md" >> "$dir/memory.md"
cp "$dir/memory.md" "$root/before"
openspec archive cache-catalog -y --json > "$root/archive"
set -- openspec/changes/archive/*-cache-catalog
cmp "$root/before" "$1/memory.md"
grep -q Redis "$1/memory.md"
for kind in wiki adr; do
  page="docs/$kind/cache.md"
  sed "s/<archive>/${1##*/}/g;s/…/Example/g" "$templates/$kind.md" > "$page"
  link=$(sed -n 's/^.*](\(.*memory.md\))$/\1/p' "$page")
  test "$link" = "../../$1/memory.md"
  cmp "$root/before" "docs/$kind/$link"
  printf '%s\n' '| [Cache](cache.md) | Adding replicas | Redis, replica |' >> "docs/$kind/INDEX.md"
  printf '%s\n' '| [Login](login.md) | Changing credentials | login |' >> "docs/$kind/INDEX.md"
  printf '# Login\n' > "docs/$kind/login.md"
done
openspec instructions create --json > "$root/after"
cmp "$root/create" "$root/after"
openspec validate --all --strict
# A map and its local evidence must survive removal.
echo 'checkout()' > orders.txt
sed 's/…/Example/g;s|^- Example$|- [checkout](../../orders.txt)|' "$templates/architecture.md" > docs/wiki/architecture.md
echo '| [Architecture](architecture.md) | Checkout | checkout |' >> docs/wiki/INDEX.md
cp docs/wiki/architecture.md "$root/map"
# Remove only the test installation, then follow each page's source again.
cp "$root/original.yaml" openspec/config.yaml
sed '/^<!-- openspec-cairn:start -->$/,/^<!-- openspec-cairn:end -->$/d' AGENTS.md > "$root/clean"
cp "$root/clean" AGENTS.md
cmp "$root/team" AGENTS.md
test ! -e CLAUDE.md
/bin/rm -r openspec/cairn
grep -q 'architecture.md' docs/wiki/INDEX.md
cmp "$root/map" docs/wiki/architecture.md
cmp orders.txt docs/wiki/../../orders.txt
for kind in wiki adr; do
  match=$(grep 'replica' "docs/$kind/INDEX.md" | sed -n 's/^.*](\([^)]*\)).*$/\1/p')
  test "$match" = cache.md
  link=$(sed -n 's/^.*](\(.*memory.md\))$/\1/p' "docs/$kind/$match")
  cmp "$root/before" "docs/$kind/$link"
done
echo 'Standalone handoff passed without node, npm or npx.'
