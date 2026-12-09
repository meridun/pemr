# SDLC profile: pemr

**The one file adoption fills.** Every `<KEY>` a prompt in this tree names resolves to a row
below. This is the instance profile: it takes precedence over the blank template at
`sdlc/PROFILE.md`. The core (`sdlc/README.md`, `lanes/`, `dispatch.md`, `attended.md`) and the
`gh-issue` binding are upstream verbatim and are never edited here; every project-specific decision is a row in this file or a
declared deviation at the bottom.

> **Upstream pin:** `meridun/model-repo` **ff7200f** (unreleased `dev`, 2026-12-08). To
> re-sync, diff model-repo's `sdlc/`, `test/sdlc.test.mjs`, `.github/agents/sdlc-worker.agent.md`
> against ours (read its `CHANGELOG.md` Porting notes first), then bump this pin, `SPEC_VERSION`
> and the one in `docs/Development_AgenticSDLC.md`. Local
> adaptations to preserve: listed under **Known deviations from spec** below.

## Keys

Required:

| Key | Value | Meaning |
|---|---|---|
| `BINDING` | `gh-issue` | `bindings/gh-issue/BINDING.md` |
| `SDLC_CLI` | `node <REPO_PATH>/sdlc/bindings/gh-issue/sdlc.mjs` | the deterministic core (`sdlc …` in any prompt means this); pinned to the main checkout so a worker in an issue worktree never runs its branch's unmerged copy. `<REPO_PATH>` is derived; the dispatcher inlines the resolved path in each worker prompt |
| `SPEC_VERSION` | `model-repo ff7200f (unreleased, 2026-12-08)` | bare-sha pin: model-repo has no release tag yet (`docs/Development_SdlcAdoption.md` §10) |
| `PROJECT` | pemr | |
| `REPO_PATH` | the main checkout: the first entry of `git worktree list` (derived, never a literal path) | the dispatcher resolves it once per cycle |
| `WORKER_AGENT` | `sdlc-worker` | `.github/agents/sdlc-worker.agent.md` (no Agent tool); dispatcher sets `model` explicitly |
| `DEFAULT_BRANCH` | `dev` | integration branch — PRs target it, branches cut from it |
| `PROD_BRANCH` | `main` | prod — off-limits to all workers |
| `WORKTREE_ROOT` | `../pemr-wt` | issue N's worktree is `<WORKTREE_ROOT>/<N>`; the `gh-issue` CLI derives this root and takes no override |
| `BUILD_CMD` | n/a | interpreted Python; `pip install -e .` is the only setup |
| `TEST_CMD` | `pytest <targeted paths>` | |
| `FULL_SUITE_CMD` | `pytest` | full suite over `tests/` |
| `LINT_CMD` | **unbound** | no lint/type gate declared; declare before enabling the scheduled dispatcher |
| `SMOKE_CMD` | **unbound** | declare before enabling the scheduled dispatcher (`pemr verify` on a scratch DB is the candidate) |
| `LANG_CONVENTIONS` | follow existing patterns; `.github/copilot-instructions.md` | |
| `INVARIANTS` | `docs/Architecture.md`; **public repo — no real identities** (`AGENTS.md` §"Privacy posture", `npm run check:pii`) | acceptance criteria on every change |
| `DECISION_RECORD` | in-issue `decision:` one-liner comment | |
| `DOCS_SINKS` | `docs/` (L3), `.github/skills/` (L2), `.github/copilot-instructions.md` (L1) | |

Optional — an unbound key means the lane step it gates is **skipped, not improvised**:

| Key | Value | Meaning |
|---|---|---|
| `DESIGN_ARTIFACTS` | unbound | spec track only; UX track off until UI-facing work appears (engine is CLI/SQLite) |
| `KNOWN_ENV_LIMITS` | Windows 11 / PowerShell host; no display server assumptions beyond CLI | |
| `DEP_AUDIT_CMD` | **unbound** | `pip-audit` is not installed; bind it once it is |
| `MIGRATIONS_DIR` | `migrations/` | numbered forward-only `.sql` files, tracked in `schema_migrations` |
| `MIGRATE_UP_CMD` | `pemr migrate` against a scratch DB (`--db <tmp>`) | forward only |
| `MIGRATE_DOWN_CMD` | unbound | migrations are forward-only by design; the roll-back check is skipped |
| `SCHEMA_DUMP` | unbound | no committed schema dump |
| `DOCS_ROOT` | `docs/` | |
| `DOC_DOMAINS` | `Architecture`, `Development` | |
| `SDLC_DOCS` | `docs` | the framework reference docs (`Development_Sdlc*.md`, `Development_AgenticSDLC.md`) |
| `DOCS_SKILL` | `pemr-doc-tiers` | ship applies its naming/sizing/placement rules inline in the docs fan-out |
| `LESSONS_DIR` | `docs/lessons` | lessons store: ship writes `<issue#>.md` for a bounced or parked item; design reads overlapping entries |
| `PASS_TOKEN_CAP` | `250000` | dispatch: one worker pass's token ceiling, judged as it ends (upstream's value) |
| `PASS_DURATION_CAP_MIN` | `45` | dispatch: minutes one worker pass may run before it is stopped |
| `CYCLE_TOKEN_CAP` | `750000` | dispatch: token total after which a cycle spawns no worker |
| `TOKEN_TOOL` | `vtk`, transparent-wrapper mode | call `git`/`gh`/`npm` bare; see L1 `## Token wrappers` |
| `VERIFY_STANCE` | the `verifier` role's adversarial stance, checklist in `.github/agents/verifier.agent.md` | verify applies it inline; never spawned or delegated |
| `AUDIT_STANCE` | the `security-executor` role's checklist in `.github/agents/security-executor.agent.md` | audit applies it inline, adversarially; never spawned or delegated |
| `LINT_RATCHET_CMD` | unbound | ratchet declined (see deviations) |
| `TELEMETRY_ENV` | unbound | no dispatch telemetry; the digest says `telemetry: off` |
| `GARDEN_FINDINGS` | unbound | no drift detector; dispatch Step 0c is skipped and the digest says `garden: off` |

## Variation points (`docs/Development_SdlcComposability.md`)

- **Spine:** `intake → design → queued → build → verify → audit → ship`, collapsed tail (human
  PR merge is the `ready` gate).
- **VP1 tracker:** GitHub issues per the binding; labels created 2026-07-11. Blocking is native
  issue dependencies (`sdlc deps`); the old pinned `sdlc:dispatch-lock` issue (#2) is retired.
- **VP2 topology:** single repo.
- **VP3 modules:** design UX track off; PSI lane off; lessons loop on (`LESSONS_DIR` bound);
  gardening generator off.
- **VP4 dispatcher:** Claude Code scheduled task (the SDLC dispatch task for pemr) → `dispatch.md` (currently
  **disabled**; re-enable after binding `LINT_CMD`/`SMOKE_CMD`). No dispatcher singleton:
  concurrent runs deconflict via per-issue claims, the per-machine maintenance lock
  (`.git/sdlc-maint.lock`), and idempotent GitHub writes. Workers spawn in the background with
  concrete model tiers; keep Fable-class models off the audit lane. Focused dispatch:
  `focus.md` on request (`sdlc cycle-prep --apply --issue <N>`); a human-present session follows
  `attended.md`. Budget caps are bound above. Shared dependency install: one
  `node_modules` junctioned across worktrees, refreshed by Step 0a's `sdlc node-modules --apply`.
- **VP5 quality bars:** the commands above; lint gate form is `clean` once bound (no ratchet —
  see deviations).
- **Deterministic core:** `SDLC_CLI` above owns every operation in the binding's table.

## Known deviations from spec

- **Priority tiers:** `priority:medium` is retired; **unlabeled is the default** and sorts between
  `critical` and `future` (`PRIORITY_RANK` in `sdlc.mjs`). Why: two exceptional tiers are enough;
  a default label is noise. `labels.md` still lists `priority:medium` — do not create it.
- **Outbound PII guard:** `guardOutboundBody` in `sdlc.mjs` scans every `gh` comment/create/edit
  body through `scripts/pii-scan.mjs`. Why: this repo is public (`AGENTS.md` §"Privacy posture").
- **CLI invocation:** prompts say `sdlc …`; here that is `SDLC_CLI` above (`npm run sdlc <cmd>`
  from the main checkout is equivalent).
- **`sdlc/tools/` lint ratchet not carried.** Why: ESLint-specific; pemr is Python with no lint
  command bound. Revisit if a ruff-based equivalent is wanted (reason re-confirmed 2026-12-08).
- `bindings/ado-feature` / `ado-pbi` not carried (no Azure DevOps; re-confirmed 2026-12-08).
- **`.gitattributes` `eol=lf` not carried** (declined 2026-12-08). Why: it renormalizes every CRLF
  file in the repo; do it as its own change. The EOL-agnostic config-sync check is carried.
- **Windows CI leg and aggregate `checks` job not carried** (declined 2026-12-08); `engines.node
  >=22` is. `GARDEN_FINDINGS` / `TELEMETRY_ENV` are left unbound ("later").
- `docs/Development_AgenticSDLC.md` is pemr's own operational doc (concurrency variant, CLI
  cheat-sheet), not upstream's generic model doc — that content lives in `sdlc/README.md`.
