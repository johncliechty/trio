# 0160 - `fixPrompt` Head-Truncation on 27 KB `pytest -v` Output Hides Tail `=== FAILURES ===` Across 4 Fix Iterations
id: 0160-fix-prompt-head-slices-pytest-v-stdout-hiding-tail-failures
skill: foreman
situation: Wave 2 (`Decoupled Outbound HTTPS Registration & Sanitized Diagnostics Intake Relay`) ran fix iterations 3..6 at `216/217` pass (`fail 1`) before hitting `MAX_ITERS=6` and stashing `0890213b` (`task-1072`).
context: `C:\dev\trio\foreman\bin\wave-workflow.js` (`fixPrompt`) and `.foreman/wave-2-gate.json` (`26,887` bytes of `pytest -v` stdout).
observation: Because `pytest -v` prints 216 `PASSED` lines (~22 KB) before `=== FAILURES ===`, head-slicing `gate.stdout` inside `fixPrompt` showed the `fix` agent only `PASSED` lines and hid the lone 1-line traceback at the tail (`tests/test_intake_relay.py:99` `logs.mkdir()` missing `parents=True`), causing 4 consecutive fix calls to finish without seeing the failure.
outcome: friction - popped stash `0890213b`, fixed `logs.mkdir(parents=True, exist_ok=True)` + the 3 agreed Wave 2 Gemini review findings, and resumed with `--resume --clear-halt --cap 9` so the orchestrator re-proves the real gate + cross-family review before GO.
provenance: genuine-execution - `task-1072` (`2026-11-21T02:38:00Z`).
