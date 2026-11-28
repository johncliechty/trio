import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { captureFileLinesBaseline, runFastBloatGate } from '../bin/fast-gates.mjs';
import { collectFindings, judge } from '../bin/wave-engine.mjs';

test('runFastBloatGate blocks >220 net lines added to >1500-line monolith, passes <=220 adapter edits, and honors monolith_override_reason', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'foreman-bloat-gate-'));
  try {
    const preMap = new Map([['steward_cockpit/anvil_session.py', 9380]]);
    const getBefore = captureFileLinesBaseline(tmp, preMap);
    fs.mkdirSync(path.join(tmp, 'steward_cockpit'), { recursive: true });

    // +140 net adapter lines -> PASS (empirically calibrated against 65 Anchor commits)
    fs.writeFileSync(
      path.join(tmp, 'steward_cockpit/anvil_session.py'),
      Array.from({ length: 9520 }, (_, i) => `x_${i} = ${i}`).join('\n'),
      'utf8',
    );
    const okAdapter = runFastBloatGate(tmp, ['steward_cockpit/anvil_session.py'], getBefore, { env: {} });
    assert.equal(okAdapter.pass, true);

    // +500 net lines -> BLOCK ([taxonomy:monolith-accretion])
    fs.writeFileSync(
      path.join(tmp, 'steward_cockpit/anvil_session.py'),
      Array.from({ length: 9880 }, (_, i) => `x_${i} = ${i}`).join('\n'),
      'utf8',
    );
    const bloated = runFastBloatGate(tmp, ['steward_cockpit/anvil_session.py'], getBefore, { env: {} });
    assert.equal(bloated.pass, false);
    assert.equal(bloated.findings[0].rule, 'monolith-accretion');
    assert.match(bloated.findings[0].message, /\[taxonomy:monolith-accretion\]/);

    // Explicit plan override -> PASS
    const waived = runFastBloatGate(tmp, ['steward_cockpit/anvil_session.py'], getBefore, {
      planText: 'monolith_override_reason: one-time generated dispatch table',
      env: {},
    });
    assert.equal(waived.pass, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('collectFindings clusters same-file <=40-line BLOCKER/MAJOR across distinct reviewers (0168/0169) without merging same-reviewer or distant lines', () => {
  const revA = {
    reviewer: 'reviewer-0',
    answerable: 'yes',
    findings: [
      {
        severity: 'MAJOR',
        file: 'steward_cockpit/anvil_session.py',
        line: 9843,
        rule: 'unbounded-per-poll-hashing',
        repro: { command: 'python -c "assert False"', failing: true, output: 'slow poll' },
      },
    ],
  };
  const revB = {
    reviewer: 'reviewer-1',
    answerable: 'yes',
    findings: [
      {
        severity: 'MAJOR',
        file: 'steward_cockpit/anvil_session.py',
        line: 9851,
        rule: 'v6-hot-path-rehashes-full-manifest-uncached',
        repro: { command: 'python -c "assert False"', failing: true },
      },
    ],
  };

  const forward = collectFindings([revA, revB]);
  const reverse = collectFindings([revB, revA]);
  assert.equal(forward.length, 1);
  assert.equal(forward[0].agreement, 2);
  assert.equal(reverse[0].agreement, 2);
  assert.equal(forward[0].id, reverse[0].id, 'order-independent canonical cluster id');
  assert.equal(judge({ green: true }, forward, { panelSize: 2 }).go, false);

  // Distant lines (>40 apart) stay separate (agreement=1 -> does not block)
  const distant = collectFindings([
    revA,
    {
      reviewer: 'reviewer-1',
      answerable: 'yes',
      findings: [{ ...revB.findings[0], line: 10200 }],
    },
  ]);
  assert.equal(distant.length, 2);
  assert.ok(distant.every((f) => f.agreement === 1));
});
