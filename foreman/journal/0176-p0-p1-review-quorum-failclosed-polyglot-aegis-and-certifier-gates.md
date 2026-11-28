# 0176 — P0/P1 Skill Foundry Hardening: Fail-Closed Zero-Reviewer Policy, 1-of-2 Degraded Quorum Fix, Polyglot JS/TS Aegis Gate & Pre-Staged Certifier Gate

- **Date:** 2026-11-24
- **Scope:** `bin/wave-engine.mjs`, `bin/project-engine.mjs`, `bin/run-live.mjs`, `bin/fast-gates.mjs`, `test/p0-p1-foundry-hardening-2026-11-24.test.mjs`
- **Trigger:** Cross-audit of updated `Foreman` against native Skill Foundry Orchestrator, Adversarial Review, and Parable-of-the-Oranges standards.

## Findings Closed
1. **`A-2a` (Zero-Reviewer Fail-Closed Policy in Live Runs):**
   - Live builds (`run-live.mjs` -> `runProject` -> `runWave`) now pass `requireCompletedReview: true` by default (unless `FOREMAN_ALLOW_UNREVIEWED_GO=1` is explicitly set), halting fail-closed with `[taxonomy:review-unavailable]` if **all** review seats fail transport in `standard` mode rather than silently committing an unreviewed wave as `GO`.
2. **`A-2b` (1-of-2 Degraded Reviewer Quorum Bug — journal `0163`):**
   - Previously, when `effectiveReviewers === 2` and 1 reviewer failed transport (`reviews.length === 1`), `judge()` still received `{ panelSize: 2 }`, making `f.agreement >= 2` impossible (`1 < 2`) and silently discarding any `BLOCKER` raised by the lone surviving reviewer.
   - **Fix:** Computed `activePanelSize = reviews.length > 0 ? reviews.length : effectiveReviewers` and stamped `reviewEvidence.degraded_single_reviewer = true`.
3. **`P-3` (Polyglot `.py` + `.mjs`/`.js`/`.ts` `Aegis` Fast-Gate & Pre-Staged Portfolio Certifier Fast-Gate):**
   - Extended `captureAegisBaseline` and `runFastAegisGate` from `.py`-only to `.py`, `.mjs`, `.cjs`, `.js`, `.ts`, `.tsx`, and `.jsx`, catching newly introduced CWE-78 interpolated `exec`/`execSync` and `shell: true` spawns, CWE-94 `eval`/`new Function`, and CWE-798 hardcoded secret tokens while baseline-diffing untouched legacy lines.
   - Added `runFastPortfolioCertifierGate` into `wave-engine.mjs`'s deterministic pre-review firewall to enforce `Figure-Designer` SVG `<svg viewBox>` / non-`NaN` integrity and `Financial-Analyst` `Decimal`-over-`float()` invariants before spending LLM review tokens.
