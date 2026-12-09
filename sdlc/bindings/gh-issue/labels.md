# Label taxonomy

The `gh-issue` binding's marker substrate: every `stage:*` / `sdlc:*` / `priority:*` marker is a GitHub label. Create these once per repo.

## The labels

| Label | Colour | Meaning |
|---|---|---|
| `stage:intake` | `#0e8a16` | Awaiting triage/routing. |
| `stage:design` | `#c5def5` | Awaiting design — the implementation plan (spec track, every item); plus UX artifacts when the profile binds them. |
| `stage:queued` | `#fbca04` | Planned, awaiting admission — **the human throttle** (reviews the body's `## Implementation plan`). No worker. |
| `stage:build` | `#1d76db` | Being implemented (or waiting to be). |
| `stage:verify` | `#5319e7` | Awaiting full-suite + real-run validation. |
| `stage:audit` | `#b60205` | Awaiting read-only security/invariant review. |
| `stage:ship` | `#0052cc` | Awaiting docs fan-out + PR. |
| `sdlc:wip` | `#d93f0b` | Per-issue lock. Machine-owned, volatile. Paired with an `sdlc:claim` comment. |
| `sdlc:needs-human` | `#e99695` | Parked — a worker needs a human decision. Automation never advances it. Also the **trust park**: `sdlc trust-park` adds it (with one fixed comment) to an open issue by an untrusted author that has no `stage:*` label, no `sdlc:wip` and no `sdlc:shipped` and is not `sdlc:vouched` or `sdlc:hold`, so the wait for approval is visible (`BINDING.md` §3). Only an issue with no stage label, no live lock and no `sdlc:shipped` is parked this way. |
| `sdlc:hold` | `#000000` | Human keep-off. No worker touches it. `sdlc discover` and `sdlc garden` set it on each issue they file; a human removes it to release the issue into its lane. |
| `sdlc:garden` | `#bfd4f2` | *(optional — only where the profile binds `GARDEN_FINDINGS`)* Marks an issue the gardening generator filed (`sdlc garden`, dispatch Step 0c). The cap counts open issues carrying it (3); a human removing it, or closing the issue, frees a slot. `sdlc garden` sets it in its one create call (if the label does not exist, that create fails). |
| `sdlc:vouched` | `#0e8a16` | Human-set: work this issue although its author is not trusted (`BINDING.md` §3). Vouches for the issue, never its comments. Set by a human with `sdlc vouch <n>` (which also lifts the trust park) or by hand. Automation never sets it. |
| `sdlc:shipped` | `#8250df` | Shipped, awaiting merge: ship's terminal ADVANCE (`sdlc emit`) adds it first, then removes `stage:ship` (if the label does not exist, the emit refuses before writing anything); Step 0b enrolment and `stage-repair` leave the issue alone. The merge closes the issue with the label on; a reopened issue keeps it and is not enrolled until a human removes it. A CLI transition that adds a stage label drops it; otherwise a human removes it (PR closed unmerged or needing rework). |
| `priority:critical` | `#b60205` | Claimed first within a lane. |
| `priority:medium` | `#fbca04` | Default priority. |
| `priority:future` | `#c2e0c6` | Claimed last. |
| `blocked` | `#d876e3` | *(derived, optional)* Has an **open native blocker**. Written by `sdlc deps --apply` from the dependency edges; never read by the machine. |
| `ready` | `#0e8a16` | *(derived, optional)* Has dependency edges and every blocker is closed. Complements `blocked`; same derivation. |
| `superseded` | `#cfd3d7` | *(optional — only for a docs-supersession guard)* A human sets it on an issue a later issue replaced, with a `Superseded by #N` pointer, so a guard can require docs to cite the terminal issue. Nothing in the pipeline reads it. A guard keyed on it is dormant until the label exists. |

## Blocking: native issue dependencies are the source of truth

An issue's readiness is a fact about **GitHub's native issue dependencies** (the *blocked by* /
*blocking* relations on the issue — REST `issues/{n}/dependencies/{blocked_by,blocking}`, GraphQL
`blockedBy` / `blocking`), not about its labels and not about prose in its body. The dispatcher's
lane snapshot reads every open issue's `blockedBy` edges in one GraphQL pass and an issue with
**any OPEN blocker is never eligible** for a worker to claim, in any lane — a fourth ineligibility
bucket (`blocked`) beside hold, needs-human and wip. The gate is re-evaluated from live edge state
every cycle, so the moment a blocker closes (its PR merges, or a human closes it) its dependents
become claimable on the next cycle with no sweep, window or ack involved.

`blocked` / `ready` are therefore **derived labels**: `sdlc deps --apply` (on every `cycle-prep
--apply`) writes them from edge state so humans keep a readable readiness column, and the machine
stops trusting them. Hand-flipping `blocked` → `ready` unblocks nothing; adding `blocked` by hand
blocks nothing. The one ambiguity the lint surfaces rather than repairs is a `blocked` label with
**no** edge at all: that is either a cross-repo block (native edges are per-repo — represent it
as `sdlc:hold` plus prose) or a stale label; a human decides which.

**Writing an edge** takes the blocker's numeric *id*, not its number:

```bash
BLOCKER_ID=$(gh api repos/{owner}/{repo}/issues/<blocker#> --jq .id)
gh api -X POST repos/{owner}/{repo}/issues/<dependent#>/dependencies/blocked_by -F issue_id=$BLOCKER_ID
```

Prose (`Depends on #n`) may stay as a human mirror; it is no longer authoritative. Existing prose
migrates once with `sdlc deps --migrate` (dry run; `--apply` creates the edges —
see `<SDLC_DOCS>/Development_SdlcAdoption.md` § 4).

## Exactly one stage label per open issue

Every open issue carries **exactly one** `stage:*` label — the pipeline invariant the dispatcher
enforces (`sdlc/dispatch.md` Step 0b). **Zero** stage labels makes an issue invisible to every lane
forever (a triage escapee that will never be built or closed): the dispatcher auto-repairs it to
`stage:intake` (`sdlc stage-repair`, verify-before-write) — intake is the safe re-entry, re-routing
or reconciling from there. Only a trusted or vouched issue not on `sdlc:hold` and not
`sdlc:shipped` is repaired. An untrusted, unvouched issue with no stage label is not enrolled
and is not an integrity fault; `sdlc trust-park` parks it visibly (`sdlc:needs-human`) until a
human approves it with `sdlc vouch`. The post-ship window is the shipped case: ship's terminal ADVANCE adds
`sdlc:shipped` before it removes `stage:ship` (a missing label makes the emit refuse with
nothing written), and the merge closes the issue. A shipped issue is never enrolled, however
long its PR waits. Nothing clears a stale `sdlc:shipped` automatically: if the PR is closed
unmerged or needs rework, a human removes the label (the next cycle enrols the issue at intake,
which reconciles from the PR evidence) or adds a stage label by hand. A closed issue keeps the
label, so one reopened later (a revert) is not enrolled until a human removes it. A stage label
always wins over `sdlc:shipped`, and the CLI's stage-adding transitions (`advance`, `emit`
ADVANCE/BOUNCE) drop the leftover label. **Two or more** `stage:*` labels
make an issue eligible in two lanes at once — two workers could claim it in one cycle — so the
dispatcher parks it (`sdlc:needs-human`) for a human to pick: a snapshot can't adjudicate the
right stage. `sdlc:wip` or `sdlc:needs-human` on a zero-stage issue means a worker died
mid-transition; the same repair applies, unless the issue carries `sdlc:shipped` (then it stays
on the integrity list for a human). One exception: `sdlc:shipped` + `sdlc:needs-human` without
`sdlc:wip` on a zero-stage issue is a failed post-pass ship check's park (`sdlc post-check`,
`sdlc/dispatch.md` per-lane step 4). It is not an integrity fault and stays off the list; the
human answers the park before merging. The trust park is the other exception: `sdlc:needs-human`
without `sdlc:wip` on a zero-stage issue whose author is untrusted and that is not `sdlc:vouched`
is waiting for a human's `sdlc vouch`, not a fault; once vouched (the park lifted) the next cycle
enrols it at `stage:intake`.

The runtime check is a **hand-edit backstop**: the reference CLI's transition validation never
creates a zero/dual-stage state, but labels edited by hand or by tooling outside the CLI still
can. A fork whose tracker substrate cannot hold the invariant (e.g. a state field that must pass
through a stageless value) declares the deviation in its `PROFILE.md` rather than silently
diverging.

## Create them (`gh`)

Run from the repo, authenticated with `repo` scope. `--force` makes it idempotent (updates colour if
the label already exists).

```bash
# stages
gh label create "stage:intake"  --color 0e8a16 --description "Awaiting triage/routing" --force
gh label create "stage:design"  --color c5def5 --description "Awaiting implementation plan (+ UX artifacts when bound)" --force
gh label create "stage:queued"  --color fbca04 --description "Plan reviewed here — human throttle (no worker)" --force
gh label create "stage:build"   --color 1d76db --description "Being implemented" --force
gh label create "stage:verify"  --color 5319e7 --description "Awaiting validation" --force
gh label create "stage:audit"   --color b60205 --description "Awaiting security/invariant review" --force
gh label create "stage:ship"    --color 0052cc --description "Awaiting docs fan-out + PR" --force

# sdlc control
gh label create "sdlc:wip"          --color d93f0b --description "Per-issue lock (machine-owned)" --force
gh label create "sdlc:needs-human"  --color e99695 --description "Parked — needs a human decision" --force
gh label create "sdlc:hold"         --color 000000 --description "Human keep-off — no worker touches it" --force
gh label create "sdlc:vouched"      --color 0e8a16 --description "Human vouches for an issue from an untrusted author" --force
gh label create "sdlc:shipped"      --color 8250df --description "Shipped: PR open, awaiting merge — not re-enrolled" --force
# optional — only where the profile binds GARDEN_FINDINGS
gh label create "sdlc:garden"       --color bfd4f2 --description "Filed by the gardening generator — counts toward its cap" --force

# priority
gh label create "priority:critical" --color b60205 --description "Claimed first within a lane" --force
gh label create "priority:medium"   --color fbca04 --description "Default priority" --force
gh label create "priority:future"   --color c2e0c6 --description "Claimed last" --force

# optional readiness axis — DERIVED from native issue dependencies by `sdlc deps --apply`
gh label create "blocked" --color d876e3 --description "Has an open native blocker (derived — edit the dependency, not the label)" --force
gh label create "ready"   --color 0e8a16 --description "Every native blocker closed (derived)" --force

# optional — only for a docs-supersession guard; the guard is dormant until this label exists
# gh label create "superseded" --color cfd3d7 --description "Replaced by a later issue (see its Superseded by #N pointer)" --force
```

No dispatcher-lock issue exists in this model: there is no dispatcher singleton. Overlapping
dispatch runs deconflict via per-issue claims, idempotent GitHub writes, and a per-machine
filesystem lock (`.git/sdlc-maint.lock`) the dispatcher manages itself — nothing to create on the
tracker. See `sdlc/dispatch.md` Step -1.
