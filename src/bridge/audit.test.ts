import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateSystemAudit,
  generateAuditJson,
  generateAuditMarkdown,
} from './audit';
import {
  INITIAL_ACCOUNT_PROFILES,
  INITIAL_SKILLS,
  INITIAL_TRACES,
  WORKFLOW_BLUEPRINTS,
} from './presets';
import type { ProviderConnectorStatus } from './types';

test('evaluateSystemAudit reports ready_bridged with 0 action_needed when only Gemini connector is active under auto_failover', () => {
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:30:00Z',
  };

  const report = evaluateSystemAudit({
    profiles: INITIAL_ACCOUNT_PROFILES,
    connectors,
    activeBlueprint: WORKFLOW_BLUEPRINTS[0],
    skills: INITIAL_SKILLS,
    routingPolicy: 'auto_failover',
    traces: INITIAL_TRACES,
    nowIso: '2026-12-04T20:30:00.000Z',
  });

  assert.equal(report.overallPosture, 'ready_bridged');
  assert.equal(report.counts.actionNeeded, 0);
  assert.equal(report.counts.bridged, 1);
  assert.equal(report.pillarStats.length, 4);
  assert.ok(report.counts.passed >= 12);
});

test('evaluateSystemAudit flags action_needed when strict_native is selected without third-party credentials', () => {
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:30:00Z',
  };

  const report = evaluateSystemAudit({
    profiles: INITIAL_ACCOUNT_PROFILES,
    connectors,
    activeBlueprint: WORKFLOW_BLUEPRINTS[0],
    skills: INITIAL_SKILLS,
    routingPolicy: 'strict_native',
    traces: INITIAL_TRACES,
  });

  assert.equal(report.overallPosture, 'needs_attention');
  assert.ok(report.counts.actionNeeded >= 2);
});

test('evaluateSystemAudit detects high monthly token usage (>80%) in kuota_token pillar', () => {
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: true,
    openai: true,
    checkedAt: '2026-12-04T20:30:00Z',
  };

  const stressedProfiles = INITIAL_ACCOUNT_PROFILES.map((p) =>
    p.provider === 'gemini' ? { ...p, usedTokensMonthK: 110000 } : p
  );

  const report = evaluateSystemAudit({
    profiles: stressedProfiles,
    connectors,
    activeBlueprint: WORKFLOW_BLUEPRINTS[0],
    skills: INITIAL_SKILLS,
    routingPolicy: 'auto_failover',
    traces: INITIAL_TRACES,
  });

  const quotaCheck = report.checks.find((c) => c.code === 'TOK-02');
  assert.ok(quotaCheck);
  assert.equal(quotaCheck.status, 'action_needed');
});

test('generateAuditMarkdown and generateAuditJson serialize complete 4-pillar audit cleanly', () => {
  const connectors: ProviderConnectorStatus = {
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: '2026-12-04T20:30:00Z',
  };

  const report = evaluateSystemAudit({
    profiles: INITIAL_ACCOUNT_PROFILES,
    connectors,
    activeBlueprint: WORKFLOW_BLUEPRINTS[0],
    skills: INITIAL_SKILLS,
    routingPolicy: 'auto_failover',
    traces: INITIAL_TRACES,
    nowIso: '2026-12-04T20:30:00.000Z',
  });

  const md = generateAuditMarkdown(report);
  assert.match(md, /# Laporan Audit Sistem/);
  assert.match(md, /SEC-01/);
  assert.match(md, /ORC-01/);
  assert.match(md, /TOK-01/);
  assert.match(md, /MCP-01/);

  const jsonStr = generateAuditJson(report);
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.reportId, 'AUD-20261204-14');
  assert.equal(parsed.checks.length, 14);
});
