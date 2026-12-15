#!/usr/bin/env bash
# Drives `tools/ci-scope.sh` over fixture changes and checks each answer.
#
# `ci-scope.sh` decides which of CI's gates a push skips (tasks 224 and 253, architecture.md §12.5.4), so a wrong
# answer is a gate that silently does not run — and until Stage 3's close nothing ran the script except CI itself,
# which reads its answer and has no expectation to compare it with. This is that expectation.
#
# **A throwaway repository, not the real history.** Each case commits its paths on top of one base commit in a
# repository made in a temporary directory, with a copy of the script at `tools/ci-scope.sh` inside it (the script
# `cd`s to its own parent's parent), and passes the base sha as the script's argument — the form the script documents
# for a person — so no Actions read is needed for the diff. The one Actions read left, the `proven` check's
# `gh run list`, is answered by a stub `gh` first on PATH, which prints `$FAKE_GH_RUN` and nothing else.
#
# What it does not cover: the base the script finds by itself (`gh run list --branch …`, a read of GitHub), and the
# shallow-checkout fetches — both are CI's environment, which a local repository cannot model.
#
# Run by `pnpm boundaries:prove` (its last step), so it rides an existing gate of the hermetic job rather than adding a
# root script; it is also runnable on its own: `./tools/ci-scope.test.sh`.
set -uo pipefail
cd "$(dirname "$0")/.."
SCRIPT="$PWD/tools/ci-scope.sh"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# CI's own variables would steer every case: the hermetic job runs this inside a push or a pull request run.
unset GITHUB_EVENT_NAME GITHUB_RUN_ATTEMPT GITHUB_REF_NAME FAKE_GH_RUN

# A repository nothing on this machine configures: no global hooks, no signing, no template.
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
export GIT_AUTHOR_NAME=ci-scope-test GIT_AUTHOR_EMAIL=ci-scope-test@example.invalid
export GIT_COMMITTER_NAME=ci-scope-test GIT_COMMITTER_EMAIL=ci-scope-test@example.invalid

mkdir -p "$WORK/bin" "$WORK/repo/tools"
printf '#!/usr/bin/env bash\n[ -n "${FAKE_GH_RUN:-}" ] && printf "%%s\\n" "$FAKE_GH_RUN"\nexit 0\n' > "$WORK/bin/gh"
chmod +x "$WORK/bin/gh"
export PATH="$WORK/bin:$PATH"

REPO="$WORK/repo"
cp "$SCRIPT" "$REPO/tools/ci-scope.sh"
git_() { git -C "$REPO" "$@"; }

# The base: one file in each place a case later edits, moves or deletes.
git_ init -q -b main
for f in apps/api/src/a.ts apps/web/src/a.ts apps/admin/src/a.ts packages/ui/src/moved.ts \
  packages/ui/contrast-record.md docs/task.md e2e/playwright.config.ts; do
  mkdir -p "$REPO/$(dirname "$f")"
  echo base > "$REPO/$f"
done
git_ add -A && git_ commit -q -m base
BASE="$(git_ rev-parse HEAD)"

fail=0
pass=0

# expect <name> <expected stdout> [VAR=value …]: run the script on HEAD against the base, compare its stdout.
expect() {
  local name="$1" want="$2"
  shift 2
  local got
  got="$(cd "$REPO" && env "$@" ./tools/ci-scope.sh "$BASE" 2>/dev/null)"
  if [ "$got" = "$want" ]; then
    pass=$((pass + 1))
    printf '  ok    %s\n' "$name"
  else
    fail=1
    printf '  FAIL  %s\n        expected: %s\n        got:      %s\n' "$name" "${want//$'\n'/ | }" "${got//$'\n'/ | }"
  fi
}

# A case: back to the base, then touch each path given, commit. `from>to` moves a file unchanged, which is what rename
# detection would pair up; a leading `-` deletes one.
change() {
  git_ checkout -q --detach "$BASE"
  local p
  for p in "$@"; do
    if [[ "$p" == *'>'* ]]; then
      mkdir -p "$REPO/$(dirname "${p#*>}")"
      git_ mv "${p%%>*}" "${p#*>}"
    elif [ "${p:0:1}" = - ]; then
      git_ rm -q "${p:1}"
    else
      mkdir -p "$REPO/$(dirname "$p")"
      echo "changed" >> "$REPO/$p"
    fi
  done
  git_ add -A && git_ commit -q --allow-empty -m case
}

CONFINED=$'scope=confined\ne2e-web-args='
CONFINED_ADMIN=$'scope=confined\ne2e-web-args=--project admin'
FULL=$'scope=full\ne2e-web-args='

echo 'Proving ci-scope answers each change as it claims to:'

# ── Confined: the two applications, their browser folders and the docs ─────────────────────────
change apps/web/src/a.ts
expect 'the tenant application alone → confined, every browser project' "$CONFINED"
change apps/admin/src/a.ts
expect 'the console alone → confined, its own project' "$CONFINED_ADMIN"
change e2e/admin/journey.spec.ts docs/task.md
expect "the console's journeys and the docs → confined, its own project" "$CONFINED_ADMIN"
change apps/admin/src/a.ts e2e/web/journey.spec.ts
expect 'the console and a tenant journey → confined, every browser project' "$CONFINED"
change docs/task.md design/HANDOFF.md README.md .gitignore
expect 'docs, design, root markdown and .gitignore → confined' "$CONFINED"

# ── Full: anything the api's stack suites could read ───────────────────────────────────────────
change apps/api/src/a.ts
expect 'the api → full' "$FULL"
change apps/web/src/a.ts apps/api/src/a.ts
expect 'the tenant application and the api → full' "$FULL"
change packages/ui/src/moved.ts
expect 'a package → full' "$FULL"
change packages/ui/contrast-record.md
expect "a package's markdown, which a spec reads → full" "$FULL"
change config/seed/README.md
expect "the seed folder's markdown, which ships in the api image → full" "$FULL"
change pnpm-lock.yaml
expect 'the lockfile → full' "$FULL"
change tools/gates-scoped.sh
expect 'a tool → full' "$FULL"
change .github/workflows/gates.yml
expect 'a workflow → full' "$FULL"
change e2e/playwright.config.ts
expect "the browser suite's own configuration → full" "$FULL"
change 'packages/ui/src/moved.ts>apps/web/src/moved.ts'
expect 'a file moved unchanged out of a package into the tenant application → full (renames off)' "$FULL"
change -packages/ui/src/moved.ts
expect 'a file deleted from a package → full' "$FULL"
change
expect 'nothing differs from the base → full, a re-run asks for everything' "$FULL"
change apps/web/src/a.ts
expect 'a pull request → full, never confined' "$FULL" GITHUB_EVENT_NAME=pull_request

# ── Proven: a merge whose tree is the merged-in head's, green on a push run (task 253) ─────────
git_ checkout -q -B dev "$BASE"
echo dev >> "$REPO/apps/api/src/a.ts"
git_ commit -q -am dev
DEV="$(git_ rev-parse HEAD)"
git_ checkout -q -B release "$BASE"
git_ merge -q --no-ff -m release dev
expect 'a release merge holding a green head byte for byte → proven by that head' \
  $'scope=proven\nproven-by='"$DEV"$'\ne2e-web-args=' FAKE_GH_RUN=4242
expect "the same merge's pull request → proven too" \
  $'scope=proven\nproven-by='"$DEV"$'\ne2e-web-args=' FAKE_GH_RUN=4242 GITHUB_EVENT_NAME=pull_request
expect 'the same merge with no green push run on that head → the diff decides (the api: full)' "$FULL"
expect 'the same merge on a second attempt → full, a re-run asks for everything' "$FULL" \
  FAKE_GH_RUN=4242 GITHUB_RUN_ATTEMPT=2
git_ checkout -q -B release2 "$BASE"
echo other >> "$REPO/apps/web/src/a.ts"
git_ commit -q -am main-only
git_ merge -q --no-ff -m release dev
expect "a merge whose tree is not the merged-in head's → the diff decides, green head or not" "$FULL" FAKE_GH_RUN=4242

# Only a parent past the first is merged in: a merge that keeps its first parent's tree (`-s ours`) is not that
# parent's proof, green or not — the diff decides, and an empty diff asks for everything.
git_ checkout -q -B release3 "$BASE"
git_ merge -q --no-ff -s ours -m release dev
expect "a merge whose tree is its first parent's → not proven by the first parent" "$FULL" FAKE_GH_RUN=4242

if [ "$fail" -ne 0 ]; then
  echo
  echo 'ci-scope.sh answered a change wrongly: a gate CI should run would be skipped, or the reverse.'
  exit 1
fi
echo "ci-scope.sh answers all ${pass} cases as it claims to."
