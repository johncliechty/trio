# researchPrime

**One sentence:** A careful research engine that checks claims against real evidence and tells you how solid each finding is — not just what sounds right.

## Use this when
- You need a serious investigation, not a quick web skim
- Stakes are high (a decision, a paper, a product bet) and “sounds plausible” is not enough
- You want an honest ladder of confidence: observed, corroborated, claimed, unverified, or refuted

## Do not use this when
- You only need a fast factual lookup or a short summary
- You’re looking for brainstorming or creative pivots (use Jumper)
- You need a build plan or code written (use Crucible → Foreman)

## What you get (by default on every run)
- **Step-0 Taste / Prompt Sharpening** at the start of Phase-1 planning: turns rough or dictated questions into a crisp 3–4 line **Sharpened Research Brief & Scope** (*Sharpened Question*, *Boundary Conditions & Evidence Constraints*, and *Downstream Scope — Oranges Lens*) with zero extra approval round-trip
- A publication-grade **Executive Research Report** (`REPORT.html` & `REPORT.md`, emitted automatically by `bin/run-rounds.mjs` or `bin/render-report.mjs`) opening with a **short 1-screen Executive Summary** (Sharpened Research Brief & Scope, plain-English Bottom-Line Answer, Top Findings at a Glance, Established vs. Open Questions, and Next Decision)
- An **Interactive Knowledge & Evidence Map** embedded right after the Executive Summary AND emitted as a full-screen click-to-zoom companion (`REPORT-knowledge-map.html`), placing verified & corroborated findings near the center, working claims in the middle ring, and refuted/bandwagon claims on the outer rim
- Structured **Detailed Findings & Comparison Matrices** weighted by how each claim was checked (`OBSERVED` > `CORROBORATED` > `CLAIMED` > `UNVERIFIED` > `REFUTED`), with nearby source citations, decisive falsifiers, and domain certifier routing (`Ramanujan`, `Literature-Review`, `Financial-Analyst`, `Legal-Beagle`)
- Multi-family adversarial review via `node bin/run-rounds.mjs <runDir> --live` with search methodology, round history, Judge verdict, and Synthesizer brief tucked cleanly into a collapsed Provenance Appendix at the bottom (and prominent top honesty callouts whenever live multi-family verification did not run)

## What it is not
- Not a flattering “agree with the user” brief
- Not a code builder or product planner
- Not a guarantee of perfect truth — it reports what was verified and what wasn’t

## Variable Strength (`researchPrime` Standard Default vs. `researchPrime Heavy`) — What to Call When
- **Call `researchPrime` (default = `Standard` · one generalist model below frontier @ `medium` effort across planning, execution, and Phase-3 adversarial reviewers)** for everyday technical investigations, tool/library evaluations, background synthesis, and working-level fact checks.
- **Call `researchPrime Heavy` (`⚡ Heavy` · frontier model @ full/max effort across every seat — say `"researchPrime Heavy"`, set `TRIO_TIER=heavy`, or toggle `⚡ Heavy` on your AI Cockpit)** for contested scientific claims, clinical/legal/financial decisions, journal papers, or irreversible strategic bets.

## How to start (human)
1. Open researchPrime in Skill Foundry (or ask the agent for a deep research run).
2. State the question and what a wrong answer would cost you.
3. Approve the research plan when you’re shown it (edit or abort if needed).
4. Read the deliverable’s confidence labels before you act on any claim.

## Limits (honest)
- Full adversarial verification needs Node available; without it you still get a usable report, stamped that deep verification did not run
- It refuses to treat popularity as proof
- Long runs take real time; plan for progress updates, not instant answers

## For agents / engines
Full protocol and wiring live in `SKILL.md` next to this file (trio monorepo: `C:\dev\trio\researchPrime\`). Load that only when running the skill — this card is for people.
