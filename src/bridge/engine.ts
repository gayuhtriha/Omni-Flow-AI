import { ACCOUNT_TIER_SPECS, PROVIDER_META } from './presets';
import type {
  AccountProfileConfig,
  FleetEconomicsSummary,
  FrameworkId,
  HandoffMode,
  PipelineStep,
  ProviderConnectorStatus,
  ProviderId,
  RoutingPolicy,
  SpecializedSkill,
  StepExecutionRecord,
  StepRouteDecision,
} from './types';

const PROVIDER_ORDER: ProviderId[] = ['gemini', 'claude', 'openai'];

/**
 * Determines the concrete provider, model, and failover behavior for a single workflow step
 * based on user account profiles, server-side connector availability, and active routing policy.
 */
export function resolveStepRoute(
  step: PipelineStep,
  profiles: AccountProfileConfig[],
  connectors: ProviderConnectorStatus,
  policy: RoutingPolicy
): StepRouteDecision {
  const profileMap = new Map<ProviderId, AccountProfileConfig>(
    profiles.map((p) => [p.provider, p])
  );

  const requestedProfile = profileMap.get(step.provider);
  const requestedTierSpec = requestedProfile
    ? ACCOUNT_TIER_SPECS[step.provider][requestedProfile.selectedTier]
    : ACCOUNT_TIER_SPECS[step.provider].pro;

  const baseEstimatedTokens =
    step.handoffMode === 'mcp_compressed'
      ? 520
      : step.handoffMode === 'strict_json'
        ? 610
        : 780;

  const isRequestedEnabled = requestedProfile ? requestedProfile.enabled : true;
  const hasNativeConnector = Boolean(connectors[step.provider]);
  const monthlyCapTokensK = requestedTierSpec.monthlyBudgetTokensM * 1000;
  const usedK = requestedProfile ? requestedProfile.usedTokensMonthK : 0;
  const withinQuota = usedK + baseEstimatedTokens / 1000 <= monthlyCapTokensK;

  // 1. Cost-optimized policy: prefer fast/economy model if native connector is active,
  // or shift to an enabled free/economy connector when appropriate.
  if (policy === 'cost_optimized') {
    if (isRequestedEnabled && hasNativeConnector && withinQuota) {
      const economyModel = requestedProfile?.fallbackModel || PROVIDER_META[step.provider].fastModel;
      const shiftedModel = economyModel !== step.model;
      return {
        stepId: step.id,
        requestedProvider: step.provider,
        effectiveProvider: step.provider,
        effectiveModel: economyModel,
        routeMode: shiftedModel ? 'cost_tier_shift' : 'native',
        reason: shiftedModel
          ? `Mode Hemat Kuota mengaktifkan model efisien (${economyModel}) pada akun ${requestedTierSpec.label}`
          : `Eksekusi langsung melalui ${PROVIDER_META[step.provider].name} (${economyModel})`,
        estimatedTokens: Math.round(baseEstimatedTokens * 0.82),
        rpmLimit: requestedTierSpec.rpmLimit,
      };
    }
  }

  // 2. Direct native execution when enabled, within quota, and server key is present
  if (isRequestedEnabled && hasNativeConnector && withinQuota) {
    const chosenModel =
      policy === 'quality_first'
        ? requestedProfile?.preferredModel || PROVIDER_META[step.provider].defaultModel
        : step.model || requestedProfile?.preferredModel || PROVIDER_META[step.provider].defaultModel;

    return {
      stepId: step.id,
      requestedProvider: step.provider,
      effectiveProvider: step.provider,
      effectiveModel: chosenModel,
      routeMode: 'native',
      reason: `Konektor native ${PROVIDER_META[step.provider].name} aktif (${requestedTierSpec.label})`,
      estimatedTokens: baseEstimatedTokens,
      rpmLimit: requestedTierSpec.rpmLimit,
    };
  }

  // 3. Strict native policy never fails over across providers
  if (policy === 'strict_native') {
    const missingReason = !isRequestedEnabled
      ? `Akun ${PROVIDER_META[step.provider].name} dinonaktifkan pada Skema Akun.`
      : !withinQuota
        ? `Kuota bulanan akun ${PROVIDER_META[step.provider].name} telah mencapai batas skema.`
        : `Variabel server ${PROVIDER_META[step.provider].envVarName} belum dikonfigurasi di Settings > Secrets.`;

    return {
      stepId: step.id,
      requestedProvider: step.provider,
      effectiveProvider: step.provider,
      effectiveModel: step.model,
      routeMode: 'blocked',
      reason: `${missingReason} Mode Native Ketat menolak pengalihan lintas-vendor.`,
      estimatedTokens: 0,
      rpmLimit: requestedTierSpec.rpmLimit,
    };
  }

  // 4. Auto-failover across remaining enabled & connected providers
  for (const candidate of PROVIDER_ORDER) {
    if (candidate === step.provider) continue;
    const candidateProfile = profileMap.get(candidate);
    const candidateEnabled = candidateProfile ? candidateProfile.enabled : true;
    const candidateConnected = Boolean(connectors[candidate]);
    if (!candidateEnabled || !candidateConnected) continue;

    const candidateSpec = candidateProfile
      ? ACCOUNT_TIER_SPECS[candidate][candidateProfile.selectedTier]
      : ACCOUNT_TIER_SPECS[candidate].pro;
    const candidateCapK = candidateSpec.monthlyBudgetTokensM * 1000;
    const candidateUsedK = candidateProfile ? candidateProfile.usedTokensMonthK : 0;
    if (candidateUsedK + baseEstimatedTokens / 1000 > candidateCapK) continue;

    const targetModel =
      policy === 'cost_optimized'
        ? candidateProfile?.fallbackModel || PROVIDER_META[candidate].fastModel
        : candidateProfile?.preferredModel || PROVIDER_META[candidate].defaultModel;

    const triggerCause = !isRequestedEnabled
      ? `akun ${PROVIDER_META[step.provider].shortName} nonaktif`
      : !withinQuota
        ? `kuota ${PROVIDER_META[step.provider].shortName} penuh`
        : `${PROVIDER_META[step.provider].envVarName} belum disetel di server`;

    return {
      stepId: step.id,
      requestedProvider: step.provider,
      effectiveProvider: candidate,
      effectiveModel: targetModel,
      routeMode: 'failover_bridge',
      reason: `Failover otomatis (${triggerCause}) -> dijalankan melalui konektor aktif ${PROVIDER_META[candidate].name} (${targetModel})`,
      estimatedTokens: baseEstimatedTokens,
      rpmLimit: candidateSpec.rpmLimit,
    };
  }

  return {
    stepId: step.id,
    requestedProvider: step.provider,
    effectiveProvider: step.provider,
    effectiveModel: step.model,
    routeMode: 'blocked',
    reason:
      'Tidak ada konektor AI aktif yang memenuhi kuota pada server. Pastikan minimal satu kunci provider aktif di Settings > Secrets dan akun diaktifkan.',
    estimatedTokens: 0,
    rpmLimit: 0,
  };
}

/**
 * Serializes upstream agent outputs into a clean A2A / MCP Context Envelope for downstream steps.
 */
export function serializeMcpHandoffPayload(
  userPrompt: string,
  priorRecords: StepExecutionRecord[],
  handoffMode: HandoffMode
): string {
  if (priorRecords.length === 0) {
    return `TUGAS UTAMA PENGGUNA:\n${userPrompt.trim()}`;
  }

  if (handoffMode === 'mcp_compressed') {
    const compactSummaries = priorRecords.map((rec, idx) => {
      const trimmed =
        rec.outputText.length > 650
          ? `${rec.outputText.slice(0, 650).trim()}... [terkompresi MCP]`
          : rec.outputText.trim();
      return `[Artefak #${idx + 1} · ${PROVIDER_META[rec.effectiveProvider].shortName} · ${rec.role}]\n${trimmed}`;
    });
    return [
      `TUGAS UTAMA PENGGUNA:\n${userPrompt.trim()}`,
      `MEMORI BERSAMA MCP (TERKOMPRESI - ${priorRecords.length} TAHAP HULU):`,
      compactSummaries.join('\n\n'),
    ].join('\n\n');
  }

  if (handoffMode === 'strict_json') {
    const envelope = {
      protocol: 'MCP-A2A/2026.1',
      originalGoal: userPrompt.trim(),
      upstreamArtifacts: priorRecords.map((rec, idx) => ({
        stage: idx + 1,
        role: rec.role,
        sourcePlatform: PROVIDER_META[rec.requestedProvider].name,
        executedVia: `${PROVIDER_META[rec.effectiveProvider].name} (${rec.effectiveModel})`,
        findings: rec.outputText.slice(0, 900).trim(),
      })),
    };
    return JSON.stringify(envelope, null, 2);
  }

  const fullHistory = priorRecords
    .map(
      (rec, idx) =>
        `--- Keluaran Tahap ${idx + 1}: ${rec.stepTitle} (${rec.role} · ${PROVIDER_META[rec.effectiveProvider].name}) ---\n${rec.outputText.trim()}`
    )
    .join('\n\n');

  return `TUGAS UTAMA PENGGUNA:\n${userPrompt.trim()}\n\nRIWAYAT LENGKAP LINTAS-AGEN:\n${fullHistory}`;
}

/**
 * Builds the specialized multi-agent system instruction combining framework behavior,
 * step objective, handoff mode, and attached specialized skills.
 */
export function composeAgentSystemPrompt(
  step: PipelineStep,
  framework: FrameworkId,
  allSkills: SpecializedSkill[],
  totalSteps: number
): string {
  const attachedSkills = allSkills.filter((s) => step.skillIds.includes(s.id));

  const frameworkDirective: Record<FrameworkId, string> = {
    supervisor_hub:
      'Kerangka Kerja: Supervisor Hub-and-Spoke. Fokus penuh pada spesialisasi peran Anda agar mudah disatukan oleh pusat orkestrasi.',
    sequential_a2a:
      'Kerangka Kerja: Pipeline Sekuensial A2A. Bangun analisis Anda langsung di atas artefak agen hulu dan siapkan kontrak bersih bagi agen hilir.',
    consensus_verifier:
      'Kerangka Kerja: Konsensus & Verifikasi Silang. Uji ketajaman argumen, perbaiki kelemahan logika hulu, dan perjelas bukti pendukung.',
    adaptive_router:
      'Kerangka Kerja: Router Efisiensi Adaptif. Berikan solusi paling berdampak dengan struktur ringkas, padat, dan hemat token.',
  };

  const skillDirectives =
    attachedSkills.length > 0
      ? attachedSkills
          .map((s) => `- [${s.name}]: ${s.systemDirective} (${s.handoffRule})`)
          .join('\n')
      : '- Gunakan struktur analisis profesional, akurat, dan langsung dapat ditindaklanjuti.';

  const formatRule =
    step.handoffMode === 'strict_json'
      ? 'Susun respons dalam poin terstruktur yang tegas beserta blok ringkasan parameter kunci yang siap dipetakan ke sistem.'
      : 'Gunakan Bahasa Indonesia profesional yang jernih, terstruktur dalam poin bernomor atau subjudul singkat (maksimal 180-240 kata agar alur multi-agen tetap tajam dan responsif).';

  return [
    `Anda beroperasi di dalam SinergiAI Bridge sebagai Agen Tahap ${step.order} dari ${totalSteps}.`,
    `Peran Spesialis: ${step.role} (Node Target: ${PROVIDER_META[step.provider].name}).`,
    `Tujuan Tahap Ini: ${step.objective}`,
    frameworkDirective[framework],
    `Skill Khusus Aktif:\n${skillDirectives}`,
    `Aturan Format: ${formatRule}`,
  ].join('\n\n');
}

/**
 * Calculates aggregate RPM/TPM capacity, cost projections, and fleet readiness across all 3 accounts.
 */
export function calculateFleetEconomics(
  profiles: AccountProfileConfig[],
  connectors: ProviderConnectorStatus,
  activeBlueprint: { steps: PipelineStep[] },
  skills: SpecializedSkill[],
  policy: RoutingPolicy
): FleetEconomicsSummary {
  let totalRpmCapacity = 0;
  let totalTpmCapacity = 0;
  let activeProvidersCount = 0;
  let nativeConnectorsCount = 0;

  for (const profile of profiles) {
    if (connectors[profile.provider]) {
      nativeConnectorsCount += 1;
    }
    if (!profile.enabled) continue;
    activeProvidersCount += 1;
    const spec = ACCOUNT_TIER_SPECS[profile.provider][profile.selectedTier];
    totalRpmCapacity += spec.rpmLimit;
    totalTpmCapacity += spec.tpmLimit;
  }

  let estimatedRunCost = 0;
  let blockedSteps = 0;
  let bridgedSteps = 0;

  for (const step of activeBlueprint.steps) {
    const decision = resolveStepRoute(step, profiles, connectors, policy);
    if (decision.routeMode === 'blocked') {
      blockedSteps += 1;
      continue;
    }
    if (decision.routeMode === 'failover_bridge') {
      bridgedSteps += 1;
    }
    const effectiveProfile = profiles.find((p) => p.provider === decision.effectiveProvider);
    const tierSpec = effectiveProfile
      ? ACCOUNT_TIER_SPECS[decision.effectiveProvider][effectiveProfile.selectedTier]
      : ACCOUNT_TIER_SPECS[decision.effectiveProvider].pro;

    estimatedRunCost += (decision.estimatedTokens / 1000) * tierSpec.costPer1kTokensUsd;
  }

  // Calculate token savings from MCP compression and active optimizer skills
  const compressedStepsCount = activeBlueprint.steps.filter(
    (s) => s.handoffMode === 'mcp_compressed'
  ).length;
  const hasCompressorSkill = activeBlueprint.steps.some((s) =>
    s.skillIds.some((id) => {
      const sk = skills.find((item) => item.id === id);
      return sk && sk.tokenImpactPct < -15;
    })
  );

  const baseSavings =
    activeBlueprint.steps.length > 0
      ? Math.round((compressedStepsCount / activeBlueprint.steps.length) * 26)
      : 0;
  const tokenSavingsPct = Math.min(48, baseSavings + (hasCompressorSkill ? 14 : 0));

  let readinessStatus: FleetEconomicsSummary['readinessStatus'] = 'optimal';
  let readinessMessage =
    'Seluruh konektor native aktif dan kuota skema akun siap menjalankan orkestrasi penuh.';

  if (blockedSteps > 0) {
    readinessStatus = 'restricted';
    readinessMessage = `${blockedSteps} langkah terblokir oleh aturan rute saat ini. Aktifkan Failover Otomatis atau periksa konfigurasi akun.`;
  } else if (bridgedSteps > 0) {
    readinessStatus = 'bridged';
    readinessMessage = `Mode Jembatan Aktif: ${bridgedSteps} langkah dialihkan mulus melalui konektor server aktif tanpa hambatan alur kerja.`;
  }

  return {
    totalRpmCapacity,
    totalTpmCapacity,
    activeProvidersCount,
    nativeConnectorsCount,
    estimatedCostPerRunUsd: Number(estimatedRunCost.toFixed(4)),
    estimatedCostPer1000RunsUsd: Number((estimatedRunCost * 1000).toFixed(2)),
    tokenSavingsPct,
    readinessStatus,
    readinessMessage,
  };
}

export function validatePromptInput(prompt: string): { valid: boolean; error?: string } {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Masukkan deskripsi tugas atau skenario alur kerja terlebih dahulu sebelum menjalankan orkestrasi.',
    };
  }
  if (trimmed.length < 12) {
    return {
      valid: false,
      error: 'Deskripsi tugas terlalu singkat (minimal 12 karakter) agar multi-agen dapat memetakan konteks dengan akurat.',
    };
  }
  if (trimmed.length > 12000) {
    return {
      valid: false,
      error: 'Deskripsi tugas melebihi batas maksimum 12.000 karakter per eksekusi.',
    };
  }
  return { valid: true };
}

export function validateCustomSkillInput(input: {
  name: string;
  summary: string;
  systemDirective: string;
  handoffRule: string;
  targetProviders: ProviderId[];
}): { valid: boolean; error?: string } {
  if (!input.name.trim() || input.name.trim().length < 4) {
    return { valid: false, error: 'Nama skill wajib diisi minimal 4 karakter.' };
  }
  if (!input.summary.trim() || input.summary.trim().length < 10) {
    return { valid: false, error: 'Ringkasan fungsi skill wajib diisi minimal 10 karakter.' };
  }
  if (!input.systemDirective.trim() || input.systemDirective.trim().length < 15) {
    return {
      valid: false,
      error: 'Instruksi sistem agen wajib diisi minimal 15 karakter agar berdampak nyata pada eksekusi.',
    };
  }
  if (!input.handoffRule.trim()) {
    return { valid: false, error: 'Aturan handoff lintas-agen wajib diisi.' };
  }
  if (!Array.isArray(input.targetProviders) || input.targetProviders.length === 0) {
    return { valid: false, error: 'Pilih minimal satu platform AI target untuk skill ini.' };
  }
  return { valid: true };
}

export function validatePipelineStepInput(input: {
  title: string;
  role: string;
  objective: string;
}): { valid: boolean; error?: string } {
  if (!input.title.trim() || input.title.trim().length < 4) {
    return { valid: false, error: 'Judul langkah kerja wajib diisi minimal 4 karakter.' };
  }
  if (!input.role.trim() || input.role.trim().length < 4) {
    return { valid: false, error: 'Peran agen wajib diisi minimal 4 karakter.' };
  }
  if (!input.objective.trim() || input.objective.trim().length < 10) {
    return { valid: false, error: 'Tujuan eksekusi langkah wajib diisi minimal 10 karakter.' };
  }
  return { valid: true };
}
