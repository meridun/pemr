# Adoption guide

How to wire this template into a real repo. ~30 minutes for a first pass. The tree is layered —
**core** (shared prompts, never edited on adoption), **binding** (one per tracker substrate,
picked not edited, bar the gh-issue CLI constants of § 4), **profile** (the one file you fill) —
see [`sdlc/README.md`](../sdlc/README.md).

## 0. Prerequisites

- **Node ≥ 22** — the version CI runs (`npm test`'s quoted glob needs Node ≥ 21).
- **git ≥ 2.31** as a hard floor (`git rev-parse --path-format=absolute`, used by `sdlc worktree`
  and `sdlc worktree-sweep`); **2.36 or later** recommended (`git show --remerge-diff`; on an
  older git, ship's evidence check judges a merge on its first-parent diff).
- **`gh` ≥ 2.86** — native issue-dependency fields in GraphQL (§ 4).
- **Claude Code ≥ 2.1.219** — the floor for enforced tool exclusion in the worker agent (§ 1).
- **Auth, before the § 2 label script:** `gh auth login` with `repo` scope, then `gh auth status`
  showing that scope. The token's account must be an owner, member or collaborator of the repo, or
  the CLI ignores its own claim and emit comments (gh-issue `BINDING.md` § 10).

## 1. Copy the tree

- `sdlc/` → `sdlc/` in your repo. One directory, copied verbatim: the core (`README.md`,
  `lanes/`, `dispatch.md`, `focus.md`, `attended.md`), the bindings (`bindings/*`), the profile
  template (`PROFILE.md`), and the tracker-neutral tools (`tools/`). Keep the path — the gh-issue
  CLI resolves your repo root as three directories above itself, and every pointer in this guide
  assumes `sdlc/` at the root. You may delete the `bindings/<name>/` directories you don't bind. Doc
  pointers inside `sdlc/` resolve through the `SDLC_DOCS` key and the docs skill through
  `DOCS_SKILL`, so no prompt or binding doc in the tree needs an edit beyond `PROFILE.md`. The one
  exception is the gh-issue CLI's constants, adapted per § 4 and recorded as a declared deviation:
  a re-sync of `sdlc/bindings/` reverts them (§ 10).
- The worker agent definition → your harness's agent dir. Copy the form for your harness:
  - Claude Code: copy `.claude/agents/sdlc-worker.md` (the generated mirror of the `.github/`
    source, which carries the Claude Code frontmatter, `name:` included) to
    `.claude/agents/<WORKER_AGENT>.md`, and change its `name:` to `<WORKER_AGENT>`.
  - GitHub Copilot: copy `.github/agents/sdlc-worker.agent.md` to
    `.github/agents/<WORKER_AGENT>.agent.md`. That form has no `name:` field; the file name is the
    name.
- Add `.sdlc-cache/` to your `.gitignore`. The gh-issue CLI writes `last-digest.json` and
  `last-sweep.json` there in the main checkout; unignored, the checkout shows as dirty and the
  post-pass `main-checkout` check warns.

Name the agent something project-scoped (e.g. `acme-sdlc-worker`) and use that as `WORKER_AGENT`
in the profile. Avoid names already claimed by session-orchestration layers installed at the user
level — e.g. pilotfish registers `scout`, `Explore`, `plan-verifier`, `security-reviewer`,
`mech-executor`, `executor`, `verifier`, `security-executor` — a collision would silently swap in
the wrong agent body. A project-scoped name sidesteps the whole class.

Two Claude Code notes:

- **Version floor.** The worker's no-delegation guarantee rests on the harness *enforcing* the
  agent file's tool list, not on prompt text. Enforced tool exclusion is reliable on Claude Code
  ≥ 2.1.219 — treat that as the floor for scheduled operation (§ 0).
- **`CLAUDE_CODE_SUBAGENT_MODEL`** silently overrides per-spawn model arguments; if it's set on the
  dispatch machine, the per-lane tier table in `dispatch.md` is a no-op. Unset it for the
  dispatcher's environment.

- Ship a root `.gitattributes` with `* text=auto eol=lf` (plus a `binary` line for each binary
  file type your repo tracks), so issue worktrees, clones and CI all check out LF regardless of
  each machine's `core.autocrlf`; otherwise a byte-comparing gate can go red on one machine and
  green on another for the same commit. On an existing repo, run `git add --renormalize .` once
  and re-checkout any worktree created before the file landed.

- *(optional)* `.github/skills/pemr-doc-tiers/` → your harness's skill dir (Claude Code:
  `.claude/skills/pemr-doc-tiers/`). Copy it if the ship stage's docs fan-out should follow the
  hub-and-spoke tier discipline, and bind `DOCS_SKILL` to its name; skip it (and leave
  `DOCS_SKILL` unbound) if your docs are a flat README.

## 2. Pick the binding

| You have | Bind | Then |
|---|---|---|
| GitHub issues, one repo | [`gh-issue`](../sdlc/bindings/gh-issue/BINDING.md) | create the labels: run the `gh` script in [`labels.md`](../sdlc/bindings/gh-issue/labels.md) |
| Azure DevOps | [`ado-feature`](https://github.com/meridun/model-repo/blob/ff7200f/sdlc/bindings/ado-feature/BINDING.md) (multi-repo) or [`ado-pbi`](https://github.com/meridun/model-repo/blob/ff7200f/sdlc/bindings/ado-pbi/BINDING.md) (single repo, proposed) — **model-repo only**, not carried in this repo | copy the binding directory from model-repo into `sdlc/bindings/` first; no reference CLI — the fork supplies its own `sdlc.ps1` |

The binding is read at runtime, not edited: every abstract operation the core names (`claim`,
`emit`, `dep-edge`, …) is a row in its table. If your substrate needs something different, that
is a **declared deviation** in the profile, not a silent edit of the binding. The gh-issue CLI's
adapted constants (§ 4) are the standard example.

## 3. Fill the profile

The profile is `.sdlc/PROFILE.md` at your repository root when that file exists, otherwise
`sdlc/PROFILE.md` (the resolution rule in `sdlc/README.md`). Pick one of two places to fill it:

- **In place** — fill the shipped template `sdlc/PROFILE.md` itself.
- **Instance layer** — keep the copied `sdlc/` tree verbatim, copy the template to
  `.sdlc/PROFILE.md`, and fill that copy; `sdlc/PROFILE.md` stays the blank template. Recommended
  for a repo that syncs the tree from upstream: a re-sync can then overwrite all of `sdlc/`,
  except that it reverts the adapted gh-issue constants, which you re-apply (§ 10).

Prompts are **not** edited: every `<KEY>` a prompt names resolves at runtime to the matching row
of the profile's § Keys (a fork *may* additionally inline-substitute; the profile stays
authoritative).

`REPO_PATH` and `SDLC_CLI` may each be bound to a literal path or to a derivation rule. A literal
path is machine-specific, so a tracked profile that holds one is wrong on every other machine. The
derivation keeps the profile portable: bind `REPO_PATH` to "the main checkout: the first entry of
`git worktree list`" and `SDLC_CLI` to `node <REPO_PATH>/sdlc/bindings/gh-issue/sdlc.mjs`; the
dispatcher resolves `<REPO_PATH>` to an absolute path once per cycle and inlines it in each worker
prompt. Required keys:

| Key | Meaning | Example |
|---|---|---|
| `BINDING` | the bound `bindings/<name>/` | `gh-issue` |
| `SDLC_CLI` | the binding's deterministic core invocation, or `none`, pinned to the main checkout (never a path relative to a worktree): through `<REPO_PATH>` (recommended) or an absolute literal | `node <REPO_PATH>/sdlc/bindings/gh-issue/sdlc.mjs` · `node C:\work\acme\sdlc\bindings\gh-issue\sdlc.mjs` |
| `SPEC_VERSION` | the upstream pin this profile was written against: a release tag, or the bare-sha form for unreleased `dev` (§ 10) | `model-repo vX.Y.Z` · `model-repo bfb9716 (unreleased, 2026-12-07)` |
| `PROJECT` | Project name (appears in every worker's opening line) | `Acme API` |
| `REPO_PATH` | Local working directory the scheduled agent runs in: a literal path, or a derivation rule (recommended) | `C:\work\acme` · the main checkout: the first entry of `git worktree list` |
| `WORKER_AGENT` | The isolated worker agent's `subagent_type` name | `acme-sdlc-worker` |
| `DEFAULT_BRANCH` | Integration branch — PRs target it, branches cut from it | `dev` or `main` |
| `PROD_BRANCH` | Release branch — **off-limits** to all workers | `main` or `release` |
| `WORKTREE_ROOT` | Where issue-scoped worktrees live; issue N's is `<WORKTREE_ROOT>/<N>`. With `gh-issue` it must be `../<repo>-wt` (§ 4) | `../acme-wt` |
| `BUILD_CMD` | Build/compile/launch the software for a real run | `npm run build` |
| `TEST_CMD` | Targeted test run (build stage) | `npm test -- <path>` |
| `FULL_SUITE_CMD` | Full test suite (verify stage) | `npm test` |
| `LINT_CMD` | Lint/format/type gate that must be clean before commit. On a repo with an existing lint backlog bind it to the **ratchet** (§ 5) — then "clean" means *no growth vs the committed per-rule baseline, and touched files clean on their own* | `npm run lint` · `npm run lint:baseline` |
| `SMOKE_CMD` | Repeatable real-run / e2e / smoke spec (verify stage) | `npm run e2e` |
| `LANG_CONVENTIONS` | The lint/format/test bar in one line | `eslint clean, prettier applied, jest green` |
| `INVARIANTS` | Project rules that are ACs on **every** change — list them | `no breaking API changes; all endpoints authz-checked; no PII in logs` |
| `DECISION_RECORD` | Where decisions are logged (a doc section, a registry file) | `docs/Decisions.md` |
| `DOCS_SINKS` | Documentation targets ship fans out to | `README.md, docs/API.md` |

Optional keys — an unbound key means the lane step it gates is **skipped, not improvised** (for
the three cap keys, that cap is not applied; `sdlc/dispatch.md` per-lane step 5 holds what each
does):

| Key | Meaning | Example |
|---|---|---|
| `DESIGN_ARTIFACTS` | *(design UX track)* the fork's conventions for design artifacts — what storyboards/mockups are, where they live, how they're authored; leave unbound to run spec-track only | `docs/mockups/ per its README` |
| `KNOWN_ENV_LIMITS` | *(verify)* declared environment limitations: the gate that can't run, its accepted substitute, and the report wording | `integration suite needs local MySQL — covered via Docker e2e` |
| `LINT_RATCHET_CMD` | *(build, verify)* the lint ratchet's invocation, read only where `LINT_CMD` is bound to the ratchet (§ 5); leave unbound otherwise; pass `--baseline` pointing at the instance layer so a re-sync of `sdlc/` cannot overwrite it | `node sdlc/tools/check-lint-baseline.mjs --baseline .sdlc/lint-baseline.json` · `npm run lint:baseline` |
| `DEP_AUDIT_CMD` | dependency-vulnerability scanner; binds intake's per-pass sweep (one batch issue, never a per-issue gate) and audit's lockfile-diff check | `npm audit --json` · `pip-audit` · `cargo audit` |
| `MIGRATIONS_DIR` | schema-migrations directory; when a diff touches it, verify runs the migration checks and audit checks the diff shape | `db/migrations/` |
| `MIGRATE_DOWN_CMD` / `MIGRATE_UP_CMD` | *(with `MIGRATIONS_DIR`)* roll the newest migration(s) back / forward against a disposable DB | `dbmate down` / `dbmate up` · `alembic downgrade -1` / `alembic upgrade head` |
| `SCHEMA_DUMP` | *(with `MIGRATIONS_DIR`)* the committed schema dump the migration tool regenerates; must travel in the same diff as the migration | `db/schema.sql` |
| `DOCS_ROOT` | *(docs-tiers skill)* root of the L3 documentation tree | `docs/` |
| `DOC_DOMAINS` | *(docs-tiers skill)* thematic domain prefixes files route into | `Architecture_*, Testing_*, UserGuide_*` |
| `SDLC_DOCS` | directory or URL prefix holding the framework's reference docs (`Development_Sdlc*.md`, `Development_AgenticSDLC.md`); every doc pointer inside `sdlc/` is written `<SDLC_DOCS>/<file>`. Bind without a trailing slash; the pointers add the `/`. Bind your local copy or upstream's URL; leave unbound to skip those pointers; for upstream's URL prefer the `vX.Y.Z` tag your `SPEC_VERSION` pins once tags exist | `docs` · `https://github.com/meridun/model-repo/blob/dev/docs` |
| `DOCS_SKILL` | *(ship)* name of the installed docs-tiers skill whose naming/sizing/placement rules the docs fan-out applies inline; leave unbound to skip that clause | `acme-doc-tiers` |
| `LESSONS_DIR` | *(ship writes, design reads)* lessons store, one file per issue that bounced or parked on its way through (`<LESSONS_DIR>/<issue#>.md`: Issue, Paths, Failure class, Lesson — format in `sdlc/lanes/ship.md`); design applies or rejects the entries overlapping its touched paths in the plan's **Lessons** line. Bind without a trailing slash; the pointers add the `/`. Leave unbound for no behavior change; binding it also makes ship's evidence gate treat the directory as docs, so bind a docs-only directory (never one that holds executable code) | `docs/lessons` |
| `PASS_TOKEN_CAP` | *(dispatch)* one worker pass's token ceiling, judged as it ends | `100000` |
| `PASS_DURATION_CAP_MIN` | *(dispatch)* minutes a worker pass may run before it is stopped | `45` |
| `CYCLE_TOKEN_CAP` | *(dispatch)* token total after which a cycle spawns no worker | `500000` |
| `TOKEN_TOOL` | shell-output compactor — either an explicit prefix on every command, or a transparent shell wrapper (see `.github/agents/sdlc-worker.agent.md` for the two binding modes) | `tok` |
| `VERIFY_STANCE` | *(verify)* an extra review stance or checklist the lane applies **inline**, never spawned or delegated; leave unbound to skip that clause | `the verifier role's checklist in .claude/agents/verifier.md` |
| `AUDIT_STANCE` | *(audit)* an extra review stance or checklist the lane applies **inline**, adversarially, never spawned or delegated; leave unbound to skip that clause | `OWASP ASVS L1 checklist in docs/Security.md` |
| `TELEMETRY_ENV` | *(dispatch)* where the dispatcher's launch environment enables Claude Code telemetry, plus the static resource tag; never the secret itself. Unbound → no telemetry and the digest says `telemetry: off`. Content stays redacted (§ 8a) | `scheduled task environment: CLAUDE_CODE_ENABLE_TELEMETRY=1, OTLP exporters, OTEL_RESOURCE_ATTRIBUTES=sdlc.project=acme` |
| `GARDEN_FINDINGS` | *(dispatch Step 0c)* path, relative to the repo root, of a drift detector's findings file (the `discover` schema). Bound → the `garden` op files each new finding as a `stage:intake` issue on the hold marker with a gardening marker, at most 3 open at once; a human removes the hold to release each. Unbound → the step is skipped and the digest says `garden: off`. You supply the detector; none ships | `.sdlc/garden-findings.json` |

`INVARIANTS` is the one that most repays effort — it is the shared acceptance criterion build
implements to, verify exercises, and audit reviews for. Be specific and concrete.

For a local `SDLC_DOCS` binding, copy these docs into the bound directory: the three the pointers
under `sdlc/` name — `Development_SdlcComposability.md`, `Development_SdlcAdoption.md` and
`Development_AgenticSDLC.md` — plus the worked example the template profile points at,
`Development_SdlcProfileExample.md` (or `Development_SdlcProfileExample_AdoFeature.md` /
`Development_SdlcProfileExample_AdoPbi.md` for those bindings).

Then fill the profile's variation-point lines and **known deviations** (skeleton in
[Development_SdlcComposability.md](Development_SdlcComposability.md#the-conformance-profile)). Worked examples:
[Development_SdlcProfileExample.md](Development_SdlcProfileExample.md) (the minimal single-repo GitHub case
with the reference CLI); the Azure DevOps examples live in model-repo:
[Development_SdlcProfileExample_AdoFeature.md](https://github.com/meridun/model-repo/blob/ff7200f/docs/Development_SdlcProfileExample_AdoFeature.md)
(multi-repo Features) and [Development_SdlcProfileExample_AdoPbi.md](https://github.com/meridun/model-repo/blob/ff7200f/docs/Development_SdlcProfileExample_AdoPbi.md)
(single-repo PBIs).

## 4. The gh-issue deterministic core (recommended)

`sdlc/bindings/gh-issue/sdlc.mjs` (plain Node, no dependencies) ships in the copied tree. Adapt
the constants at its top — `DEFAULT_BRANCH`, `PROD_BRANCH`, and the worktree root function, plus
the progress-stall thresholds if their defaults don't suit (§10, *Progress-stall check*) —
and set `SDLC_CLI` in the profile. The CLI reads no profile, so these edits are a **declared
deviation**: fill the template profile's standard entry under `## Known deviations from spec`,
naming every constant you adapted (these and the others this guide says to adapt there, such as
`DISCOVERY_CAP` and the retry constants). A re-sync of `sdlc/bindings/` reverts them (§ 10), so
after adapting them, and after every re-sync, re-check them from the repository root:

```bash
git grep -n -E "^export const (DEFAULT_BRANCH|PROD_BRANCH) " -- sdlc/bindings/gh-issue/sdlc.mjs
```

and compare the two values by eye with the profile's `DEFAULT_BRANCH` and `PROD_BRANCH` (and
`WORKTREE_ROOT` with `../<repo>-wt`, below). The CLI derives `<WORKTREE_ROOT>` from the main
checkout as its sibling `<repo>-wt` (`<repo>` is the main checkout's directory name), so bind
`WORKTREE_ROOT` to `../<repo>-wt`: `sdlc worktree <N> <type>/<N>-<slug>` creates
`../<repo>-wt/<N>` on that branch (a missing or non-conforming branch is refused), and
`sdlc worktree-sweep` only ever touches worktrees exactly there (parent is the root, last segment
a canonical issue number: positive, no leading zeros). Both commands need an ordinary clone whose
git common dir is `<main checkout>/.git`; they refuse separate-git-dir, submodule and bare
layouts (`sdlc/bindings/gh-issue/BINDING.md`). `sdlc worktree` junctions each new worktree's
`node_modules`
to the main checkout's install (see the shared-install rule in `sdlc/README.md`); non-Node
projects simply get a `no-source` no-op. The prompts already route every claim, emit, gate, lock,
and dependency ritual through it wherever the binding says **CLI**.

Why bother: `advance` validates every transition against the stage graph, which kills the
hand-typed label-typo class (`stage:verfy`) by construction, and it makes the gate, machine
maintenance lock, and claim-verify race check deterministic — the agent supplies judgment (what to
spawn, what to write in comments), the CLI supplies the state math. The pure helpers are exported
and the gh/git executors injectable, so you can unit-test your adaptations without touching GitHub.

**Binding tests.** The binding's tests are `test/sdlc.test.mjs` plus its fixture
`test/fixtures/issue-46-body.md`. Both live outside `sdlc/`, so copy both to the same paths in your
repo: the test imports `../sdlc/bindings/gh-issue/sdlc.mjs` and reads the fixture from the
`fixtures/` directory beside itself, and without the fixture one test fails. Run them with
`node --test test/sdlc.test.mjs`.

The dependency gate needs `gh` ≥ 2.86 (§ 0; native issue-dependency fields in GraphQL) and a
token with `repo` scope; on a failure the `lanes` / `cycle-prep` report says
`deps: edge query FAILED` and that cycle degrades to the label-only gate rather than aborting. The same query carries each
issue's author trust, so on that failure only `sdlc:vouched` issues stay eligible.

**Retry holds (#30).** The optional `retry` op (gh-issue: `sdlc retry`) spaces a transient
stall's retries. Its constants sit at the top of `sdlc.mjs` (`RETRY_BASE_MS`, `RETRY_CAP_MS`,
`RETRY_MAX_ATTEMPTS`, `RETRY_SKEW_MS`, `TRANSIENT_CLASSES`); adapt them if the defaults (30 min
doubling to 4 h, 4 attempts) don't suit. A pending hold is an `sdlc:wip` lock with no live
worker, kept for at most the cap plus one cycle. A fork on another binding without `retry` keeps
today's resume-once-then-park behavior; a fork with its own reaper must make it skip a pending
hold, or it strips the lock the hold depends on.

### 4a. Migrate prose dependencies to native edges (on adoption, then every cycle)

Blocking is read from GitHub's **native issue dependencies** (see the binding's `labels.md`), so a
backlog whose dependencies live in prose (`Depends on #n`, `Blocked by #n`) and a hand-kept
`blocked` label is invisible to the gate until migrated. Run it by hand once on adoption to
review the proposals; afterwards `cycle-prep` runs the same pass every cycle (its
`=== deps-migrate ===` section, applied under `--apply` — the binding's `dep-migrate` op) so
prose on newly filed issues is converted without waiting for intake. `<SDLC_CLI>` below is your
profile's `SDLC_CLI` value (see the § 3 table). The migration is a dry run by default:

```bash
<SDLC_CLI> deps --migrate
```

It parses only **line-leading** declarations (`Depends on #12`, `- Blocked by: #13, #14`,
`**Requires** #15`, `After #16`) — narrative mentions such as "None depends on #1337" never
propose an edge — and prints one `#dependent blocked_by #blocker (OPEN|CLOSED)` line per proposed
edge (edges to closed blockers are harmless and make `ready` derivable), plus a `skipped` line for
a reference that isn't an issue in this repo (deleted, transferred, or cross-repo — native edges
are per-repo; keep those as `sdlc:hold` + prose). Review the list, then create the edges:

```bash
<SDLC_CLI> deps --migrate --apply
```

Then run the derived-label pass and read its lint:

```bash
<SDLC_CLI> deps --apply
```

`deps` rewrites `blocked` / `ready` from edge state (it does this on every `cycle-prep --apply`
from now on) and lists what it will not repair: `label-only-blocked` (a `blocked` label with no
edge — drop the label or add the edge by hand) and `cycle` (a dependency cycle — cut an edge).
Prose lines may stay as a human mirror; the edge is authoritative from here.

## 5. Lint ratchet for repos with a backlog (optional, tracker-neutral)

A lane gate of "`<LINT_CMD>` clean" is unenforceable when `<DEFAULT_BRANCH>` is already red: a
worker can't tell its own breakage from inherited errors, so the gate is either ignored or blocks
everything. `sdlc/tools/check-lint-baseline.mjs` is a per-rule-id **ratchet**: it grandfathers the
current ESLint error counts in a committed baseline file and fails only on
growth — counts may hold or shrink, never grow — and a rule id absent from the baseline (a new
error class) also fails. It resolves `eslint` from *your* repo (a devDependency there; the script
itself has no dependencies) and runs through the ESLint Node API with `cache: false`, so a stale
`.eslintcache` can't produce phantom counts on one host and not another. It always lints the
repository it lives in (the root above `sdlc/tools/`), from any working directory, so a run from a
subdirectory gives the same verdict as a run from the root.

**Keep the baseline in your instance layer.** The default `sdlc/tools/lint-baseline.json` sits
inside the copied `sdlc/` tree, which a re-sync from upstream can overwrite. Pass `--baseline`
pointing outside it — for example `--baseline .sdlc/lint-baseline.json`, next to your profile — in
the `lint:baseline` script, so the seed step, the CI step and every `--update` use it. The default
path stays for compatibility. A relative `--baseline` resolves against the working directory, so
run the script from the repository root.

1. Add `"lint:baseline": "node sdlc/tools/check-lint-baseline.mjs --baseline .sdlc/lint-baseline.json"`
   to `package.json` scripts.
2. From a clean, fully installed checkout of `<DEFAULT_BRANCH>`, seed the baseline:
   `npm run lint:baseline -- --update` and commit `.sdlc/lint-baseline.json`.
3. Add a CI step on every PR (deterministic across hosts — `npm ci` first):
   ```yaml
   - name: Lint ratchet — ESLint error counts must not grow
     run: npm run lint:baseline
   ```
4. Bind `LINT_CMD` to `npm run lint:baseline` in the profile and say so on its VP5 line; bind
   `LINT_RATCHET_CMD` to the same command.
   Build and verify then gate on **ratchet passes + touched files clean** (`npx eslint <files>`);
   `npm run lint` stays the interactive/human command and is expected to be red until the
   backlog burns down. Burn it down opportunistically in files you touch, then lock in the lower
   counts with `--update` (a re-baseline that *raises* a count is a review flag, not a fix).

A malformed, unreadable or wrong-shaped baseline file exits 2 with a one-line reason and a final
`lint-baseline: next:` line, like every other failure. So does a missing baseline file in check
mode (`lint-baseline: baseline not found — <file>`; seed it with `--update`, which creates it) and
a `--baseline` with no value (`lint-baseline: bad arguments — …`). When a non-default
`--baseline` is in use, every re-baseline hint the script prints carries it. On every failing run
the full per-rule list is written to `detail.txt` in a fresh `os.tmpdir()/lint-baseline-XXXXXX/`
directory (created exclusively, never overwriting an existing path) and the path is printed; the
console list itself is capped at 20 rules. One small directory is left per failing run, so clear
them on shared runners.

Non-ESLint stacks: the pure helpers (`aggregateCounts` / `compareToBaseline` / `reportCheck`)
are generic — swap `lintRepo` for your linter's JSON output and keep the same baseline shape.

The **shape** generalises past lint: any counter you want to stop getting worse — stray console
output, TODO markers, bundle size, skipped tests — can ride the same committed-baseline /
fail-on-growth / new-key-fails contract as a sibling check (e.g. a `check:console-baseline` script
wired into CI next to the lint ratchet).

## 6. Choose your concurrency variant

- Small backlog / single tree → **serial** (see
  [Development_AgenticSDLC.md](Development_AgenticSDLC.md#concurrency-variants); simplify
  `dispatch.md` per the note there, and you can ignore the worktree steps).
- Throughput matters → keep the shipped **per-issue** model. Nothing to create up front: there is
  no dispatcher singleton — overlapping dispatch runs deconflict via per-issue claims, idempotent
  tracker writes, and a per-machine maintenance lock the dispatcher creates automatically at
  `.git/sdlc-maint.lock`. Just confirm your platform allows git worktrees.

Design is a **standard stage** — every item gets a reviewed implementation plan there (spec-lite
for small items), so the `stage:design` marker and the shipped `sdlc/lanes/design.md` worker are
part of the default pipeline. What you decide is whether to bind its **UX track**: bind
`DESIGN_ARTIFACTS` in your profile if your work is user-facing and worth storyboarding; leave it
unbound to run spec-track only.

## 7. Dry-run manually before scheduling

Paste `sdlc/README.md`, your profile (`.sdlc/PROFILE.md` if you keep one, otherwise
`sdlc/PROFILE.md`), your `BINDING.md`, and one lane file (start with `lanes/intake.md`) into an
agent session pointed at your repo. Feed it a real issue at `stage:intake`. Watch it CLAIM, WORK,
and EMIT. The prompt behaves identically whether a human or a scheduler fired it — so a clean
manual pass means the scheduled one will work. Walk one issue all the way through intake → ship
this way before automating.

## 8. Schedule the dispatcher

Register a recurring task whose body is a **thin pointer** to `dispatch.md`, e.g.:

> Read `<REPO_PATH>/sdlc/dispatch.md` (with the profile — `.sdlc/PROFILE.md` if that file exists,
> otherwise `sdlc/PROFILE.md` — and the bound `sdlc/bindings/<BINDING>/BINDING.md`) and execute
> one dispatch cycle for the `<PROJECT>` project: spawn one `<WORKER_AGENT>` subagent per
> non-empty lane as the file directs. The file is the canonical prompt; follow it exactly.

When you register or paste a prompt that names `<REPO_PATH>` (this pointer, or the prompts in
`dispatch.md`, `focus.md` and `attended.md`) and the profile binds `REPO_PATH` to a derivation
rule, write the literal path of the main checkout in its place.

Keep the delegation cue ("spawn one `<WORKER_AGENT>` subagent per …") in the pointer itself:
harness versions have been observed declining to spawn subagents from prompts that carry no
explicit delegation instruction, and the pointer is the first text the scheduled session sees.

The task's session **is** the dispatcher: it reads `dispatch.md` in the main session and spawns
one `<WORKER_AGENT>` subagent per non-empty lane. There is no dispatcher subagent.

Cadence: hourly is typical (the 2h reap threshold assumes ≤ hourly). Options:
- **Claude Code scheduled tasks** — the native path; the task's session runs the dispatcher.
- **cron + headless agent** — `cron` → a headless agent invocation with the pointer as its prompt.
- **CI cron** (GitHub Actions `schedule:`) — a job that runs the agent CLI against the pointer.
- **Windows Task Scheduler + headless agent** — below.

**Windows (Task Scheduler).** Keep a PowerShell launcher **outside** the repo, since it holds the
literal main-checkout path. It changes to the main checkout and runs Claude Code headless, with
the worktree root as an extra directory and the allow-list below:

```powershell
# <launcher path>, e.g. a .ps1 in your user profile; never committed
Set-Location '<REPO_PATH>'
claude -p '<the thin pointer above, with <REPO_PATH> written literally>' `
  --add-dir '<REPO_PATH>-wt' `
  --allowedTools 'Agent Read Grep Glob Edit Write Bash(git *) Bash(gh *) Bash(node *) Bash(npm *)'
```

`<REPO_PATH>-wt` is the gh-issue worktree root (`../<repo>-wt`) as an absolute path. Register,
inspect and remove the task from a terminal:

```bat
schtasks /Create /TN sdlc-dispatch /SC HOURLY /TR "powershell -NoProfile -ExecutionPolicy Bypass -File <launcher path>"
schtasks /Query /TN sdlc-dispatch
schtasks /Delete /TN sdlc-dispatch /F
```

The task runs as the logged-in user who created it, and uses that user's `claude` and `gh`
logins.

**Unattended permissions.** A headless session cannot answer a permission prompt, so allow what
the cycle needs and nothing broader:

- the agent-spawning tool (`Agent`): the dispatcher spawns the workers. The worker agent file's
  own tool list still excludes it, so workers cannot delegate;
- file read, search, edit and write (`Read`, `Grep`, `Glob`, `Edit`, `Write`) in the main checkout
  and `<WORKTREE_ROOT>`;
- shell commands `git`, `gh` and `node`, plus whatever the profile's `TEST_CMD`,
  `FULL_SUITE_CMD`, `LINT_CMD`, `SMOKE_CMD` and `BUILD_CMD` invoke (e.g. `npm`).

Never use a skip-all-permissions mode. This list is a permission boundary, not a sandbox: `node`
and `npm` can run arbitrary code, so the containment that matters is the trust gate below plus the
`--add-dir` scope. A command the harness denies lands on the digest's `refused:` line (below).

**Enable it only once your queue depth justifies the spend** — each cycle costs tokens per non-empty
lane. Until then, run it manually on demand. Before it runs unattended, bind the three cap keys
(`PASS_TOKEN_CAP`, `PASS_DURATION_CAP_MIN`, `CYCLE_TOKEN_CAP`): a tripped pass cap can park the
issue, a reached cycle cap stops the cycle spawning, and unbound means no cap (`sdlc/dispatch.md`
per-lane step 5 has the limits — the token cap judges a pass only after it ends, and the
duration cap stops a worker only when the dispatcher is awake to check).

**On a public repo, know the trust gate first.** With `gh-issue`, only issues filed by an owner,
org member or collaborator are eligible, claimable or enrolled; anyone else's issue waits until a
human with triage rights reads it and adds `sdlc:vouched` (created by the `labels.md` script).
The wait is visible: `sdlc digest` lists such an issue on its `awaiting approval:` line, and
each cycle's `sdlc trust-park` (part of `cycle-prep --apply`) parks it with `sdlc:needs-human`
and one fixed comment when it has no stage label, no `sdlc:wip` and no `sdlc:shipped` (only
those are parked; a staged, locked or shipped one stays ineligible through the lane gate). To
approve, run `sdlc vouch <n>` yourself in a terminal: it adds `sdlc:vouched` and lifts the
trust park in one edit, and the next cycle enrols the issue. It refuses without a terminal, a
guard against accidental automated use beside the rule that automation never vouches. Expect
the park and the comment on existing unstaged untrusted issues the first time a cycle runs
with it.
Comments by anyone else are never read as pipeline markers or sanctions, and `sdlc thread`
withholds their text. Never put `sdlc:vouched` in an issue template. See the binding's
§3 *Author trust* for what stays exposed.

**A scheduled run is unattended.** No human is there to answer, so what governs it is the prompt
head of `sdlc/dispatch.md`: the *The dispatcher never* list, the *Unattended runs* rule (never
ask, never wait; leave human-needed steps for the human and name them in the digest) and the
*Refused commands* rule (record a command the harness refused, never route around it, carry on
with the rest). These are prompt rules, not enforcement: nothing in the binding's core checks
them. After the first cycles, read the digest's `refused:` line; widen a harness permission only
by your own decision, never because a refusal appeared. If your main checkout carries an expected
uncommitted change, record it in the profile's VP4 bullet so a digest reader does not take it for
a fault.

**Dispatcher sizing:** keep the dispatcher itself mid-tier (sonnet-class) even once its steps are
CLI-scripted — a dispatch failure is systemic (a whole cycle misroutes), not per-issue like a worker
failure. Consider dropping it to a small model (haiku-class) only after the worktree sweep and
conflict scan are scripted too and you've observed several clean cycles.

### 8a. Dispatch telemetry (optional)

The digest's token line is one figure per cycle. For a durable per-lane record of cost and tool
errors across cycles, bind `TELEMETRY_ENV` and export Claude Code's OpenTelemetry data to a
collector. The key does two things: it records where the dispatcher's launch environment sets
the variables below, and it makes the digest write its telemetry lines. Nothing in the pipeline
sets, reads or checks these variables.

Set them where the dispatcher **process** starts — the scheduled task's or launcher's
environment, or a Claude Code settings `env` block you own. A worker or the dispatcher never sets
them mid-session; they take effect only at process start.

- `CLAUDE_CODE_ENABLE_TELEMETRY=1` — required.
- `OTEL_METRICS_EXPORTER` and `OTEL_LOGS_EXPORTER` — e.g. `otlp`. Per-lane figures need the logs
  exporter (events); metrics alone cannot split by lane.
- `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_ENDPOINT` — your collector.
- `OTEL_EXPORTER_OTLP_HEADERS` — auth headers. Keep them in the machine environment or an
  uncommitted user-level or local settings file, never in `PROFILE.md`, a doc, the digest or a
  checked-in settings file.
- `OTEL_RESOURCE_ATTRIBUTES` — one static tag, e.g. `sdlc.project=acme`, so a shared collector
  can filter the pipeline's sessions. Comma-separated `key=value`; no spaces, commas or quotes in
  values.

**Keep content redacted — that is the default, and it must stay.** Never set any of
`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_ASSISTANT_RESPONSES`, `OTEL_LOG_TOOL_DETAILS`,
`OTEL_LOG_TOOL_CONTENT` or `OTEL_LOG_RAW_API_BODIES`; each is off by default and each would ship
prompt, response or tool content (issue text included) to the collector. Some identity data is
attached regardless: events and metrics carry `user.email` and account identifiers by default, so
point the exporter only at a collector you control.

**What can be tagged, plainly.** The variables are process-level, and the workers are subagents
inside the dispatcher's one process, so a resource attribute holds one value for the whole cycle.
It cannot carry a lane, and it cannot carry the run-id, which `cycle-prep` mints after the process
starts. The agent name does not separate lanes either: every worker is the same agent type, and a
user-defined agent name is redacted unless `OTEL_LOG_TOOL_DETAILS` is set, which the rule above
forbids. What does work:

- **Per cycle:** the standard `session.id` attribute — the dispatcher's session. The digest's
  `telemetry: on — session <id> / run-id <run-id>` line maps it to the run-id.
- **Per lane:** the `agent_id` attribute on a subagent's own events. The digest's
  `workers: <lane> <agent id> / …` line maps each lane to the agent ID its completion returned.
- Join the exported events on those IDs: `claude_code.api_request` (`cost_usd`, token counts) for
  cost and tokens, `claude_code.tool_result` (`success`, `error_type`) for tool-error rates,
  `claude_code.api_error` for API errors, and `claude_code.subagent_completed` (`duration_ms`,
  `total_tool_uses`) for pass duration and tool use.
- The metrics `claude_code.cost.usage` (USD) and `claude_code.token.usage` (attribute `type`:
  `input`, `output`, `cacheRead`, `cacheCreation`) give per-cycle totals, split only main versus
  subagent (`query_source`) — not per lane.

Sources: [Claude Code monitoring](https://code.claude.com/docs/en/monitoring-usage),
[environment variables](https://code.claude.com/docs/en/env-vars),
[subagents](https://code.claude.com/docs/en/sub-agents).

## 9. Watch the first few cycles

The dispatcher's digest (end of every run) is your dashboard: cycle duration, machine-lock result,
git maintenance, one line per lane, queue depths, parked items, and **token cost per lane + cycle
total**, plus the budget caps and any trips. That token line is the trend to watch for cost
regressions. Parked (`sdlc:needs-human`) items are your action queue.

**Track which pipeline paths the chain has actually exercised.** A full-chain ADVANCE run proves
the happy path, but most BOUNCE/PARK/CONTINUE tails start out unproven — keep a short provenance
list (which issues proved which paths) in your pipeline doc, and exercise an unproven tail
manually before trusting it scheduled. Fold what those runs teach back into the worker prompts;
the prompts, not the list, stay canonical for behavior.

## 10. Staying current

Upstream sync is manual (see [Development_SdlcComposability.md][dist-model]).
A re-sync overwrites, from a newer tag (or, on a bare-sha pin, a newer `dev` commit):
`sdlc/README.md`, `sdlc/lanes/`, `sdlc/dispatch.md`, `sdlc/focus.md`, `sdlc/attended.md`,
`sdlc/tools/`, `sdlc/bindings/`, and the template `sdlc/PROFILE.md` (only when your filled
profile is `.sdlc/PROFILE.md`; a fork that filled `sdlc/PROFILE.md` in place diffs it against the
new template instead of overwriting it). Then:

1. Re-apply the `sdlc.mjs` constants your profile declares as deviations — the overwrite of
   `sdlc/bindings/` reverts them — and run the § 4 re-check against the profile.
2. Re-copy `test/sdlc.test.mjs` and `test/fixtures/issue-46-body.md` (§ 4) and run them.
3. Bump `SPEC_VERSION`, and diff the profile against the new `PROFILE.md` template for keys added
   since your version.

Your profile and its declared deviations are the only local state.

[dist-model]: Development_SdlcComposability.md#distribution-model-hybrid-fork-per-project

**Versions and releases.** model-repo releases the spec as semver tags `vX.Y.Z`, recorded in the
root `CHANGELOG.md`. While the spec is at `0.x`, a breaking change bumps MINOR and anything else
bumps PATCH; the full rule is in the CHANGELOG header. Each entry carries a **Porting notes** block
with four bullets: placeholders, lane behaviour, CLI commands, and breaking. The release process:

1. Release prep (human) writes the CHANGELOG entry in a PR to `dev`, from the Downstream impact
   statement every PR body already carries. Entries may collect under `## Unreleased` between
   releases.
2. The human merges `dev` into the release branch, then creates an annotated `vX.Y.Z` tag on that
   release merge commit. Publishing a GitHub release from the entry is optional.
3. Workers never create or push tags: the release branch is off-limits to them.

**Pin convention.** A fork's profile records `SPEC_VERSION` as `model-repo vX.Y.Z` when that tag
exists upstream, or in the bare-sha form below before it does, and lists its local adaptations
in that profile's `## Known deviations from spec`. Re-sync tag to tag: read the Porting notes of
every release after your pin, oldest first, then overwrite and bump the pin. Each bullet obliges a
fork as follows:

- **Placeholders** — diff your profile against the new `PROFILE.md` template and fill new keys.
- **Lane behaviour** — re-read the named lanes and check your declared deviations still apply.
- **CLI commands** — re-copy the binding, re-apply its declared constants, and re-copy and re-run
  its tests (`test/sdlc.test.mjs` with `test/fixtures/issue-46-body.md`).
- **Breaking** — follow the entry's migration line before the overwrite.

**Bare-sha pin.** A `model-repo vX.Y.Z` pin is valid only when that tag exists upstream. A fork
that syncs unreleased `dev` work, or syncs before any tag exists, pins
`model-repo <sha7> (unreleased, <YYYY-MM-DD>)`: `<sha7>` is the 7-character short sha of the
upstream `dev` commit it synced from (the source commit, not the fork's porting commit), and
`<YYYY-MM-DD>` is that commit's committer date (`git log -1 --format=%cs <sha>`), so the pin is
reproducible from the sha alone. Example: `model-repo bfb9716 (unreleased, 2026-12-07)`.

To find which `## Unreleased` entries a sha pin already includes, run
`git show <sha>:CHANGELOG.md`: it prints the changelog as of the pin, and every entry in its
`## Unreleased` section (the Summary bullets and the per-issue `(#n)` Porting-notes items) is
already in the fork. On the next sync to a tag `vX.Y.Z`, first confirm the tag contains the pin
(`git merge-base --is-ancestor <sha> vX.Y.Z` exits 0), then read the Porting notes of each
release after the pin, oldest first, skipping the items that were already under `## Unreleased`
at the pin. If the ancestry check fails (for example, the release was squash-merged), the pin
gives no baseline: diff from the sha in full, as `pemr-upstream-sync` does when the baseline is
unknown. A sync to a newer `dev` commit reads only the Unreleased items added since
(`git diff <sha> <new-sha> -- CHANGELOG.md`) and keeps the bare-sha form. The first sync to a
tag that contains the pin moves it to `model-repo vX.Y.Z`.

**Discoveries (#19).** The binding contract gained an optional worker op, `discover`: a build,
verify or audit worker files an out-of-scope finding as a new `stage:intake` issue linked to the
issue it was working on, instead of dropping it or folding it into the change. The `gh-issue` core
implements it as `sdlc discover <issue> <run-id> <file> [--apply]`; its per-pass cap is the
`DISCOVERY_CAP` constant (3) at the top of `sdlc.mjs`, adapted there like `DEFAULT_BRANCH`. The
README's STOP contract gained an optional `discoveries` field in the result block. A dispatcher
that ignores the field keeps working. The `ado-feature` and `ado-pbi` bindings do not support the
op, so a fork using one of them does nothing: its workers list discoveries in the emit body only.
The same README change adds a prompt-behavior rule every fork inherits: a security-sensitive
finding is never a discovery and never goes into the emit body; the worker PARKs with a comment
that names no detail and gives the detail only in its reply to the dispatcher.

**Discoveries arrive held (#94).** The `gh-issue` `sdlc discover --apply` now files each new issue
with `sdlc:hold` beside `stage:intake`, in the same `gh issue create`, so no lane claims it until
a human reads it and removes the hold. The `sdlc:hold` label must exist (`labels.md`); without it
the create fails and nothing is filed. The origin's record comment ends with a line saying the
issues were filed held, and the dispatcher's digest gains a `discoveries:` line built from the
workers' result blocks. A fork that relied on discoveries flowing into intake unattended must now
remove the hold by hand. A note on a judged duplicate is unchanged. The `ado-feature` and
`ado-pbi` bindings have no `discover` op and are unaffected.

**Progress-stall check (#26).** The dispatcher's step 4 gained a progress check: after the
lock-age self-heal, it reads the optional `progress <issue>` op for each non-IDLE result and parks
an item that loops while every pass looks healthy (a no-progress CONTINUE streak, a repeated
failure class, a ping-pong between two stages), verify-before-write, with the evidence. The park
comment ends `parked for human review`, which marks the review boundary. The check never removes
`sdlc:wip`, never reaps or releases, and leaves the lock-age rules and the 2-hour reap unchanged.
The `emit` contract gained an optional `--class <slug>` (BOUNCE or CONTINUE, a category name
only) and the README a rule for lanes to pass one. The `gh-issue` core implements `progress` as
`sdlc heal [<lane>] <issue> --progress` and a `progress:` line on `sdlc context`; its `emit`
writes `sdlc:class <slug>` and, on CONTINUE, `sdlc:head <sha|unknown>` directly under the marker
line. Its thresholds are the constants `NO_PROGRESS_CONTINUE_LIMIT` (2), `REPEATED_CLASS_LIMIT`
(3) and `PING_PONG_CYCLES` (3) at the top of `sdlc.mjs`, adapted there like `DEFAULT_BRANCH`. A
fork on the `gh-issue` binding re-copies the binding and the core prompts; plain `heal` output is
unchanged. The `ado-feature` and `ado-pbi` bindings do not support the op, so a fork using one of
them does nothing: its dispatcher skips the check.

**Dispatcher post-pass checks and held findings (#89).** A change a fork must act on. The
dispatcher's step 4 now runs five checks on each non-IDLE worker pass and parks the issue on a
failed one: the main checkout is as it was before the worker ran (a warning only, never a park),
a trusted claim by the worker's run-id precedes its outcome, the reported head is the remote
head, an intake ADVANCE left its two sections, and after ship every commit past the audited SHA
is docs-only or a clean merge. The worker JSON result block gained two optional fields, `head`
(build, verify and ship set it to the SHA they pushed) and `held_finding` (the detail of a held
security-sensitive finding; the dispatcher writes it to an untracked local file and the digest
carries only the path, never the detail). The `gh-issue` core adds `sdlc post-check` and
`sdlc held-finding <issue> <run-id> [--file <path>]`, and `emit` writes `sdlc:head <sha>` on an
audit ADVANCE. `sdlc/attended.md` shrinks to what needs a human in the session; its pasteable
prompt is unchanged. A fork on the `gh-issue` binding re-copies the binding, the core prompts and
the lane prompts; a worker that sets neither new field keeps working. The `ado-feature` and
`ado-pbi` bindings do not support the ops, so a fork using one runs the five checks by hand
with the same park rule.

**Post-pass check hardening (#91).** A change a fork must act on. Audit's ADVANCE now passes the
SHA it reviewed to `emit` (gh-issue: `--audited-sha <full SHA>`), and `emit` records that SHA as
`sdlc:head` instead of reading the branch head at emit time. It refuses, writing nothing, when the
flag is missing, when the remote branch head differs from it, or when the head cannot be read, so
a worker still on the old audit text is refused and its claim stays live. A post-check or cap park
is skipped, with the reason `newer outcome by <run-id> since`, when another run recorded a trusted
outcome after the judged pass's own outcome (or its claim, when it emitted none). The dispatcher
also calls the IDLE form (gh-issue: `sdlc post-check --idle <run-id>`) for every IDLE result,
which compares the main checkout and deletes that run's status capture. A fork on the `gh-issue`
binding re-copies the binding, the core prompts and the lane prompts; the `ado-feature` and
`ado-pbi` bindings apply the same rules by hand.

**Instance-layer profile (#86).** Non-breaking. The profile may now live at `.sdlc/PROFILE.md`
outside the copied tree; when that file exists it takes precedence, and `sdlc/PROFILE.md` ships as
a blank template. An existing filled `sdlc/PROFILE.md` keeps working unchanged: with no
`.sdlc/PROFILE.md` it is still the profile. Moving it to `.sdlc/PROFILE.md` is optional and lets
a re-sync overwrite the whole tree, `sdlc/PROFILE.md` included. Two new optional keys,
`VERIFY_STANCE` and `AUDIT_STANCE`, carry an extra stance the verify and audit lanes apply inline.
A fork that kept upstream's old verify/audit paragraphs naming the `verifier` /
`security-executor` role agents loses them on the next sync unless it binds the two keys.

**One issue-branch rule (#100).** A change a fork must act on. Every reader of the issue branch
takes the one remote `<type>/<issue#>-<slug>` branch, not counting `docs/<issue#>-design`; zero or
several is unreadable. Build no longer adopts an off-pattern branch as-is: it cuts a conforming
branch at the adopted branch's tip, pushes it, and PARKs when several conforming branches exist.
Verify's no-branch fallback now cuts a `test/<issue#>-<slug>` host branch with an empty marker
commit, audit passes the host head as the audited SHA, and ship works on the host branch and PARKs
when nothing shippable remains. In the `gh-issue` core, post-check `remote-head` now fails on
several conforming branches (it used to pass if the reported head matched any one) and fails when
the reported head equals only the design branch's head; zero branches stays `unavailable`. A fork
re-copies the five lane prompts, `BINDING.md` and `sdlc.mjs`; the `ado-feature` and `ado-pbi`
bindings apply the same rule by hand. `emit` is unchanged.

**Gardening generator (#32).** Non-breaking: with the new optional key `GARDEN_FINDINGS` unbound,
a dispatch cycle is unchanged and the digest gains only `garden: off`. The dispatcher gained an
optional Step 0c and the binding contract an optional dispatcher op, `garden`, which files a
drift detector's findings as `stage:intake` issues on `sdlc:hold`, never a branch or a pull
request. To turn it on: create the `sdlc:garden` label (`labels.md`), bind `GARDEN_FINDINGS` to
the path of a findings file (the `discover` schema), and supply a detector that writes it; none
ships. The `gh-issue` core implements the op as `sdlc garden --findings <path> [--apply]`, capped
at 3 open `sdlc:garden` issues in total (the `GARDEN_CAP` constant at the top of `sdlc.mjs`).
Each filed issue waits on the hold until a human removes it, exactly like a discovery. A detector
must never write a security-sensitive finding to the file, because the filed text is tracker
text. Retiring lint-ratchet entries is a possible detector for forks that bind
`LINT_RATCHET_CMD`; none ships. The `ado-feature` and `ado-pbi` bindings have no `garden` op, so
Step 0c is skipped there. A fork re-copies `dispatch.md`, `README.md`, the template `PROFILE.md`,
`bindings/README.md`, its binding and, on `gh-issue`, `sdlc.mjs` and `labels.md`.

**Known downstreams (optional).** model-repo's `README.md` keeps a `## Known downstreams` section,
one line per fork: the repo, its pinned version, and optionally the date it pinned. A fork adds
or updates its line in its port-back PR, so a port-back shows where an improvement came from.
