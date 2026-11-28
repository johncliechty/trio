id: 0138-readonly-plan-mode-blocks-reviewer-heartbeat-file-writes
skill: researchPrime@2026-11-22
situation: g3-panel-spawns-readonly-plan-mode-reviewers-that-cannot-write-heartbeat-file-causing-180s-silence-death
context: C:/dev/Campaign/Cave of Wonders/teaching-reminders/agora-marketing-plan-2026-11-22/rp-run (solo Phase-3 live round)
observation: Running `bin/run-rounds.mjs --live --max-rounds 1` solo spawned 3 G3 reviewers (`claude`, `chatgpt`, `claude`) plus `claude-fable-5-2` Judge and `claude` Synthesizer (`RUN-STATE.json` `substrateFamilies=["chatgpt","claude","gemini"]`, `verified:false`). `round-1-spawned-reviews.json` isolated the exact engine root cause behind both `0137` and earlier `180000ms` silence timeouts: `bin/round.mjs` instructs spawned Sharks to write a heartbeat file on disk while the verification driver launches `claude -p --permission-mode plan --allowedTools Read,Glob,Grep` (no `Write` tool) and `codex` in read-only filesystem mode (`Contrarian` explicitly reported: "Could not write the required heartbeat: this session has read-only filesystem access, and the heartbeat path is outside the workspace"). `bin/round.mjs` liveness should observe stdout stream activity rather than requiring read-only reviewers to write heartbeat files.
outcome: friction
provenance: genuine-execution
