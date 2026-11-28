# 0131 - `claude-opus-5-5` `matrix:delta-verify` Caught Cumulative-vs-Per-Wave Monolith Diff Budget Deadlock Under `gitCommit:false`
id: 0131-opus55-delta-verifier-caught-cumulative-vs-per-wave-monolith-diff-budget
skill: crucible
situation: Running `matrix:delta-verify` (`claude-opus-5-5`) on `planning/2026-11-23-cave-providers-cockpit-streamline` (`task-2173`).
context: `cave-cockpit-gate.mjs` (`git diff --numstat c7c3dd8`) and `04-matrix_revise.json` Wave 1/3/4 `doneWhen` monolith-freeze budgets.
observation: `claude-opus-5-5` verified all L0–L5 architectural/security Shark fixes (`resolved: false` with 1 remaining L4 blocker) and caught a real mathematical deadlock: `cave-cockpit-gate.mjs` diffs cumulatively from effort base commit `c7c3dd8`, yet `doneWhen` stated a flat `<=50` net added lines cap while allowing Waves 3 and 4 up to `<=45` net lines each on `steward_engine.py` and `steward_routes.py` (`45 + 45 = 90`, which would falsely fail Wave 4 RED), and stated `shared.js <=0` after Wave 3–4 without specifying how the gate resolves wave index `W`. Updated `doneWhen` to resolve `W` deterministically (`--wave W`, `CAVE_WAVE=W`, `foreman-checkpoint.json`, `EXECUTION-LOG.md`, or highest `test_wN` suite) and declare explicit single-wave (`<=45` whole-effort) vs two-wave (`<=45` at `W<=3`, `<=90` at `W>=4`) cumulative monolith budgets plus `shared.js <=0` for `W>=3`.
outcome: fixed - verified `checkPropertyGates` and `runChekhovPlanQualityLint` (`<=280` words/wave) and re-ran `matrix:delta-verify`.
provenance: genuine-execution - `task-2173` (`2026-11-24T02:58:00Z`).
