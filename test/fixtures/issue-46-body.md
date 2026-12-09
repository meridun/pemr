## Problem
#29 adds the canonical clarification marker (`[NEEDS CLARIFICATION: <question> Recommended: <answer>]`) and makes intake and design refuse to ADVANCE while an open marker remains in the sections they own or consume. Enforcement is prompt text only. A worker that skips the scan can still ADVANCE an unsettled item.

## Proposal
Make the gh-issue CLI `emit` reject an `ADVANCE` from `intake` or `design` while the issue body still contains the literal prefix `[NEEDS CLARIFICATION:` in a section that lane owns or consumes (intake: `## Requirements`, `## Acceptance criteria`; design: those two plus `## Implementation plan`). The refusal is an `SdlcError` tagged `SDLC-REFUSAL`, and its remediation line says to PARK with the open markers.

## Notes
- This is control-plane code (`sdlc/bindings/gh-issue/sdlc.mjs`, the emit path). Under the PROFILE self-hosting rule it is built by hand and carries `sdlc:hold`.
- Keep the grandfather clause from #29: only intake and design ADVANCEs are checked.
- Scoped out of #29 as a follow-up (#29's Requirements, Out of scope).



## Requirements
Make `sdlc emit` (gh-issue CLI, `sdlc/bindings/gh-issue/sdlc.mjs`, `cmdEmit` and a pure helper) enforce the clarification-marker gate that #29 (merged in #47) only states in prompt text.

- **Scope of the check.** Only an `ADVANCE` whose current stage is `stage:intake` or `stage:design`. Intake checks `## Requirements` and `## Acceptance criteria`; design checks those two plus `## Implementation plan`. Every other lane and outcome is untouched (#29 grandfather clause). The issue body is read at emit time, after the ownership check and before any write.
- **Open marker.** The literal prefix of the clarification marker, found in a checked section after code is stripped. Hits inside code are mentions and never refuse; a hit in plain prose refuses.
- **Code stripping follows CommonMark per the owner's spec comment (2026-12-02).** Fenced blocks (three or more backticks or tildes; closes only on the same character at least as long; an unclosed fence runs to end of document) are removed first. Then inline code spans (a run of N backticks closes only at the next run of exactly N; an unmatched run is literal text and hides nothing). Indented code blocks are deliberately not treated as code (owner-specified option; false refusal rather than bypass; the author's remedy is a fence or backticks).
- **Refusal.** An `SdlcError` (`SDLC-REFUSAL`) whose message names the section and the open marker count, and whose `next:` line says to PARK with the open markers gathered into one checklist. Nothing is written when it refuses (the claim stays live so the worker can PARK).
- **Accepted limitation.** Wrapping a real marker in code bypasses the guard; it catches a worker that skips the scan, not one that hides a marker.
- **Scope note.** `sdlc advance` (the bare stage swap) is a separate path and is not in this issue; the proposal names `emit` only. Related but not blocking: #27 (safe-outputs split) is a held backlog item touching the same emit path.
- **Control plane.** This changes the emit path, so the PROFILE self-hosting rule applies: build by hand, `sdlc:hold`. The issue carries no `sdlc:hold` at intake time, so the hold must be (re-)added when it advances. Downstream impact (INVARIANT 6): a fork must take the CLI change and the binding doc note.
- **Docs.** Add a one-line note to `sdlc/bindings/gh-issue/BINDING.md` (`emit` row) and the `sdlc/bindings/README.md` contract if it lists emit refusals; keep core prompts tracker-neutral.

## Acceptance criteria
- [ ] A pure exported function (executors not involved) finds open markers in named sections of a body, and `cmdEmit` calls it for ADVANCE from `stage:intake` or `stage:design` only.
- [ ] Prefix in plain prose in a checked section: emit refused with `SDLC-REFUSAL`, a `next:` line saying to PARK, and no comment or label written.
- [ ] Prefix only inside a single-backtick span, a multi-backtick span, a backtick fence, or a tilde fence: emit allowed.
- [ ] Unmatched backtick before a plain-prose prefix: refused. Prefix after a closed fence: refused. Prefix after an unclosed fence: allowed.
- [ ] Prefix in a section the lane does not check (for example `## Implementation plan` on an intake ADVANCE, or the original author text): not refused.
- [ ] Design ADVANCE also refuses on a marker in `## Implementation plan`; intake ADVANCE does not.
- [ ] PARK, BOUNCE, CLOSE, CONTINUE from intake/design, and ADVANCE from other lanes are never refused by this guard.
- [ ] This issue's own body passes the guard for an intake ADVANCE (a test feeds it in).
- [ ] Tests in `test/sdlc.test.mjs` cover each case above with injected executors; `npm run sync:claude-config:check && npm run check:meta-drift && npm run check:doc-issue-refs && npm test` is green.
- [ ] `BINDING.md` documents the new `emit` refusal; zero runtime dependencies preserved.


## Implementation plan

**Baseline:** `origin/dev` at `834beef`. No prior-work branch (local or `origin`) for #46; nothing to salvage.

**Lessons:**
- #43 (Paths `sdlc/bindings/gh-issue/sdlc.mjs`, `test/sdlc.test.mjs`): applied. I walked the new emit read against the existing `runSdlc emit` tests. None of them emits ADVANCE from `stage:intake` or `stage:design`, and `fakeExec` returns `''` for an unknown call, so the new body read changes no existing assertion.
- #15 (Paths `sdlc/bindings`): applied. The contract note in `sdlc/bindings/README.md` is scoped to bindings that have a deterministic core. It does not claim that a CLI-less binding enforces the gate.

**Approach:** Add a pure scanner and call it from `cmdEmit` before any write. Steps:
1. Add the constants and the pure helpers (Touched, below) next to `planEmit` in `sdlc.mjs`.
2. In `cmdEmit`, after the ownership check and `planEmit(labels, outcome, toStage)`, and before the body-file read and any `gh` write: if `outcome === 'ADVANCE'` and `currentStage(labels)` is `intake` or `design`, read the issue body with `gh issue view <n> --json body --jq .body` and call `findOpenMarkers(body, MARKER_GATED_SECTIONS[stage])`. One or more hits throws the refusal. Nothing is written and the claim stays live. A failing body read propagates as an unexpected failure (`SDLC-ERROR`, exit 70). That failure is also before any write, and the worker retries once per the binding's Gotchas.
3. Add the tests, the fixture and the two doc notes.

Scanner rules. These are decisions; the build expresses them:
- **Fences, first, over the whole body.** An opening fence is a line with at most 3 spaces of indent and then 3 or more backticks or tildes. A backtick fence's info string must contain no backtick. The block closes at the next line with at most 3 spaces of indent, a run of the same character at least as long, and only trailing whitespace after it. An unclosed fence runs to the end of the body. The whole block is removed, fence lines included, and each removed line becomes an empty line, so later headings keep their place. A fence indented 4 or more spaces (for example inside a list item) is not recognised. This errs toward a false refusal, as the owner specified.
- **Sections, after fences are removed.** A section starts at a line that, after trailing whitespace is trimmed, exactly equals one of the checked headings (`## Requirements`, `## Acceptance criteria`, `## Implementation plan`; at most 3 spaces of leading indent). It ends at the next ATX heading of level 1 or 2 (a line matching `^ {0,3}#{1,2}(\s|$)`). Deeper headings (`###`) stay inside the section. If the same heading appears twice, both occurrences are scanned and their counts are summed. Text above the first heading (the original author text) and every unchecked section are never scanned.
- **Inline code spans, within one paragraph.** The section is split into paragraphs: maximal runs of non-blank lines. In each paragraph, a run of N backticks opens a span that closes at the next run of exactly N backticks, and the span (delimiters included) is removed. A run with no matching closer is literal text: skip past it and keep scanning, so it hides nothing. Scoping spans to a paragraph follows CommonMark (a span cannot cross a block boundary). It also stops a stray backtick from pairing with a span in a later paragraph and hiding a plain-prose marker. Backslash escapes are not modelled, which also errs toward a refusal.
- **Indented code blocks are not code** (owner's choice in the 2026-12-02 spec comment).
- **Count:** the non-overlapping occurrences of `CLARIFICATION_PREFIX` in what remains, per section.

**Touched:**
- `sdlc/bindings/gh-issue/sdlc.mjs`:
  - `export const CLARIFICATION_PREFIX = '[NEEDS CLARIFICATION:'`.
  - `export const MARKER_GATED_SECTIONS = { intake: ['Requirements', 'Acceptance criteria'], design: ['Requirements', 'Acceptance criteria', 'Implementation plan'] }`, frozen.
  - `export function stripFencedBlocks(text) -> string`: pure. Removes fenced blocks per the rules and keeps the line count.
  - `export function stripCodeSpans(text) -> string`: pure. Removes inline spans within each paragraph.
  - `export function findOpenMarkers(body, sectionNames) -> Array<{ section: string, count: number }>`: pure. Applies `stripFencedBlocks` to the body, extracts each named section, applies `stripCodeSpans`, and counts the prefix. It returns only sections with a count above 0, in `sectionNames` order. A null or empty body returns `[]`. It follows the existing pure-helper pattern (`parseProseDependencies`, `planEmit`) with a JSDoc block that cites #46 and #29.
  - `cmdEmit`: the guard call per Approach step 2. Refusal: `new SdlcError('emit refused: #<n> has open clarification markers (## Requirements: 1, ## Implementation plan: 2); nothing written', { next: 'PARK instead: sdlc emit <n> <run-id> PARK with every open marker gathered into one checklist comment, one item per marker with its recommended answer; ADVANCE only after a trusted human answers and the markers are replaced in place.' })`. The build may adjust the wording, but the message must name each section with its count, and `next:` must say PARK.
  - Update the usage/help text only if it describes emit refusals. Today it does not, so no change is expected.
- `test/sdlc.test.mjs`: import the new exports. Add `describe('findOpenMarkers')` (pure) and new `it` cases inside `describe('runSdlc emit')` (Test strategy).
- `test/fixtures/issue-46-body.md` (new): this issue's body verbatim as it stands at this design ADVANCE (author text, Requirements, Acceptance criteria, this plan). Fetch it with `gh issue view 46 --json body --jq .body`.
- `sdlc/bindings/gh-issue/BINDING.md`: one sentence in the §9 `emit` CLI cell. An ADVANCE from `stage:intake` / `stage:design` is refused with nothing written while a checked section holds an open clarification marker. Code spans and fenced blocks are stripped first; indented blocks are not.
- `sdlc/bindings/README.md`: one sentence in the `emit` contract row. A binding with a deterministic core also refuses an intake or design ADVANCE while an open clarification marker remains in a section that lane checks. The sentence names no tracker.

**Risky seams:**
- Nothing is written before the guard. The guard must sit before the `sdlc:shipped` pre-add, the comment and the label edit. A refusal leaves `sdlc:wip` and the live claim intact so the same run can PARK.
- The scanner is security-adjacent (it is a gate). Every ambiguity resolves toward refusal: unmatched backticks, an indented fence, an indented code block and backslash escapes all count as prose. The known bypass (a marker wrapped in code) is accepted by the owner.
- The body is tracker text, so it is data. It is only scanned, and it never reaches a shell string. The fixed argv `['issue', 'view', n, '--json', 'body', '--jq', '.body']` is used.
- `sdlc advance` is not touched (scope note).
- Invariant impact: (1) no dependency is added. (2) No `.claude/` mirror is touched. (3) No core prompt is touched, and the `sdlc/bindings/README.md` sentence is tracker-neutral. (4) Pure exported helpers, an injected `gh`, `SdlcError` on refusal, and a fixed argv. Stage-graph validation is unchanged and still runs first. (5) No doc-tier file is touched. (6) Downstream impact for the PR body: a fork running the gh-issue CLI gets a new emit refusal and must take the CLI change and the two binding-doc sentences. Lane prompts are unchanged.
- Control plane: this changes the emit path. Under the PROFILE self-hosting rule it is built by hand, and the owner re-adds `sdlc:hold` at queued if that is wanted. This worker does not add the hold, because the hold is an owner gate.

**Test strategy:** unit tests (pure) plus `runSdlc emit` tests with `fakeExec`. For the emit cases, the body key is `issue view 609 --json body --jq .body`.
- `findOpenMarkers` / strip helpers. The marker appears in plain prose in Requirements: 1 hit. Inside a single-backtick span, a double-backtick span (one that contains a single backtick), a backtick fence and a tilde fence: 0 hits each. An unmatched backtick before the prose marker: 1 hit. A prose marker after a closed fence: 1 hit. A marker after an unclosed fence: 0 hits. A longer closing fence closes the block, while a shorter one and a fence of the other character do not. A marker only in author text or in a `## Notes` section: 0 hits. A marker in Implementation plan counts with the design list and not with the intake list. A `###` subheading inside a section does not end it. A stray backtick in one paragraph does not pair across a blank line to hide a prose marker. A marker on an indented 4-space line counts (indented blocks are not code). An empty or null body returns `[]`.
- `runSdlc emit` with an intake claim and the labels `stage:intake`, `sdlc:wip`. A prose marker in Requirements: throws `SdlcError` with `emit refused`, `formatRefusal` gives a `next:` line matching /PARK/, and `gh.calls` holds no `comment` and no `edit`. A marker only in a code span: the emit proceeds, with the comment and then the edit.
- Design ADVANCE (`stage:design`): a marker in Implementation plan is refused. The same body on an intake ADVANCE is allowed.
- Not guarded: PARK, BOUNCE (`--to intake`), CLOSE and CONTINUE from `stage:intake` / `stage:design` with a prose marker present all proceed. ADVANCE from `stage:build` with a prose marker proceeds and makes no body read (assert that no `--json body` call is made).
- The fixture `test/fixtures/issue-46-body.md` passes for both the intake and the design lists (`findOpenMarkers` returns `[]`).
- Gates: `npm run sync:claude-config:check && npm run check:meta-drift && npm run check:doc-issue-refs && npm test`.
- **Pre-existing test changes:** none. No existing emit test ADVANCEs from intake or design, and the extra body read happens only on those paths.

**Out of scope:** `sdlc advance`; the ado bindings (no core); full CommonMark parsing (indented code blocks, backslash escapes, HTML blocks, list-item fence indentation); any change to the lane prompts; the safe-outputs split (#27); CHANGELOG (written at human release prep).

