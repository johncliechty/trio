# 0158 - Unprivileged Windows `os.symlink` `pytest.skip` Fallback Trips Foreman §5 Anti-Weakening Guard -> Use `mklink /J` Junction
id: 0158-windows-symlink-pytest-skip-trips-anti-weakening-use-mklink-junction
skill: foreman
situation: Wave 2 (`Decoupled Outbound HTTPS Registration & Sanitized Diagnostics Intake Relay`) orchestrator gate on `C:\dev\_worktrees\anchor-signed-rollout-20261120` (`task-991`).
context: `C:\dev\trio\foreman\bin\wave-engine.mjs` (§5 anti-test-weakening skip/xfail marker counter) and `tests/test_intake_relay.py:283`.
observation: `execute:w2` wrote `test_pull_rejects_registry_symlink_escape` using `os.symlink(..., target_is_directory=True)` with `except OSError: pytest.skip("directory symlinks unavailable...")`. On standard non-elevated Windows accounts without `SeCreateSymbolicLinkPrivilege`, `os.symlink` raises `WinError 1314`, incrementing both static `skip` markers (`223 -> 224`) and runtime skipped count (`5 -> 6`), which rightly tripped Foreman's §5 `test-integrity HALT`.
outcome: friction - replaced the `pytest.skip` fallback in `test_pull_rejects_registry_symlink_escape` with unprivileged Windows directory junction creation (`cmd /c mklink /J <link> <target>`, which requires zero elevation and tests the exact `resolve()` containment escape!) and resumed Wave 2 (`--resume --clear-halt`).
provenance: genuine-execution - `task-991` (`2026-11-21T02:01:09Z`).
