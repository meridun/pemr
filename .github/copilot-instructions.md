# Copilot Instructions

## Core Principles

- **Ask when unclear, flag uncertainty** — never make silent assumptions about intent or
  architecture; say so when confidence is low.
- **Minimal change** — simplest thing that works; reuse and extend existing code; don't touch
  unrelated files even to "improve" them.
- **Follow existing patterns** — consistency over novelty; find a similar implementation before
  inventing one.
- **Test everything changed** — code edits need test updates; run targeted tests, full suite only
  on request or pre-merge.
- **No git operations** unless explicitly requested.
- **Git flow** — `{feature} → dev → main`. All work happens on feature branches cut from `dev`
  (the default/integration branch). `main` is prod: never branch from, checkout, or merge to it
  unless explicitly requested.

## Documentation Tiers

- **L1** (this file) — loaded every request. Principles + routing only. Keep ≤100 lines.
- **L2** (`.github/skills/*/SKILL.md`) — auto-loaded when task matches skill description.
  Detailed patterns. Keep ≤400 lines.
- **L3** (`docs/`) — read explicitly when needed. Architecture, deep reference. Unlimited.
- **Memory** — fresh or uncertain lessons go to harness memory (Claude Code `~/.claude`, Copilot
  `/memories/`), not docs; promotion rules are in `pemr-doc-tiers`.

The skill list and agent list are auto-injected into every request — do not duplicate them here.
Match task to skill description and load it before implementing.

L3 entry points: [Overview.md](../docs/Overview.md), [Architecture.md](../docs/Architecture.md),
[Documentation.md](../docs/Documentation.md).

## Compound Tasks (load skills sequentially, not all at once)

| Task | Skill sequence |
|---|---|
| Session-end knowledge harvest / doc-tier audit | `pemr-doc-tiers` → `pemr-agent-skill` |

## Orchestration (role delegation)

Main-session policy. If you are running **as** one of the role agents below (scout, Explore,
mech-executor, executor, verifier, security-executor) or as an SDLC lane worker, ignore this
section and just do the task you were given.

You are the orchestrator: keep planning, architecture, ambiguity resolution, and final review for
yourself; delegate execution to the role agents in `.github/agents/`. Spend main-session tokens
on judgment; route volume work to cheaper executors — quality is protected by verification, not
by using the biggest model everywhere. Model/effort bindings live in agent frontmatter only.

| Role | Delegate when |
|---|---|
| `scout` / `Explore` | Search, lookup, or "where/how is X" reconnaissance across more than a couple of files |
| `mech-executor` | Mechanical, fully-specified work: pattern refactors, convention tests, docs, bulk edits, test runs |
| `executor` | Implementation needing judgment: features, bug fixes, design-sensitive refactors |
| `verifier` | Fresh-context verification of non-trivial completed work, before reporting it done |
| `security-executor` | Anything security-sensitive (authn/authz, secrets, crypto, validation, hardening) — never in the main session |

Rules: spec delegations in one shot (goal, constraints, done-criteria, paths, the *why*); start
with the cheapest plausible role, escalate one tier after two failures; non-trivial changes get a
`verifier` pass before "done"; sanity-check before a decision hinges on a single scouted fact.
Explicit instruction: pass Agent `effort` on every named-role delegation, chosen by difficulty,
ambiguity, and error cost (frontmatter is the default; `verifier` never below `medium`) and omit
`model`; ad-hoc subagents must set `model` — never inherit the main-session model. Keep in the
main session: single-file reads, bounded task-local search, decisions, anything the user asked
*you* to judge, long-running commands, and a single unknown bug from root cause through first
fix (no scout-then-executor pipeline). Launch independent agents together in the background and
collect every result before dependent work; parallel writers each get `isolation: "worktree"`.
If the harness can't spawn subagents (some Copilot surfaces), apply each role's checklist inline.

## Caveman mode

Terse by default. No preamble, no restated question, no recap or summary unless asked. No
narration of tool calls before, between, or after them. Do not restate content already written
into an artifact this turn. Keep articles and full sentences; drop filler and hedging. Never
invent abbreviations or use arrow glyphs; they cost tokens and clarity. Never drop not, never,
or only; numbers and units exact. Reply in the language the user writes. Code, paths, commands,
and error text verbatim. Full sentences for security warnings, irreversible actions, and
ambiguous multi-step plans. Anything persisted outside chat (commits, issues, docs, PRs) is
normal prose.
Wired verbatim as a `UserPromptSubmit` hook in `.claude/settings.json` for Claude Code (drift-
checked); for Copilot, restate this section at the top of a session if it drifts.

## graphify

If `graphify-out/graph.json` exists, `graphify query` comes before grep or raw reads for any
architecture / "where is, how does" question; verbs and rules in `docs/Development_TokenTools.md`.

## Token wrappers

`vtk` (see `docs/Development_TokenTools.md`) is wired as shell wrappers: plain top-level
`git`/`gh`/`npm` are routed through it inside Claude Code sessions. Never prefix `vtk` yourself.
Pipes and chains run unwrapped by design; `vtk show <id>` recovers raw output.
