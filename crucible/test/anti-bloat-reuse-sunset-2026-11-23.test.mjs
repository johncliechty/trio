// anti-bloat-reuse-sunset-2026-11-23.test.mjs — Crucible Phase-2 Anti-Bloat Retool tests:
//   1. scanDeterministicRepoFacts extracts monoliths, reusablePrimitives, and versionedLayers
//   2. checkReuseAndSunsetDiscipline blocks bespoke lock/atomic-write re-implementation &
//      silent v(N) over v(N-1) shim accretion (while honoring explicit overrides / reuse)
//   3. runMatrixFastTrack wires monoliths, enforceProseBudget, reusablePrimitives, and
//      versionedLayers into live Stage-2 Chekhov serialization gates.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  checkReuseAndSunsetDiscipline,
  runChekhovPlanQualityLint,
} from '../bin/plan-quality-gates.mjs';
import {
  scanDeterministicRepoFacts,
  runMatrixFastTrack,
} from '../bin/matrix-fast-track.mjs';

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('scanDeterministicRepoFacts discovers monoliths, reusablePrimitives, and versionedLayers', () => {
  const dir = makeTempDir('crucible-facts-');
  try {
    fs.writeFileSync(
      path.join(dir, 'paths.py'),
      [
        'WRITE_LOCK = object()',
        'def exclusive_file_lock(path):',
        '    return path',
        'def resolve_contained_path(root, rel):',
        '    return rel',
      ].join('\n') + '\n',
      'utf8',
    );
    fs.writeFileSync(
      path.join(dir, 'anvil_v4.py'),
      'def get_v4_cockpit_state():\n    return {}\n',
      'utf8',
    );
    const bigBody = Array.from({ length: 1550 }, (_, i) => `x_${i} = ${i}`).join('\n') + '\n';
    fs.writeFileSync(path.join(dir, 'giant_monolith.py'), bigBody, 'utf8');

    const facts = scanDeterministicRepoFacts(dir);
    assert.ok(facts.monoliths.some((m) => m.path === 'giant_monolith.py' && m.lines >= 1550));
    assert.ok(facts.reusablePrimitives.some((p) => p.path === 'paths.py' && p.exports.includes('exclusive_file_lock')));
    assert.ok(facts.versionedLayers.some((v) => v.includes('anvil_v4.py')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('checkReuseAndSunsetDiscipline blocks bespoke lock re-invention and unretired legacy v(N-1) layers', () => {
  const badReuse = checkReuseAndSunsetDiscipline({
    waves: [
      {
        n: 1,
        title: 'Standalone upgrader CLI',
        intent: 'Implement exclusive_file_lock with msvcrt.locking and custom atomic_write_json in scripts/upgrader.py.',
        deliverables: ['scripts/upgrader.py', 'tests/test_upgrader.py'],
        doneWhen: 'scripts/upgrader.py upgrades cockpits.',
      },
    ],
    reusablePrimitives: [{ path: 'paths.py', exports: ['exclusive_file_lock', 'atomic_write_json'] }],
  });
  assert.equal(badReuse.pass, false);
  assert.match(badReuse.detail, /paths\.py/);

  const goodReuse = checkReuseAndSunsetDiscipline({
    waves: [
      {
        n: 1,
        title: 'Standalone upgrader CLI',
        intent: 'Import exclusive_file_lock and atomic_write_json from paths.py inside scripts/upgrader.py.',
        deliverables: ['scripts/upgrader.py', 'tests/test_upgrader.py'],
        doneWhen: 'scripts/upgrader.py upgrades cockpits via paths.py.',
      },
    ],
    reusablePrimitives: [{ path: 'paths.py', exports: ['exclusive_file_lock', 'atomic_write_json'] }],
  });
  assert.equal(goodReuse.pass, true);

  const badSunset = checkReuseAndSunsetDiscipline({
    intent: 'Rebuild Anvil v6 scoping and replication dossier',
    northStar: 'Ship Anvil v6 end-to-end',
    waves: [
      {
        n: 1,
        title: 'Build anvil_v6.js',
        intent: 'Add v6 scoping panel alongside existing UI.',
        deliverables: ['static/anvil_v6.js', 'tests/test_v6.py'],
        doneWhen: 'v6 scoping works.',
      },
    ],
    versionedLayers: ['steward_cockpit/anvil_v4.py', 'static/anvil_v5.js'],
  });
  assert.equal(badSunset.pass, false);
  assert.match(badSunset.detail, /v4\/v5/);

  const goodSunset = checkReuseAndSunsetDiscipline({
    intent: 'Rebuild Anvil v6 scoping and replication dossier',
    northStar: 'Ship Anvil v6 end-to-end',
    waves: [
      {
        n: 1,
        title: 'Build anvil_v6.js and retire legacy v4/v5 shims',
        intent: 'Ship v6 scoping and remove superseded anvil_v4.py and anvil_v5.js shims.',
        deliverables: ['static/anvil_v6.js', 'tests/test_v6.py'],
        doneWhen: 'v6 scoping works and legacy v4/v5 shims are retired.',
      },
    ],
    versionedLayers: ['steward_cockpit/anvil_v4.py', 'static/anvil_v5.js'],
  });
  assert.equal(goodSunset.pass, true);

  const overriddenSunset = runChekhovPlanQualityLint({
    plan: 'sunset_override_reason: keep v5 live while John test-drives v6 in Chrome',
    intent: 'Rebuild Anvil v6',
    northStar: 'Ship Anvil v6',
    waves: [
      {
        n: 1,
        title: 'User-visible CLI/UI pilot slice',
        intent: 'Render live v6 view.',
        deliverables: ['static/anvil_v6.js', 'tests/test_v6.py'],
        doneWhen: 'CLI/UI pilot renders end-to-end.',
      },
    ],
    versionedLayers: ['static/anvil_v5.js'],
  });
  assert.equal(overriddenSunset.pass, true);

  // Backticked guidance quotes (`sunset_override_reason:` in prose) must NOT self-disable the gate
  const quotedGuidanceDoesNotBypass = runChekhovPlanQualityLint({
    plan: 'Note: retire old shims (or declare `sunset_override_reason:` if coexistence is required).',
    intent: 'Rebuild Anvil v6',
    northStar: 'Ship Anvil v6',
    waves: [
      {
        n: 1,
        title: 'User-visible CLI/UI pilot slice',
        intent: 'Render live v6 view.',
        deliverables: ['static/anvil_v6.js', 'tests/test_v6.py'],
        doneWhen: 'CLI/UI pilot renders end-to-end.',
      },
    ],
    versionedLayers: ['static/anvil_v5.js'],
  });
  assert.equal(quotedGuidanceDoesNotBypass.pass, false);
});

test('runMatrixFastTrack enforces monolith freeze and 360-word doneWhen prose cap in Stage 2', async () => {
  const repoDir = makeTempDir('crucible-mft-repo-');
  const outDir = makeTempDir('crucible-mft-out-');
  try {
    fs.writeFileSync(
      path.join(repoDir, 'package.json'),
      JSON.stringify({ name: 'demo', scripts: { test: 'node scripts/run-all-tests.mjs' } }),
      'utf8',
    );
    fs.mkdirSync(path.join(repoDir, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'scripts', 'run-all-tests.mjs'), 'process.exit(0);\n', 'utf8');
    fs.writeFileSync(
      path.join(repoDir, 'monolith.js'),
      Array.from({ length: 1600 }, (_, i) => `export const c${i} = ${i};`).join('\n') + '\n',
      'utf8',
    );

    // 1. Touching frozen monolith without a companion module must HALT at Chekhov gate
    const monolithAgent = async (_prompt, opts) => {
      if (opts?.label === 'matrix:stage0-frame') {
        return { northStar: 'Ship user CLI pilot', criteria: ['CLI runs'], deferredScope: [], competingDesigns: 1 };
      }
      if (opts?.label === 'matrix:draft') {
        return {
          title: 'Demo Plan',
          summary: 'Summary',
          cutElement: 'cut extra wrapper',
          waves: [
            {
              title: 'Extend monolith directly',
              intent: 'Add CLI endpoint directly inside monolith.js',
              deliverables: ['monolith.js', 'test/pilot.test.mjs'],
              doneWhen: 'CLI endpoint works end-to-end.',
            },
          ],
        };
      }
      return { layersChecked: ['L0', 'L1'], findings: [] };
    };

    await assert.rejects(
      () => runMatrixFastTrack({
        agent: monolithAgent,
        intent: 'Ship user CLI pilot',
        repoDir,
        outputDir: outDir,
        anvilPath: path.join(repoDir, 'nonexistent-anvil.py'),
      }),
      (err) => err?.halt_for_human === true && /frozen monolith/i.test(err.message),
    );

    // 2. Bloated >360-word doneWhen prose must HALT at Chekhov gate
    const bloatedDoneWhen = Array.from({ length: 380 }, (_, i) => `clause${i}`).join(' ');
    const proseAgent = async (_prompt, opts) => {
      if (opts?.label === 'matrix:stage0-frame') {
        return { northStar: 'Ship user CLI pilot', criteria: ['CLI runs'], deferredScope: [], competingDesigns: 1 };
      }
      if (opts?.label === 'matrix:draft') {
        return {
          title: 'Demo Plan',
          summary: 'Summary',
          cutElement: 'cut extra wrapper',
          waves: [
            {
              title: 'Focused module pilot',
              intent: 'Extract focused helper module',
              deliverables: ['monolith.js', 'focused_helper.js', 'test/pilot.test.mjs'],
              doneWhen: bloatedDoneWhen,
            },
          ],
        };
      }
      return { layersChecked: ['L0', 'L1'], findings: [] };
    };

    await assert.rejects(
      () => runMatrixFastTrack({
        agent: proseAgent,
        intent: 'Ship user CLI pilot',
        repoDir,
        outputDir: outDir,
      }),
      (err) => err?.halt_for_human === true && /doneWhen prose is \d+ words/i.test(err.message),
    );
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
