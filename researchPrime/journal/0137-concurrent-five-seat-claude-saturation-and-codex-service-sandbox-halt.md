id: 0137-concurrent-five-seat-claude-saturation-and-codex-service-sandbox-halt
skill: researchPrime@2026-11-22
situation: launching-run-rounds-live-simultaneously-with-gandalf-live-saturated-claude-seats-and-hit-codex-service-sandbox-unparsed-reply
context: C:/dev/Campaign/Cave of Wonders/teaching-reminders/agora-marketing-plan-2026-11-22/rp-run (AGORA Marketing Plan Validation)
observation: Launching `researchPrime/bin/run-rounds.mjs --live` concurrently with `gandalf/runtime/gandalf-run.mjs --live` spawned 5 simultaneous `claude-fable-5-2` `max`-effort CLI sessions plus 1 `codex.exe` reviewer seat inside the Anchor service; both `researchPrime` Claude seats hit the 180000ms `DEFAULT_DEAD_IDLE_MS` silence watchdog while queued behind Gandalf's 3 active Claude refuters, and the `chatgpt-cli` (`codex.exe`) Contrarian seat returned a non-JSON shell-init error under the Windows service sandbox (`reply not parseable as a findings object`), triggering `PANEL SPAWN HALT round 1: zero surviving seats`. Sequence `researchPrime --live` solo after `gandalf-run.mjs --live` completes rather than overlapping two multi-seat cross-family engines on the same subscription CLI pool.
outcome: friction
provenance: genuine-execution
