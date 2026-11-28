id: 0125-fable52-max-effort-matrix-shark-exceeds-20m-default-claude-timeout
skill: crucible@2026-11-23
situation: matrix-fast-track-concurrent-3-shark-claude-fable-5-2-max-effort-review-hitting-20m-driver-timeout-on-large-codebase
context: C:/dev/Anchor/planning/2026-11-23-anvil-scoping-and-comprehension (task-3227, matrix:L3-L4:surface-budget)
observation: During `runMatrixFastTrack` (`TRIO_TIER=heavy`, 3 concurrent `claude-fable-5-2` Sharks with `Read,Glob,Grep` over `anvil_session.py` [9.3k LOC], `steward_routes.py` [8.0k LOC], and `anvil_v4_*.py` [10.3k LOC]), Sharks #4 (`12m`) and #3 (`17m`) completed with high-signal L0/L1/L2/L5 findings and were preserved by launcher-level `.crucible/shark-checkpoints/`, while Shark #5 (`matrix:L3-L4:surface-budget`) hit the `20m` (`1,200,000 ms`) default Claude transport timeout (`HaltError: trio seat verification_fail_closed`). Reusing per-label `.crucible/shark-checkpoints/` on resume plus setting explicit `timeoutMs >= 2_400_000` (`40m`) and `CLAUDE_EFFORT=high` on Shark/Delta-Verify seats avoids killing healthy multi-file codebase audits and recovers without repeating completed Shark calls.
outcome: friction
provenance: genuine-execution
