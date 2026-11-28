# 0133 — P0/P1 Skill Foundry Hardening: Matrix Quorum Overlap, Provenance Stamps, Persisted Lockable Draft, Runner Guard & Deliverable-Matched Skill Gates

- **Date:** 2026-11-24
- **Scope:** `bin/matrix-fast-track.mjs`, `bin/crucible.mjs`, `bin/stage2.mjs`, `bin/plan-quality-gates.mjs`, `test/p0-p1-foundry-hardening-2026-11-24.test.mjs`
- **Trigger:** Cross-audit of updated `Crucible` against native Skill Foundry Orchestrator, Adversarial Review, and Parable-of-the-Oranges standards.

## Findings Closed
1. **`A-1` (`MATRIX-FAST-TRACK` Quorum & Cross-Family Provenance):**
   - `MATRIX_SEATS` previously partitioned `L0–L5` into disjoint pairs (`1` seat per layer), making `MAJOR && agreement >= 2` unreachable across seats while allowing solo subjective `L5` taste `BLOCKER`s to halt converged plans, and omitted `cross_model` / `models` from `.crucible/matrix-fast-track.json`.
   - **Fix:** Added cyclic secondary layer coverage so every layer `L0–L5` is inspected by `>=2` seats at `0` extra LLM calls, demoted solo subjective/fix-less `BLOCKER`s to non-blocking `MAJOR`, and added `matrixProvenanceOf(receipts)` stamping `cross_model`, `family_attested`, and `models` into `.crucible/matrix-fast-track.json`.
2. **`O-1` & `O-2` (Universal `journal/runs/*.json` Receipts + Persisted `_human-lockable-draft` & Optional Stage-0 Lock):**
   - Added `writeCrucibleRunRecord()` across `crucible.mjs` and `matrix-fast-track.mjs`.
   - Persisted `.crucible/CANDIDATE-IMPLEMENTATION-PLAN.md` + `.crucible/_human-lockable-draft.json` before unapproved halts (fixing the premature `"Full plan on disk: IMPLEMENTATION-PLAN.md"` banner from journal `0122`), enabled `0`-LLM-call promotion on `--approve`, and added `--lock-north-star-first` (`pauseAtStage0Lock`).
3. **`O-3` (`writeDocTrio` Custom Runner Preservation — journal `0127`):**
   - Guarded `scripts/run-all-tests.mjs` generation with `!fs.existsSync(runAllPath) || overwriteTestRunner` so existing polyglot `pytest`/Playwright runners are never clobbered.
4. **`P-2` (Deliverable-Matched Portfolio Skill Pre-Staging & `Needed-because` Traceability — journal `0126`):**
   - Added `selectOwningCertifierWaveIndex()` so domain certifiers (`Ramanujan`, `Financial-Analyst`, `Legal-Beagle`, `Literature-Review`) attach to the wave owning the domain deliverables rather than a Wave-1 forward-reference mention, and stamped `Needed-because:` on every injected gate (`ELEGANCE.md` Rule 4).
