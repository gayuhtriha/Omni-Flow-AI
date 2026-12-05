import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFleetEconomics,
  composeAgentSystemPrompt,
  resolveStepRoute,
  serializeMcpHandoffPayload,
  validateCustomSkillInput,
  validatePipelineStepInput,
  validatePromptInput,
} from './engine';
import {
  INITIAL_ACCOUNT_PROFILES,
  INITIAL_SKILLS,
  WORKFLOW_BLUEPRINTS,
} from './presets';
import type { ProviderConnectorStatus, StepExecutionRecord } from './types';

test('resolveStepRoute executes natively when requested provider connector is active', () => {
  const step = WORKFLOW_BLUEPRINTS[0].steps[1]; // Claude step
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: true,
    openai: true,
    checkedAt: '2026-12-04T20:00:00Z',
  };

  const decision = resolveStepRoute(
    step,
    INITIAL_ACCOUNT_PROFILES,
    connectors,
    'auto_failover'
  );

  assert.equal(decision.effectiveProvider, 'claude');
  assert.equal(decision.routeMode, 'native');
  assert.ok(decision.rpmLimit > 0);
});

test('resolveStepRoute transparently bridges to active Gemini connector when Claude secret is unset in auto_failover mode', () => {
  const step = WORKFLOW_BLUEPRINTS[0].steps[1]; // Claude step
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:00:00Z',
  };

  const decision = resolveStepRoute(
    step,
    INITIAL_ACCOUNT_PROFILES,
    connectors,
    'auto_failover'
  );

  assert.equal(decision.requestedProvider, 'claude');
  assert.equal(decision.effectiveProvider, 'gemini');
  assert.equal(decision.routeMode, 'failover_bridge');
  assert.match(decision.reason, /Failover otomatis/);
});

test('resolveStepRoute blocks execution in strict_native mode when target connector is unset', () => {
  const step = WORKFLOW_BLUEPRINTS[0].steps[2]; // OpenAI step
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:00:00Z',
  };

  const decision = resolveStepRoute(
    step,
    INITIAL_ACCOUNT_PROFILES,
    connectors,
    'strict_native'
  );

  assert.equal(decision.routeMode, 'blocked');
  assert.equal(decision.estimatedTokens, 0);
  assert.match(decision.reason, /OPENAI_API_KEY/);
});

test('resolveStepRoute shifts to economy model under cost_optimized policy', () => {
  const step = WORKFLOW_BLUEPRINTS[0].steps[0]; // Gemini step with gemini-4-hydrogen
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: true,
    openai: true,
    checkedAt: '2026-12-04T20:00:00Z',
  };

  const decision = resolveStepRoute(
    step,
    INITIAL_ACCOUNT_PROFILES,
    connectors,
    'cost_optimized'
  );

  assert.equal(decision.effectiveProvider, 'gemini');
  assert.equal(decision.effectiveModel, 'gemini-3.1-flash-lite');
  assert.equal(decision.routeMode, 'cost_tier_shift');
});

test('serializeMcpHandoffPayload formats structured JSON envelope when strict_json is selected', () => {
  const prior: StepExecutionRecord[] = [
    {
      stepId: 's1',
      stepTitle: 'Tahap Riset',
      role: 'Analis Riset',
      requestedProvider: 'gemini',
      effectiveProvider: 'gemini',
      effectiveModel: 'gemini-4-hydrogen',
      routeMode: 'native',
      routeNote: 'Native',
      handoffInputPreview: 'Awal',
      outputText: 'Temuan penting mengenai latensi database.',
      latencyMs: 900,
      inputTokens: 120,
      outputTokens: 200,
      appliedSkillNames: [],
      status: 'completed',
    },
  ];

  const payload = serializeMcpHandoffPayload(
    'Optimalkan arsitektur database',
    prior,
    'strict_json'
  );
  const parsed = JSON.parse(payload);
  assert.equal(parsed.protocol, 'MCP-A2A/2026.1');
  assert.equal(parsed.upstreamArtifacts.length, 1);
  assert.equal(parsed.upstreamArtifacts[0].role, 'Analis Riset');
});

test('composeAgentSystemPrompt injects attached specialized skills and role directives', () => {
  const step = WORKFLOW_BLUEPRINTS[0].steps[0];
  const prompt = composeAgentSystemPrompt(
    step,
    'supervisor_hub',
    INITIAL_SKILLS,
    3
  );

  assert.match(prompt, /Tahap 1 dari 3/);
  assert.match(prompt, /Dekomposisi Tugas DAG Orkestrator/);
  assert.match(prompt, /Normalisasi Konteks Protokol MCP/);
});

test('calculateFleetEconomics computes capacity, bridged status, and token savings accurately', () => {
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:00:00Z',
  };

  const summary = calculateFleetEconomics(
    INITIAL_ACCOUNT_PROFILES,
    connectors,
    WORKFLOW_BLUEPRINTS[0],
    INITIAL_SKILLS,
    'auto_failover'
  );

  assert.equal(summary.activeProvidersCount, 3);
  assert.equal(summary.nativeConnectorsCount, 1);
  assert.equal(summary.readinessStatus, 'bridged');
  assert.ok(summary.totalRpmCapacity > 800);
  assert.ok(summary.tokenSavingsPct > 0);
});

test('form validators reject empty or invalid inputs without silent fallback', () => {
  assert.equal(validatePromptInput('   ').valid, false);
  assert.equal(validatePromptInput('Pendek').valid, false);
  assert.equal(
    validatePromptInput('Rancang integrasi multi-agen untuk laporan keuangan otomatis').valid,
    true
  );

  assert.equal(
    validateCustomSkillInput({
      name: 'AB',
      summary: 'Ringkasan memadai untuk skill',
      systemDirective: 'Instruksi sistem lengkap minimal lima belas karakter',
      handoffRule: 'Kirim JSON',
      targetProviders: ['gemini'],
    }).valid,
    false
  );

  assert.equal(
    validateCustomSkillInput({
      name: 'Auditor Kontrak API',
      summary: 'Memvalidasi konsistensi endpoint OpenAPI 3.1 lintas layanan',
      systemDirective: 'Periksa skema request/response, kode status HTTP, dan autentikasi Bearer.',
      handoffRule: 'Teruskan daftar endpoint tervalidasi ke tahap implementasi.',
      targetProviders: ['gemini', 'claude'],
    }).valid,
    true
  );

  assert.equal(
    validatePipelineStepInput({
      title: 'T1',
      role: 'Analis',
      objective: 'Tujuan valid yang cukup panjang',
    }).valid,
    false
  );
});
