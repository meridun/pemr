# Bindings — the operation contract

A **binding** is how the core's abstract tracker and code-host operations are performed on one
substrate. The core (`../README.md`, `../lanes/*.md`, `../dispatch.md`) names operations in
backticks; the bound binding's `BINDING.md` says what each one is *here*. A project binds exactly
one (`<BINDING>` in `PROFILE.md`) and declares any deviation from it in the profile.

| Binding | Tracker | Unit of work ("issue") | Topology | Lineage |
|---|---|---|---|---|
| [`gh-issue`](gh-issue/BINDING.md) | GitHub issues + PRs | the issue | single repo, flat | the template default; three production adoptions; ships the reference CLI |
| [`ado-feature`](https://github.com/meridun/model-repo/blob/ff7200f/sdlc/bindings/ado-feature/BINDING.md) *(model-repo only — not carried here)* | Azure DevOps work items + ADO PRs | the **Feature** (child PBIs per repo, stage Tasks per stage) | multi-repo | one production adoption (read-only consumer) |
| [`ado-pbi`](https://github.com/meridun/model-repo/blob/ff7200f/sdlc/bindings/ado-pbi/BINDING.md) *(model-repo only — not carried here)* | Azure DevOps work items + ADO PRs | the **PBI** (stage Tasks per stage) | single repo / mono-repo | **proposed** — the single-repo degenerate form of `ado-feature`; no production lineage yet |

A new binding is a new directory with a `BINDING.md` that fills every row below. Nothing in the
core changes.

## What every `BINDING.md` must state

1. **Unit of work** — which tracker item is the pipeline's "issue", and how it is identified.
2. **Spine form** — collapsed tail (ship opens the PR, merge closes) or explicit
   `ready → shipping → complete`.
3. **Marker substrate** — what carries `stage:<name>`, `sdlc:wip`, `sdlc:needs-human`,
   `sdlc:hold`, the shipped marker `sdlc:shipped` (collapsed tail only: set by ship's terminal
   ADVANCE, never enrolled), and the priority order. Names are canonical; the substrate is the
   binding's. Plus the **author-trust rule**: who counts as a trusted author (read from
   server-side data, unknown = untrusted), how a human vouches for an issue from anyone else, and
   how a comment's author is read. A tracker that only trusted people can write to may say every
   author is trusted.
4. **Lock-substrate class** (`<SDLC_DOCS>/Development_SdlcComposability.md` VP1) — append-only
   server-timestamped record (needs a claim-verify ritual and a named settled/live boundary event)
   or compare-and-swap (one conditional write). Plus how a lock's **age and owner are proven
   server-side** for the reaper.
5. **Evidence locations** — where each canonical artifact section (`## Requirements`,
   `## Acceptance criteria`, `## Design`, `## Implementation plan`) lives, and what the comment
   channel is.
6. **Dependency model** — how a blocked-by edge is recorded and read; what cannot be represented
   (→ `sdlc:hold` + prose).
7. **Code host** — PR list/state/open, and how a PR links to and closes the issue.
8. **Deterministic core** — the CLI (or none) and which operations it owns.
9. **The operation table** below, one row each, with the concrete command or manual ritual.
10. **Gotchas** — substrate-specific hazards the core cannot know about.

## The operations

Read-side (never mutate):

| Op | Contract |
|---|---|
| `snapshot` | every open issue: id, stage marker(s), control markers, priority, created-at, open-blocker state, author trust. One call serves a whole dispatch cycle; workers self-query only on manual runs. Where the binding offers `retry`, it may count a locked issue in a retry hold separately from a live worker's lock (the `retry` bucket), reading only locked issues' records to do so. |
| `read <issue>` | the evidence record: artifact sections + comments, in order, each comment marked trusted or untrusted, with an untrusted author's text withheld. |
| `history <issue>` | the claim and outcome records (`sdlc:claim …` / `sdlc:emit …`) with server timestamps — bounce cap, idempotency, claim-verify. Records by untrusted authors are ignored. |
| `dep-read` | blocked-by edges for open issues with each blocker's open/closed state. |
| `dup-search <keywords>` | candidate duplicates among open issues (closed too, on request); judgment stays with the caller. |
| `in-flight <stage>` | open issues at a given stage (collision sweep). |
| `closed-since <window>` | issues closed in the window and the open issues each was blocking (close sweep work-list). |
| `pr-list` / `pr-state <branch>` | open PRs with head branch + mergeability; merge state of a branch's PR. |
| `lock-age <issue>` | server-provable owner + age of the live lock, or **unprovable** (then never reap). An age is provable when it comes from a server stamp never earlier than the lock was taken, including a fallback stamp of that kind, which can only delay a reap. Where the binding offers `retry`, also whether the lock is a **retry hold** — a trusted retry record after the lock's last release, not cleared since by a later claim or settle record, whose retry-at lies after the record's time and no later than the retry cap after it — and its retry-at; pending (retry-at in the future) or due. An unreadable or malformed record is no hold. |
| `progress <issue>` | *(optional)* progress-stall signals over the issue's trusted outcome records after its last human-review boundary (an outcome PARK, or a dispatcher park comment ending `parked for human review`): a no-progress CONTINUE streak (branch head unchanged), a repeated failure class, a ping-pong between two stages. Each tripped signal comes with its evidence (signal, detail, run-ids of the passes), else `none`, else `unavailable`. It never trips on unreadable or unrecorded data. Absent → the dispatcher skips its progress check. |
| `post-check <issue> <run-id>` | *(optional)* the dispatcher's five post-pass checks on one worker's pass (`dispatch.md` per-lane step 4): main checkout unchanged since a capture taken before the spawn (never a fail — a change is a warning listing the changed entries), a trusted claim by `run-id` before its outcome record, a reported pushed head equal to the remote head, intake's two headings at line start after its ADVANCE, and ship's evidence after its terminal ADVANCE (shipped marker, open PR, only doc-path commits or clean merges after the audited SHA). Each check passes, fails, warns, skips or is unavailable; a still-locked issue skips them all. Where it also writes, a fail parks with the `park` rule below and a comment naming check names only, and writes nothing when a trusted outcome record by a different run-id is newer than the judged pass's own outcome record (or its own claim, when it emitted none) — the issue has moved on, and the skip is recorded with that reason. An **IDLE form** takes only a run-id: it compares the main checkout with that run's capture, discards the capture, and makes no tracker call. Absent → the dispatcher runs the checks by hand per `dispatch.md`. |

Write-side, worker:

| Op | Contract |
|---|---|
| `claim <issue> <run-id> <lane>` | refuse an issue that is neither by a trusted author nor vouched, or (where the binding offers `retry`) one in a pending retry hold — a refusal that counts like a lost race; otherwise take the lock: `sdlc:wip` on, owner + server timestamp recorded, ownership verified; non-zero / "lost" on a lost race. `next <lane> <run-id>` picks the next eligible issue by the binding's order and claims it. |
| `emit <issue> <run-id> <OUTCOME> [--to <stage>] [--class <slug>] [<audited SHA>]` | outcome marker line first, then stage-graph-validated marker math (a stage-adding transition drops `sdlc:shipped`), then lock release — atomically, refusing when `run-id` doesn't own the live claim. Ship's terminal ADVANCE adds `sdlc:shipped` on its own before the marker line and writes nothing else if that add fails. A binding with a deterministic core also refuses, writing nothing, an intake or design ADVANCE while an open clarification marker remains in a section that lane checks. A core that offers `progress` may record, directly under the marker line, the failure class of a BOUNCE or CONTINUE and, on CONTINUE, the issue branch's head; it refuses, writing nothing, a class on any other outcome or one that is not a category slug. Audit's ADVANCE takes as input the branch HEAD SHA audit reviewed. A core that offers `progress` or `post-check` records that SHA the same way on audit's ADVANCE (the audited SHA ship's post-pass check starts from), and refuses, writing nothing, when the input is missing or the branch's remote head differs from it or cannot be read; the input on any other outcome or stage is refused too. |
| `comment <issue> <body>` | protocol traffic on the comment channel. |
| `write-section <issue> <heading> <body>` | create/replace one owned artifact section, preserving everything else. |
| `dep-edge <dependent> <blocker>` | record a blocked-by edge. |
| `file <title> <body> [<stage>]` | create an issue (intake's dependency-audit batch issue). |
| `discover <issue> <run-id> <entries>` | *(optional)* a build, verify or audit worker files out-of-scope findings. Refuses, writing nothing, when `run-id` doesn't own the live claim, the issue is not at one of those stages, or any entry is malformed. Each entry (title, body, optional worker-judged duplicate) is dup-searched first, then either filed as a new issue at `stage:intake` with the hold marker set in the same write (never eligible until a human removes it), its record naming the origin issue and saying it was filed held, or noted on the judged duplicate. Idempotent on re-run: a key recorded on the origin makes a refiled entry a no-op. At most a binding-defined cap of writes per run-id; the overflow is reported, never filed. Never changes the origin's markers, outcome or lock. Absent → the worker lists discoveries in its emit body only. Never used for a security-sensitive finding: the worker PARKs with a comment that names no detail and gives the detail only to the dispatcher (core README, WORK *Discoveries*). |
| `close <issue>` | close (intake CLOSE) — the emit op covers it where a core exists. |
| `pr-open <branch> <base> <body>` | open the PR that closes the issue on merge. |

Write-side, dispatcher:

| Op | Contract |
|---|---|
| `reap <issue>` | verify-before-write: re-prove the lock's age, then strip `sdlc:wip` only, leave every other marker, record the reap on the issue. Where the binding offers `retry`: never reap a lock in a pending retry hold, whatever its age; release a due hold verify-before-write — re-read, and only while the lock and the same due record remain, record a "retry due" settle record on the issue first, then strip `sdlc:wip`. |
| `release <issue> <run-id>` | owner-scoped release of a lock of any age (self-heal, pass caps): verify-before-write — re-read the markers and the live claim's server-proven owner, trusted records only; only when `run-id` is exactly that owner, record the release on the issue so it settles that claim (a late `emit` from it is refused), then strip `sdlc:wip` only. Refuse and write nothing on any doubt: another owner, no provable owner, an unreadable record, no lock, a closed item. Never parks. |
| `retry <issue> <run-id> <class>` | *(optional)* the dispatcher's response to a transient-classified stall of its own worker (`dispatch.md` per-lane step 4). `class` comes from a closed list of transient classes (gh-issue: `rate-limit`, `host-outage`, `network`) and is passed as that exact slug, never free text. Verify-before-write ownership exactly as `release`. Counts the trusted retry records since the last reset point (any outcome record, or a dispatcher park comment ending `parked for human review`). Below the binding's attempt limit: record attempt *k* with a retry-at of base × 2^(k−1), capped, as a trusted settle record on the issue — it settles the worker's claim (its late `emit` is refused) and **keeps** `sdlc:wip` as the retry hold that `lock-age` reports and `reap` releases once due; no marker is added. At the limit: add `sdlc:needs-human`, record a limit park whose comment ends `parked for human review` (lifting it resets the count), then strip `sdlc:wip`. Refuse and write nothing on any doubt (another owner, no lock, an unreadable record, a class outside the list). Absent → the dispatcher keeps resume-once-then-park. |
| `advance <issue> <stage>` | dispatcher-side stage swap (the conflict bounce), validated against the stage graph, verify-before-write. |
| `stage-repair <issue>` | zero stage markers → `stage:intake`, verify-before-write; refuses an issue that is neither by a trusted author nor vouched, is on `sdlc:hold`, or carries `sdlc:shipped`. |
| `park <issue> <reason>` | `sdlc:needs-human` + comment (multi-stage, stalled worker, pass cap, progress stall, failed post-pass check). A failed post-pass check parks a stage-less shipped issue too; that park (zero stage markers + `sdlc:shipped` + `sdlc:needs-human`, no `sdlc:wip`) is not an integrity fault. |
| `trust-park` | *(optional)* make the wait for a human's vouch visible: for each open issue (never a PR) whose author is positively untrusted, that has no stage marker, no live lock (`sdlc:wip`) and no `sdlc:shipped`, and that is not vouched, not on `sdlc:hold` and not `sdlc:needs-human`, add `sdlc:needs-human` and post one fixed comment that names the binding's approve command and quotes nothing from the issue. Writes nothing when author trust could not be read; an issue whose trust is unknown is never a candidate. Verify-before-write: re-read each issue immediately before writing and skip it if it closed, its author is now trusted or unknown, it became vouched, held, parked, locked or shipped, or it gained a stage marker. One comment per issue: a trusted copy already present means the marker alone is re-added. Only an issue with no stage marker, no live lock and no `sdlc:shipped` is parked: a staged, locked or shipped untrusted issue stays ineligible through the lane gate instead. The park (zero stage markers, no `sdlc:wip`, no `sdlc:shipped`) is not an integrity fault and is exactly the state `vouch` lifts. Dry run unless applied. Run every cycle. Absent → untrusted issues wait unmarked in the `untrusted` bucket. |
| `held-finding <issue> <run-id>` | *(optional)* the private sink for a worker's held security-sensitive finding: write the detail to an untracked local file under the main checkout's `.git/` (never committed by construction), create-exclusive, and report only its path. No tracker write, no git write; the detail never reaches tracker text, a commit, a branch name or the digest. Its input is a file, never a shell string: the dispatcher writes the text with a file-write tool to a scratch file outside the checkout, passes that file (gh-issue: `--file <path>`), and deletes the scratch file afterwards; never `echo` the text or put it in a here-doc. Absent → the dispatcher writes the file by hand under `.git/` with the same rules. |
| `dep-migrate` | *(optional)* convert line-leading prose declarations (`Depends on #n`, `Blocked by #n`, `**Dependencies:** …`) in open-issue records into edges; idempotent; unresolvable references logged as skipped. Run every cycle and by intake. |
| `readiness-derive` | *(optional)* rewrite derived readiness markers from edges + lint (edge-less `blocked`, cycles). |
| `sweep-ack` | *(optional)* mark the close-sweep window processed; absent → the sweep is window-bounded and idempotent. |
| `garden <findings>` | *(optional)* the gardening generator (`dispatch.md` Step 0c): file a drift detector's findings file (the `discover` entry schema and limits) as new issues. Each new finding becomes one issue created at `stage:intake` with the hold marker and a fixed gardening marker set in that same write, so none is eligible until a human removes the hold; its body opens with a fixed key line and quotes the detector text as data, fenced so no line of it can act as a marker, a dependency declaration or a mention. Cap: at most a binding-defined number of open gardening-marked issues **in total**, counted from the marker, which only users with triage rights can set; at the cap nothing is filed and the report says so. Idempotent: a finding whose key heads any gardening-marked issue, open or closed, is a no-op (a human's close is final for that finding); a finding the detector judged a duplicate of an open issue is skipped. Verify-before-write: re-read the gardening-marked issues immediately before each create. Its only write is that create: never an edit, a comment, a close, a marker change, a branch, a pull request or a file change. Refuses, writing nothing, a malformed findings file or a failed read; a missing or empty findings file files nothing. Never fed a security-sensitive finding: filed text is tracker text and the op cannot tell. Absent → Step 0c is skipped. |

Write-side, human only (no agent and no automation ever runs it):

| Op | Contract |
|---|---|
| `vouch <issue>` | *(optional)* a human's approval of an issue by an untrusted author: refuse unless run interactively at a terminal (a guard against accidental automated use, beside the rule that automation never vouches), then re-read the issue and refuse a PR or a closed issue; a trusted author, or an issue already vouched with nothing to remove, is a no-op. Otherwise one write adds the vouch marker and, when the issue is on the trust park (`sdlc:needs-human` with zero stage markers, not `sdlc:shipped`), removes `sdlc:needs-human`; a `sdlc:needs-human` beside a stage marker is left, since it may be for another reason. Unknown trust counts as untrusted here. Absent → the human adds the vouch marker (and lifts the park) by hand. |
