export type ProviderId = 'gemini' | 'claude' | 'openai';

export type AccountTier = 'free' | 'pro' | 'team' | 'enterprise';

export type RoutingPolicy =
  | 'auto_failover'
  | 'cost_optimized'
  | 'quality_first'
  | 'strict_native';

export type FrameworkId =
  | 'supervisor_hub'
  | 'sequential_a2a'
  | 'consensus_verifier'
  | 'adaptive_router';

export type HandoffMode = 'full_context' | 'mcp_compressed' | 'strict_json';

export interface ProviderConnectorStatus {
  gemini: boolean;
  claude: boolean;
  openai: boolean;
  checkedAt: string;
}

export interface TierSpec {
  tier: AccountTier;
  label: string;
  audience: string;
  rpmLimit: number;
  tpmLimit: number;
  contextWindowK: number;
  monthlyBudgetTokensM: number;
  costPer1kTokensUsd: number;
  priorityLevel: string;
}

export interface AccountProfileConfig {
  provider: ProviderId;
  providerName: string;
  selectedTier: AccountTier;
  accountAlias: string;
  preferredModel: string;
  fallbackModel: string;
  usedTokensMonthK: number;
  enabled: boolean;
}

export interface SpecializedSkill {
  id: string;
  name: string;
  category: 'orchestrator' | 'bridge_mcp' | 'verifier' | 'optimizer' | 'guardrail';
  categoryLabel: string;
  targetProviders: ProviderId[];
  summary: string;
  systemDirective: string;
  handoffRule: string;
  tokenImpactPct: number;
  activeByDefault: boolean;
  isCustom?: boolean;
}

export interface PipelineStep {
  id: string;
  order: number;
  title: string;
  role: string;
  provider: ProviderId;
  model: string;
  handoffMode: HandoffMode;
  skillIds: string[];
  objective: string;
}

export interface WorkflowBlueprint {
  id: string;
  name: string;
  framework: FrameworkId;
  frameworkLabel: string;
  summary: string;
  samplePrompt: string;
  steps: PipelineStep[];
}

export interface CommunicationLink {
  id: string;
  sourceNode: 'orchestrator' | 'gemini' | 'claude' | 'openai' | 'mcp_bus';
  targetNode: 'orchestrator' | 'gemini' | 'claude' | 'openai' | 'mcp_bus';
  label: string;
  protocol: 'A2A Direct' | 'MCP Context Bus' | 'Supervisor Dispatch' | 'Verifier Loop';
  payloadFormat: string;
  compressionRatio: string;
  description: string;
  sampleEnvelope: string;
}

export interface StepRouteDecision {
  stepId: string;
  requestedProvider: ProviderId;
  effectiveProvider: ProviderId;
  effectiveModel: string;
  routeMode: 'native' | 'failover_bridge' | 'cost_tier_shift' | 'blocked';
  reason: string;
  estimatedTokens: number;
  rpmLimit: number;
}

export interface StepExecutionRecord {
  stepId: string;
  stepTitle: string;
  role: string;
  requestedProvider: ProviderId;
  effectiveProvider: ProviderId;
  effectiveModel: string;
  routeMode: 'native' | 'failover_bridge' | 'cost_tier_shift';
  routeNote: string;
  handoffInputPreview: string;
  outputText: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  appliedSkillNames: string[];
  status: 'completed' | 'error';
}

export interface ExecutionTrace {
  id: string;
  timestamp: string;
  blueprintName: string;
  framework: FrameworkId;
  frameworkLabel: string;
  routingPolicy: RoutingPolicy;
  prompt: string;
  status: 'completed' | 'completed_with_failover' | 'failed';
  totalLatencyMs: number;
  totalTokens: number;
  estimatedCostUsd: number;
  steps: StepExecutionRecord[];
  finalSynthesis: string;
  errorMessage?: string;
}

export interface FleetEconomicsSummary {
  totalRpmCapacity: number;
  totalTpmCapacity: number;
  activeProvidersCount: number;
  nativeConnectorsCount: number;
  estimatedCostPerRunUsd: number;
  estimatedCostPer1000RunsUsd: number;
  tokenSavingsPct: number;
  readinessStatus: 'optimal' | 'bridged' | 'restricted';
  readinessMessage: string;
}
