id: 0135-three-engine-concurrent-live-swarm-saturation-and-sequential-gate
skill: researchPrime@2026-11-21
situation: concurrent-multi-engine-live-swarm-launch-causes-180s-seat-silence-halt
context: C:/dev/Campaign/Cave of Wonders/help-ben-buyout-2026-11-21 (Ben Midway House Buyout, Mortgage Qualification & Shared-Equity Review)
observation: Deterministic plan-gate and primary-source verification succeeded cleanly across Fannie Mae B3-6-02 / B3-3.8-02 (09/02/2026) / B3-3.8-01 / B5-3.1-02, Freddie Mac PMMS (7.28%), Utah Code § 17-27a-526 & § 59-2-103, and 26 U.S.C. § 280A(d)(3), but launching `researchPrime` `run-rounds.mjs --live` concurrently with `gandalf-run.mjs --live` (2 `claude` seats) and `financial-analyst` `deal-chain.mjs --live` (3 `claude` Shark seats + 20 MCP python sidecars) saturated CLI provider concurrency and tripped `PANEL SPAWN HALT round 1: zero surviving seats` (`180009ms` / `180016ms` silence + 1 unparsed `chatgpt` reply). Always serialize `--live` multi-seat adversarial rounds one engine at a time rather than fanning out three swarms simultaneously.
outcome: friction
provenance: genuine-execution
