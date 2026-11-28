id: 0127-writedoctrio-overwrites-custom-scripts-run-all-tests-mjs
skill: crucible@2026-11-23
situation: stage2-writeDocTrio-unconditionally-overwriting-existing-custom-project-gate-at-scripts-run-all-tests-mjs
context: C:/dev/trio/crucible/bin/stage2.mjs (L577-580) & C:/dev/Anchor/planning/2026-11-23-anvil-scoping-and-comprehension (task-3319)
observation: `writeDocTrio` in `stage2.mjs` unconditionally writes a generic `node --test test/` helper over `<outputDir>/scripts/run-all-tests.mjs`. When `<outputDir>` already contains a custom cross-repo pytest/Playwright gate at `scripts/run-all-tests.mjs`, `writeDocTrio` clobbers the verified gate right after `matrix:delta-verify` approves it (caught pre-emit by `claude-fable-5-2` delta verifier). Name custom project gates distinctly (e.g. `scripts/anvil-v6-gate.mjs`) AND preserve/restore any custom `scripts/run-all-tests.mjs` across `writeDocTrio` with a post-emit export assertion.
outcome: friction
provenance: genuine-execution
