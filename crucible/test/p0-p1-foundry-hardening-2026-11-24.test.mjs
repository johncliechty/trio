// test/p0-p1-foundry-hardening-2026-11-24.test.mjs
// Regression tests for the Nov 24, 2026 Skill Foundry P0/P1 integrity pass:
//   - A-1: MATRIX_SEATS >=2-seat layer overlap, solo-subjective/unremedied BLOCKER demotion,
//          and matrixProvenanceOf() cross_model honesty stamps in .crucible/matrix-fast-track.json
//   - O-1: writeCrucibleRunRecord() machine receipts across runCrucible / runMatrixFastTrack
//   - O-2: Persisted .crucible/_human-lockable-draft.json + CANDIDATE-IMPLEMENTATION-PLAN.md on
//          unapproved halt, 0-LLM-call promotion on --approve, and optional Stage-0 North-Star lock
//   - O-3: writeDocTrio() preserves existing custom scripts/run-all-tests.mjs unless overwriteTestRunner:true
//   - P-2: attachPortfolioSkillGates() attaches certifiers to the wave OWNING the deliverable
//          (never a Wave-1 forward-reference mention) and stamps Needed-because traceability

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  MATRIX_SEATS,
  tallyMatrixReviews,
  matrixProvenanceOf,
  runMatrixFastTrack,
} from '../bin/matrix-fast-track.mjs';
import { runCrucible } from '../bin/crucible.mjs';
import {
  writeDocTrio,
  normalizeWaves,
  renderImplementationPlan,
  renderDescriptionDoc,
  renderExecutionLog,
} from '../bin/stage2.mjs';
import {
  detectPortfolioSkillGates,
  attachPortfolioSkillGates,
} from '../bin/plan-quality-gates.mjs';

function makeTempDir(t, prefix = 'crucible-p0p1-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('A-1: every L0-L5 Matrix layer is covered by >=2 seats, solo L5/fix-less BLOCKERs demote, and >=2-agreed MAJORs block', () => {
  const counts = { L0: 0, L1: 0, L2: 0, L3: 0, L4: 0, L5: 0 };
  for (const seat of MATRIX_SEATS) {
    for (const l of seat.layers) counts[l] = (counts[l] || 0) + 1;
  }
  for (const [layer, count] of Object.entries(counts)) {
    assert.ok(count >= 2, `layer ${layer} must have >=2 independent seats, got ${count}`);
  }

  // Solo subjective L5 BLOCKER -> demoted to non-blocking MAJOR
  const soloSubjective = tallyMatrixReviews([
    {
      layersChecked: ['L0', 'L5'],
      findings: [{ layer: 'L5', topic: 'prefer-class', severity: 'BLOCKER', traces_to_north_star: true, message: 'Use a class', fix: 'Refactor to class' }],
    },
    { layersChecked: ['L1', 'L2'], findings: [] },
    { layersChecked: ['L3', 'L4', 'L5'], findings: [] },
  ]);
  assert.equal(soloSubjective.dry, true, 'solo subjective L5 taste BLOCKER must not solo-veto a converged plan');
  assert.equal(soloSubjective.findings[0].severity, 'MAJOR');
  assert.equal(soloSubjective.findings[0].isBlocker, false);

  // Two seats agreeing on an L1 MAJOR -> escalates to blocker via >=2 quorum!
  const agreedMajor = tallyMatrixReviews([
    {
      layersChecked: ['L0', 'L1'],
      findings: [{ layer: 'L1', topic: 'leaky-shell', severity: 'MAJOR', traces_to_north_star: true, message: 'I/O inside core', fix: 'Extract fs read' }],
    },
    {
      layersChecked: ['L1', 'L2'],
      findings: [{ layer: 'L1', topic: 'leaky-shell', severity: 'MAJOR', traces_to_north_star: true, message: 'Core reads disk', fix: 'Pass pure state' }],
    },
    { layersChecked: ['L3', 'L4'], findings: [] },
  ]);
  assert.equal(agreedMajor.dry, false, '2-seat agreed MAJOR blocks cleanly across overlapping L1 seats');
  assert.equal(agreedMajor.blockers.length, 1);
  assert.equal(agreedMajor.blockers[0].agreement, 2);
});

test('A-1: matrixProvenanceOf stamps cross_model:true on attested distinct families and cross_model:false on same/unattested', () => {
  const cross = matrixProvenanceOf([
    { label: 'matrix:draft', role: 'synthesizer', served: { family: 'claude', model: 'claude-opus-4-6', family_attested: true } },
    { label: 'matrix:L1-L2:arch-security', role: 'shark', served: { family: 'gemini', model: 'gemini-3.1-pro', family_attested: true } },
  ]);
  assert.equal(cross.cross_model, true);
  assert.equal(cross.family_attested, true);

  const same = matrixProvenanceOf([
    { label: 'matrix:draft', role: 'synthesizer', served: { family: 'claude', model: 'claude-opus-4-6', family_attested: true } },
    { label: 'matrix:L1-L2:arch-security', role: 'shark', served: { family: 'claude', model: 'claude-opus-4-6', family_attested: true } },
  ]);
  assert.equal(same.cross_model, false);

  const unattested = matrixProvenanceOf([
    { label: 'matrix:draft', role: 'synthesizer', served: { family: 'claude', model: 'claude-opus-4-6', family_attested: true } },
    { label: 'matrix:L1-L2:arch-security', role: 'shark', served: { family: 'gemini', model: 'gemini-3.1-pro', family_attested: false } },
  ]);
  assert.equal(unattested.cross_model, false);
});

test('O-1 & O-2: unapproved runMatrixFastTrack writes CANDIDATE plan + _human-lockable-draft + run receipt, and --approve promotes in 0 LLM calls', async (t) => {
  const outDir = makeTempDir(t, 'crucible-persist-');
  const runsDir = makeTempDir(t, 'crucible-runs-');

  let agentCalls = 0;
  const stubAgent = async (_prompt, opts = {}) => {
    agentCalls += 1;
    if (typeof opts.onReceipt === 'function') {
      await opts.onReceipt({
        served: {
          family: opts.role === 'shark' ? 'gemini' : 'claude',
          model: opts.role === 'shark' ? 'gemini-3.1-pro' : 'claude-opus-4-6',
          family_attested: true,
        },
      });
    }
    if (opts.label === 'matrix:stage0-frame') {
      return { northStar: 'Ship a deterministic checksum CLI.', criteria: ['Exits 0 on match'], deferredScope: [], competingDesigns: 1 };
    }
    if (opts.label === 'matrix:draft') {
      return {
        title: 'Checksum CLI',
        summary: 'Single-wave pilot.',
        cutElement: 'none',
        waves: [{
          title: 'End-to-End Checksum CLI',
          intent: 'Implement CLI checksum verifier.',
          deliverables: ['bin/checksum.mjs', 'test/checksum.test.mjs'],
          dependsOn: [],
          doneWhen: 'bin/checksum.mjs computes SHA-256 end-to-end and unit tests pass.',
          gwt: [{ given: 'a file', when: 'checksum runs', then: 'prints hex digest and exits 0' }],
        }],
      };
    }
    if (opts.label?.startsWith('matrix:L')) {
      return { layersChecked: ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'], findings: [] };
    }
    throw new Error(`unexpected call ${opts.label}`);
  };

  // Step 1: pauseAtStage0Lock halts after 1 call showing the full North Star
  let nsHalt = null;
  try {
    await runMatrixFastTrack({
      agent: stubAgent,
      intent: 'Build checksum CLI',
      outputDir: outDir,
      pauseAtStage0Lock: true,
      approved: false,
    });
  } catch (e) {
    nsHalt = e;
  }
  assert.ok(nsHalt?.halt_for_human);
  assert.equal(nsHalt.pending_action, 'stage0-north-star-lock');
  assert.equal(agentCalls, 1);
  assert.match(nsHalt.message, /Ship a deterministic checksum CLI/);

  // Step 2: unapproved Matrix run persists CANDIDATE-IMPLEMENTATION-PLAN.md + _human-lockable-draft.json + run receipt
  agentCalls = 0;
  let planHalt = null;
  try {
    await runMatrixFastTrack({
      agent: stubAgent,
      intent: 'Build checksum CLI',
      outputDir: outDir,
      approved: false,
      recordRun: true,
      runsDir,
    });
  } catch (e) {
    planHalt = e;
  }
  assert.ok(planHalt?.halt_for_human);
  assert.equal(agentCalls, 5);
  assert.equal(planHalt.cross_model, true);
  assert.ok(fs.existsSync(planHalt.candidatePlanPath), 'CANDIDATE-IMPLEMENTATION-PLAN.md actually exists on disk when gate claims it');
  assert.match(planHalt.message, /CANDIDATE-IMPLEMENTATION-PLAN\.md/);
  assert.equal(fs.existsSync(path.join(outDir, 'IMPLEMENTATION-PLAN.md')), false, 'unapproved run does not prematurely write final IMPLEMENTATION-PLAN.md');

  const mftMeta = JSON.parse(fs.readFileSync(path.join(outDir, '.crucible', 'matrix-fast-track.json'), 'utf8'));
  assert.equal(mftMeta.cross_model, true);
  assert.equal(mftMeta.family_attested, true);
  assert.ok(Array.isArray(mftMeta.models) && mftMeta.models.length === 5);

  // Step 3: re-running with approved:true promotes the persisted draft in 0 extra LLM calls!
  agentCalls = 0;
  const promoted = await runCrucible({
    agent: async () => { throw new Error('must not invoke LLM when promoting locked draft!'); },
    intent: 'Build checksum CLI',
    outputDir: outDir,
    depth: 'MATRIX-FAST-TRACK',
    approved: true,
    recordRun: true,
    runsDir,
  });
  assert.equal(promoted.promotedFromLockedDraft, true);
  assert.equal(promoted.calls, 0);
  assert.equal(agentCalls, 0);
  assert.ok(fs.existsSync(path.join(outDir, 'IMPLEMENTATION-PLAN.md')));
  assert.equal(promoted.handoff.gate.pass, true);

  const runFiles = fs.readdirSync(runsDir).filter((f) => f.endsWith('.json'));
  assert.equal(runFiles.length, 2, 'machine run records written for both gate halt and approved promotion');
});

test('O-3: writeDocTrio preserves existing custom scripts/run-all-tests.mjs unless overwriteTestRunner:true', (t) => {
  const dir = makeTempDir(t, 'crucible-custom-runner-');
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  const customRunner = '#!/usr/bin/env node\n// CUSTOM POLYGLOT PYTEST + PLAYWRIGHT RUNNER\nprocess.exit(0);\n';
  const runnerPath = path.join(dir, 'scripts', 'run-all-tests.mjs');
  fs.writeFileSync(runnerPath, customRunner, 'utf8');

  const waves = normalizeWaves([{
    title: 'Wave 1 Pilot',
    intent: 'Ship CLI',
    deliverables: ['bin/app.mjs'],
    dependsOn: [],
    doneWhen: 'tests pass via custom runner.',
    gwt: [{ given: 'input', when: 'run', then: 'ok' }],
  }]);

  writeDocTrio({
    outputDir: dir,
    plan: renderImplementationPlan({ northStar: 'Keep custom runner', criteria: ['pass'], waves }),
    description: renderDescriptionDoc({ northStar: 'Keep custom runner', criteria: ['pass'] }),
    executionLog: renderExecutionLog({ waveCount: 1 }),
  });

  assert.equal(fs.readFileSync(runnerPath, 'utf8'), customRunner, 'existing custom runner preserved');
});

test('P-2: attachPortfolioSkillGates attaches Ramanujan to the wave owning math deliverables (not Wave-1 forward-ref prose) and stamps Needed-because', () => {
  const waves = [
    {
      n: 1,
      title: 'CLI Config & Argument Plumbing',
      intent: 'Set up CLI flags before Wave 2 implements the eigenvalue solver.',
      deliverables: ['bin/cli.mjs', 'src/config.mjs'],
      doneWhen: 'CLI parses flags end-to-end.',
    },
    {
      n: 2,
      title: 'Symbolic Eigenvalue & Theorem Verifier',
      intent: 'Implement closed-form Jacobian & eigenvalue certifier.',
      deliverables: ['src/math/eigen_solver.py', 'test/test_eigen_solver.py'],
      doneWhen: 'Solver certifies invariants.',
    },
  ];
  const gates = detectPortfolioSkillGates({
    intent: 'Build CLI + eigenvalue theorem verifier',
    northStar: 'Verified symbolic solver',
    waves,
  });
  const ramanujanGate = gates.find((g) => g.skill === 'Ramanujan');
  assert.ok(ramanujanGate);
  assert.match(ramanujanGate.neededBecause, /^Needed-because:/);

  const attached = attachPortfolioSkillGates(waves, gates);
  assert.ok(!attached[0].skillGates.includes('Ramanujan'), 'Wave 1 plumbing forward-ref must NOT receive Ramanujan');
  assert.ok(attached[1].skillGates.includes('Ramanujan'), 'Wave 2 owning src/math/eigen_solver.py receives Ramanujan');
  assert.match(attached[1].doneWhen, /Needed-because:/);
});
