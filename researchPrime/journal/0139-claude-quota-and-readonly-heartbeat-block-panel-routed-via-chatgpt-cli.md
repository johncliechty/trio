id: 0139-claude-quota-and-readonly-heartbeat-block-panel-routed-via-chatgpt-cli
skill: researchPrime@2026-11-23
situation: g3-panel-claude-seats-hit-quota-and-chatgpt-seat-halted-on-readonly-heartbeat-prompt
context: C:/dev/MBA Teaching AI/BA 815/Fall 2026/planning/rp-family-structure-20261123 (Family Structure & Child Maltreatment Categorical Variable Selection Investigation)
observation: Phase-1 `plan-gate.mjs` locked `governance.json` (`planHash=ba45e146...`, `tier=low`), and `run-rounds.mjs --live` spawned 3 G3 seats (`claude`, `chatgpt`, `claude`). Both `claude` seats died at `180015ms` (`DEFAULT_SILENT_KILL_MS` is unaffected by `RESEARCHPRIME_PANEL_DEAD_MS`, and `agy-dispatch` confirmed `Claude Opus 5.5` was in HTTP 429 `QUOTA_EXHAUSTED`), while `chatgpt-cli` (`Contrarian`) answered promptly in valid JSON but refused claim review solely because `bin/round.mjs` demands a disk heartbeat write inside `codex`'s read-only sandbox (reproducing `0138`). Calling `chatgptCliDriver.runAgent({ prompt, role: 'reviewer', target, sandbox: 'read-only' })` directly without the disk-heartbeat instruction achieves clean cross-family (`chatgpt` vs. `gemini`) verification while `FAMILY-STRUCTURE-MALTREATMENT-CATEGORICAL-SELECTION-RESEARCH.md` stamps the engine G3 degraded state honestly.
outcome: friction
provenance: genuine-execution
