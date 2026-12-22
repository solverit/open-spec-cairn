#!/bin/sh
# Build the portable distribution using an explicit allowlist.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/^  "version": "\([^"]*\)",$/\1/p' package.json)
: "${version:?missing package version}"
out=${1:-.}
mkdir -p "$out"
target=$out/open-spec-cairn-$version.zip
stage=$(mktemp -d)
trap 'rm -f "$stage/base.zip"; rmdir "$stage"' EXIT
zip -qX "$stage/base.zip" LICENSE README.md README.ru.md INSTALL.md INSTALL.ru.md \
  CONTRIBUTING.md CONTRIBUTING.ru.md docs/guide.md docs/guide.ru.md \
  docs/commands.md docs/commands.ru.md integration/lifecycle.yaml integration/agent-instructions.md \
  openspec/cairn/skills/cairn-maintain/SKILL.md openspec/cairn/README.md openspec/cairn/README.ru.md \
  openspec/cairn/skills/cairn-architecture/SKILL.md openspec/cairn/templates/architecture.md \
  openspec/cairn/templates/decision.md openspec/cairn/templates/retrospective.md \
  openspec/cairn/templates/wiki.md openspec/cairn/templates/adr.md openspec/cairn/templates/index.md
mv "$stage/base.zip" "$target"
printf '%s\n' "$target"
