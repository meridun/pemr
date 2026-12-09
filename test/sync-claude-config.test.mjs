import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mirrorUpToDate,
  normalizeEol,
  renderAgentMirror,
} from '../scripts/sync-claude-config.mjs';

const crlf = (text) => text.replace(/\n/g, '\r\n');

const AGENT_SRC = `---
description: "Read-only verifier"
tools: [read, search, execute]
model: sonnet
---
# Verifier

Check the work.
`;

const SKILL_SRC = `---
name: pemr-example
description: Example skill
---
# Example

Body line.
`;

test('normalizeEol turns CRLF into LF and leaves LF text unchanged', () => {
  assert.equal(normalizeEol('a\r\nb\r\n'), 'a\nb\n');
  assert.equal(normalizeEol('a\nb\n'), 'a\nb\n');
});

test('mirrorUpToDate ignores line endings but not content', () => {
  assert.equal(mirrorUpToDate(crlf('a\nb\n'), 'a\nb\n'), true);
  assert.equal(mirrorUpToDate('a\nb\n', crlf('a\nb\n')), true);
  assert.equal(mirrorUpToDate('a\nb\n', 'a\nc\n'), false);
  assert.equal(mirrorUpToDate(null, 'a\n'), false);
});

test('a CRLF agent source is up to date against its committed LF mirror', () => {
  const committedMirror = renderAgentMirror('verifier', AGENT_SRC);
  const regenerated = renderAgentMirror('verifier', crlf(AGENT_SRC));
  assert.equal(mirrorUpToDate(committedMirror, regenerated), true);
  // ...and against the CRLF checkout of that mirror.
  assert.equal(mirrorUpToDate(crlf(committedMirror), regenerated), true);
});

test('a CRLF skill source (copied as-is) is up to date against its LF mirror', () => {
  assert.equal(mirrorUpToDate(SKILL_SRC, crlf(SKILL_SRC)), true);
});
