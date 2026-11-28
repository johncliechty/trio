# 0161 - `fixPrompt` "TESTS ARE FROZEN" Instruction Deadlocks Fix Loop When Failure Is a New-Wave Test Setup Typo (`mkdir()` Without `parents=True`)
id: 0161-tests-are-frozen-rule-deadlocks-fix-agent-when-bug-is-in-new-wave-test-setup
skill: foreman
situation: Inspecting why `fix:w2.3..w2.6` never touched `tests/test_intake_relay.py:99` (`logs.mkdir()` before `data_root` existed) or added the reviewer-requested `.anchor/homebase_registry/` concurrency test (`task-1072`).
context: `C:\dev\trio\foreman\bin\wave-workflow.js` line 296 (`TESTS ARE FROZEN. Do not modify test files to force a pass. ... Solve the root cause in the product code.`).
observation: When a current wave's newly created test file contains a fixture setup bug before any product function is called (`logs = tmp_path / "client" / "logs"; logs.mkdir()` raising `FileNotFoundError`), or when reviewers block on a missing test case (`missing-homebase-registry-concurrency-test`, `agreement=2`), `fixPrompt`'s blanket `"TESTS ARE FROZEN. Do not modify test files"` rule forbids the `fix` agent from repairing its own new test setup or adding the missing test, guaranteeing non-convergence regardless of `fixIterCap`.
outcome: friction - popped stash `0890213b`, repaired `logs.mkdir(parents=True, exist_ok=True)` so the test's scrubbing assertions execute, added the multi-thread `.anchor/homebase_registry/` concurrency + repeat-invocation test, closed the agreed Wave 2 review findings, and resumed with `--resume --clear-halt --cap 9`.
provenance: genuine-execution - `task-1072` (`2026-11-21T02:38:30Z`).
