#!/usr/bin/env bash
#
# The inner-loop gate runner: everything `pnpm gates` proves about the code you actually changed.
#
# **This is not a replacement for `pnpm gates:clean`**, which stays the rule before pushing, and CI
# still runs the whole set. It is the run you make twenty times a day, and the design question is
# which gates can be skipped without the skip being a guess.
#
# **Scoping is by the dependency graph, never by "which app did I edit"** (31 Aug 2026). The obvious
# rule — api change, run api tests — is wrong in this repository, and task 31.3 is the worked
# example: an api task regenerated `packages/contracts` and edited `packages/i18n`, both of which
# `apps/web` and `apps/admin` consume, so an api-scoped run would have skipped exactly the gates
# that could have caught a break. That is the `packages/i18n/dist` incident's shape, one layer up.
# `pnpm --filter "...[<base>]"` selects changed packages AND their dependents, which gets right what
# the hand-rolled rule gets wrong — verified against that commit, where it pulls in web and admin.
#
# Five gates always run whole-repo regardless of selection, because they are cheap and they are
# precisely what catches a cross-workspace break: typecheck (15 s) — "api moved the contract, web no
# longer compiles" — boundaries (5 s, below, because it builds), lint (~5 s cached), and the two
# file-reading checks, image:check and docs:check. This said "three" and listed the first three
# until task 100; image:check has always run unconditionally too.
#
set -uo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

# ── The base ref ─────────────────────────────────────────────────────────────────────────────────
#
# The merge-base with `origin/dev` rather than HEAD~1, so a task spanning several commits is scoped
# as one thing. Under-selecting is the failure this file exists to avoid, and HEAD~1 mid-task is the
# easiest way to do it.
BASE="${1:-}"
if [ -z "$BASE" ]; then
  if git rev-parse --verify --quiet origin/dev >/dev/null 2>&1; then
    BASE="$(git merge-base HEAD origin/dev)"
  else
    BASE="$(git rev-parse HEAD~1 2>/dev/null || git rev-parse HEAD)"
  fi
fi
printf '\033[1mScoped gates\033[0m — against %s\n' "$(git rev-parse --short "$BASE")"

# ── What changed, and what depends on it ─────────────────────────────────────────────────────────
#
# Read from pnpm rather than reimplemented: it hashes file CONTENT, so an uncommitted edit counts
# and a bare `touch` correctly does not.
SELECTED="$(pnpm -r --filter "...[$BASE]" exec pwd 2>/dev/null \
  | sed "s|^${ROOT}||" | grep -v '^[[:space:]]*$' || true)"
selected() { printf '%s\n' "$SELECTED" | grep -qx -- "$1"; }

if [ -z "$SELECTED" ]; then
  echo "No workspace changed. Running the always-on gates only."
else
  printf 'Affected (changed + dependents):%s\n' "$(printf '%s' "$SELECTED" | tr '\n' ' ')"
fi

# `.dependency-cruiser.cjs`, the fixture script and, since Stage 3's close, `ci-scope.sh` with its test are `boundaries:prove`'s only inputs, and it costs
# 90 s — 15% of a full run — to prove 23 rules still REJECT a violation. It belongs to those files
# and to the pre-push run, not to every task.
RULES_CHANGED=0
if ! git diff --quiet "$BASE" -- .dependency-cruiser.cjs tools/prove-boundaries.sh tools/ci-scope.sh tools/ci-scope.test.sh 2>/dev/null \
   || [ -n "$(git status --porcelain -- .dependency-cruiser.cjs tools/prove-boundaries.sh tools/ci-scope.sh tools/ci-scope.test.sh)" ]; then
  RULES_CHANGED=1
fi

# `eslint:prove` is the same arrangement one rule set down (7 Sep 2026): it belongs to changes that
# touch its inputs and to the pre-push run, not to every task.
#
# **`pnpm-workspace.yaml` is the third input, and the first draft of this said there were two.** A
# selector is matched against an AST, so it breaks when the PARSER changes shape as readily as when
# someone edits its text — and this repository's own worked example is exactly that: a selector
# written for `MemberExpression` could not see `<Radix.Slot.Root>`, which is a `JSXMemberExpression`.
# The catalog is where `eslint`, `typescript-eslint` and every plugin are pinned (§12.1), so a bump
# there can silently change what fourteen hand-written selectors match while both files below sit
# untouched. Found by the gate-integrity review of the change that added this line, which proved
# that a catalog bump attributes nothing to any workspace and so reaches no other condition either.
#
# What remains uncovered is a transitive bump arriving through `pnpm-lock.yaml` alone. That is left
# to the two runs that are unconditional — CI's `hermetic` job and `pnpm gates:clean` — rather than
# firing this on every dependency change; the local loop is allowed to be the fast one precisely
# because it is not the last word.
ESLINT_PROVE_INPUTS=(eslint.config.mjs tools/prove-eslint.mjs pnpm-workspace.yaml)
ESLINT_RULES_CHANGED=0
if ! git diff --quiet "$BASE" -- "${ESLINT_PROVE_INPUTS[@]}" 2>/dev/null \
   || [ -n "$(git status --porcelain -- "${ESLINT_PROVE_INPUTS[@]}")" ]; then
  ESLINT_RULES_CHANGED=1
fi

LOGS="$(mktemp -d)"
trap 'rm -rf "$LOGS"' EXIT

# **Announce where the live output is going.** Each gate's stdout is captured to its own file and
# only summarised as a one-line verdict when the gate finishes, which is right for a passing run and
# useless for a hanging one: task 87 watched `e2e-api` sit for 21 minutes, and "no output yet" was
# indistinguishable from "hung on the first test file" with no way to look. The files were being
# written the whole time, in a directory nobody had been told about. One line fixes that; the trap
# still removes them on exit, so a finished run leaves nothing behind.
printf 'Live output: %s  (tail -f %s/<gate>.log)\n' "$LOGS" "$LOGS"

# Each phase records its own exit code in a file. A subshell cannot append to the parent's array,
# and a parallel group that silently loses a failure is worse than no parallel group at all.
run() { # run <label> <command...>
  local label="$1"; shift
  local start; start=$(date +%s)
  local code=0
  "$@" >"$LOGS/$label.log" 2>&1 || code=$?
  echo "$code" >"$LOGS/$label.code"
  if [ "$code" -eq 0 ]; then
    printf '  \033[32m✓\033[0m %-18s %ss\n' "$label" "$(( $(date +%s) - start ))"
  else
    printf '  \033[31m✗\033[0m %-18s %ss\n' "$label" "$(( $(date +%s) - start ))"
  fi
}

# ── Group 1: the four that build nothing, in parallel ────────────────────────────────────────────
#
# **Only these four.** `pnpm test` is deliberately not here: `apps/api`'s `pretest` rebuilds
# `@easyesg/i18n` and `@easyesg/validation`, and running that concurrently with a typecheck
# resolving those same `dist/` directories is a read-during-write race. This repository has already
# lost a day to shared `dist` state between gates (20 Aug 2026); the parallel win is not worth
# reintroducing that hazard with the timing inverted. `boundaries:prove` is excluded for a harder
# reason: it *writes fixture files into the working tree*, so it can never run beside a linter.
#
# **`boundaries` left the parallel group on 31 Aug 2026**, the same day it joined: running it first
# exposed that it needs `@easyesg/i18n`'s `dist/` to resolve the workspace package, which until then
# only `pnpm test` had built — a hidden ordering dependency present in CI as well, where `test` runs
# two steps ahead of it. The fix is a `preboundaries` hook, per the root rule; the consequence is
# that `boundaries` now *builds*, so it belongs with the sequential group rather than beside a
# typecheck.
echo
echo "Hermetic (parallel):"
# `image:check` joins the hermetic group rather than the sequential one: it reads two files and
# exits, depends on no build output and no database, and it always runs whatever the selection —
# a Dockerfile can drift from a manifest in a change that touches neither app. `docs:check` joins
# it for the same three reasons and one of its own: it is exactly the gate a narrow run would skip,
# because a count in `packages/ui/CLAUDE.md` goes stale from a change in `packages/ui/src` that
# never touches the document.
for phase in lint typecheck image:check docs:check; do run "${phase%%:*}" pnpm "$phase" & done
wait

# ── Group 2: everything that shares the database or a build output, in order ─────────────────────
# **Label and command in two parallel arrays, not one `label:command` string.** The first version
# split on `:` and every phase whose name contains one — `openapi:check`, `routes:check`, `e2e:web`,
# `e2e:worker`, `boundaries:prove` — ran as the garbage after the colon, while `e2e` and `e2e:web`
# collided on one log file. It failed loudly, which is the only reason it was cheap.
LABELS=(); COMMANDS=()
phase() { LABELS+=("$1"); COMMANDS+=("$2"); }

phase boundaries "pnpm boundaries"

# `pnpm test:coverage`'s scoped form (task 205): the affected suites with coverage on, then NFR-88's
# floors over what ran — `--partial` names the workspaces it did not and computes no project-wide
# figure. The reset first is `pretest:coverage`'s, so a summary an earlier run left cannot be read.
[ -n "$SELECTED" ] && phase units "node tools/check-coverage.mjs --reset && pnpm -r --filter '...[$BASE]' test --coverage && node tools/check-coverage.mjs --partial"
if selected /apps/api; then
  phase openapi-check "pnpm openapi:check"
fi
# Task 146: the event catalogue lives in `packages/contracts`, and its authorities are the api's paths — so either
# side changing can break it.
if selected /apps/api || selected /packages/contracts; then
  phase events-check "pnpm events:check"
fi
if selected /apps/api; then
  phase routes-check "pnpm routes:check"
  phase migrations "pnpm migrations:check"
  phase e2e-api "pnpm e2e"
  phase e2e-worker "pnpm e2e:worker"
fi
# The browser suite is 200 s and splits into three Playwright projects. `identity` and `expansion`
# drive the tenant web app, `admin` drives the console — so a change confined to one front end pays
# for one of them, not all three. `packages/ui` reaches both, and the filter says so on its own.
BROWSER_PROJECTS=()
selected /apps/web && BROWSER_PROJECTS+=(--project identity --project expansion)
selected /apps/admin && BROWSER_PROJECTS+=(--project admin)
[ ${#BROWSER_PROJECTS[@]} -gt 0 ] && phase e2e-web "pnpm e2e:web ${BROWSER_PROJECTS[*]}"
[ "$RULES_CHANGED" -eq 1 ] && phase boundaries-prove "pnpm boundaries:prove"
# Sequential with the rest, and never beside `lint`: it writes fixture files into the working tree,
# which is the same reason `boundaries:prove` is excluded from the parallel group above.
[ "$ESLINT_RULES_CHANGED" -eq 1 ] && phase eslint-prove "pnpm eslint:prove"

if [ ${#LABELS[@]} -gt 0 ]; then
  echo
  echo "Scoped (sequential — shared database and build outputs):"
  for i in "${!LABELS[@]}"; do
    run "${LABELS[$i]}" bash -c "${COMMANDS[$i]}"
  done
fi

# ── The report ───────────────────────────────────────────────────────────────────────────────────
FAILED=()
for code_file in "$LOGS"/*.code; do
  [ -e "$code_file" ] || continue
  if [ "$(cat "$code_file")" != "0" ]; then
    FAILED+=("$(basename "$code_file" .code)")
  fi
done

echo
if [ ${#FAILED[@]} -eq 0 ]; then
  printf '\033[32mScoped gates passed.\033[0m Run `pnpm gates:clean` before pushing — this run\n'
  printf 'deliberately skipped what your change cannot reach, and only the full one can say so.\n'

  # ── Which model the review agents should run on ────────────────────────────────────────────────
  #
  # Decided from the DIFF, before any agent runs, because **the cheap model's miss is silent**:
  # measured 31 Aug 2026, Sonnet returned a clean, confident report on the convention fixture and had
  # found half of one hunk — no hedge, no short count, nothing to escalate on. So there is no
  # "escalate if needed"; there is only routing decided in advance.
  #
  # The proxy is what Sonnet measurably misses — findings that connect a rule in one file to a
  # convention in another. Breadth and the tenancy/privilege surface stand in for that.
  #
  # **Nothing routes here any more (8 Sep 2026).** The owner's 3 Sep override, which had pinned all
  # three agents to `sonnet`, is withdrawn: its reason was usage — three opus runs over a whole task
  # diff at *every* close — and the same day's gate policy moved the reviews to the parent's close
  # only, which for task 36 is three runs instead of forty-two. The premise went, so the exception
  # went with it. The pin is `opus` and there is no downgrade path, because a parent-task diff is
  # large by construction and Sonnet's miss is silent.
  #
  # **The computation below is kept as a signal, not a router**, and that is a deliberate choice
  # rather than leftover code: it says which surface a diff touches, which is where a reviewer
  # should look hardest whatever model is reading. It also cost real debugging to get right — see
  # the `apps/api/src/*` scoping note below — and a measurement deleted is a measurement thrown
  # away.
  #
  # This block has now been wrong in both directions. It read *"Downgrade-only. The frontmatter pins
  # `opus`"* for four days after the 3 Sep override made that false, and printed "the pinned
  # default" about opus while all three agent files said `model: sonnet`. Nothing catches that: a
  # stale sentence about a pin is not a claim any run evaluates. The pin is the fact; this comment
  # is a description of it, and descriptions rot.
  workspaces=$(printf '%s\n' "$SELECTED" | grep -c '^/' || true)
  risky=''
  git diff --name-only "$BASE" -- '*/migrations/*' | grep -q . && risky='a migration'
  # **Scoped to source, not to the whole diff.** The first version grepped the diff text and matched
  # `GRANT UPDATE` inside this repository's own prose — the reviewer fixtures and a build-log entry —
  # so it answered "opus" on a docs-only change and would never have downgraded at all: inert in the
  # one direction it exists for.
  [ -z "$risky" ] && git diff "$BASE" -- 'apps/api/src/*' ':(exclude)*.md' \
    | grep -qE '^\+.*(GRANT |REVOKE |CREATE POLICY|CREATE TRIGGER|ROW LEVEL SECURITY)' \
    && risky='a grant, policy or trigger'
  [ -z "$risky" ] && git diff --name-only "$BASE" -- 'apps/api/src/contracts/*' 'packages/contracts/*' | grep -q . \
    && risky='the contract surface'
  [ -z "$risky" ] && git diff --name-only "$BASE" -- 'apps/api/src/modules/identity/*' 'apps/api/src/modules/platform/admin/*' | grep -q . \
    && risky='identity or the admin realm'
  [ -z "$risky" ] && [ "$workspaces" -ge 3 ] && risky="$workspaces workspaces"

  echo
  printf 'Review agents: \033[1mopus\033[0m — the pin since 8 Sep, and no routing decision to make.\n'
  if [ -n "$risky" ]; then
    printf 'This diff touches %s, which is where a review earns the most.\n' "$risky"
  fi
  exit 0
fi

printf '\033[31mFailed: %s\033[0m\n\n' "${FAILED[*]}"
for label in "${FAILED[@]}"; do
  printf '\033[1m── %s ──\033[0m\n' "$label"
  tail -30 "$LOGS/$label.log"
  echo
done
exit 1
