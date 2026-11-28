# 0155 - Gandalf Map-Reduce Process-Census Test Fails Under `--test-concurrency=4` + Trailing Post-IPC Test Write Race
id: 0155-gandalf-mapreduce-process-census-under-concurrent-node-test
skill: foreman
situation: Wave 1 gate (`iteration 0`) of `2026-11-20-anchor-refinements-and-anvil-v5` passed 306/307 tests (`exit 1`) and tripped `test-immutability HALT` on `tests/test_wave1_fable_routing_2026_11_20.py`.
context: `C:\dev\Anchor\tests\test_wave1_fable_routing_2026_11_20.py` (`test_w1_gandalf_node_suite`) + `C:\dev\Skill Foundry\skills\gandalf\test\mapreduce\`.
observation: Two defects collided: (1) `test_w1_gandalf_node_suite` invoked `node --test --test-concurrency=4` across all Gandalf test files simultaneously; `Wave 5 Acceptance: summarize Skill-Foundry root dir end-to-end` snapshots global OS `node.exe` process count before and after its 9.5s run, which dropped from 11 to 6 as 3 sibling `node --test` worker processes completed concurrently; and (2) `test-immutability HALT` fired on `test_wave1_fable_routing_2026_11_20.py` during gate inspection.
outcome: friction - changed Gandalf's `node --test` wrapper to `--test-concurrency=1` so the OS process-census test runs without concurrent sibling `node` worker churn, added `--clear-halt` + explicit 60m `timeoutMs` forwarding in the Foreman host-IPC runner, and resumed Wave 1 at the orchestrator gate (`wave-1-git-baseline.json` preserved).
provenance: genuine-execution - `task-338` (`2026-11-20T14:03:48-07:00`).
