import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CLAUDE_CATALOG_MODELS,
  normalizeCatalog,
  resolveModelPolicy,
  selectModel,
} from '../model-policy.mjs';
import {
  CANONICAL_FABLE_MODEL,
  attestClaudeFableReceipt,
  defaultRunClaude,
} from '../claude.mjs';
import { runAgent } from '../index.mjs';

function buildClaudeStreamJson({
  servedModel = 'claude-fable-5-2',
  replyText = '{"ok":true}',
  includeModel = true,
  isError = false,
} = {}) {
  const initFrame = {
    type: 'system',
    subtype: 'init',
    ...(includeModel ? { model: servedModel } : {}),
  };
  const assistantFrame = {
    type: 'assistant',
    message: {
      ...(includeModel ? { model: servedModel } : {}),
      content: [{ type: 'text', text: replyText }],
    },
  };
  const resultFrame = {
    type: 'result',
    subtype: isError ? 'error' : 'success',
    is_error: isError,
    result: replyText,
    ...(includeModel ? { model: servedModel } : {}),
  };
  return [initFrame, assistantFrame, resultFrame].map((f) => JSON.stringify(f)).join('\n') + '\n';
}

test('Claude capability catalog and policy rank claude-fable-5-2 at rank 0 ahead of claude-opus-5-5 and moving aliases', () => {
  assert.deepEqual(CLAUDE_CATALOG_MODELS, [
    'claude-fable-5-2',
    'claude-opus-5-5',
    'best',
    'opus',
    'sonnet',
    'haiku',
  ]);

  const helpText = 'Usage: claude [options]\n  --effort <level>  Effort level (low, medium, high, max)\n';
  const catalog = normalizeCatalog('claude', {
    help: helpText,
    models: CLAUDE_CATALOG_MODELS,
  });

  assert.equal(catalog.models[0].model, 'claude-fable-5-2');
  assert.equal(catalog.models[0].rank, 0);
  assert.equal(catalog.models[1].model, 'claude-opus-5-5');
  assert.equal(catalog.models[1].rank, 1);

  const selected = selectModel('claude', catalog);
  assert.equal(selected.model, 'claude-fable-5-2');
  assert.equal(selected.effort, 'max');

  const resolvedDefault = resolveModelPolicy('claude', {
    force: true,
    settings: {
      coding_family: 'claude',
      review_family: 'claude',
      default_cli: 'claude',
      model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
      settings_revision: 1,
    },
    discoverer: () => ({ help: helpText }),
  });
  assert.equal(resolvedDefault.model, 'claude-fable-5-2');
  assert.equal(resolvedDefault.effort, 'max');

  const resolvedShark = resolveModelPolicy('claude', {
    force: true,
    role: 'shark',
    model: 'best',
    settings: {
      coding_family: 'claude',
      review_family: 'claude',
      default_cli: 'claude',
      model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
      settings_revision: 1,
    },
    discoverer: () => ({ help: helpText }),
  });
  assert.equal(resolvedShark.model, 'claude-fable-5-2');
  assert.notEqual(resolvedShark.model, 'best');

  const legacyV1 = normalizeCatalog('claude', { efforts: ['low', 'medium', 'high', 'max'] });
  assert.deepEqual(legacyV1.models.map((r) => r.model), ['best', 'opus', 'sonnet', 'haiku']);
});

test('defaultRunClaude pins claude-fable-5-2 with switchModelsOnFlag:false and positively attests model_served', async () => {
  const capturedCalls = [];
  const fakeProcessRunner = async ({ command, args }) => {
    capturedCalls.push({ command, args });
    return {
      code: 0,
      terminal: 'closed',
      signal: null,
      timedOut: false,
      kill_status: null,
      stdout: buildClaudeStreamJson({ servedModel: 'claude-fable-5-2', replyText: 'VERIFIED_FABLE' }),
      stderr: '',
    };
  };

  const out = await defaultRunClaude('Audit this plan', 'shark:1', {
    role: 'shark',
    env: { CRUCIBLE_AGENT_LIVE: '1' },
    processRunner: fakeProcessRunner,
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
    policyResolver: () => ({
      family: 'claude',
      model: CANONICAL_FABLE_MODEL,
      effort: 'max',
    }),
  });

  assert.equal(capturedCalls.length, 1);
  const { args } = capturedCalls[0];
  const modelFlagIdx = args.indexOf('--model');
  assert.ok(modelFlagIdx >= 0, 'expected --model flag');
  assert.equal(args[modelFlagIdx + 1], 'claude-fable-5-2');
  assert.ok(!args.includes('best'), 'must never pass unpinned --model best');

  const settingsIdx = args.indexOf('--settings');
  assert.ok(settingsIdx >= 0, 'expected --settings switchModelsOnFlag guard');
  assert.deepEqual(JSON.parse(args[settingsIdx + 1]), { switchModelsOnFlag: false });

  assert.equal(out.rec.ok, true);
  assert.equal(out.rec.requested_model, 'claude-fable-5-2');
  assert.equal(out.rec.model_served, 'claude-fable-5-2');
  assert.equal(out.rec.model_attested, true);
  assert.equal(out.rec.family_attested, true);
});

test('defaultRunClaude and attestClaudeFableReceipt fail closed on silent claude-opus-5-5 or unattested substitution', async () => {
  const silentSub = await defaultRunClaude('Audit this wave', 'judge:w1', {
    role: 'judge',
    env: { CRUCIBLE_AGENT_LIVE: '1' },
    processRunner: async () => ({
      code: 0,
      terminal: 'closed',
      signal: null,
      timedOut: false,
      kill_status: null,
      stdout: buildClaudeStreamJson({ servedModel: 'claude-opus-5-5', replyText: 'SILENT_OPUS' }),
      stderr: '',
    }),
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
    policyResolver: () => ({
      family: 'claude',
      model: 'claude-fable-5-2',
      effort: 'max',
    }),
  });

  assert.equal(silentSub.rec.ok, false);
  assert.equal(silentSub.rec.status, 'attestation_mismatch');
  assert.equal(silentSub.rec.requested_model, 'claude-fable-5-2');
  assert.equal(silentSub.rec.model_served, 'claude-opus-5-5');
  assert.match(silentSub.rec.error, /claude-fable-5-2.*claude-opus-5-5/);

  const unattested = attestClaudeFableReceipt({
    ok: true,
    status: 'success',
    requested_model: 'claude-fable-5-2',
    model_served: null,
    model_attested: false,
    label: 'review:w1',
  });
  assert.equal(unattested.ok, false);
  assert.equal(unattested.status, 'attestation_mismatch');
  assert.match(unattested.error, /unattested/);
});

test('Verification seat refuses credit-gate step-down to claude-opus-5-5 while conversational fallback preserves requested_model on exhaustion', async () => {
  const creditGateStdout = buildClaudeStreamJson({
    servedModel: 'claude-fable-5-2',
    replyText: 'Model claude-fable-5-2 requires extra usage credits on your plan.',
    isError: true,
  });

  const sharkAttempts = [];
  const sharkRes = await defaultRunClaude('Adversarial review', 'shark:credit-gate', {
    role: 'shark',
    env: { CRUCIBLE_AGENT_LIVE: '1' },
    processRunner: async ({ args }) => {
      sharkAttempts.push(args[args.indexOf('--model') + 1]);
      return {
        code: 1,
        terminal: 'closed',
        signal: null,
        timedOut: false,
        kill_status: null,
        stdout: creditGateStdout,
        stderr: '',
      };
    },
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
    policyResolver: () => ({ family: 'claude', model: 'claude-fable-5-2', effort: 'max' }),
  });
  assert.deepEqual(sharkAttempts, ['claude-fable-5-2']);
  assert.equal(sharkRes.rec.ok, false);
  assert.equal(sharkRes.rec.requested_model, 'claude-fable-5-2');

  const execAttempts = [];
  const execRes = await defaultRunClaude('Conversational helper', 'execute:credit-gate', {
    role: 'execute',
    env: { CRUCIBLE_AGENT_LIVE: '1' },
    processRunner: async ({ args }) => {
      execAttempts.push(args[args.indexOf('--model') + 1]);
      return {
        code: 1,
        terminal: 'closed',
        signal: null,
        timedOut: false,
        kill_status: null,
        stdout: creditGateStdout,
        stderr: '',
      };
    },
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
    policyResolver: () => ({ family: 'claude', model: 'claude-fable-5-2', effort: 'max' }),
  });
  assert.deepEqual(execAttempts, ['claude-fable-5-2', 'claude-opus-5-5', 'opus', 'sonnet']);
  assert.equal(execRes.rec.ok, false);
  assert.equal(execRes.rec.requested_model, 'claude-fable-5-2');
});

test('Dispatcher runAgent fails closed when a Claude verification seat returns claude-opus-5-5 instead of claude-fable-5-2', async () => {
  await assert.rejects(
    () => runAgent({
      prompt: 'Verify wave 1',
      role: 'shark',
      label: 'shark',
      fallback: false,
      routes: { shark: { driver: 'claude', model: 'claude-fable-5-2' } },
      runClaude: async () => ({
        text: '{"verdict":"PASS"}',
        rec: {
          ok: true,
          status: 'success',
          model_family: 'claude',
          family_attested: true,
          requested_model: 'claude-fable-5-2',
          model_served: 'claude-opus-5-5',
          model_attested: true,
        },
      }),
    }),
    (err) => err.seat_status === 'verification_fail_closed'
      && err.receipt?.attempts?.[0]?.error?.code === 'attestation_mismatch'
      && /claude-fable-5-2.*claude-opus-5-5/.test(err.receipt?.error?.message || '')
  );
});

test('Verification roles and TRIO_TIER=heavy pin claude-fable-5-2 even when provider_preferences.quality.claude holds sonnet or claude-opus-5-5', () => {
  const helpText = 'Usage: claude [options]\n  --effort <level>  Effort level (low, medium, high, max)\n';
  for (const configuredModel of ['sonnet', 'claude-opus-5-5']) {
    for (const role of ['shark', 'judge', 'review', 'refuter', 'verifier', 'adversarial']) {
      const resolved = resolveModelPolicy('claude', {
        force: true,
        role,
        tier: 'standard',
        settings: {
          coding_family: 'gemini',
          review_family: 'claude',
          default_cli: 'gemini',
          model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
          settings_revision: 5,
          provider_preferences: {
            quality: {
              claude: { model: configuredModel, effort: 'max' },
            },
          },
        },
        discoverer: () => ({ help: helpText }),
      });
      assert.equal(resolved.model, 'claude-fable-5-2', `role=${role} configured=${configuredModel} must pin claude-fable-5-2`);
      assert.equal(resolved.effort, 'max');
      assert.equal(resolved.selection_evidence, 'heavy_review_fable_pin');
    }

    const heavyExec = resolveModelPolicy('claude', {
      force: true,
      role: 'execute',
      tier: 'heavy',
      settings: {
        coding_family: 'claude',
        review_family: 'gemini',
        default_cli: 'claude',
        model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
        settings_revision: 5,
        provider_preferences: {
          quality: {
            claude: { model: configuredModel, effort: 'max' },
          },
        },
      },
      discoverer: () => ({ help: helpText }),
    });
    assert.equal(heavyExec.model, 'claude-fable-5-2');
    assert.equal(heavyExec.selection_evidence, 'heavy_review_fable_pin');
  }

  // Non-verification seat with explicit per-call model argument is still honored
  const explicitNonVerify = resolveModelPolicy('claude', {
    force: true,
    role: 'execute',
    tier: 'heavy',
    model: 'sonnet',
    settings: {
      coding_family: 'claude',
      review_family: 'gemini',
      default_cli: 'claude',
      model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
      settings_revision: 5,
    },
    discoverer: () => ({ help: helpText }),
  });
  assert.equal(explicitNonVerify.model, 'sonnet');
  assert.equal(explicitNonVerify.selection_evidence, 'explicit_call_model');
});

test('defaultRunClaude under TRIO_TIER=standard with role=shark forwards {role,label,model,tier} to policyResolver, pins claude-fable-5-2, normalizes dated Fable suffix, and rejects verification fallback_from_model bypass', async () => {
  const helpText = 'Usage: claude [options]\n  --effort <level>  Effort level (low, medium, high, max)\n';
  const forwardedPolicyArgs = [];
  const capturedProcessArgs = [];

  const withPolicyResolver = await defaultRunClaude('Audit wave under standard tier', 'shark:std-1', {
    role: 'shark',
    env: { CRUCIBLE_AGENT_LIVE: '1', TRIO_TIER: 'standard', CLAUDE_MODEL: 'sonnet' },
    processRunner: async ({ args }) => {
      capturedProcessArgs.push(args);
      return {
        code: 0,
        terminal: 'closed',
        signal: null,
        timedOut: false,
        kill_status: null,
        stdout: buildClaudeStreamJson({ servedModel: 'claude-fable-5-2-20261120', replyText: 'DATED_FABLE_OK' }),
        stderr: '',
      };
    },
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
    policyResolver: (fam, opts) => {
      forwardedPolicyArgs.push({ fam, opts });
      return resolveModelPolicy(fam, {
        ...opts,
        force: true,
        settings: {
          coding_family: 'gemini',
          review_family: 'claude',
          default_cli: 'gemini',
          model_policy: { mode: 'latest_supported', effort: 'highest_supported' },
          settings_revision: 9,
          provider_preferences: { quality: { claude: { model: 'sonnet', effort: 'max' } } },
        },
        discoverer: () => ({ help: helpText }),
      });
    },
  });

  assert.equal(forwardedPolicyArgs.length, 1);
  assert.equal(forwardedPolicyArgs[0].opts.role, 'shark');
  assert.equal(forwardedPolicyArgs[0].opts.label, 'shark:std-1');
  assert.equal(forwardedPolicyArgs[0].opts.tier, 'standard');
  assert.equal(withPolicyResolver.rec.ok, true);
  assert.equal(withPolicyResolver.rec.requested_model, 'claude-fable-5-2');
  assert.equal(withPolicyResolver.rec.model_served, 'claude-fable-5-2');
  assert.equal(withPolicyResolver.rec.model_attested, true);
  assert.ok(capturedProcessArgs[0].includes('claude-fable-5-2'));
  assert.ok(capturedProcessArgs[0].includes('{"switchModelsOnFlag":false}'));

  // Without policyResolver (direct processRunner seam under TRIO_TIER=standard + role=shark)
  const directArgs = [];
  const withoutResolver = await defaultRunClaude('Audit wave direct', 'shark:std-2', {
    role: 'shark',
    env: { CRUCIBLE_AGENT_LIVE: '1', TRIO_TIER: 'standard', CLAUDE_MODEL: 'sonnet' },
    processRunner: async ({ args }) => {
      directArgs.push(args);
      return {
        code: 0,
        terminal: 'closed',
        signal: null,
        timedOut: false,
        kill_status: null,
        stdout: buildClaudeStreamJson({ servedModel: 'claude-fable-5-2', replyText: 'DIRECT_FABLE_OK' }),
        stderr: '',
      };
    },
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
  });
  assert.equal(withoutResolver.rec.ok, true);
  assert.equal(withoutResolver.rec.requested_model, 'claude-fable-5-2');
  assert.equal(withoutResolver.rec.model_served, 'claude-fable-5-2');
  assert.ok(directArgs[0].includes('claude-fable-5-2'));
  assert.ok(directArgs[0].includes('{"switchModelsOnFlag":false}'));

  // fallback_from_model === 'claude-fable-5-2' MUST fail closed on verification seats, allowed ONLY on non-verification seats
  const forgedVerifyBypass = attestClaudeFableReceipt({
    ok: true,
    status: 'success',
    requested_model: 'claude-fable-5-2',
    fallback_from_model: 'claude-fable-5-2',
    model_served: 'sonnet',
    model_attested: true,
    label: 'shark:bypass-attempt',
  }, { role: 'shark', label: 'shark:bypass-attempt' });
  assert.equal(forgedVerifyBypass.ok, false);
  assert.equal(forgedVerifyBypass.status, 'attestation_mismatch');

  const legitConversationalFallback = attestClaudeFableReceipt({
    ok: true,
    status: 'success',
    requested_model: 'claude-fable-5-2',
    fallback_from_model: 'claude-fable-5-2',
    model_served: 'sonnet',
    model_attested: true,
    label: 'execute:w1',
  }, { role: 'execute', label: 'execute:w1' });
  assert.equal(legitConversationalFallback.ok, true);
});

test('defaultRunClaude passes --tools= when repairOnly is true or allowedTools is empty', async () => {
  const seenArgs = [];
  const stubRunner = async ({ args }) => {
    seenArgs.push(args);
    return {
      code: 0,
      terminal: 'closed',
      signal: null,
      timedOut: false,
      kill_status: null,
      stdout: buildClaudeStreamJson({ servedModel: 'claude-fable-5-2', replyText: '{}' }),
      stderr: '',
    };
  };

  await defaultRunClaude('Repair JSON only', 'judge:repair-1', {
    role: 'judge',
    repairOnly: true,
    env: { CRUCIBLE_AGENT_LIVE: '1', TRIO_TIER: 'standard' },
    processRunner: stubRunner,
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
  });

  await defaultRunClaude('Zero tools judge', 'judge:zero-tools-1', {
    role: 'judge',
    allowedTools: '',
    env: { CRUCIBLE_AGENT_LIVE: '1', TRIO_TIER: 'standard' },
    processRunner: stubRunner,
    preflightImpl: () => ({ ok: true, status: 'ready', subscription_auth: true }),
  });

  assert.equal(seenArgs.length, 2);
  assert.ok(seenArgs[0].includes('--tools='), 'repairOnly=true must pass --tools=');
  assert.ok(seenArgs[1].includes('--tools='), 'allowedTools="" must pass --tools=');
});
