import assert from 'node:assert/strict';
import test from 'node:test';

import {
  HEAVY_DEFAULT_SKILLS,
  STRENGTH_TIERS,
  canonicalSkillName,
  parseLeadingSkillQualifier,
  resolveSkillStrength,
  selectStrength,
  validatePolicy,
} from '../model-policy.mjs';
import {
  CANONICAL_STANDARD_CLAUDE_MODEL,
  attestClaudeFableReceipt,
  resolveClaudeModel,
} from '../claude.mjs';

const CANONICAL_CLAUDE_FABLE_MODEL = 'claude-fable-5-2';

const CLAUDE_CATALOG = [
  { model: 'claude-fable-5-2', rank: 0, efforts: ['low', 'medium', 'high', 'max'] },
  { model: 'claude-opus-5-5', rank: 1, efforts: ['low', 'medium', 'high', 'max'] },
  { model: 'claude-sonnet-4-6', rank: 2, efforts: ['low', 'medium', 'high'] },
  { model: 'claude-haiku-4-5', rank: 3, efforts: ['low', 'medium'] },
  { model: 'best', rank: 4, efforts: ['low', 'medium', 'high', 'max'] },
  { model: 'opus', rank: 5, efforts: ['low', 'medium', 'high', 'max'] },
];

const CHATGPT_CATALOG = [
  { model: 'gpt-6-luna', rank: 0, efforts: ['low', 'medium', 'high', 'max'] },
  { model: 'gpt-5.6-spark', rank: 1, efforts: ['low', 'medium'] },
  { model: 'gpt-5.6-terra', rank: 2, efforts: ['low', 'medium', 'high', 'xhigh'] },
  { model: 'gpt-5.6-mini', rank: 3, efforts: ['low', 'medium'] },
];

const GEMINI_CATALOG = [
  { model: 'gemini-4-neon', rank: 0, efforts: ['low', 'medium', 'high', 'xhigh'] },
  { model: 'gemini-4-flash', rank: 1, efforts: ['low', 'medium', 'high'] },
  { model: 'gemini-4-orchestrator', rank: 2, efforts: ['high'] },
  { model: 'gemini-4-carbon', rank: 3, efforts: ['low', 'medium', 'high', 'xhigh'] },
];

const GROK_CATALOG = [
  { model: 'grok-4.7', rank: 0, efforts: ['low', 'medium', 'high', 'xhigh'] },
];

test('selectStrength selects frontier@max for Heavy and rank-1 generalist@medium for Standard/Light', () => {
  assert.deepEqual(STRENGTH_TIERS, ['standard', 'heavy', 'light']);

  const claudeHeavy = selectStrength('claude', CLAUDE_CATALOG, 'heavy');
  assert.equal(claudeHeavy.model, 'claude-fable-5-2');
  assert.equal(claudeHeavy.effort, 'max');

  for (const tier of ['standard', 'light']) {
    const claudeStd = selectStrength('claude', CLAUDE_CATALOG, tier);
    assert.equal(claudeStd.model, 'claude-opus-5-5');
    assert.equal(claudeStd.effort, 'medium');

    const gptStd = selectStrength('chatgpt', CHATGPT_CATALOG, tier);
    assert.equal(gptStd.model, 'gpt-5.6-terra');
    assert.equal(gptStd.effort, 'medium');

    const gemStd = selectStrength('gemini', GEMINI_CATALOG, tier);
    assert.equal(gemStd.model, 'gemini-4-carbon');
    assert.equal(gemStd.effort, 'medium');

    const grokStd = selectStrength('grok', GROK_CATALOG, tier);
    assert.equal(grokStd.model, 'grok-4.7');
    assert.equal(grokStd.effort, 'medium');
  }

  const gptHeavy = selectStrength('chatgpt', CHATGPT_CATALOG, 'heavy');
  assert.equal(gptHeavy.model, 'gpt-6-luna');
  assert.equal(gptHeavy.effort, 'max');

  const gemHeavy = selectStrength('gemini', GEMINI_CATALOG, 'heavy');
  assert.equal(gemHeavy.model, 'gemini-4-neon');
  assert.equal(gemHeavy.effort, 'xhigh');

  const grokHeavy = selectStrength('grok', GROK_CATALOG, 'heavy');
  assert.equal(grokHeavy.model, 'grok-4.7');
  assert.equal(grokHeavy.effort, 'xhigh');
});

test('5-level precedence resolves Heavy defaults (Anvil, Chekhov, Aegis, Superjump) and Light/Heavy overrides', () => {
  assert.deepEqual([...HEAVY_DEFAULT_SKILLS].sort(), ['aegis', 'anvil', 'chekhov', 'superjump']);
  assert.equal(canonicalSkillName('Checkov'), 'chekhov');
  assert.equal(canonicalSkillName('Agies'), 'aegis');
  assert.equal(canonicalSkillName('SuperJump'), 'superjump');
  assert.equal(canonicalSkillName('ResearchPrime'), 'researchprime');

  // Level 5: system default Standard
  assert.equal(resolveSkillStrength({ skill: 'gandalf' }), 'standard');
  assert.equal(resolveSkillStrength({ skill: 'researchPrime' }), 'standard');
  assert.equal(resolveSkillStrength({ skill: 'crucible' }), 'standard');
  assert.equal(resolveSkillStrength({ skill: 'foreman' }), 'standard');

  // Level 2: 4 Heavy-by-default skills
  for (const sk of ['Anvil', 'Checkov', 'Agies', 'SuperJump']) {
    assert.equal(resolveSkillStrength({ skill: sk, cockpitStrength: 'standard' }), 'heavy');
  }

  // Level 1: explicit <Skill> Heavy and <Skill> Light
  const q1 = parseLeadingSkillQualifier('Gandalf Heavy: audit our routing plan');
  assert.equal(q1.skill, 'gandalf');
  assert.equal(q1.strength, 'heavy');
  assert.equal(resolveSkillStrength({ skill: q1.skill, explicitStrength: q1.strength }), 'heavy');

  const q2 = parseLeadingSkillQualifier('Anvil Light on C:/dev/Anchor');
  assert.equal(q2.skill, 'anvil');
  assert.equal(q2.strength, 'light');
  assert.equal(resolveSkillStrength({ skill: q2.skill, explicitStrength: q2.strength }), 'light');

  // Level 4 / child inheritance: ANCHOR_INHERITED_STRENGTH=light keeps child calls Light even on Heavy-default skills
  assert.equal(resolveSkillStrength({ skill: 'anvil', inheritedStrength: 'light' }), 'light');

  // Level 3: Cockpit Heavy upgrades regular skills
  assert.equal(resolveSkillStrength({ skill: 'gandalf', cockpitStrength: 'heavy' }), 'heavy');
});

test('validatePolicy accepts both legacy latest_supported and variable_strength policies', () => {
  const vs = validatePolicy({ mode: 'variable_strength', default_strength: 'standard' });
  assert.equal(vs.mode, 'variable_strength');
  assert.equal(vs.default_strength, 'standard');

  const legacy = validatePolicy({ mode: 'latest_supported', effort: 'highest_supported' });
  assert.equal(legacy.mode, 'latest_supported');
  assert.equal(legacy.effort, 'highest_supported');
});

test('Claude Variable Strength routes Standard/Light to claude-opus-5-5 and positively attests verification seats', () => {
  const stdPick = resolveClaudeModel({
    tier: 'standard',
    role: 'review',
    label: 'review:code-job',
    variableStrength: true,
    env: {},
  });
  assert.equal(stdPick, CANONICAL_STANDARD_CLAUDE_MODEL);

  const lightPick = resolveClaudeModel({
    tier: 'light',
    role: 'review',
    label: 'xval:anvil',
    variableStrength: true,
    env: {},
  });
  assert.equal(lightPick, CANONICAL_STANDARD_CLAUDE_MODEL);

  const heavyPick = resolveClaudeModel({
    tier: 'heavy',
    role: 'coding',
    label: 'execute:wave1',
    variableStrength: true,
    env: {},
  });
  assert.equal(heavyPick, CANONICAL_CLAUDE_FABLE_MODEL);

  const okStd = attestClaudeFableReceipt(
    {
      ok: true,
      requested_model: 'claude-opus-5-5',
      model_served: 'claude-opus-5-5-20261001',
      model_attested: true,
    },
    { role: 'review', label: 'review:code-job', tier: 'standard' },
  );
  assert.equal(okStd.ok, true);
  assert.equal(okStd.model_served, 'claude-opus-5-5');

  const badHaiku = attestClaudeFableReceipt(
    {
      ok: true,
      requested_model: 'claude-opus-5-5',
      model_served: 'claude-haiku-4-5',
      model_attested: true,
    },
    { role: 'review', label: 'review:code-job', tier: 'standard' },
  );
  assert.equal(badHaiku.ok, false);
  assert.equal(badHaiku.status, 'attestation_mismatch');

  const badHeavyDowngrade = attestClaudeFableReceipt(
    {
      ok: true,
      requested_model: 'claude-fable-5-2',
      model_served: 'claude-opus-5-5',
      model_attested: true,
    },
    { role: 'review', label: 'review:code-job', tier: 'heavy' },
  );
  assert.equal(badHeavyDowngrade.ok, false);

  const okQuotaStepdown = attestClaudeFableReceipt(
    {
      ok: true,
      requested_model: 'claude-fable-5-2',
      model_served: 'claude-opus-5-5',
      model_attested: true,
      allow_quota_stepdown: true,
      quota_stepdown_from: 'claude-fable-5-2',
    },
    { role: 'review', label: 'review:code-job', tier: 'heavy' },
  );
  assert.equal(okQuotaStepdown.ok, true);
  assert.equal(okQuotaStepdown.model_served, 'claude-opus-5-5');
});

test('configurable relative model/effort steps, top_effort ceiling, and custom heavy_skills work across all 4 families', () => {
  const customPol = validatePolicy({
    mode: 'variable_strength',
    default_strength: 'standard',
    top_effort: 'max',
    heavy: { model_steps_below: 1, effort_steps_below: 0 },
    light: { model_steps_below: 2, effort_steps_below: 2 },
    heavy_skills: ['anvil', 'gandalf'],
  });

  assert.deepEqual(selectStrength('claude', CLAUDE_CATALOG, 'heavy', customPol), {
    family: 'claude',
    model: 'claude-opus-5-5',
    effort: 'max',
    requested_strength: 'heavy',
    selection_evidence: 'normalized_catalog+one_below_frontier',
    model_attested: false,
  });

  const claudeTwoBelow = selectStrength('claude', CLAUDE_CATALOG, 'light', customPol);
  assert.equal(claudeTwoBelow.model, 'claude-sonnet-4-6');
  assert.equal(claudeTwoBelow.effort, 'medium');

  // High ceiling cap: 0 steps below = high, 1 step below = medium
  const highCapPol = validatePolicy({
    mode: 'variable_strength',
    default_strength: 'standard',
    top_effort: 'high',
    heavy: { model_steps_below: 0, effort_steps_below: 0 },
    light: { model_steps_below: 1, effort_steps_below: 1 },
  });
  assert.equal(selectStrength('chatgpt', CHATGPT_CATALOG, 'heavy', highCapPol).effort, 'high');
  assert.equal(selectStrength('chatgpt', CHATGPT_CATALOG, 'light', highCapPol).effort, 'medium');

  // Custom heavy_skills overrides default skill set when passed via settings
  const customSettings = { model_policy: customPol };
  assert.equal(resolveSkillStrength({ skill: 'gandalf', settings: customSettings }), 'heavy');
  assert.equal(resolveSkillStrength({ skill: 'aegis', settings: customSettings }), 'standard');
  assert.equal(resolveSkillStrength({ skill: 'gandalf', explicitStrength: 'light', settings: customSettings }), 'light');
});
