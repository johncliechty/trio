# 0174 - Heavy Host-IPC Multi-Wave Ceremony Exceeded Interactive Turnaround Budget -> Switched to 3 Disjoint Parallel Direct Slices
id: 0174-heavy-host-ipc-ceremony-latency-aborted-for-direct-parallel-slices
skill: foreman
situation: Building the 4-slice Cave Processing, Provider Detail & AI Cockpit Wave/Deliverables upgrade (`task-2213`) after Crucible Matrix-Fast-Track already verified the plan.
context: `C:\dev\trio\foreman\bin\run-live.mjs` (`host-ipc` serial 4-wave loop) vs direct disjoint-file parallel subagent slices in `C:\dev\Anchor`.
observation: Serial `run-live.mjs` (`execute` -> full pytest gate -> 2x CLI reviewers -> land across 4 sequential waves) projected ~50–65 minutes of wall-clock latency after ~25 minutes of Crucible ceremony, prompting operator pushback ("This is going to take way too long -- do something less effortful"). Because the 4 slices partition cleanly into 3 disjoint file sets (`Cave Processing`, `Provider Detail`, and `AI Cockpit Wave Map + Deliverables`) with small `<350`-line modules already specified in `IMPLEMENTATION-PLAN.md`, cancelled serial Foreman (`task-2213`), salvaged `cave_processing_feed.py` (`<300` lines) + `static/cave-processing-drawer.js`, and executed the 3 disjoint slices in parallel followed by one unified pytest + Playwright `ft.py look` + `distro.py` gate.
outcome: pivoted - cut remaining build + verification wall-clock from ~50m serial ceremony to ~6–8m parallel execution while keeping all anti-bloat module caps and tests intact.
provenance: genuine-execution - `task-2213` (`2026-11-24T03:19:00Z`).
