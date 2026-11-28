id: 0136-codex-code-mode-host-orphan-holds-conpty-after-deliverable-engine-written
skill: researchPrime@2026-11-21
situation: solo-live-round-converged-cleanly-in-3m34s-but-codex-code-mode-host-held-windows-conpty-open
context: C:/dev/Campaign/Cave of Wonders/help-ben-buyout-2026-11-21 (Ben Midway House Buyout, Mortgage Qualification & Shared-Equity Review)
observation: Re-running `bin/run-rounds.mjs --live --max-rounds 1` solo (zero competing `claude` swarms) resolved the `0135` timeout and reached `CONVERGED (dry)` (`verified=true`, `degraded_quorum=false`, `DELIVERABLE-ENGINE.json` written with `output-conformance OK`) in 3m34s (`00:11:19Z` -> `00:14:53Z`). However, the `chatgpt-cli` (`codex.exe`) Contrarian seat left a child `codex-code-mode-host.exe` process holding stdio handles open on Windows ConPTY after `run-rounds.mjs` finished printing `Wrote DELIVERABLE-ENGINE.json`, requiring explicit task cleanup (`process.exit(0)` at the end of `bin/run-rounds.mjs` CLI entry would prevent orphaned grandchild stdio handles from hanging callers).
outcome: worked
provenance: genuine-execution
