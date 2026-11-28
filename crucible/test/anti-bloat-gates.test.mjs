import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { scanDeterministicRepoFacts } from '../bin/matrix-fast-track.mjs';
import {
  MONOLITH_FREEZE_LINES,
  checkMonolithAndContractBudget,
  runChekhovPlanQualityLint,
} from '../bin/plan-quality-gates.mjs';

test('scanDeterministicRepoFacts reports line counts and flags >1500-line monoliths up to 2MB', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crucible-monolith-scan-'));
  try {
    const bigBody = Array.from({ length: 1850 }, (_, i) => `def fn_${i}(): return ${i}`).join('\n');
    fs.writeFileSync(path.join(tmp, 'big_session.py'), bigBody, 'utf8');
    fs.writeFileSync(path.join(tmp, 'small_helper.py'), 'def add(a, b):\n    return a + b\n', 'utf8');

    const facts = scanDeterministicRepoFacts(tmp);
    assert.ok(Array.isArray(facts.monoliths));
    assert.equal(facts.monoliths.length, 1);
    assert.equal(facts.monoliths[0].path, 'big_session.py');
    assert.ok(facts.monoliths[0].lines >= 1850);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('checkMonolithAndContractBudget blocks monolith-only feature dumps, passes companion modules and monolith_override_reason', () => {
  const monoliths = [{ path: 'steward_cockpit/anvil_session.py', lines: 9380 }];

  const blocked = checkMonolithAndContractBudget({
    monoliths,
    waves: [
      {
        n: 1,
        title: 'Add scoping routes inline',
        deliverables: [
          'Session monolith: steward_cockpit/anvil_session.py',
          'Test file tests/test_w1.py',
        ],
        doneWhen: 'Routes pass tests.',
      },
    ],
  });
  assert.equal(blocked.pass, false);
  assert.match(blocked.detail, /frozen monolith/i);

  const withCompanion = checkMonolithAndContractBudget({
    monoliths,
    waves: [
      {
        n: 1,
        title: 'Extract modular replication job',
        deliverables: [
          'New job module: steward_cockpit/anvil_replication_job.py',
          'Thin adapter: steward_cockpit/anvil_session.py',
          'Test file tests/test_w1.py',
        ],
        doneWhen: 'Job module passes tests.',
      },
    ],
  });
  assert.equal(withCompanion.pass, true);

  const withOverride = runChekhovPlanQualityLint({
    monoliths,
    plan: 'monolith_override_reason: legacy strangler adapter table requires inline hook in __main__',
    waves: [
      {
        n: 1,
        title: 'Inline strangler hook CLI endpoint',
        deliverables: ['steward_cockpit/anvil_session.py'],
        doneWhen: 'CLI endpoint passes smoke-test.',
      },
    ],
  });
  assert.equal(withOverride.pass, true);
});
