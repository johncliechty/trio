# 0129 - Added Monolith Line-Count Telemetry, Companion-Module Freeze Gate & Pre-Verifier Hardening Check
id: 0129-monolith-freeze-and-pre-delta-hardening-gate
skill: crucible
situation: Implementing Gandalf `0402` anti-bloat overhaul in `C:\dev\trio\crucible\bin\matrix-fast-track.mjs` and `C:\dev\trio\crucible\bin\plan-quality-gates.mjs`.
context: `scanDeterministicRepoFacts` (previously skipped files `>128 KB` and dropped line counts), `checkMonolithAndContractBudget`, and `checkPropertyGates` preflight in `runMatrixFastTrack`.
observation: `anvil_session.py` (`479 KB`) and `anvil_v4_process.py` (`364 KB`) exceeded `scanDeterministicRepoFacts`'s `128 KB` cap and had zero line-count telemetry, leaving Stage 0/1 planners blind to 10K-line monoliths. Upgraded `scanDeterministicRepoFacts` to count lines up to `2 MB` and emit `monoliths` (`> 1,500` lines), added `checkMonolithAndContractBudget` (requiring waves touching `>1,500`-line monoliths to pair a focused companion module or `monolith_override_reason:`, plus optional `<=360`-word `doneWhen` prose cap), and added deterministic `checkPropertyGates` preflight before billable `matrix:delta-verify` calls.
outcome: worked - `node --test test/anti-bloat-gates.test.mjs` passed `2/2` (`102ms`).
provenance: genuine-execution - `task-3826` (`2026-11-24T00:00:28Z`).
