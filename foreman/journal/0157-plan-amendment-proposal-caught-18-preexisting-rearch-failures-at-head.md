# 0157 - Claude Cross-Family Review Emitted Accurate `PLAN-AMENDMENT-PROPOSAL` Isolating 18 Pre-Existing `test_rearch_2026_07.py` Base-Red Tests
id: 0157-plan-amendment-proposal-caught-18-preexisting-rearch-failures-at-head
skill: foreman
situation: Wave 1 (`Tailscale-Free Ed25519 Signed HTTPS Rollout Pilot & Reload Banner`) on `C:\dev\_worktrees\anchor-signed-rollout-20261120` after 3 `gpt-6-luna @ high` fix iterations (`task-921`).
context: `C:\dev\trio\foreman\bin\wave-engine.mjs` (`PLAN-AMENDMENT-PROPOSAL` §6.4 halt) and `tests/test_rearch_2026_07.py`.
observation: All 8/8 new `tests/test_signed_rollout.py` tests, 7/7 `test_distro_scan_v12.py` tests, and 3/3 `test_homebase_registration_and_telemetry_2026_11_20.py` tests passed 100%, while 18 legacy assertions in `tests/test_rearch_2026_07.py` remained red (`218/236` pass). Both independent Claude reviewers verified against `HEAD` (`b945d6c`) that all 18 failing tests were already red at `HEAD` outside Wave 1's scope (15 obsolete July-2026 `generate_html`/Playwright `#sessionBar` selectors superseded by Steward Cockpit + 3 pre-existing `HEAD` drifts) and cleanly halted with `PLAN-AMENDMENT-PROPOSAL` rather than falsely blaming Wave 1 or weakening tests.
outcome: friction - honored Foreman §6.4 (`no silent re-planning`), verified the 218 base-green + Wave 1 tests pass cleanly under a `-k` filter excluding only the 18 verified base-red tests, and presented the one-decision amendment approval to John.
provenance: genuine-execution - `task-921` (`2026-11-20T23:38:23Z`).
