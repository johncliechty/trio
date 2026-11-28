// test/p0-p1-foundry-hardening-2026-11-24.test.mjs
// Regression tests for the Nov 24, 2026 Skill Foundry P0/P1 integrity pass in Foreman:
//   - A-2a: requireCompletedReview:true halts fail-closed in standard profile when ALL reviewers transport-fail
//   - A-2b: When 1-of-2 reviewers transport-fails and the lone surviving reviewer raises a BLOCKER,
//           activePanelSize===1 routes into fix() instead of silently dropping the BLOCKER under panelSize===2
//   - P-3a: Polyglot runFastAegisGate catches JS/MJS/TS CWE-78 / CWE-94 / CWE-798 sinks while
//           captureAegisBaseline ignores untouched pre-existing legacy lines
//   - P-3b: runFastPortfolioCertifierGate catches malformed/NaN SVGs under Figure-Designer and
//           unguarded float() under Financial-Analyst exact-Decimal gates before LLM review

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  captureAegisBaseline,
  runFastAegisGate,
  runFastPortfolioCertifierGate,
} from '../bin/fast-gates.mjs';
import { runWave } from '../bin/wave-engine.mjs';

function makePassingNodeProject(t, planBody = '## Wave 1 — Core\nShip `src/calc.js`.') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'foreman-p0p1-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'PLAN.md'), `# Plan\ntest-command: node --test test/base.test.mjs\n\n${planBody}\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'src', 'calc.js'), 'export function add(a, b) { return a + b; }\n', 'utf8');
  fs.writeFileSync(
    path.join(dir, 'test', 'base.test.mjs'),
    "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../src/calc.js';\ntest('add', () => { assert.equal(add(1, 2), 3); });\n",
    'utf8',
  );
  return dir;
}

test('A-2a: standard profile with requireCompletedReview:true HALTs fail-closed when ALL reviewers transport-fail', async (t) => {
  const dir = makePassingNodeProject(t);
  const res = await runWave({
    projectDir: dir,
    testCommand: 'node --test test/base.test.mjs',
    wave: { n: 1, title: 'Core', line: 1 },
    totalWaves: 1,
    planPath: path.join(dir, 'PLAN.md'),
    reviewerCount: 2,
    fixIterCap: 3,
    profile: 'standard',
    requireCompletedReview: true,
    driver: {
      async execute() {
        fs.writeFileSync(path.join(dir, 'src', 'calc.js'), 'export function add(a, b) { return a + b + 0; }\n', 'utf8');
        return { note: 'updated calc' };
      },
      async review() {
        return { reviewer: 'r', answerable: 'transport-failed', transport_failed: true, note: 'quota exhausted', findings: [] };
      },
      async fix() {
        return { note: 'noop' };
      },
    },
  });
  assert.equal(res.status, 'HALT');
  assert.match(res.haltReason, /\[taxonomy:review-unavailable\]/);
});

test('A-2b: when 1-of-2 reviewers transport-fails, a BLOCKER from the lone surviving reviewer triggers fix() instead of being discarded', async (t) => {
  const dir = makePassingNodeProject(t, '## Wave 1 — Setup\nInit.\n\n## Wave 2 — Core\nShip `src/calc.js`.');
  let fixCalls = 0;
  let reviewRound = 0;

  const res = await runWave({
    projectDir: dir,
    testCommand: 'node --test test/base.test.mjs',
    wave: { n: 2, title: 'Core', line: 4 },
    totalWaves: 2,
    planPath: path.join(dir, 'PLAN.md'),
    reviewerCount: 2,
    fixIterCap: 3,
    profile: 'standard',
    driver: {
      async execute() {
        fs.writeFileSync(path.join(dir, 'src', 'calc.js'), 'export function add(a, b) { return Number(a) + Number(b); }\n', 'utf8');
        return { note: 'initial impl' };
      },
      async review(ctx) {
        if (ctx.reviewerIndex === 0) {
          return { reviewer: 'r0', answerable: 'transport-failed', transport_failed: true, note: 'agy timeout', findings: [] };
        }
        reviewRound += 1;
        if (reviewRound === 1) {
          return {
            reviewer: 'r1',
            answerable: 'yes',
            findings: [{
              id: 'missing-nan-guard',
              severity: 'BLOCKER',
              status: 'open',
              file: 'src/calc.js',
              line: 1,
              rule: 'correctness',
              message: 'Guard against NaN inputs explicitly',
              repro: {
                failing: true,
                command: 'node -e "import(\'./src/calc.js\').then(m => console.log(m.add(NaN, 1)))"',
                output: 'NaN',
              },
            }],
          };
        }
        return { reviewer: 'r1', answerable: 'yes', findings: [] };
      },
      async fix() {
        fixCalls += 1;
        fs.writeFileSync(
          path.join(dir, 'src', 'calc.js'),
          'export function add(a, b) { if (Number.isNaN(a) || Number.isNaN(b)) throw new TypeError("NaN"); return a + b; }\n',
          'utf8',
        );
        return { note: 'added NaN guard' };
      },
    },
  });

  assert.equal(fixCalls, 1, 'surviving reviewer BLOCKER must trigger fix() rather than vanishing under panelSize:2');
  assert.equal(res.status, 'GO');
});

test('P-3a: polyglot runFastAegisGate catches JS/MJS CWE-78, CWE-94, and CWE-798 sinks while baseline skips untouched legacy lines', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'foreman-aegis-js-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });

  const legacyLine = 'const legacyEval = eval("1 + 1");\n';
  const runnerRel = 'src/runner.mjs';
  const getBase = captureAegisBaseline(dir);
  getBase(runnerRel, legacyLine);

  // Untouched legacy line alone -> passes
  fs.writeFileSync(path.join(dir, runnerRel), legacyLine + 'export const safe = 42;\n', 'utf8');
  assert.equal(runFastAegisGate(dir, [runnerRel], getBase).pass, true);

  // Newly added CWE-78 interpolated execSync + CWE-798 secret -> blocked!
  const fakeKey = 'sk-proj-' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
  fs.writeFileSync(
    path.join(dir, runnerRel),
    legacyLine +
      'import { execSync } from "node:child_process";\n' +
      'export function runUser(cmd) { return execSync(`echo ${cmd}`); }\n' +
      `const KEY = "${fakeKey}";\n`,
    'utf8',
  );
  const res = runFastAegisGate(dir, [runnerRel], getBase);
  assert.equal(res.pass, false);
  assert.equal(res.findings.length, 2, 'flags new CWE-78 and CWE-798 while skipping baselined legacy eval');
});

test('P-3b: runFastPortfolioCertifierGate enforces Figure-Designer SVG integrity and Financial-Analyst exact-Decimal gates', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'foreman-certifiers-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });

  // Malformed SVG without viewBox + with NaN coordinate
  fs.writeFileSync(path.join(dir, 'assets', 'arch.svg'), '<svg><rect x="NaN" width="10" height="10"/></svg>\n', 'utf8');
  const svgBad = runFastPortfolioCertifierGate(dir, 'Wave-1 Figure-Designer gate', ['assets/arch.svg']);
  assert.equal(svgBad.pass, false);

  // Valid SVG with viewBox and clean coordinates -> passes
  fs.writeFileSync(path.join(dir, 'assets', 'arch.svg'), '<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80"/></svg>\n', 'utf8');
  const svgGood = runFastPortfolioCertifierGate(dir, 'Wave-1 Figure-Designer gate', ['assets/arch.svg']);
  assert.equal(svgGood.pass, true);

  // Binary float() in Python waterfall under Financial-Analyst certifier gate -> blocked
  fs.writeFileSync(path.join(dir, 'src', 'waterfall.py'), 'def split(x):\n    return round(float(x) * 0.2, 2)\n', 'utf8');
  const finBad = runFastPortfolioCertifierGate(dir, 'Financial-Analyst certifier gate: exact-Decimal tie-out', ['src/waterfall.py']);
  assert.equal(finBad.pass, false);

  // Decimal-backed waterfall -> passes
  fs.writeFileSync(path.join(dir, 'src', 'waterfall.py'), 'from decimal import Decimal\ndef split(x):\n    return Decimal(str(x)) * Decimal("0.20")\n', 'utf8');
  const finGood = runFastPortfolioCertifierGate(dir, 'Financial-Analyst certifier gate: exact-Decimal tie-out', ['src/waterfall.py']);
  assert.equal(finGood.pass, true);
});
