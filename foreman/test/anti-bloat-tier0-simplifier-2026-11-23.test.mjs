// anti-bloat-tier0-simplifier-2026-11-23.test.mjs — Foreman Phase-2 Anti-Bloat & Speed Retool tests:
//   1. discoverReusableRepoHelpers + executePrompt helper-reuse injection
//   2. runFastBloatGate: >1,400 wave net non-test LoC cap, cross-file duplicate infra helper
//      detection (`[taxonomy:duplicate-helper-bloat]`), and 0-caller dead private scaffolding
//      detection (`[taxonomy:dead-scaffolding]`)
//   3. Granular symbol-level elegance cuts (`file::fn`) via buildWaveEleganceElements + fast-close GO
//   4. Tier-0 fail-fast targeted test pre-check on fix iterations: bounces still-broken fixes
//      without running full suite, and ALWAYS runs full Tier-1 suite when Tier-0 passes.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  captureFileLinesBaseline,
  captureFileContentBaseline,
  discoverReusableRepoHelpers,
  runFastBloatGate,
  buildWaveEleganceElements,
  extractTier0Targets,
  buildTier0Command,
  verifySymbolEleganceRemoval,
} from '../bin/fast-gates.mjs';
import { _internals as workflowInternals } from '../bin/wave-workflow.js';
import { runWave, collectFindings } from '../bin/wave-engine.mjs';

function makeTempProject(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('discoverReusableRepoHelpers surfaces shared infra modules into executePrompt', () => {
  const dir = makeTempProject('foreman-helpers-');
  try {
    fs.writeFileSync(
      path.join(dir, 'paths.py'),
      [
        'WRITE_LOCK = object()',
        'def exclusive_file_lock(p):',
        '    return p',
        'def atomic_write_json(p, obj):',
        '    return None',
      ].join('\n') + '\n',
      'utf8',
    );
    const summary = discoverReusableRepoHelpers(dir);
    assert.match(summary, /paths\.py/);
    assert.match(summary, /exclusive_file_lock/);

    const prompt = workflowInternals.executePrompt({
      projectDir: dir,
      wave: { n: 1, title: 'Ship CLI' },
      testCommand: 'python -m pytest -v',
      planText: '## Wave 1 — Ship CLI\n- **done-when:** CLI works\n',
      reusableHelpers: summary,
    });
    assert.match(prompt, /EXISTING REUSABLE REPO HELPERS/);
    assert.match(prompt, /exclusive_file_lock/);
    assert.match(prompt, /<=1,400 lines/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('runFastBloatGate catches duplicate helpers, dead private scaffolding, and >1,400 wave net LoC', () => {
  const dir = makeTempProject('foreman-bloat-gate-');
  try {
    const existingShared = [
      'def exclusive_file_lock(path):',
      '    return path',
      'def _preexisting_unused_in_brownfield():',
      '    return 1',
    ].join('\n') + '\n';
    fs.writeFileSync(path.join(dir, 'paths.py'), existingShared, 'utf8');
    fs.writeFileSync(path.join(dir, 'brownfield.py'), existingShared, 'utf8');

    const preLines = new Map([
      ['paths.py', existingShared.split(/\r?\n/).length],
      ['brownfield.py', existingShared.split(/\r?\n/).length],
    ]);
    const preContents = new Map([
      ['paths.py', existingShared],
      ['brownfield.py', existingShared],
    ]);

    // Edit brownfield.py slightly (preserving pre-existing defs) + create new_worker.py with:
    //  - duplicate `exclusive_file_lock` (already in paths.py)
    //  - uncalled `_speculative_unused_shim` (0 callers)
    //  - called `_active_helper` (called by run_worker)
    fs.writeFileSync(path.join(dir, 'brownfield.py'), existingShared + '\nX = 2\n', 'utf8');
    fs.writeFileSync(
      path.join(dir, 'new_worker.py'),
      [
        'def exclusive_file_lock(p):',
        '    return p',
        '',
        'def _speculative_unused_shim(x):',
        '    return x + 1',
        '',
        '@app.route("/ping")',
        'def _decorated_route_handler():',
        '    return "pong"',
        '',
        'def _active_helper(x):',
        '    return x * 2',
        '',
        'def run_worker(v):',
        '    return _active_helper(v)',
      ].join('\n') + '\n',
      'utf8',
    );

    const res = runFastBloatGate(
      dir,
      ['brownfield.py', 'new_worker.py'],
      captureFileLinesBaseline(dir, preLines),
      { getBeforeContent: captureFileContentBaseline(dir, preContents), env: {} },
    );
    assert.equal(res.pass, false);
    const rules = res.findings.map((f) => f.rule);
    assert.ok(rules.includes('duplicate-helper-bloat'), `expected duplicate-helper-bloat in ${rules}`);
    assert.ok(rules.includes('dead-scaffolding'), `expected dead-scaffolding in ${rules}`);
    // Pre-existing defs in brownfield.py must NOT be false-flagged
    assert.ok(!res.findings.some((f) => f.file === 'brownfield.py'));
    // Called `_active_helper` and decorated `_decorated_route_handler` must NOT be flagged
    assert.ok(!res.findings.some((f) => f.message.includes('_active_helper')));
    assert.ok(!res.findings.some((f) => f.message.includes('_decorated_route_handler')));

    // Check >1,400 wave net non-test LoC budget across two compact (<1,000 line) files
    fs.writeFileSync(
      path.join(dir, 'mod_a.js'),
      Array.from({ length: 800 }, (_, i) => `export const a${i} = ${i};`).join('\n') + '\n',
      'utf8',
    );
    fs.writeFileSync(
      path.join(dir, 'mod_b.js'),
      Array.from({ length: 750 }, (_, i) => `export const b${i} = ${i};`).join('\n') + '\n',
      'utf8',
    );
    const locRes = runFastBloatGate(
      dir,
      ['mod_a.js', 'mod_b.js'],
      captureFileLinesBaseline(dir, new Map()),
      { getBeforeContent: captureFileContentBaseline(dir, new Map()), env: {} },
    );
    assert.equal(locRes.pass, false);
    assert.ok(locRes.findings.some((f) => f.rule === 'wave-loc-budget'));

    const locOverridden = runFastBloatGate(
      dir,
      ['mod_a.js', 'mod_b.js'],
      captureFileLinesBaseline(dir, new Map()),
      { planText: 'wave_loc_override_reason: generated static grammar table', env: {} },
    );
    assert.equal(locOverridden.pass, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buildWaveEleganceElements + symbol-level elegance CUT (`file::fn`) fast-closes GO', async () => {
  const dir = makeTempProject('foreman-elegance-sym-');
  try {
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
    const planPath = path.join(dir, 'IMPLEMENTATION-PLAN.md');
    fs.writeFileSync(
      planPath,
      [
        '# Demo Plan',
        'test-command: node --test test/calc.test.mjs',
        '## Wave 1 — Add add()',
        '- **Deliverables:** src/calc.mjs, test/calc.test.mjs',
        '- **done-when:** add(2, 3) === 5',
      ].join('\n') + '\n',
      'utf8',
    );

    let fixCalls = 0;
    let reviewCalls = 0;
    let seenEleganceElements = [];

    const driver = {
      async execute() {
        const padding = Array.from({ length: 55 }, (_, i) => `// line ${i}`).join('\n');
        fs.writeFileSync(
          path.join(dir, 'src', 'calc.mjs'),
          [
            padding,
            'export function add(a, b) { return a + b; }',
            'export function extraGoldPlatedWrapper(a, b) { return add(a, b); }',
          ].join('\n') + '\n',
          'utf8',
        );
        fs.writeFileSync(
          path.join(dir, 'test', 'calc.test.mjs'),
          [
            "import test from 'node:test';",
            "import assert from 'node:assert/strict';",
            "import { add } from '../src/calc.mjs';",
            "test('add works', () => { assert.equal(add(2, 3), 5); });",
          ].join('\n') + '\n',
          'utf8',
        );
        return { note: 'wrote calc + extra wrapper' };
      },
      async review() {
        reviewCalls++;
        return { reviewer: 'r0', answerable: 'yes', findings: [] };
      },
      async elegance(ctx) {
        seenEleganceElements = ctx.eleganceElements || [];
        const symTarget = seenEleganceElements.find((e) => e.text === 'src/calc.mjs::extraGoldPlatedWrapper');
        assert.ok(symTarget, 'expected symbol-level element src/calc.mjs::extraGoldPlatedWrapper');
        return {
          verdicts: [
            { id: symTarget.id, text: symTarget.text, verdict: 'CUT', rc2: 'unneeded wrapper', need: 'none' },
          ],
          keeps: ['F1'],
          holds: [],
          cuts: [symTarget.id],
          markdown: '# Elegance cut\n',
        };
      },
      async fix(_ctx, _gate, findings) {
        fixCalls++;
        assert.equal(findings[0].file, 'src/calc.mjs');
        assert.match(findings[0].message, /src\/calc\.mjs::extraGoldPlatedWrapper/);
        const cur = fs.readFileSync(path.join(dir, 'src', 'calc.mjs'), 'utf8');
        fs.writeFileSync(
          path.join(dir, 'src', 'calc.mjs'),
          cur.replace(/export function extraGoldPlatedWrapper[^\n]+\n?/, ''),
          'utf8',
        );
        return { note: 'removed extraGoldPlatedWrapper' };
      },
    };

    const res = await runWave({
      projectDir: dir,
      testCommand: `"${process.execPath}" --test test/calc.test.mjs`,
      wave: { n: 1, title: 'Add add()' },
      totalWaves: 1,
      planPath,
      driver,
      reviewerCount: 1,
    });

    assert.equal(res.status, 'GO');
    assert.equal(fixCalls, 1);
    assert.equal(reviewCalls, 1, 'elegance fast-close must NOT burn a second review round');
    assert.ok(!fs.readFileSync(path.join(dir, 'src', 'calc.mjs'), 'utf8').includes('extraGoldPlatedWrapper'));

    const checkMeta = buildWaveEleganceElements(dir, ['src/calc.mjs'], () => 0, () => '');
    assert.ok(checkMeta.elements.some((e) => e.text === 'src/calc.mjs::add'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Tier-0 targeted pre-check bounces still-broken fix fast and ALWAYS runs full Tier-1 suite before GO', async () => {
  const dir = makeTempProject('foreman-tier0-');
  const counterFile = path.join(os.tmpdir(), `tier1-runs-${Date.now()}-${Math.random().toString(16).slice(2)}.txt`);
  try {
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.writeFileSync(counterFile, '', 'utf8');

    // Full runner runs BOTH test/fast-target.test.mjs AND test/full-regression.test.mjs
    // and appends a line to external `counterFile` (outside projectDir so it never affects hash-diff).
    fs.writeFileSync(
      path.join(dir, 'scripts', 'run-all.mjs'),
      [
        "import fs from 'node:fs';",
        "import { spawnSync } from 'node:child_process';",
        `fs.appendFileSync(${JSON.stringify(counterFile)}, 'full\\n', 'utf8');`,
        "const r = spawnSync(process.execPath, ['--test', 'test/fast-target.test.mjs', 'test/full-regression.test.mjs'], { stdio: 'inherit' });",
        'process.exit(r.status ?? 1);',
      ].join('\n') + '\n',
      'utf8',
    );

    const planPath = path.join(dir, 'IMPLEMENTATION-PLAN.md');
    const fullCmd = `"${process.execPath}" scripts/run-all.mjs`;
    fs.writeFileSync(
      planPath,
      [
        '# Tier0 Plan',
        `test-command: ${fullCmd}`,
        '## Wave 1 — Multiply',
        '- **Deliverables:** src/mult.mjs, test/fast-target.test.mjs, test/full-regression.test.mjs',
        '- **done-when:** mult(3, 4) === 12',
      ].join('\n') + '\n',
      'utf8',
    );

    const driver = {
      async execute() {
        fs.writeFileSync(path.join(dir, 'src', 'mult.mjs'), 'export function mult(a, b) { return a + b; }\n', 'utf8');
        fs.writeFileSync(
          path.join(dir, 'test', 'fast-target.test.mjs'),
          [
            "import test from 'node:test';",
            "import assert from 'node:assert/strict';",
            "import { mult } from '../src/mult.mjs';",
            "test('mult(3,4) is 12', () => { assert.equal(mult(3, 4), 12); });",
          ].join('\n') + '\n',
          'utf8',
        );
        fs.writeFileSync(
          path.join(dir, 'test', 'full-regression.test.mjs'),
          [
            "import test from 'node:test';",
            "import assert from 'node:assert/strict';",
            "import { mult } from '../src/mult.mjs';",
            "test('mult(0,0) is 0', () => { assert.equal(mult(0, 0), 0); });",
          ].join('\n') + '\n',
          'utf8',
        );
        return { note: 'initial buggy mult' };
      },
      async fix(ctx) {
        if (ctx.iteration === 1) {
          // Still broken on iter 1 -> Tier-0 must catch this WITHOUT running scripts/run-all.mjs!
          fs.writeFileSync(path.join(dir, 'src', 'mult.mjs'), 'export function mult(a, b) { return a - b; }\n', 'utf8');
          return { note: 'still buggy fix iter 1' };
        }
        // Fixed on iter 2 -> Tier-0 passes AND full scripts/run-all.mjs MUST run to prove GREEN!
        fs.writeFileSync(path.join(dir, 'src', 'mult.mjs'), 'export function mult(a, b) { return a * b; }\n', 'utf8');
        return { note: 'real fix iter 2' };
      },
      async review() {
        return { reviewer: 'r0', answerable: 'yes', findings: [] };
      },
    };

    const res = await runWave({
      projectDir: dir,
      testCommand: fullCmd,
      wave: { n: 1, title: 'Multiply' },
      totalWaves: 1,
      planPath,
      driver,
      reviewerCount: 1,
      fixIterCap: 4,
    });

    assert.equal(res.status, 'GO');
    assert.equal(res.iterations, 2);
    const fullRuns = fs.readFileSync(counterFile, 'utf8').trim().split(/\r?\n/).filter(Boolean).length;
    // Iter 0 ran full suite (1), Iter 1 bounced at Tier-0 (0 full runs!), Iter 2 passed Tier-0 and ran full Tier-1 suite (2)!
    assert.equal(fullRuns, 2, `expected 2 full Tier-1 runs (iter 0 + iter 2), got ${fullRuns}`);
    // Canonical wave-1-gate.json remains the Tier-1 ground-truth artifact while wave-1-tier0-gate.json holds Tier-0
    const primaryGate = JSON.parse(fs.readFileSync(path.join(dir, '.foreman', 'wave-1-gate.json'), 'utf8'));
    assert.equal(primaryGate.green, true);
    assert.equal(primaryGate.tap.tests, 2);
    assert.ok(fs.existsSync(path.join(dir, '.foreman', 'wave-1-tier0-gate.json')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(counterFile, { force: true });
  }
});

test('Opus 5.5 security & soundness hardening: CWE-78 argv spec, cross-drive containment, symbol-cut verification, and proximity message preservation', () => {
  const dir = makeTempProject('foreman-sec-');
  try {
    fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'tests', 'test_a.py'), 'def test_ok(): assert True\n', 'utf8');

    // 1. Malicious pytest node suffix (`"&calc&"`) strips unsafe suffix to safe file path & uses shell:false argv
    const t0 = extractTier0Targets(
      { green: false, stdout: 'FAILED tests/test_a.py::test_x"&calc&" - boom\nFAILED D:/outside/test_evil.py::test_bad\n', stderr: '' },
      dir,
    );
    assert.deepEqual(t0, { runner: 'pytest', targets: ['tests/test_a.py'] });

    const spec = buildTier0Command('"C:\\Python312\\python.exe" -m pytest -v', t0, dir, {});
    assert.equal(spec.file, 'C:\\Python312\\python.exe');
    assert.ok(spec.args.includes('-p') && spec.args.includes('no:cacheprovider'));
    assert.ok(spec.args.includes('tests/test_a.py'));

    // Shell-chained / custom-env commands skip Tier-0 altogether
    assert.equal(buildTier0Command('cd sub && python -m pytest', t0, dir, {}), null);

    // 2. Symbol-level elegance cut rejects sneaking a new function into the file
    const beforeSrc = 'export function add(a, b) {\n  return a + b;\n}\nexport function extra(x) {\n  return x;\n}\n';
    const cleanAfter = 'export function add(a, b) {\n  return a + b;\n}\n';
    const sneakyAfter = 'export function add(a, b) {\n  return a + b;\n}\nexport function backdoor() { return 1; }\n';
    assert.equal(verifySymbolEleganceRemoval(beforeSrc, cleanAfter, 'src/a.mjs', 'extra'), true);
    assert.equal(verifySymbolEleganceRemoval(beforeSrc, sneakyAfter, 'src/a.mjs', 'extra'), false);

    // 3. collectFindings proximity merge preserves both reviewers' distinct messages for fixPrompt
    const merged = collectFindings([
      { reviewer: 'r0', findings: [{ severity: 'MAJOR', file: 'src/x.py', line: 10, rule: 'cwe-22', message: 'missing realpath check' }] },
      { reviewer: 'r1', findings: [{ severity: 'MAJOR', file: 'src/x.py', line: 22, rule: 'symlink', message: 'junction escape on Windows' }] },
    ]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].agreement, 2);
    assert.match(merged[0].message, /missing realpath check/);
    assert.match(merged[0].message, /junction escape on Windows/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
