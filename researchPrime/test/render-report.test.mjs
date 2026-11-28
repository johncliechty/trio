// researchPrime Executive Report & Default Interactive Knowledge Map — canary tests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  renderResearchHtml,
  renderResearchMarkdown,
  renderResearchKnowledgeMapHtml,
  writeResearchReportBundle,
} from '../bin/render-report.mjs';
import { HONESTY_STAMP, containsForbiddenProse } from '../bin/deliverable.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RENDER_CLI = path.resolve(HERE, '..', 'bin', 'render-report.mjs');

function sampleResearchInput(overrides = {}) {
  return {
    title: 'Hyperbolic vs. Euclidean Knowledge Retrieval',
    question: 'Do low-dimensional hyperbolic embeddings outperform Euclidean embeddings on deep skill hierarchies?',
    bottom_line:
      'Yes — 2D–5D Poincaré/Lorentz embeddings match or beat 200D Euclidean embeddings on deep tree reconstruction, provided curvature and float64 boundary clipping are enforced.',
    established_work: 'Nickel & Kiela (2017, 2018) and Sala et al. (2018) established low-distortion tree embeddings.',
    new_or_open: 'Usage-calibrated MoE context routing over live skill run logs requires ≥500 runs before replacing seeded trees.',
    next_decision: 'Keep Lorentz coordinates for storage and project to a clipped Poincaré disk for human focus+context navigation.',
    methodology: 'Deterministic citation snowballing across NeurIPS/ICML geometric ML papers + empirical float64 precision check.',
    findings: [
      {
        id: 'f-1',
        area: 'Representation Capacity',
        title: 'Low-dimensional hyperbolic space embeds trees with exponentially growing volume.',
        summary: 'In 2–5 dimensions, hyperbolic embeddings match 200D Euclidean MAP on WordNet hierarchies.',
        details: 'Circle circumference and disk area grow exponentially with hyperbolic radius, matching tree branching factors.',
        rung: 'CORROBORATED',
        origins: ['claude', 'chatgpt'],
        sources: ['Nickel & Kiela NeurIPS 2017', 'Sala et al. ICML 2018'],
        falsifier: 'A flat non-hierarchical co-occurrence graph where hyperbolic curvature degrades metric fidelity.',
      },
      {
        id: 'f-2',
        area: 'Numerical Stability',
        title: 'Unclipped float64 tanh(r) rounds to 1.0 above r = 19.07, collapsing rim nodes.',
        summary: 'Direct boundary operations without clamping produce NaN in artanh(1.0).',
        details: 'Verified directly in Node float64 arithmetic: Math.tanh(20) === 1.',
        rung: 'OBSERVED',
        origins: ['node-exec'],
        sources: ['Direct Node v22 IEEE-754 check'],
        falsifier: 'Arbitrary-precision arithmetic or Lorentz hyperboloid coordinates avoiding boundary division.',
      },
    ],
    comparisons: [
      {
        title: 'Geometry Comparison',
        columns: ['Model', 'Dimensions Needed', 'Boundary Stability'],
        rows: [
          ['Euclidean', '100–200D', 'Stable'],
          ['Poincaré Disk', '2–5D', 'Requires radial clamp (< 0.96)'],
          ['Lorentz Hyperboloid', '2–5D', 'Numerically stable'],
        ],
      },
    ],
    contested: [
      {
        id: 'c-1',
        title: 'Hashed-angle static disks learn hierarchy automatically without run data',
        rung: 'REFUTED',
        reason: 'Without co-use or tree edges, hashed angles are a decorative sunburst rather than a learned metric.',
      },
    ],
    deliverable: {
      mode: 'engine',
      verified: true,
      cross_model: true,
      degraded_quorum: false,
      north_star: 'Verify hyperbolic skill map properties honestly',
      honesty_stamp: null,
      round_history: [{ round: 1, dry: true, empty: false, findings: 2, quorum: { origins: 2, required: 2, met: true }, debate_fired: false }],
      judge_verdict: { decision: 'CONVERGED', lockable: true },
      convergence_proof: { converged: true, mode: 'dry', dryStreak: 1, countedRounds: 1, rounds: 1 },
      calibration: { rho_hat: null, required: 2, static_would_require: 2, mode: 'default' },
      synthesizer_brief: { role: 'synthesizer', decides: false, note: 'STEERING ONLY', rounds: [] },
    },
    ...overrides,
  };
}

test('researchPrime report leads with short Executive Summary, embeds Knowledge Map, and tucks process into appendix', () => {
  const input = sampleResearchInput();
  const html = renderResearchHtml(input, { knowledgeMapHref: './REPORT-knowledge-map.html' });
  const md = renderResearchMarkdown(input, { knowledgeMapHref: './REPORT-knowledge-map.html' });
  const kmap = renderResearchKnowledgeMapHtml(input, { reportBackHref: './REPORT.html' });

  const [htmlBody, htmlAppendix] = html.split('<details');
  const [mdBody, mdAppendix] = md.split('<details>');

  assert.ok(htmlAppendix && mdAppendix, 'Methodology & provenance are tucked into a collapsed <details> appendix');
  assert.ok(htmlBody.indexOf('Executive Summary') < htmlBody.indexOf('Interactive Knowledge &amp; Evidence Map'));
  assert.ok(htmlBody.indexOf('Interactive Knowledge &amp; Evidence Map') < htmlBody.indexOf('Detailed Findings &amp; Evidence'));
  assert.ok(mdBody.indexOf('## Executive Summary') < mdBody.indexOf('## Interactive Knowledge & Evidence Map'));
  assert.ok(mdBody.indexOf('## Interactive Knowledge & Evidence Map') < mdBody.indexOf('## Detailed Findings & Evidence'));

  assert.ok(htmlBody.includes('REPORT-knowledge-map.html'));
  assert.ok(mdBody.includes('REPORT-knowledge-map.html'));
  assert.ok(kmap.includes('Interactive researchPrime Knowledge Disk'));
  assert.ok(htmlAppendix.includes('Search &amp; Snowballing Methodology'));
  assert.ok(htmlAppendix.includes('decides=false'));
});

test('degraded non-engine mode surfaces Scope Qualification with HONESTY_STAMP and strips forbidden parity claim', () => {
  const deg = sampleResearchInput({
    bottom_line: 'This prose summary achieves parity with the engine.',
    deliverable: {
      mode: 'degraded',
      verified: false,
      cross_model: false,
      honesty_stamp: HONESTY_STAMP,
      round_history: [],
      judge_verdict: null,
      convergence_proof: null,
      synthesizer_brief: null,
    },
  });

  const html = renderResearchHtml(deg);
  const md = renderResearchMarkdown(deg);
  const kmap = renderResearchKnowledgeMapHtml(deg);

  for (const surface of [html, md, kmap]) {
    assert.equal(containsForbiddenProse(surface), false, 'non-engine surface must never contain forbidden word "parity"');
  }
  assert.ok(html.includes(HONESTY_STAMP));
  assert.ok(md.includes(HONESTY_STAMP));
  assert.ok(html.includes('Scope &amp; Verification Qualification'));
});

test('writeResearchReportBundle & CLI emit REPORT.html, REPORT.md, and REPORT-knowledge-map.html by default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-report-'));
  try {
    const inFile = path.join(dir, 'input.json');
    fs.writeFileSync(inFile, JSON.stringify(sampleResearchInput()), 'utf8');

    const res = spawnSync(
      process.execPath,
      [
        RENDER_CLI,
        '--input', inFile,
        '--html', path.join(dir, 'REPORT.html'),
        '--md', path.join(dir, 'REPORT.md'),
      ],
      { encoding: 'utf8', windowsHide: true }
    );
    assert.equal(res.status, 0, `render-report CLI exited 0; stderr=${res.stderr}`);
    assert.ok(fs.existsSync(path.join(dir, 'REPORT.html')));
    assert.ok(fs.existsSync(path.join(dir, 'REPORT.md')));
    assert.ok(fs.existsSync(path.join(dir, 'REPORT-knowledge-map.html')));

    // XSS check
    const xssHtml = renderResearchHtml(sampleResearchInput({ title: 'Bad <script>alert(1)</script>' }));
    assert.ok(!xssHtml.includes('<script>alert(1)</script>'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Step-0 Taste / Prompt Sharpening renders in Executive Summary and obeys degraded forbidden-prose guard', () => {
  const input = sampleResearchInput({
    taste: {
      sharp_question: 'Do 2D Lorentz-stored Poincare maps achieve retrieval parity with 200D Euclidean vectors?',
      implicit_constraints: ['IEEE-754 float64 precision', 'Radial clamp < 0.96'],
      oranges_scope: 'Select storage vs. display coordinates for Skill Foundry maps; GPU training kernels out of scope.',
    },
    deliverable: {
      mode: 'degraded',
      verified: false,
      cross_model: false,
      honesty_stamp: HONESTY_STAMP,
      round_history: [],
    },
  });
  const html = renderResearchHtml(input);
  const md = renderResearchMarkdown(input);
  assert.ok(html.includes('Sharpened Research Brief &amp; Scope'));
  assert.ok(md.includes('### Sharpened Research Brief & Scope'));
  assert.ok(html.includes('IEEE-754 float64 precision; Radial clamp &lt; 0.96'));
  assert.equal(containsForbiddenProse(html), false, 'degraded taste text sanitized against forbidden parity claim');
  assert.equal(containsForbiddenProse(md), false, 'degraded taste markdown sanitized against forbidden parity claim');
});
