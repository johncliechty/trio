id: 0126-plan-quality-gates-attaches-ramanujan-certifier-to-first-mentioning-wave
skill: crucible@2026-11-23
situation: attachPortfolioSkillGates-attaching-domain-certifier-to-earlier-ui-wave-that-merely-mentions-skill-name
context: C:/dev/trio/crucible/bin/plan-quality-gates.mjs (L379-386) & C:/dev/Anchor/planning/2026-11-23-anvil-scoping-and-comprehension (task-3272)
observation: In `attachPortfolioSkillGates`, `out.findIndex((w) => rule.pattern.test(flattenWaveText(w)))` attaches the `Ramanujan` certifier gate to the FIRST wave matching `/\bramanujan\b/i` anywhere in `title`/`intent`/`doneWhen`. Because Wave 2 (UI scoping) noted `"until Ramanujan audit runs"` while Wave 3 actually owned the Ramanujan engine, `attachPortfolioSkillGates` appended the Ramanujan certifier clause onto Wave 2's `doneWhen`, which `claude-fable-5-2` `matrix:delta-verify` rightly flagged as an unowned gate on Wave 2. Keep domain-certifier skill names out of earlier non-owning waves (or explicit-bind `certifierWave` in `plan-quality-gates.mjs`) so domain gates attach only to the wave that builds them.
outcome: friction
provenance: genuine-execution
