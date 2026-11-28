#!/usr/bin/env node
// researchPrime Executive Report & Interactive Poincaré Knowledge Map Renderer
//
// Deterministic, zero-LLM human-facing HTML, Markdown, and Interactive Knowledge Map emitter.
// Enforces John's Findings-Before-Process Law (2026-09-08) and researchPrime Honesty Laws:
//   1. Short 1-screen Executive Summary first (Bottom-Line Answer, Key Findings Ranked by Consequence,
//      Established vs. Open / Next Decision).
//   2. Default Interactive Poincaré Knowledge & Evidence Map right after the Executive Summary
//      (embedded pure-CSS Möbius lenses in HTML + standalone click-to-zoom <stem>-knowledge-map.html).
//   3. Detailed Findings by Area (inline evidence badges, nearby sources, comparison tables, falsifiers).
//   4. Contested Claims, Scope Qualifications & Falsified Hypotheses.
//   5. Search Methodology, Adversarial Round History, Judge Verdict, strictly separate Synthesizer
//      Steering Brief (decides:false), Convergence Proof, and calibration tucked into a collapsed
//      appendix at the very bottom.
//   6. Non-engine (degraded / replay) runs carry prominent Scope & Verification Qualification callouts
//      with exact honesty stamps and NEVER emit the forbidden prose word ("parity").

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import {
  HONESTY_STAMP,
  REPLAY_HONESTY_STAMP,
  FORBIDDEN_PROSE_WORD,
  containsForbiddenProse,
} from './deliverable.mjs';
import { normalizeTasteFraming } from './matrix-planner.mjs';

const USAGE =
  'usage: node bin/render-report.mjs [--run-dir <dir>] [--input <report.json>] [--html <REPORT.html>] [--md <REPORT.md>] [--knowledge-map-html <REPORT-knowledge-map.html>] [--title "<title>"] [--question "<question>"] [--date "<date>"]';

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim() !== '';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMdInline(value) {
  return String(value ?? '').replace(/<(?=[A-Za-z/!?])/g, '&lt;');
}

/** Sanitize prose in non-engine modes so the forbidden word ("parity") can never slip into degraded/replay surfaces. */
function guardNonEngineProse(text, mode) {
  const s = String(text ?? '');
  if (mode === 'engine' || !containsForbiddenProse(s)) return s;
  return s.replace(new RegExp(`\\b${FORBIDDEN_PROSE_WORD}\\b`, 'gi'), 'equivalence');
}

export function translateEvidenceRung(rung) {
  const r = String(rung || '').toUpperCase().trim();
  switch (r) {
    case 'OBSERVED':
      return 'Observed (Verified Execution / Primary Source)';
    case 'CORROBORATED':
      return 'Corroborated (≥2 Independent Origins)';
    case 'CLAIMED':
      return 'Claimed (Single Source / Unchecked)';
    case 'UNVERIFIED':
      return 'Unverified (Needs Independent Check)';
    case 'REFUTED':
      return 'Refuted (Falsified by Evidence)';
    default:
      return 'Unverified (Needs Independent Check)';
  }
}

function rungCss(rung) {
  const r = String(rung || '').toUpperCase().trim();
  switch (r) {
    case 'OBSERVED':
      return 'pill-rung-observed';
    case 'CORROBORATED':
      return 'pill-rung-corroborated';
    case 'CLAIMED':
      return 'pill-rung-claimed';
    case 'REFUTED':
      return 'pill-rung-refuted';
    default:
      return 'pill-rung-unverified';
  }
}

function rungImportance(rung) {
  const r = String(rung || '').toUpperCase().trim();
  if (r === 'OBSERVED') return 0.96;
  if (r === 'CORROBORATED') return 0.91;
  if (r === 'CLAIMED') return 0.76;
  if (r === 'UNVERIFIED') return 0.66;
  return 0.30;
}

function truncateWords(str, maxLen) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, Math.max(1, maxLen - 1));
  const sp = slice.lastIndexOf(' ');
  return (sp > 24 ? slice.slice(0, sp) : slice).trimEnd() + '…';
}

function readJsonSafe(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    /* ignore unreadable optional sidecar */
  }
  return null;
}

/** Normalize either a structured research report payload OR a raw runDir / DELIVERABLE-ENGINE.json into a clean human view model. */
export function buildResearchReportModel(rawInput = {}, meta = {}) {
  const src = isPlainObject(rawInput) ? rawInput : {};
  // Unwrap DELIVERABLE-ENGINE.json wrapper ({ mode, verified, deliverable, ... }) if present
  const deliv = isPlainObject(src.deliverable)
    ? src.deliverable
    : isPlainObject(src) && ('round_history' in src || 'honesty_stamp' in src || src.mode === 'engine' || src.mode === 'degraded' || src.mode === 'replay')
      ? src
      : null;

  const mode = String(deliv?.mode || src.mode || 'degraded').toLowerCase().trim();
  const safeMode = mode === 'engine' || mode === 'replay' ? mode : 'degraded';
  const crossModel = safeMode === 'engine' ? deliv?.cross_model === true || src.cross_model === true : false;
  const verified = safeMode === 'engine' ? (deliv?.verified ?? src.verified) === true && !deliv?.degraded_quorum : false;
  const degradedQuorum = Boolean(deliv?.degraded_quorum || src.degraded_quorum);
  const honestyStamp =
    safeMode === 'degraded'
      ? deliv?.honesty_stamp || HONESTY_STAMP
      : safeMode === 'replay'
        ? deliv?.honesty_stamp || REPLAY_HONESTY_STAMP
        : deliv?.honesty_stamp || null;

  const sanitize = (t) => guardNonEngineProse(t, safeMode);

  const rawQuestion =
    meta.question ||
    src.question ||
    src.objective ||
    deliv?.north_star ||
    src.north_star ||
    src.northStar ||
    'Research Investigation';
  const question = sanitize(String(rawQuestion).trim());

  const title = sanitize(
    isNonEmptyString(meta.title)
      ? meta.title.trim()
      : isNonEmptyString(src.title)
        ? src.title.trim()
        : `researchPrime Report — ${truncateWords(question, 72)}`
  );
  const date = isNonEmptyString(meta.date) ? meta.date.trim() : isNonEmptyString(src.date) ? src.date.trim() : null;

  const rawFindings = Array.isArray(src.findings) ? src.findings.filter(isPlainObject) : [];
  const rawContested = Array.isArray(src.contested) ? src.contested.filter(isPlainObject) : [];
  const rawComparisons = Array.isArray(src.comparisons) ? src.comparisons.filter(isPlainObject) : [];

  const footnotes = [];
  const mintFn = (entry) => {
    const num = footnotes.length + 1;
    footnotes.push({ num, ...entry });
    return num;
  };

  const findingItems = rawFindings.map((f, idx) => {
    const rung = String(f.rung || 'UNVERIFIED').toUpperCase().trim();
    const origins = Array.isArray(f.origins) ? f.origins.map(String) : [];
    const sources = Array.isArray(f.sources) ? f.sources.map(String) : [];
    const fn = mintFn({
      rawId: isNonEmptyString(f.id) ? f.id.trim() : `finding-${idx + 1}`,
      category: 'Research Finding',
      rung,
      origins,
      sources,
      falsifier: isNonEmptyString(f.falsifier) ? sanitize(f.falsifier.trim()) : null,
    });
    return {
      fn,
      area: sanitize(isNonEmptyString(f.area) ? f.area.trim() : 'Core Findings'),
      headline: sanitize(
        isNonEmptyString(f.title)
          ? f.title.trim()
          : truncateWords(f.summary || f.claim || f.message || `Finding ${idx + 1}`, 110)
      ),
      summary: sanitize(String(f.summary || f.claim || f.message || f.title || '').trim()),
      details: sanitize(String(f.details || f.reasoning || '').trim()),
      rung,
      rungLabel: translateEvidenceRung(rung),
      rungCss: rungCss(rung),
      origins,
      sources,
      falsifier: isNonEmptyString(f.falsifier) ? sanitize(f.falsifier.trim()) : null,
    };
  });

  // If no explicit findings[] were supplied, synthesize transparent round-review items from roundResults if available
  const roundResults = Array.isArray(src.roundResults) ? src.roundResults.filter(isPlainObject) : [];
  if (findingItems.length === 0 && roundResults.length > 0) {
    for (const rr of roundResults) {
      const tallyFindings = Array.isArray(rr?.tally?.findings)
        ? rr.tally.findings
        : Array.isArray(rr?.newBlockers)
          ? rr.newBlockers
          : [];
      for (const tf of tallyFindings) {
        if (!isPlainObject(tf)) continue;
        const msg = sanitize(String(tf.message || tf.topic || tf.id || 'Adversarial review item').trim());
        const rung = rr.dry ? 'CORROBORATED' : 'CLAIMED';
        const fn = mintFn({
          rawId: String(tf.id || `r${rr.round || 1}-item`),
          category: 'Governed Round Finding',
          rung,
          origins: [],
          sources: [],
          falsifier: null,
        });
        findingItems.push({
          fn,
          area: 'Adversarial Verification Findings',
          headline: truncateWords(msg, 105),
          summary: msg,
          details: tf.severity ? `Severity: ${tf.severity} · Agreement count: ${tf.agreement ?? 'n/a'}` : '',
          rung,
          rungLabel: translateEvidenceRung(rung),
          rungCss: rungCss(rung),
          origins: [],
          sources: [],
          falsifier: null,
        });
      }
    }
  }

  const contestedItems = [
    ...findingItems
      .filter((f) => f.rung === 'REFUTED')
      .map((f) => ({
        fn: f.fn,
        headline: f.headline,
        statusLabel: 'Refuted — Falsified by Evidence',
        reason: f.details || f.summary,
      })),
    ...rawContested.map((c, idx) => {
      const rung = String(c.rung || 'REFUTED').toUpperCase().trim();
      const fn = mintFn({
        rawId: isNonEmptyString(c.id) ? c.id.trim() : `contested-${idx + 1}`,
        category: 'Contested / Refuted Claim',
        rung,
        origins: [],
        sources: Array.isArray(c.sources) ? c.sources.map(String) : [],
        falsifier: null,
      });
      return {
        fn,
        headline: sanitize(String(c.title || c.claim || `Contested Claim #${idx + 1}`).trim()),
        statusLabel: rung === 'REFUTED' ? 'Refuted — Falsified in Review' : translateEvidenceRung(rung),
        reason: sanitize(String(c.reason || c.defeater || c.summary || '').trim()),
      };
    }),
  ];

  const activeFindings = findingItems.filter((f) => f.rung !== 'REFUTED');

  const bottomLine = sanitize(
    isNonEmptyString(src.bottom_line)
      ? src.bottom_line.trim()
      : isNonEmptyString(src.verdict)
        ? src.verdict.trim()
        : verified
          ? `Adversarial verification converged across independent origins on: ${question}`
          : safeMode === 'replay'
            ? `Recorded research inputs replayed offline for: ${question} (live verification did not execute).`
            : safeMode === 'degraded'
              ? `Preliminary prose synthesis for: ${question} (adversarial engine verification did not run).`
              : `Verification pass completed with open qualifications for: ${question}`
  );

  const explicitTakeaways = Array.isArray(src.executive_takeaways)
    ? src.executive_takeaways.filter(isNonEmptyString).map((s) => sanitize(s.trim()))
    : [];

  const takeaways =
    explicitTakeaways.length > 0
      ? explicitTakeaways.map((text, idx) => ({
          badge: idx === 0 && verified ? 'Verified' : 'Takeaway',
          badgeFull: idx === 0 && verified ? 'Verified Takeaway' : 'Key Takeaway',
          badgeCss: verified ? 'pill-rung-corroborated' : 'pill-neutral',
          text,
          fn: null,
        }))
      : activeFindings.slice(0, 5).map((f) => ({
          badge: f.rung === 'OBSERVED' ? 'Observed' : f.rung === 'CORROBORATED' ? 'Corroborated' : f.rung === 'CLAIMED' ? 'Claimed' : 'Unverified',
          badgeFull: f.rungLabel,
          badgeCss: f.rungCss,
          text: f.headline,
          fn: f.fn,
        }));

  const establishedWork = isNonEmptyString(src.established_work) ? sanitize(src.established_work.trim()) : null;
  const newOrOpen = isNonEmptyString(src.new_or_open) ? sanitize(src.new_or_open.trim()) : null;
  const nextDecision = isNonEmptyString(src.next_decision) ? sanitize(src.next_decision.trim()) : null;
  const methodology = isNonEmptyString(src.methodology) ? sanitize(src.methodology.trim()) : null;

  const normTaste = normalizeTasteFraming(meta.taste ?? src.taste ?? src.sharpened_prompt ?? deliv?.taste);
  const taste = normTaste
    ? {
        sharpQuestion: normTaste.sharp_question ? sanitize(normTaste.sharp_question) : null,
        implicitConstraints: normTaste.implicit_constraints ? sanitize(normTaste.implicit_constraints) : null,
        orangesScope: normTaste.oranges_scope ? sanitize(normTaste.oranges_scope) : null,
      }
    : null;

  const postureLabel = verified
    ? crossModel
      ? 'Adversarially Verified (Multi-Family Quorum Met)'
      : 'Engine Converged (Single-Family Substrate)'
    : safeMode === 'replay'
      ? 'Replay Mode — Unverified Offline Run'
      : safeMode === 'degraded'
        ? 'Degraded Prose Mode — Adversarial Verification Did Not Run'
        : 'Unverified — Quorum or Judge Gate Not Met';

  const postureCss = verified && crossModel
    ? 'pill-tier-grounded'
    : verified
      ? 'pill-tier-promising'
      : 'pill-tier-speculative';

  const qualificationReasons = [];
  if (honestyStamp) {
    qualificationReasons.push(`Honesty Stamp: ${honestyStamp}`);
  }
  if (!crossModel) {
    qualificationReasons.push(
      'Cross-family independence was not established on this run (cross_model=false). Treat single-family conclusions conservatively.'
    );
  }
  if (degradedQuorum) {
    qualificationReasons.push(
      'Independent-origin quorum was degraded (fewer non-drafter families answered than required for full verification).'
    );
  }

  const roundHistory = Array.isArray(deliv?.round_history) ? deliv.round_history : [];
  const judgeVerdict = deliv?.judge_verdict ?? null;
  const convergenceProof = deliv?.convergence_proof ?? src.convergence ?? null;
  const calibration = deliv?.calibration ?? null;
  const synthesizerBrief = deliv?.synthesizer_brief ?? null;

  return {
    title,
    question,
    date,
    taste,
    mode: safeMode,
    verified,
    crossModel,
    degradedQuorum,
    honestyStamp,
    postureLabel,
    postureCss,
    qualificationNeeded: !verified || !crossModel || Boolean(honestyStamp),
    qualificationReasons,
    bottomLine,
    takeaways,
    establishedWork,
    newOrOpen,
    nextDecision,
    activeFindings,
    comparisons: rawComparisons,
    contestedItems,
    methodology,
    roundHistory,
    judgeVerdict,
    convergenceProof,
    calibration,
    synthesizerBrief,
    footnotes,
    knowledgeMapHref: isNonEmptyString(meta.knowledgeMapHref) ? meta.knowledgeMapHref.trim() : null,
    reportBackHref: isNonEmptyString(meta.reportBackHref) ? meta.reportBackHref.trim() : null,
  };
}

/** Build deterministic Poincaré Knowledge & Evidence Map over the research model `m`. */
export function buildResearchKnowledgeMap(m) {
  const TAU = 1.25;
  const ALPHA = 0.54;
  const SCALE = 3.05;

  const rawNodes = [
    {
      key: 'origin',
      parentKey: null,
      fn: null,
      ring: 'Center (Core Answer)',
      color: '#1B365D',
      importance: 1.0,
      refuted: false,
      label: truncateWords(m.bottomLine || m.question, 58),
      posture: m.postureLabel,
      body: m.bottomLine,
      extra: `Research Question: ${m.question}`,
    },
  ];

  // Group active findings by area (up to 4 clean area sectors) + Contested/Refuted sector
  const areaMap = new Map();
  for (const f of m.activeFindings) {
    const key = f.area || 'Core Findings';
    if (!areaMap.has(key)) areaMap.set(key, []);
    areaMap.get(key).push(f);
  }

  const palette = ['#047857', '#1D4ED8', '#6D28D9', '#B45309'];
  const sectors = [];
  let cIdx = 0;
  for (const [areaName, items] of areaMap.entries()) {
    const color = palette[cIdx % palette.length];
    cIdx++;
    sectors.push({
      key: `sec-area-${cIdx}`,
      label: truncateWords(areaName, 34),
      color,
      importance: 0.92,
      items: items.map((f) => ({
        fn: f.fn,
        label: truncateWords(f.headline, 54),
        importance: rungImportance(f.rung),
        posture: f.rungLabel,
        color: f.rung === 'OBSERVED' ? '#059669' : f.rung === 'CORROBORATED' ? '#2563EB' : '#D97706',
        refuted: false,
        body: f.summary + (f.details ? `\n\n${f.details}` : ''),
        extra: [
          f.sources.length ? `Sources: ${f.sources.join('; ')}` : '',
          f.falsifier ? `Decisive Check / Falsifier: ${f.falsifier}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      })),
    });
  }

  // If run had only governance/round metadata and zero explicit finding cards, add Verification Trail nodes so the map is still informative
  if (sectors.length === 0) {
    const metaItems = [
      {
        fn: null,
        label: `Verification Posture: ${m.postureLabel}`,
        importance: m.verified ? 0.92 : 0.72,
        posture: `mode=${m.mode}`,
        color: m.verified ? '#059669' : '#D97706',
        refuted: false,
        body: m.bottomLine,
        extra: m.qualificationReasons.join('\n'),
      },
    ];
    if (m.convergenceProof) {
      metaItems.push({
        fn: null,
        label: `Convergence: ${m.convergenceProof.converged ? 'Converged' : 'Open'} (${m.convergenceProof.rounds ?? 0} round(s))`,
        importance: 0.84,
        posture: m.convergenceProof.mode ? `mode=${m.convergenceProof.mode}` : 'Tracker',
        color: '#2563EB',
        refuted: false,
        body: `Counted rounds: ${m.convergenceProof.countedRounds ?? 0}, dryStreak: ${m.convergenceProof.dryStreak ?? 0}.`,
        extra: '',
      });
    }
    sectors.push({
      key: 'sec-verification',
      label: 'Verification & Scope',
      color: '#1D4ED8',
      importance: 0.88,
      items: metaItems,
    });
  }

  if (m.contestedItems.length > 0) {
    sectors.push({
      key: 'sec-contested',
      label: 'Contested & Refuted',
      color: '#991B1B',
      importance: 0.50,
      items: m.contestedItems.map((c) => ({
        fn: c.fn,
        label: truncateWords(c.headline, 52),
        importance: 0.30,
        posture: c.statusLabel,
        color: '#DC2626',
        refuted: true,
        body: c.reason,
        extra: '',
      })),
    });
  }

  const activeSectors = sectors.filter((s) => s.items.length > 0);
  const totalWeight = activeSectors.reduce((acc, s) => acc + s.items.length + 0.5, 0) || 1;
  let curAngle = -Math.PI / 2;

  for (const sec of activeSectors) {
    const w = sec.items.length + 0.5;
    const span = (2 * Math.PI * w) / totalWeight;
    const secTheta = curAngle + 0.5 * span;
    const secRTree = TAU * 0.72;
    const secREff = Math.max(0.28, secRTree * (1 - ALPHA * sec.importance * sec.importance));
    rawNodes.push({
      key: sec.key,
      parentKey: 'origin',
      fn: null,
      ring: 'Topic Cluster',
      color: sec.color,
      importance: sec.importance,
      refuted: false,
      rEff: secREff,
      theta: secTheta,
      label: sec.label,
      posture: `${sec.items.length} Claim${sec.items.length === 1 ? '' : 's'}`,
      body: `Cluster: ${sec.label}`,
      extra: '',
    });

    sec.items.forEach((it, idx) => {
      const itemTheta = curAngle + ((idx + 0.5) * span) / Math.max(1, sec.items.length);
      const rTree = secRTree + TAU;
      const rEff = it.refuted
        ? 3.8
        : Math.max(0.42, rTree * (1 - ALPHA * it.importance * it.importance));
      const ring = it.refuted
        ? 'Outer Rim (Refuted)'
        : rEff < 1.22
          ? 'Inner Ring (Verified)'
          : 'Middle Ring (Working / Open)';
      rawNodes.push({
        key: `${sec.key}-${idx + 1}`,
        parentKey: sec.key,
        fn: it.fn,
        ring,
        color: it.color,
        importance: it.importance,
        refuted: it.refuted,
        rEff,
        theta: itemTheta,
        label: it.label,
        posture: it.posture,
        body: it.body,
        extra: it.extra,
      });
    });

    curAngle += span;
  }

  rawNodes[0].rEff = 0;
  rawNodes[0].theta = 0;

  for (const nd of rawNodes) {
    const rho = Math.min(0.94, Math.tanh(nd.rEff / SCALE));
    nd.zx = rho * Math.cos(nd.theta);
    nd.zy = rho * Math.sin(nd.theta);
  }

  return { nodes: rawNodes, activeSectors };
}

function mobiusTranslateDisk(zx, zy, fx, fy) {
  const nr = zx - fx;
  const ni = zy - fy;
  const dr = 1 - (fx * zx + fy * zy);
  const di = -(fx * zy - fy * zx);
  const den = dr * dr + di * di;
  if (den < 1e-12) return [0, 0];
  let ox = (nr * dr + ni * di) / den;
  let oy = (ni * dr - nr * di) / den;
  const mag = Math.hypot(ox, oy);
  if (mag > 0.955) {
    ox *= 0.955 / mag;
    oy *= 0.955 / mag;
  }
  return [ox, oy];
}

function poincareGeodesicSvgD(x1, y1, x2, y2) {
  const cross = x1 * y2 - y1 * x2;
  const seg = Math.hypot(x2 - x1, y2 - y1);
  if (Math.abs(cross) < 1e-3 || seg < 0.03) {
    return `M ${x1.toFixed(4)} ${y1.toFixed(4)} L ${x2.toFixed(4)} ${y2.toFixed(4)}`;
  }
  const r1sq = 0.5 * (x1 * x1 + y1 * y1 + 1);
  const r2sq = 0.5 * (x2 * x2 + y2 * y2 + 1);
  const cx = (r1sq * y2 - r2sq * y1) / cross;
  const cy = (x1 * r2sq - x2 * r1sq) / cross;
  const R = Math.sqrt(Math.max(0.0001, cx * cx + cy * cy - 1));
  if (!Number.isFinite(R) || R > 25) {
    return `M ${x1.toFixed(4)} ${y1.toFixed(4)} L ${x2.toFixed(4)} ${y2.toFixed(4)}`;
  }
  const sweep = cross > 0 ? 0 : 1;
  return `M ${x1.toFixed(4)} ${y1.toFixed(4)} A ${R.toFixed(4)} ${R.toFixed(4)} 0 0 ${sweep} ${x2.toFixed(4)} ${y2.toFixed(4)}`;
}

function renderPoincareSvgLayer(nodes, focusNode) {
  const [fx, fy] = focusNode ? [focusNode.zx, focusNode.zy] : [0, 0];
  const coords = {};
  for (const nd of nodes) {
    coords[nd.key] = mobiusTranslateDisk(nd.zx, nd.zy, fx, fy);
  }
  const svg = [
    '<svg class="rpm-disk-svg" viewBox="-1.08 -1.08 2.16 2.16" role="img" aria-label="researchPrime Knowledge and Evidence Map">',
    '  <circle cx="0" cy="0" r="1.0" fill="#0B1324" stroke="#334155" stroke-width="0.012"/>',
    '  <circle cx="0" cy="0" r="0.38" fill="none" stroke="#1E3A8A" stroke-width="0.005" stroke-dasharray="0.016,0.016"/>',
    '  <circle cx="0" cy="0" r="0.72" fill="none" stroke="#1E3A8A" stroke-width="0.005" stroke-dasharray="0.016,0.016"/>',
    '  <circle cx="0" cy="0" r="0.90" fill="none" stroke="#7F1D1D" stroke-width="0.005" stroke-dasharray="0.02,0.02"/>',
  ];

  for (const nd of nodes) {
    if (!nd.parentKey || !coords[nd.parentKey] || !coords[nd.key]) continue;
    const [x1, y1] = coords[nd.parentKey];
    const [x2, y2] = coords[nd.key];
    const stroke = nd.refuted ? 'rgba(248,113,113,0.36)' : 'rgba(125,211,252,0.44)';
    svg.push(`  <path d="${poincareGeodesicSvgD(x1, y1, x2, y2)}" fill="none" stroke="${stroke}" stroke-width="0.006"/>`);
  }

  const ordered = nodes.slice().sort((a, b) => Math.hypot(...coords[b.key]) - Math.hypot(...coords[a.key]));
  for (const nd of ordered) {
    const [x, y] = coords[nd.key];
    const r2 = Math.min(0.95, x * x + y * y);
    const rad = Math.max(0.018, (nd.key === 'origin' ? 0.062 : nd.fn ? 0.044 : 0.048) * Math.pow(1 - r2, 0.48));
    const isFocus = focusNode && nd.key === focusNode.key;
    const ring = isFocus
      ? `<circle cx="${x.toFixed(4)}" cy="${y.toFixed(4)}" r="${(rad + 0.022).toFixed(4)}" fill="none" stroke="#FDE68A" stroke-width="0.008"/>`
      : '';
    const badgeTxt = nd.fn ? `[${nd.fn}]` : nd.key === 'origin' ? '★' : '●';
    const shortTxt = nd.key !== 'origin' && !nd.fn && Math.sqrt(r2) < 0.72 ? escapeHtml(nd.label) : '';
    const lblY = y < 0 ? (y - rad - 0.022) : (y + rad + 0.042);
    const inner =
      `${ring}` +
      `<circle cx="${x.toFixed(4)}" cy="${y.toFixed(4)}" r="${rad.toFixed(4)}" fill="${nd.color}" stroke="#F8FAFC" stroke-width="0.005">` +
      `<title>${escapeHtml(nd.label)} — ${escapeHtml(nd.posture)}</title></circle>` +
      `<text x="${x.toFixed(4)}" y="${(y + 0.013).toFixed(4)}" text-anchor="middle" fill="#FFFFFF" font-size="0.036" font-weight="700">${escapeHtml(badgeTxt)}</text>` +
      (shortTxt
        ? `<text x="${x.toFixed(4)}" y="${lblY.toFixed(4)}" text-anchor="middle" fill="#E2E8F0" stroke="#0B1324" stroke-width="0.012" paint-order="stroke" font-size="0.033" font-weight="600">${shortTxt}</text>`
        : '');
    svg.push(nd.fn ? `  <a href="#finding-${nd.fn}">${inner}</a>` : `  <g>${inner}</g>`);
  }
  svg.push('</svg>');
  return svg.join('\n');
}

export function renderResearchMarkdown(rawInput, meta = {}) {
  const m = buildResearchReportModel(rawInput, meta);
  const lines = [];

  lines.push(`# ${escapeMdInline(m.title)}`);
  const metaLine = [`**Verification Posture:** ${escapeMdInline(m.postureLabel)}`];
  if (m.date) metaLine.push(`**Date:** ${escapeMdInline(m.date)}`);
  lines.push(metaLine.join(' · '));
  lines.push('');

  if (m.qualificationNeeded) {
    lines.push('> **Scope & Verification Qualification**');
    for (const r of m.qualificationReasons) {
      lines.push(`> - ${escapeMdInline(r)}`);
    }
    lines.push('');
  }

  // 1. Short Executive Summary
  lines.push('## Executive Summary');
  lines.push('');
  if (m.taste) {
    lines.push('### Sharpened Research Brief & Scope');
    lines.push('');
    if (m.taste.sharpQuestion) {
      lines.push(`- **Sharpened Question:** ${escapeMdInline(m.taste.sharpQuestion)}`);
    }
    if (m.taste.implicitConstraints) {
      lines.push(`- **Boundary Conditions & Evidence Constraints:** ${escapeMdInline(m.taste.implicitConstraints)}`);
    }
    if (m.taste.orangesScope) {
      lines.push(`- **Downstream Scope (Oranges Lens):** ${escapeMdInline(m.taste.orangesScope)}`);
    }
    lines.push('');
  }
  lines.push(`**Research Question:** ${escapeMdInline(m.question)}`);
  lines.push('');
  lines.push(`> **Bottom-Line Answer:** ${escapeMdInline(m.bottomLine)}`);
  lines.push('');
  if (m.takeaways.length > 0) {
    lines.push('### Key Findings at a Glance');
    lines.push('');
    for (const t of m.takeaways) {
      const ref = t.fn ? ` [${t.fn}]` : '';
      lines.push(`- **${escapeMdInline(t.text)}** *(${escapeMdInline(t.badgeFull || t.badge)})*${ref}`);
    }
    lines.push('');
  }
  if (m.establishedWork || m.newOrOpen || m.nextDecision) {
    if (m.establishedWork) lines.push(`- **Established Baseline:** ${escapeMdInline(m.establishedWork)}`);
    if (m.newOrOpen) lines.push(`- **Open / Novel Contribution:** ${escapeMdInline(m.newOrOpen)}`);
    if (m.nextDecision) lines.push(`- **Recommended Next Step:** ${escapeMdInline(m.nextDecision)}`);
    lines.push('');
  }

  // 2. Default Knowledge & Evidence Map
  const kmap = buildResearchKnowledgeMap(m);
  lines.push('## Interactive Knowledge & Evidence Map');
  lines.push('');
  if (m.knowledgeMapHref) {
    lines.push(
      `> **Interactive Knowledge Map:** [Open Full-Screen Interactive Knowledge & Evidence Map →](${m.knowledgeMapHref}) — click any claim or topic cluster to bring it to center focus and inspect its sources and falsifiers.`
    );
    lines.push('');
  }
  lines.push(
    'Verified empirical and corroborated findings sit in the inner ring near the core answer, working or unverified claims sit in the middle ring, and falsified claims move to the outer rim:'
  );
  lines.push('');
  lines.push('| Map Ring | Claim / Cluster | Ref | Evidence Status |');
  lines.push('| :--- | :--- | :--- | :--- |');
  for (const nd of kmap.nodes) {
    if (nd.ring === 'Topic Cluster') continue;
    const ref = nd.fn ? `[${nd.fn}]` : 'Center';
    lines.push(
      `| ${escapeMdInline(nd.ring)} | ${escapeMdInline(nd.label).replace(/\|/g, '\\|')} | ${ref} | ${escapeMdInline(nd.posture).replace(/\|/g, '\\|')} |`
    );
  }
  lines.push('');

  // 3. Detailed Research Findings by Area
  lines.push('## Detailed Findings & Evidence');
  lines.push('');
  if (m.activeFindings.length === 0) {
    lines.push('No separate itemized findings were attached beyond the executive synthesis and round verification trail.');
    lines.push('');
  } else {
    const byArea = new Map();
    for (const f of m.activeFindings) {
      if (!byArea.has(f.area)) byArea.set(f.area, []);
      byArea.get(f.area).push(f);
    }
    for (const [area, items] of byArea.entries()) {
      if (byArea.size > 1) {
        lines.push(`### Area: ${escapeMdInline(area)}`);
        lines.push('');
      }
      items.forEach((f, idx) => {
        lines.push(`#### ${idx + 1}. ${escapeMdInline(f.headline)} [${f.fn}]`);
        lines.push(`*${escapeMdInline(f.rungLabel)}*`);
        lines.push('');
        if (f.summary && f.summary !== f.headline) {
          lines.push(escapeMdInline(f.summary));
          lines.push('');
        }
        if (f.details) {
          lines.push(escapeMdInline(f.details));
          lines.push('');
        }
        if (f.sources.length > 0) {
          lines.push(`- **Supporting Sources:** ${f.sources.map(escapeMdInline).join('; ')}`);
        }
        if (f.falsifier) {
          lines.push(`- **Decisive Falsifier / Check:** ${escapeMdInline(f.falsifier)}`);
        }
        if (f.sources.length > 0 || f.falsifier) lines.push('');
      });
    }
  }

  // Optional Comparison Matrices
  for (const comp of m.comparisons) {
    const cols = Array.isArray(comp.columns) ? comp.columns.map(String) : [];
    const rows = Array.isArray(comp.rows) ? comp.rows : [];
    if (cols.length > 0 && rows.length > 0) {
      lines.push(`### ${escapeMdInline(comp.title || 'Comparison Matrix')}`);
      lines.push('');
      lines.push('| ' + cols.map((c) => escapeMdInline(c).replace(/\|/g, '\\|')).join(' | ') + ' |');
      lines.push('| ' + cols.map(() => ':---').join(' | ') + ' |');
      for (const r of rows) {
        if (!Array.isArray(r)) continue;
        lines.push('| ' + cols.map((_, i) => escapeMdInline(String(r[i] ?? '')).replace(/\|/g, '\\|')).join(' | ') + ' |');
      }
      lines.push('');
    }
  }

  // 4. Contested Claims & Refuted Hypotheses
  if (m.contestedItems.length > 0) {
    lines.push('## Contested Claims & Falsified Hypotheses');
    lines.push('');
    for (const c of m.contestedItems) {
      lines.push(`### ${escapeMdInline(c.headline)} [${c.fn}]`);
      lines.push(`*${escapeMdInline(c.statusLabel)}*`);
      lines.push('');
      if (c.reason) {
        lines.push(escapeMdInline(c.reason));
        lines.push('');
      }
    }
  }

  // 5. Collapsed Methodology, Adversarial Verification & Machine Provenance Appendix (Findings Before Process!)
  lines.push('<details>');
  lines.push('<summary>Methodology, Adversarial Round History &amp; Machine Provenance Appendix</summary>');
  lines.push('');
  lines.push(`- **Execution Mode:** \`${m.mode}\` · \`verified=${m.verified}\` · \`cross_model=${m.crossModel}\` · \`degraded_quorum=${m.degradedQuorum}\``);
  if (m.honestyStamp) {
    lines.push(`- **Honesty Stamp:** \`${escapeMdInline(m.honestyStamp)}\``);
  }
  if (m.methodology) {
    lines.push(`- **Search & Snowballing Methodology:** ${escapeMdInline(m.methodology)}`);
  }
  if (m.judgeVerdict) {
    lines.push(`- **Judge Verdict (G4 — Decides):** \`${escapeMdInline(JSON.stringify(m.judgeVerdict))}\``);
  }
  if (m.synthesizerBrief) {
    lines.push(
      `- **Synthesizer Steering Brief (Strictly Separate — \`decides=${m.synthesizerBrief.decides}\`):** ${escapeMdInline(m.synthesizerBrief.note || 'Steering only.')} (${Array.isArray(m.synthesizerBrief.rounds) ? m.synthesizerBrief.rounds.length : 0} round steer(s))`
    );
  }
  if (m.convergenceProof) {
    lines.push(`- **Convergence Proof:** \`${escapeMdInline(JSON.stringify(m.convergenceProof))}\``);
  }
  if (m.calibration) {
    lines.push(`- **Correlation & Quorum Calibration (ρ̂):** \`${escapeMdInline(JSON.stringify(m.calibration))}\``);
  }
  if (m.roundHistory.length > 0) {
    lines.push('');
    lines.push('| Round | Dry | Empty | Findings | Quorum Met | Debate Fired |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const rh of m.roundHistory) {
      lines.push(
        `| ${rh.round} | ${rh.dry} | ${rh.empty} | ${rh.findings} | ${rh.quorum ? `${rh.quorum.met} (${rh.quorum.origins}/${rh.quorum.required})` : 'n/a'} | ${rh.debate_fired} |`
      );
    }
  }
  if (m.footnotes.length > 0) {
    lines.push('');
    for (const fn of m.footnotes) {
      lines.push(`- **[${fn.num}] → \`${escapeMdInline(fn.rawId)}\`** (${escapeMdInline(fn.category)}, rung=\`${fn.rung}\`)`);
      if (fn.origins?.length) lines.push(`  - Independent Origins: \`${escapeMdInline(fn.origins.join(', '))}\``);
    }
  }
  lines.push('');
  lines.push('</details>');
  lines.push('');

  return guardNonEngineProse(lines.join('\n'), m.mode);
}

const REPORT_CSS = `
  :root {
    --bg-canvas: #FAF8F4; --bg-surface: #FFFFFF; --bg-warm-well: #F4F1EA; --bg-subtle: #F8F6F1;
    --ink-primary: #1C232B; --ink-secondary: #434E5B; --accent-navy: #1B365D;
    --border-warm: #E3DED3; --border-strong: #C9C1B2;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 40px 24px 64px; background: var(--bg-canvas); color: var(--ink-primary);
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
    font-size: 15.5px; line-height: 1.65; -webkit-font-smoothing: antialiased;
  }
  .report-shell { max-width: 940px; margin: 0 auto; }
  .masthead { border-bottom: 2px solid var(--ink-primary); padding-bottom: 22px; margin-bottom: 28px; }
  .eyebrow { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent-navy); margin: 0 0 8px; }
  .masthead h1 { font-family: 'Georgia', 'Iowan Old Style', serif; font-size: 30px; line-height: 1.25; margin: 0 0 10px; }
  .masthead-sub { font-size: 15px; color: var(--ink-secondary); margin: 0 0 14px; }
  .posture-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .pill { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px; font-size: 13px; font-weight: 600; border: 1px solid transparent; }
  .pill-tier-grounded { background: #ECFDF3; color: #14532D; border-color: #A7F3D0; }
  .pill-tier-promising { background: #EFF6FF; color: #1E3A8A; border-color: #BFDBFE; }
  .pill-tier-speculative { background: #FFFBEB; color: #78350F; border-color: #FDE68A; }
  .pill-rung-observed { background: #F0FDF4; color: #166534; border-color: #BBF7D0; }
  .pill-rung-corroborated { background: #EFF6FF; color: #1D4ED8; border-color: #BFDBFE; }
  .pill-rung-claimed { background: #FFFBEB; color: #92400E; border-color: #FDE68A; }
  .pill-rung-unverified { background: #F5F3FF; color: #5B21B6; border-color: #DDD6FE; }
  .pill-rung-refuted { background: #FEF2F2; color: #7F1D1D; border-color: #FECACA; }
  .pill-neutral { background: var(--bg-warm-well); color: var(--ink-secondary); border-color: var(--border-warm); }
  .qualification-callout { background: #FFFBEB; border: 1px solid #F59E0B; border-left: 5px solid #B45309; border-radius: 8px; padding: 18px 20px; margin-bottom: 28px; }
  .qualification-callout h2 { font-family: 'Georgia', serif; font-size: 18px; color: #78350F; margin: 0 0 8px; }
  .qualification-callout ul { margin: 0; padding-left: 20px; color: #78350F; font-size: 14.5px; }
  .section-block { margin-bottom: 36px; }
  .section-heading { font-family: 'Georgia', serif; font-size: 22px; border-bottom: 1px solid var(--border-strong); padding-bottom: 8px; margin: 0 0 16px; }
  .verdict-card { background: var(--bg-surface); border: 1px solid var(--border-warm); border-top: 4px solid var(--accent-navy); border-radius: 8px; padding: 24px 26px; box-shadow: 0 1px 3px rgba(28,35,43,0.05); }
  .verdict-label { font-size: 12.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent-navy); margin: 0 0 8px; }
  .verdict-statement { font-family: 'Georgia', serif; font-size: 19px; line-height: 1.48; margin: 0 0 18px; }
  .takeaways-box { margin: 0 0 16px; padding: 15px 18px; background: var(--bg-subtle); border: 1px solid var(--border-warm); border-radius: 7px; }
  .takeaways-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
  .takeaways-list li { display: grid; grid-template-columns: auto 1fr auto; align-items: baseline; gap: 10px; font-size: 14.5px; }
  .takeaways-list li .pill { white-space: nowrap; }
  .exec-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-top: 14px; }
  .card { background: var(--bg-surface); border: 1px solid var(--border-warm); border-radius: 8px; padding: 20px 22px; margin-bottom: 16px; box-shadow: 0 1px 2px rgba(28,35,43,0.04); }
  .card-rejected { background: #FCFBFB; border-color: #E7D5D5; border-left: 4px solid #991B1B; }
  .card-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .card-title { font-family: 'Georgia', serif; font-size: 17.5px; margin: 0 0 10px; }
  .card-body { font-size: 15px; color: var(--ink-secondary); margin: 0 0 8px; }
  .sub-panel { margin-top: 12px; padding: 11px 14px; background: var(--bg-subtle); border: 1px solid var(--border-warm); border-radius: 6px; font-size: 14px; }
  .fn-badge { display: inline-block; margin-left: 4px; padding: 1px 6px; font-size: 12.5px; font-weight: 600; color: var(--accent-navy); background: var(--bg-warm-well); border: 1px solid var(--border-warm); border-radius: 4px; text-decoration: none; }
  .rpm-card { background: var(--bg-surface); border: 1px solid var(--border-warm); border-radius: 10px; padding: 18px 20px; }
  .rpm-radio { position: absolute; opacity: 0; pointer-events: none; }
  .rpm-lens-bar { display: flex; flex-wrap: wrap; gap: 7px; margin: 10px 0 14px; }
  .rpm-lens-pill { padding: 5px 11px; border-radius: 999px; font-size: 12.5px; font-weight: 600; background: var(--bg-warm-well); color: var(--ink-secondary); border: 1px solid var(--border-strong); cursor: pointer; }
  #rpm-tab-0:checked ~ .rpm-lens-bar label[for="rpm-tab-0"],
  #rpm-tab-1:checked ~ .rpm-lens-bar label[for="rpm-tab-1"],
  #rpm-tab-2:checked ~ .rpm-lens-bar label[for="rpm-tab-2"],
  #rpm-tab-3:checked ~ .rpm-lens-bar label[for="rpm-tab-3"],
  #rpm-tab-4:checked ~ .rpm-lens-bar label[for="rpm-tab-4"],
  #rpm-tab-5:checked ~ .rpm-lens-bar label[for="rpm-tab-5"] { background: var(--accent-navy); color: #FFF; border-color: var(--accent-navy); }
  .rpm-grid { display: grid; grid-template-columns: minmax(290px, 410px) 1fr; gap: 18px; align-items: start; }
  @media (max-width: 780px) { .rpm-grid { grid-template-columns: 1fr; } }
  .rpm-svg-layer { display: none; }
  #rpm-tab-0:checked ~ .rpm-grid .rpm-layer-0,
  #rpm-tab-1:checked ~ .rpm-grid .rpm-layer-1,
  #rpm-tab-2:checked ~ .rpm-grid .rpm-layer-2,
  #rpm-tab-3:checked ~ .rpm-grid .rpm-layer-3,
  #rpm-tab-4:checked ~ .rpm-grid .rpm-layer-4,
  #rpm-tab-5:checked ~ .rpm-grid .rpm-layer-5 { display: block; }
  .rpm-disk-svg { width: 100%; max-width: 400px; height: auto; display: block; margin: 0 auto; border-radius: 50%; box-shadow: 0 8px 24px rgba(15,23,42,0.18); }
  table.data-table { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-top: 10px; }
  table.data-table th, table.data-table td { padding: 8px 10px; border: 1px solid var(--border-warm); text-align: left; vertical-align: top; }
  table.data-table th { background: var(--bg-warm-well); font-weight: 600; }
  details.provenance-appendix { margin-top: 40px; background: var(--bg-warm-well); border: 1px solid var(--border-strong); border-radius: 8px; padding: 14px 20px; }
  details.provenance-appendix > summary { cursor: pointer; font-weight: 700; font-size: 14.5px; }
  @media print { body { background: #FFF; padding: 0; font-size: 13.5px; } .card, .verdict-card { break-inside: avoid; box-shadow: none; } }
`;

export function renderResearchHtml(rawInput, meta = {}) {
  const m = buildResearchReportModel(rawInput, meta);
  const kmap = buildResearchKnowledgeMap(m);
  const out = [];

  out.push('<!DOCTYPE html>');
  out.push('<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
  out.push(`  <title>${escapeHtml(m.title)}</title>`);
  out.push(`  <style>${REPORT_CSS}</style>`);
  out.push('</head><body><main class="report-shell">');

  out.push('  <header class="masthead">');
  out.push('    <p class="eyebrow">researchPrime Evidence-Graded Research Report</p>');
  out.push(`    <h1>${escapeHtml(m.title)}</h1>`);
  out.push(`    <p class="masthead-sub"><strong>Question:</strong> ${escapeHtml(m.question)}${m.date ? ` &middot; ${escapeHtml(m.date)}` : ''}</p>`);
  out.push('    <div class="posture-row">');
  out.push(`      <span class="pill ${m.postureCss}">${escapeHtml(m.postureLabel)}</span>`);
  out.push(`      <span class="pill pill-neutral">${m.activeFindings.length} Finding${m.activeFindings.length === 1 ? '' : 's'} &middot; ${m.contestedItems.length} Contested/Refuted</span>`);
  if (m.knowledgeMapHref) {
    out.push(`      <a class="pill pill-tier-promising" href="${escapeHtml(m.knowledgeMapHref)}" style="text-decoration:none">&#129517; Open Interactive Knowledge Map &rarr;</a>`);
  }
  out.push('    </div>');
  out.push('  </header>');

  if (m.qualificationNeeded) {
    out.push('  <section class="qualification-callout" role="note">');
    out.push('    <h2>Scope &amp; Verification Qualification</h2><ul>');
    for (const r of m.qualificationReasons) {
      out.push(`      <li>${escapeHtml(r)}</li>`);
    }
    out.push('    </ul></section>');
  }

  // 1. Short Executive Summary
  out.push('  <section class="section-block" id="executive-summary">');
  out.push('    <h2 class="section-heading">Executive Summary</h2>');
  out.push('    <div class="verdict-card">');
  if (m.taste) {
    out.push('      <div class="sub-panel" style="margin-top:0;margin-bottom:16px;border-left:4px solid var(--accent-navy)">');
    out.push('        <p class="verdict-label" style="margin-bottom:8px">Sharpened Research Brief &amp; Scope</p>');
    if (m.taste.sharpQuestion) {
      out.push(`        <div style="margin-bottom:6px"><strong>Sharpened Question:</strong> ${escapeHtml(m.taste.sharpQuestion)}</div>`);
    }
    if (m.taste.implicitConstraints) {
      out.push(`        <div style="margin-bottom:6px"><strong>Boundary Conditions &amp; Evidence Constraints:</strong> ${escapeHtml(m.taste.implicitConstraints)}</div>`);
    }
    if (m.taste.orangesScope) {
      out.push(`        <div><strong>Downstream Scope (Oranges Lens):</strong> ${escapeHtml(m.taste.orangesScope)}</div>`);
    }
    out.push('      </div>');
  }
  out.push('      <p class="verdict-label">Bottom-Line Answer</p>');
  out.push(`      <p class="verdict-statement">${escapeHtml(m.bottomLine)}</p>`);
  if (m.takeaways.length > 0) {
    out.push('      <div class="takeaways-box">');
    out.push('        <p class="verdict-label" style="margin-bottom:10px">Key Findings at a Glance</p>');
    out.push('        <ul class="takeaways-list">');
    for (const t of m.takeaways) {
      out.push('          <li>');
      out.push(`            <span class="pill ${t.badgeCss}">${escapeHtml(t.badge)}</span>`);
      out.push(`            <span>${escapeHtml(t.text)}</span>`);
      if (t.fn) out.push(`            <a class="fn-badge" href="#finding-${t.fn}">[${t.fn}]</a>`);
      out.push('          </li>');
    }
    out.push('        </ul>');
    out.push('      </div>');
  }
  if (m.establishedWork || m.newOrOpen || m.nextDecision) {
    out.push('      <div class="exec-grid">');
    if (m.establishedWork) out.push(`        <div class="sub-panel"><strong>Established Baseline:</strong> ${escapeHtml(m.establishedWork)}</div>`);
    if (m.newOrOpen) out.push(`        <div class="sub-panel"><strong>Open / Novel Contribution:</strong> ${escapeHtml(m.newOrOpen)}</div>`);
    if (m.nextDecision) out.push(`        <div class="sub-panel"><strong>Recommended Next Step:</strong> ${escapeHtml(m.nextDecision)}</div>`);
    out.push('      </div>');
  }
  out.push('    </div>');
  out.push('  </section>');

  // 2. Default Interactive Knowledge & Evidence Map
  const lensTargets = [
    { id: 0, title: 'Center: Core Answer', node: kmap.nodes[0] },
    ...kmap.activeSectors.slice(0, 5).map((sec, idx) => ({
      id: idx + 1,
      title: `Focus: ${sec.label}`,
      node: kmap.nodes.find((nd) => nd.key === sec.key) || kmap.nodes[0],
    })),
  ];
  out.push('  <section class="section-block" id="knowledge-map">');
  out.push('    <h2 class="section-heading">Interactive Knowledge &amp; Evidence Map</h2>');
  out.push('    <div class="rpm-card">');
  if (m.knowledgeMapHref) {
    out.push(
      `      <div style="margin-bottom:10px"><a class="pill pill-tier-promising" href="${escapeHtml(m.knowledgeMapHref)}" style="text-decoration:none">&#129517; Open Full-Screen Interactive Knowledge Map (Click-to-Zoom) &rarr;</a></div>`
    );
  }
  out.push(
    '      <p class="card-body">Empirical and corroborated findings sit closest to the center, single-source or open claims sit in the middle ring, and falsified claims move to the outer rim. Select any focus tab to re-center the map, or click a numbered node <code>[n]</code> to jump to its evidence card.</p>'
  );
  for (const lt of lensTargets) {
    out.push(`      <input class="rpm-radio" type="radio" name="rpm-tab" id="rpm-tab-${lt.id}"${lt.id === 0 ? ' checked' : ''}>`);
  }
  out.push('      <div class="rpm-lens-bar">');
  for (const lt of lensTargets) {
    out.push(`        <label class="rpm-lens-pill" for="rpm-tab-${lt.id}">${escapeHtml(lt.title)}</label>`);
  }
  out.push('      </div>');
  out.push('      <div class="rpm-grid"><div>');
  for (const lt of lensTargets) {
    out.push(`        <div class="rpm-svg-layer rpm-layer-${lt.id}">${renderPoincareSvgLayer(kmap.nodes, lt.node)}</div>`);
  }
  out.push('      </div><div>');
  out.push('        <table class="data-table"><thead><tr><th>Map Ring</th><th>Claim / Cluster</th><th>Evidence Status</th></tr></thead><tbody>');
  for (const nd of kmap.nodes) {
    if (nd.ring === 'Topic Cluster') continue;
    const fnLink = nd.fn ? ` <a class="fn-badge" href="#finding-${nd.fn}">[${nd.fn}]</a>` : '';
    out.push(`          <tr><td>${escapeHtml(nd.ring)}</td><td>${escapeHtml(nd.label)}${fnLink}</td><td>${escapeHtml(nd.posture)}</td></tr>`);
  }
  out.push('        </tbody></table></div></div></div></section>');

  // 3. Detailed Findings
  out.push('  <section class="section-block" id="detailed-findings">');
  out.push('    <h2 class="section-heading">Detailed Findings &amp; Evidence</h2>');
  if (m.activeFindings.length === 0) {
    out.push('    <div class="card"><p class="card-body">No separate itemized findings were attached beyond the executive synthesis and round verification trail.</p></div>');
  } else {
    m.activeFindings.forEach((f, idx) => {
      out.push(`    <article class="card" id="finding-${f.fn}">`);
      out.push('      <div class="card-meta">');
      out.push(`        <span class="pill ${f.rungCss}">${escapeHtml(f.rungLabel)}</span>`);
      if (f.area) out.push(`        <span class="pill pill-neutral">${escapeHtml(f.area)}</span>`);
      out.push('      </div>');
      out.push(`      <h3 class="card-title">${idx + 1}. ${escapeHtml(f.headline)} <span class="fn-badge">[${f.fn}]</span></h3>`);
      if (f.summary && f.summary !== f.headline) out.push(`      <p class="card-body" style="color:var(--ink-primary)">${escapeHtml(f.summary)}</p>`);
      if (f.details) out.push(`      <p class="card-body">${escapeHtml(f.details)}</p>`);
      if (f.sources.length > 0) out.push(`      <div class="sub-panel"><strong>Supporting Sources:</strong> ${escapeHtml(f.sources.join('; '))}</div>`);
      if (f.falsifier) out.push(`      <div class="sub-panel"><strong>Decisive Falsifier / Check:</strong> ${escapeHtml(f.falsifier)}</div>`);
      out.push('    </article>');
    });
  }

  for (const comp of m.comparisons) {
    const cols = Array.isArray(comp.columns) ? comp.columns.map(String) : [];
    const rows = Array.isArray(comp.rows) ? comp.rows : [];
    if (cols.length > 0 && rows.length > 0) {
      out.push('    <div class="card">');
      out.push(`      <h3 class="card-title">${escapeHtml(comp.title || 'Comparison Matrix')}</h3>`);
      out.push('      <table class="data-table"><thead><tr>' + cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('') + '</tr></thead><tbody>');
      for (const r of rows) {
        if (!Array.isArray(r)) continue;
        out.push('        <tr>' + cols.map((_, i) => `<td>${escapeHtml(String(r[i] ?? ''))}</td>`).join('') + '</tr>');
      }
      out.push('      </tbody></table></div>');
    }
  }
  out.push('  </section>');

  // 4. Contested & Refuted
  if (m.contestedItems.length > 0) {
    out.push('  <section class="section-block" id="contested-claims">');
    out.push('    <h2 class="section-heading">Contested Claims &amp; Falsified Hypotheses</h2>');
    for (const c of m.contestedItems) {
      out.push(`    <article class="card card-rejected" id="finding-${c.fn}">`);
      out.push(`      <div class="card-meta"><span class="pill pill-rung-refuted">${escapeHtml(c.statusLabel)}</span></div>`);
      out.push(`      <h3 class="card-title">${escapeHtml(c.headline)} <span class="fn-badge">[${c.fn}]</span></h3>`);
      if (c.reason) out.push(`      <div class="sub-panel">${escapeHtml(c.reason)}</div>`);
      out.push('    </article>');
    }
    out.push('  </section>');
  }

  // 5. Collapsed Methodology & Machine Provenance Appendix
  out.push('  <details class="provenance-appendix" id="provenance-appendix">');
  out.push('    <summary>Methodology, Adversarial Round History &amp; Machine Provenance Appendix</summary>');
  out.push('    <div style="margin-top:14px;font-size:13.5px;color:var(--ink-secondary)">');
  out.push(`      <p><strong>Execution Envelope:</strong> <code>mode=${escapeHtml(m.mode)}</code> &middot; <code>verified=${m.verified}</code> &middot; <code>cross_model=${m.crossModel}</code> &middot; <code>degraded_quorum=${m.degradedQuorum}</code></p>`);
  if (m.honestyStamp) out.push(`      <p><strong>Honesty Stamp:</strong> <code>${escapeHtml(m.honestyStamp)}</code></p>`);
  if (m.methodology) out.push(`      <p><strong>Search &amp; Snowballing Methodology:</strong> ${escapeHtml(m.methodology)}</p>`);
  if (m.judgeVerdict) out.push(`      <p><strong>Judge Verdict (G4 &mdash; Decides):</strong> <code>${escapeHtml(JSON.stringify(m.judgeVerdict))}</code></p>`);
  if (m.synthesizerBrief) {
    out.push(
      `      <p><strong>Synthesizer Steering Brief (Strictly Separate &mdash; <code>decides=${m.synthesizerBrief.decides}</code>):</strong> ${escapeHtml(m.synthesizerBrief.note || 'Steering only.')}</p>`
    );
  }
  if (m.convergenceProof) out.push(`      <p><strong>Convergence Proof:</strong> <code>${escapeHtml(JSON.stringify(m.convergenceProof))}</code></p>`);
  if (m.calibration) out.push(`      <p><strong>Calibration (&rho;&#770;):</strong> <code>${escapeHtml(JSON.stringify(m.calibration))}</code></p>`);
  if (m.roundHistory.length > 0) {
    out.push('      <table class="data-table"><thead><tr><th>Round</th><th>Dry</th><th>Empty</th><th>Findings</th><th>Quorum Met</th><th>Debate Fired</th></tr></thead><tbody>');
    for (const rh of m.roundHistory) {
      out.push(
        `        <tr><td>${rh.round}</td><td>${rh.dry}</td><td>${rh.empty}</td><td>${rh.findings}</td><td>${rh.quorum ? `${rh.quorum.met} (${rh.quorum.origins}/${rh.quorum.required})` : 'n/a'}</td><td>${rh.debate_fired}</td></tr>`
      );
    }
    out.push('      </tbody></table>');
  }
  out.push('    </div></details>');
  out.push('</main></body></html>\n');

  return guardNonEngineProse(out.join('\n'), m.mode);
}

/** Standalone Interactive 2D Möbius-Zoomable researchPrime Knowledge & Evidence Map HTML. */
export function renderResearchKnowledgeMapHtml(rawInput, meta = {}) {
  const m = buildResearchReportModel(rawInput, meta);
  const kmap = buildResearchKnowledgeMap(m);

  const enrichedNodes = kmap.nodes.map((nd) => ({
    key: nd.key,
    parentKey: nd.parentKey,
    fn: nd.fn,
    ring: nd.ring,
    color: nd.color,
    refuted: nd.refuted,
    rEff: Number(nd.rEff.toFixed(3)),
    zx: Number(nd.zx.toFixed(6)),
    zy: Number(nd.zy.toFixed(6)),
    label: nd.label,
    posture: nd.posture,
    body: nd.body || '',
    extra: nd.extra || '',
  }));

  const payloadJson = JSON.stringify({
    title: m.title,
    nodes: enrichedNodes,
  }).replace(/<\//g, '<\\/')
   .replace(/</g, '\\u003c');

  const backBtn = m.reportBackHref
    ? `<a class="nav-btn" href="${escapeHtml(m.reportBackHref)}">&larr; Back to researchPrime Report</a>`
    : '';

  return guardNonEngineProse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(m.title)} — Interactive Knowledge &amp; Evidence Map</title>
<style>
  :root { --bg:#070b14; --panel:#0f172a; --border:#1e293b; --ink:#f1f5f9; --muted:#94a3b8; --sky:#38bdf8; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:Inter,system-ui,sans-serif; font-size:14px; line-height:1.55; }
  .top { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:14px 22px; background:#0b1120; border-bottom:1px solid var(--border); }
  .top h1 { margin:0; font-size:17px; font-weight:800; color:#f8fafc; }
  .controls { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
  button, a.nav-btn { padding:6px 12px; border-radius:7px; border:1px solid #334155; background:#0f172a; color:#f1f5f9; font-size:12.5px; font-weight:600; text-decoration:none; cursor:pointer; }
  button:hover, a.nav-btn:hover { border-color:var(--sky); color:#7dd3fc; }
  button.primary { background:rgba(16,185,129,0.16); border-color:rgba(16,185,129,0.5); color:#6ee7b7; }
  .grid { display:grid; grid-template-columns:minmax(420px,620px) 1fr; gap:18px; padding:20px 22px; max-width:1560px; margin:0 auto; align-items:start; }
  @media (max-width:1040px) { .grid { grid-template-columns:1fr; } }
  .card { background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:16px 18px; }
  svg#rpmSvg { width:100%; max-width:580px; height:auto; aspect-ratio:1/1; display:block; margin:10px auto; border-radius:50%; background:radial-gradient(circle at 50% 50%, #111c33 0%, #09101f 68%, #050811 100%); box-shadow:0 0 0 1px rgba(56,189,248,0.3), 0 18px 42px rgba(0,0,0,0.55); user-select:none; }
  .pill { display:inline-flex; padding:3px 9px; border-radius:999px; font-size:11.5px; font-weight:700; background:rgba(56,189,248,0.14); color:#7dd3fc; border:1px solid rgba(56,189,248,0.35); }
  .body-box { margin-top:12px; padding:12px 14px; border-radius:8px; background:#070c16; border:1px solid #1e293b; white-space:pre-wrap; color:#cbd5e1; font-size:13.5px; }
  .node-list { display:flex; flex-direction:column; gap:6px; max-height:360px; overflow-y:auto; margin-top:10px; }
  .node-row { padding:8px 10px; border-radius:8px; background:#080e1a; border:1px solid #1e293b; cursor:pointer; display:flex; justify-content:space-between; gap:10px; align-items:center; }
  .node-row:hover { border-color:var(--sky); }
</style>
</head>
<body>
<header class="top">
  <div>
    <div style="font-size:11px;font-weight:700;color:#7dd3fc;text-transform:uppercase;letter-spacing:.06em">researchPrime Knowledge &amp; Evidence Map</div>
    <h1>&#129517; ${escapeHtml(m.title)}</h1>
  </div>
  <div class="controls">
    <button type="button" class="primary" id="resetBtn">&#8634; Reset Center (0, 0)</button>
    ${backBtn}
  </div>
</header>
<main class="grid">
  <section class="card">
    <div style="font-size:12.5px;color:#94a3b8;text-align:center">
      <b>Click any node</b> on the Poincaré Disk (or in the list on the right) to smoothly focus that claim or evidence cluster at <code>(0, 0)</code>.
    </div>
    <svg id="rpmSvg" viewBox="-1.08 -1.08 2.16 2.16" aria-label="Interactive researchPrime Knowledge Disk"></svg>
  </section>
  <section style="display:flex;flex-direction:column;gap:14px">
    <div class="card">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <span class="pill" id="selRing">Center</span>
        <span class="pill" id="selPosture">Evidence Posture</span>
      </div>
      <h2 id="selTitle" style="margin:10px 0 4px;font-size:17px;color:#f8fafc"></h2>
      <div class="body-box" id="selBody"></div>
    </div>
    <div class="card">
      <h3 style="margin:0;font-size:14.5px;color:#f8fafc">All Knowledge &amp; Evidence Nodes (Click to Focus)</h3>
      <div class="node-list" id="nodeList"></div>
    </div>
  </section>
</main>
<script>
(function() {
  const DATA = ${payloadJson};
  const nodes = DATA.nodes || [];
  const byKey = {}, disp = {};
  nodes.forEach(n => { byKey[n.key] = n; disp[n.key] = [n.zx, n.zy]; });
  let selKey = (nodes[0] && nodes[0].key) || 'origin';
  function mobius(zx, zy, fx, fy) {
    const nr = zx - fx, ni = zy - fy, dr = 1 - (fx * zx + fy * zy), di = -(fx * zy - fy * zx);
    const den = dr * dr + di * di;
    if (den < 1e-12) return [0, 0];
    let ox = (nr * dr + ni * di) / den, oy = (ni * dr - nr * di) / den;
    const m = Math.hypot(ox, oy);
    if (m > 0.96) { ox *= 0.96 / m; oy *= 0.96 / m; }
    return [ox, oy];
  }
  function geoD(x1, y1, x2, y2) {
    const cr = x1 * y2 - y1 * x2, seg = Math.hypot(x2 - x1, y2 - y1);
    if (Math.abs(cr) < 1e-3 || seg < 0.03) return 'M ' + x1.toFixed(4) + ' ' + y1.toFixed(4) + ' L ' + x2.toFixed(4) + ' ' + y2.toFixed(4);
    const r1 = 0.5 * (x1 * x1 + y1 * y1 + 1), r2 = 0.5 * (x2 * x2 + y2 * y2 + 1);
    const cx = (r1 * y2 - r2 * y1) / cr, cy = (x1 * r2 - x2 * r1) / cr;
    const R = Math.sqrt(Math.max(0.0001, cx * cx + cy * cy - 1));
    if (!isFinite(R) || R > 25) return 'M ' + x1.toFixed(4) + ' ' + y1.toFixed(4) + ' L ' + x2.toFixed(4) + ' ' + y2.toFixed(4);
    return 'M ' + x1.toFixed(4) + ' ' + y1.toFixed(4) + ' A ' + R.toFixed(4) + ' ' + R.toFixed(4) + ' 0 0 ' + (cr > 0 ? 0 : 1) + ' ' + x2.toFixed(4) + ' ' + y2.toFixed(4);
  }
  function draw() {
    const svg = document.getElementById('rpmSvg');
    const out = [
      '<circle cx="0" cy="0" r="1.0" fill="none" stroke="#334155" stroke-width="0.01"/>',
      '<circle cx="0" cy="0" r="0.38" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="0.004" stroke-dasharray="0.015,0.015"/>',
      '<circle cx="0" cy="0" r="0.72" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="0.004" stroke-dasharray="0.015,0.015"/>',
      '<circle cx="0" cy="0" r="0.90" fill="none" stroke="rgba(248,113,113,0.28)" stroke-width="0.004" stroke-dasharray="0.02,0.02"/>'
    ];
    nodes.forEach(n => {
      if (!n.parentKey || !disp[n.parentKey]) return;
      const [x1, y1] = disp[n.parentKey], [x2, y2] = disp[n.key];
      out.push('<path d="' + geoD(x1, y1, x2, y2) + '" fill="none" stroke="' + (n.refuted ? 'rgba(248,113,113,0.34)' : 'rgba(125,211,252,0.45)') + '" stroke-width="0.0055"/>');
    });
    const ord = nodes.slice().sort((a, b) => Math.hypot(...disp[b.key]) - Math.hypot(...disp[a.key]));
    ord.forEach(n => {
      const [x, y] = disp[n.key];
      const r2 = Math.min(0.95, x * x + y * y);
      const rad = Math.max(0.018, (n.key === 'origin' ? 0.062 : (n.fn ? 0.044 : 0.048)) * Math.pow(1 - r2, 0.48));
      const isSel = n.key === selKey;
      const ring = isSel ? '<circle cx="' + x.toFixed(4) + '" cy="' + y.toFixed(4) + '" r="' + (rad + 0.02).toFixed(4) + '" fill="none" stroke="#fde68a" stroke-width="0.007"/>' : '';
      const badge = n.fn ? '[' + n.fn + ']' : (n.key === 'origin' ? '★' : '●');
      const esc = String(n.label || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const lblY = y < 0 ? (y - rad - 0.022) : (y + rad + 0.042);
      const lbl = ((n.key !== 'origin' && !n.fn && Math.sqrt(r2) < 0.72) || (isSel && n.key !== 'origin')) ? '<text x="' + x.toFixed(4) + '" y="' + lblY.toFixed(4) + '" text-anchor="middle" fill="#e2e8f0" stroke="#070b14" stroke-width="0.012" paint-order="stroke" font-size="0.033" font-weight="600" pointer-events="none">' + (esc.length > 28 ? esc.slice(0, 27) + '…' : esc) + '</text>' : '';
      out.push('<g data-node-key="' + n.key + '" style="cursor:pointer">' + ring +
        '<circle cx="' + x.toFixed(4) + '" cy="' + y.toFixed(4) + '" r="' + rad.toFixed(4) + '" fill="' + n.color + '" stroke="#f8fafc" stroke-width="0.0045"></circle>' +
        '<text x="' + x.toFixed(4) + '" y="' + (y + 0.012).toFixed(4) + '" text-anchor="middle" fill="#fff" font-size="0.034" font-weight="700" pointer-events="none">' + badge + '</text>' +
        lbl + '</g>');
    });
    svg.innerHTML = out.join('');
  }
  function updateInspector() {
    const n = byKey[selKey] || nodes[0];
    if (!n) return;
    document.getElementById('selRing').textContent = n.ring;
    document.getElementById('selPosture').textContent = n.posture;
    document.getElementById('selTitle').textContent = (n.fn ? '[' + n.fn + '] ' : '') + n.label;
    document.getElementById('selBody').textContent = n.body + (n.extra ? '\\n\\n' + n.extra : '');
  }
  function zoomTo(key) {
    if (!byKey[key]) return;
    selKey = key;
    const [fx, fy] = disp[key], start = Object.assign({}, disp), end = {};
    nodes.forEach(n => { end[n.key] = mobius(start[n.key][0], start[n.key][1], fx, fy); });
    const t0 = performance.now(), dur = 240;
    function step(now) {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      nodes.forEach(n => { disp[n.key] = [start[n.key][0] + (end[n.key][0] - start[n.key][0]) * e, start[n.key][1] + (end[n.key][1] - start[n.key][1]) * e]; });
      draw();
      if (t < 1) requestAnimationFrame(step);
      else updateInspector();
    }
    requestAnimationFrame(step);
  }
  document.getElementById('rpmSvg').addEventListener('click', e => {
    const g = e.target.closest('[data-node-key]');
    if (g) zoomTo(g.getAttribute('data-node-key'));
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    nodes.forEach(n => { disp[n.key] = [n.zx, n.zy]; });
    selKey = (nodes[0] && nodes[0].key) || 'origin';
    draw(); updateInspector();
  });
  const listEl = document.getElementById('nodeList');
  listEl.innerHTML = nodes.filter(n => n.ring !== 'Topic Cluster').map(n => {
    const esc = String(n.label || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return '<div class="node-row" data-list-key="' + n.key + '"><div><b>' + (n.fn ? '[' + n.fn + '] ' : '★ ') + esc + '</b><div style="font-size:11.5px;color:#94a3b8">' + n.ring + ' · ' + n.posture + '</div></div></div>';
  }).join('');
  listEl.addEventListener('click', e => {
    const r = e.target.closest('[data-list-key]');
    if (r) zoomTo(r.getAttribute('data-list-key'));
  });
  draw(); updateInspector();
})();
</script>
</body>
</html>\n`, m.mode);
}

function writeTarget(filePath, content) {
  const abs = path.resolve(filePath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

/** Load merged report input from a runDir (`DELIVERABLE-ENGINE.json` / `RUN-STATE.json` + optional `findings.json` / `ledger.json`). */
export function loadRunDirReportInput(runDir) {
  const dir = path.resolve(runDir);
  const delivEngine = readJsonSafe(path.join(dir, 'DELIVERABLE-ENGINE.json'));
  const runState = readJsonSafe(path.join(dir, 'RUN-STATE.json'));
  const findingsFile =
    readJsonSafe(path.join(dir, 'report-input.json')) ||
    readJsonSafe(path.join(dir, 'findings.json')) ||
    readJsonSafe(path.join(dir, 'ledger.json')) ||
    {};
  const gate2Record = readJsonSafe(path.join(dir, 'gate2-record.json'));
  const planInputs = readJsonSafe(path.join(dir, 'planInputs.json'));

  let roundResults = [];
  try {
    roundResults = fs
      .readdirSync(dir)
      .filter((f) => /^round-\d+-result\.json$/.test(f))
      .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10))
      .map((f) => readJsonSafe(path.join(dir, f)))
      .filter(Boolean);
  } catch {
    /* ignore */
  }

  return {
    ...(planInputs?.taste ? { taste: planInputs.taste } : {}),
    ...(gate2Record?.taste ? { taste: gate2Record.taste } : {}),
    ...findingsFile,
    ...(runState || {}),
    ...(delivEngine || {}),
    roundResults,
  };
}

/** Write the full default researchPrime human deliverable bundle (`REPORT.html`, `REPORT.md`, and `REPORT-knowledge-map.html`). */
export function writeResearchReportBundle(rawInput, {
  runDir = null,
  htmlPath = null,
  mdPath = null,
  knowledgeMapHtmlPath = null,
  title = null,
  question = null,
  date = null,
} = {}) {
  const mergedInput = runDir ? { ...loadRunDirReportInput(runDir), ...(isPlainObject(rawInput) ? rawInput : {}) } : rawInput;
  const baseDir = runDir ? path.resolve(runDir) : htmlPath ? path.dirname(path.resolve(htmlPath)) : mdPath ? path.dirname(path.resolve(mdPath)) : null;
  if (!baseDir && !knowledgeMapHtmlPath) return null;

  const finalHtml = htmlPath ? path.resolve(htmlPath) : baseDir ? path.join(baseDir, 'REPORT.html') : null;
  const finalMd = mdPath ? path.resolve(mdPath) : baseDir ? path.join(baseDir, 'REPORT.md') : null;
  const stemSource = finalHtml || finalMd;
  const stem = stemSource ? path.basename(stemSource, path.extname(stemSource)) : 'REPORT';
  const finalMap = knowledgeMapHtmlPath
    ? path.resolve(knowledgeMapHtmlPath)
    : path.join(path.dirname(stemSource), `${stem}-knowledge-map.html`);

  const backHref = finalHtml ? `./${path.basename(finalHtml)}` : null;
  writeTarget(finalMap, renderResearchKnowledgeMapHtml(mergedInput, { title, question, date, reportBackHref: backHref }));

  const mapHref = `./${path.basename(finalMap)}`;
  const meta = { title, question, date, knowledgeMapHref: mapHref };
  if (finalHtml) writeTarget(finalHtml, renderResearchHtml(mergedInput, meta));
  if (finalMd) writeTarget(finalMd, renderResearchMarkdown(mergedInput, meta));
  return { htmlPath: finalHtml, mdPath: finalMd, knowledgeMapHtmlPath: finalMap };
}

export function parseRenderArgs(argv) {
  const opts = {
    run_dir: null,
    input: null,
    html: null,
    md: null,
    knowledge_map_html: null,
    title: null,
    question: null,
    date: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--run-dir') opts.run_dir = argv[++i];
    else if (a === '--input' || a === '-i') opts.input = argv[++i];
    else if (a === '--html') opts.html = argv[++i];
    else if (a === '--md') opts.md = argv[++i];
    else if (a === '--knowledge-map-html') opts.knowledge_map_html = argv[++i];
    else if (a === '--title') opts.title = argv[++i];
    else if (a === '--question') opts.question = argv[++i];
    else if (a === '--date') opts.date = argv[++i];
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error(`unknown argument ${JSON.stringify(a)}`);
  }
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseRenderArgs(argv);
  } catch (err) {
    process.stderr.write(`render-report: ${err.message}\n${USAGE}\n`);
    process.exitCode = 2;
    return;
  }
  if (opts.help) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }
  let payload = {};
  try {
    if (opts.input) {
      payload = JSON.parse(fs.readFileSync(opts.input, 'utf8'));
    } else if (!opts.run_dir) {
      payload = JSON.parse(fs.readFileSync(0, 'utf8'));
    }
  } catch (err) {
    process.stderr.write(`render-report: invalid input: ${err.message}\n`);
    process.exitCode = 1;
    return;
  }

  if (opts.run_dir || opts.html || opts.md || opts.knowledge_map_html) {
    writeResearchReportBundle(payload, {
      runDir: opts.run_dir,
      htmlPath: opts.html,
      mdPath: opts.md,
      knowledgeMapHtmlPath: opts.knowledge_map_html,
      title: opts.title,
      question: opts.question,
      date: opts.date,
    });
  } else {
    process.stdout.write(renderResearchMarkdown(payload, { title: opts.title, question: opts.question, date: opts.date }));
  }
}

function invokedDirectly() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const canon = (p) => {
      const abs = path.resolve(p);
      let real = abs;
      try { real = fs.realpathSync(abs); } catch { /* keep abs */ }
      return process.platform === 'win32' ? real.toLowerCase() : real;
    };
    return canon(fileURLToPath(import.meta.url)) === canon(entry);
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  main();
}
