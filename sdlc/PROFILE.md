# SDLC profile: <PROJECT>

**Which file is the profile:** `.sdlc/PROFILE.md` at the repository root when that file exists,
otherwise this file (`sdlc/PROFILE.md`). In a repository that has `.sdlc/PROFILE.md`, this file is
only the blank template — read the keys from `.sdlc/PROFILE.md`.

**The one file adoption fills** — fill it in place, or keep the copied `sdlc/` tree verbatim and
put the filled copy at `.sdlc/PROFILE.md` (recommended when you sync the tree from upstream). Every
`<KEY>` a prompt in this tree names resolves to a row of § Keys of the resolved profile; the
binding chosen here says how every abstract operation is performed; the variation points and
deviations make drift audits against `<SDLC_DOCS>/Development_SdlcComposability.md` mechanical.
Worked examples: `<SDLC_DOCS>/Development_SdlcProfileExample.md`.

Spec version: `<SPEC_VERSION>` — resolves to the `SPEC_VERSION` row below, which is the one value
to fill. You may instead write the same pin here (as the worked examples do); when the two differ,
the row wins.

## Keys

Required:

| Key | Value | Meaning |
|---|---|---|
| `BINDING` | | which `bindings/<name>/BINDING.md` is bound (`gh-issue`, `ado-feature` and `ado-pbi` ship with the tree) |
| `SDLC_CLI` | | the binding's deterministic core invocation, or `none` (`sdlc …` in any prompt means this). Pin it to the main checkout so a worker inside an issue worktree never runs its branch's unmerged copy of the CLI. Bind a literal path or a derivation rule (e.g. `node <REPO_PATH>/sdlc/bindings/gh-issue/sdlc.mjs` with `REPO_PATH` derived); the derivation is recommended, so no tracked file holds a machine-specific path |
| `SPEC_VERSION` | | the upstream framework pin this profile tracks: `model-repo vX.Y.Z` for a tagged release, or `model-repo <sha7> (unreleased, <YYYY-MM-DD>)` for unreleased `dev` (see `<SDLC_DOCS>/Development_SdlcAdoption.md` §10) |
| `PROJECT` | | project name (every worker's opening line) |
| `REPO_PATH` | | local working directory the scheduled agent runs in (the main checkout). Bind a literal path or a derivation rule (e.g. "the first entry of `git worktree list`"); the derivation is recommended, so no tracked file holds a machine-specific path. The dispatcher resolves a derived value once and inlines the literal path in each worker prompt |
| `WORKER_AGENT` | | the isolated worker agent's `subagent_type` name — the agent definition the adoption guide describes; rename it project-scoped (e.g. `acme-sdlc-worker`) on adoption |
| `DEFAULT_BRANCH` | | integration branch — PRs target it, branches cut from it |
| `PROD_BRANCH` | | release branch — **off-limits** to all workers |
| `WORKTREE_ROOT` | | where issue-scoped worktrees live: issue N's worktree is `<WORKTREE_ROOT>/<N>` (e.g. `../acme-wt`). With `gh-issue` it must equal `../<repo>-wt`, `<repo>` being the main checkout's directory name: `sdlc.mjs` derives the root that way and takes no override |
| `BUILD_CMD` | | build/compile/launch the software for a real run |
| `TEST_CMD` | | targeted test run (build stage) |
| `FULL_SUITE_CMD` | | full test suite (verify stage) |
| `LINT_CMD` | | lint/format/type gate; on a repo with a lint backlog bind the ratchet (`<LINT_RATCHET_CMD>`) |
| `SMOKE_CMD` | | repeatable real-run / e2e / smoke spec (verify stage) |
| `LANG_CONVENTIONS` | | the lint/format/test bar in one line |
| `INVARIANTS` | | project rules that are ACs on **every** change — list them; the key that most repays effort |
| `DECISION_RECORD` | | where decisions are logged (a doc section, a registry file) |
| `DOCS_SINKS` | | documentation targets ship fans out to |

Optional — an unbound key means the lane step it gates is **skipped, not improvised** (for the
three cap keys, that cap is not applied; `dispatch.md` per-lane step 5 holds what each does):

| Key | Value | Meaning |
|---|---|---|
| `DESIGN_ARTIFACTS` | | design UX track: the project's conventions for storyboards/mockups — what they are, where they live, how they're authored; unbound → spec track only |
| `KNOWN_ENV_LIMITS` | | verify: a gate that can't run here, its accepted substitute, and the report wording |
| `LINT_RATCHET_CMD` | | build, verify: the lint ratchet's invocation, read only where `LINT_CMD` is bound to the ratchet; leave unbound otherwise. Pass `--baseline` pointing at the instance layer (e.g. `--baseline .sdlc/lint-baseline.json`), so a re-sync of `sdlc/` cannot overwrite the baseline |
| `DEP_AUDIT_CMD` | | dependency-vulnerability scanner (intake's per-pass sweep; audit's lockfile-diff check) |
| `MIGRATIONS_DIR` | | schema-migrations directory (verify migration checks; audit diff-shape check) |
| `MIGRATE_DOWN_CMD` / `MIGRATE_UP_CMD` | | with `MIGRATIONS_DIR`: roll the newest migration back / forward on a disposable DB |
| `SCHEMA_DUMP` | | with `MIGRATIONS_DIR`: the committed schema dump the migration tool regenerates |
| `DOCS_ROOT` | | docs-tiers skill: root of the L3 documentation tree |
| `DOC_DOMAINS` | | docs-tiers skill: thematic domain prefixes |
| `SDLC_DOCS` | | directory or URL prefix holding the framework's reference docs (`Development_Sdlc*.md`, `Development_AgenticSDLC.md`), joined as `<SDLC_DOCS>/<file>`. Bind without a trailing slash; the pointers add the `/`. A fork binds its local copy or upstream's URL. Unbound → the doc pointers in the core and bindings are skipped |
| `DOCS_SKILL` | | name of the installed docs-tiers skill whose naming/sizing/placement rules ship applies inline in its docs fan-out (per that skill's `SKILL.md`). Unbound → that clause is skipped |
| `LESSONS_DIR` | | the lessons store: one file per issue, `<LESSONS_DIR>/<issue#>.md`, with the fields **Issue, Paths, Failure class, Lesson** (full format in `lanes/ship.md`). Bind without a trailing slash; the pointers add the `/`. Ship writes an entry when the item bounced or parked on its way through; design reads the entries whose Paths overlap its touched paths. Unbound → both steps are skipped |
| `PASS_TOKEN_CAP` | | dispatch: one worker pass's token ceiling, judged as it ends |
| `PASS_DURATION_CAP_MIN` | | dispatch: minutes one worker pass may run before it is stopped |
| `CYCLE_TOKEN_CAP` | | dispatch: token total after which a cycle spawns no worker |
| `TOKEN_TOOL` | | shell-output compactor and its mode (explicit-prefix / transparent-wrapper — see the worker agent's definition file) |
| `VERIFY_STANCE` | | verify: an extra review stance or checklist the lane applies **inline** — never spawned, never delegated. Unbound → that clause is skipped |
| `AUDIT_STANCE` | | audit: an extra review stance or checklist the lane applies **inline**, adversarially — never spawned, never delegated. Unbound → that clause is skipped |
| `TELEMETRY_ENV` | | dispatch: where the dispatcher's launch environment enables Claude Code telemetry, and the static resource tag it sets (variable list in `<SDLC_DOCS>/Development_SdlcAdoption.md`); never the secret itself. Unbound → no telemetry, and the digest says `telemetry: off`. Prompt, response and tool content stay redacted; never bind a content-logging variable |
| `GARDEN_FINDINGS` | | dispatch Step 0c: path, relative to `<REPO_PATH>`, of a drift detector's findings file (a JSON array of `{"title", "body", "duplicate_of"?}`, the `discover` schema). Bound → the binding's `garden` op files each new finding as a `stage:intake` issue on `sdlc:hold`, at most the binding's cap open at once; a human removes the hold to release each one. Unbound → Step 0c is skipped and the digest says `garden: off`. A detector must never write a security-sensitive finding there |

## Variation points (`<SDLC_DOCS>/Development_SdlcComposability.md`)

State this project's answer to each; the Composability doc lists the options.

- **Spine:** the stages run, and any collapsed tail.
- **VP1 tracker:** the bound binding, and any label or field deviation from its `BINDING.md`.
- **VP2 topology:** single repo or multi-repo, and how the repos relate.
- **VP3 modules:** design UX track, PSI lane and lessons loop — each on or off.
- **VP4 dispatcher:** trigger (scheduled, focused or attended runs), machine lock, worktree
  location, lane tiers, shared dependency install, expected main-checkout state (any uncommitted
  change the dispatcher must leave alone, so a digest reader does not take it for a fault).
- **VP5 quality bars:** the commands above, and any `KNOWN_ENV_LIMITS` substitute.
- **Deterministic core:** whether `<SDLC_CLI>` is bound, and which operations it owns.

## Known deviations from spec

List each with why. Undeclared divergence is drift; declared divergence is legitimate. Write
`None.` when there are none.

Standard entry, gh-issue with adapted constants — keep this entry, else delete it:

- **Adapted CLI constants.** The constants at the top of `sdlc/bindings/gh-issue/sdlc.mjs` this
  project changed: `DEFAULT_BRANCH`, `PROD_BRANCH`, `worktreeRootFor`, and any other constant
  adapted there (list each with its value). Why: the CLI reads no profile, so these are edited in
  the copied tree. A re-sync of `sdlc/bindings/` reverts them: after every re-sync, re-apply them
  and re-check them against this profile's `DEFAULT_BRANCH`, `PROD_BRANCH` and `WORKTREE_ROOT`.
