/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Cpu,
  GitBranch,
  Layers,
  Menu,
  Moon,
  Network,
  Play,
  Settings2,
  Sun,
  X,
} from 'lucide-react';
import {
  ACCOUNT_TIER_SPECS,
  INITIAL_ACCOUNT_PROFILES,
  INITIAL_SKILLS,
  INITIAL_TRACES,
  PROVIDER_META,
  WORKFLOW_BLUEPRINTS,
} from './bridge/presets';
import {
  calculateFleetEconomics,
  composeAgentSystemPrompt,
  resolveStepRoute,
  serializeMcpHandoffPayload,
  validatePromptInput,
} from './bridge/engine';
import type {
  AccountProfileConfig,
  ExecutionTrace,
  PipelineStep,
  ProviderConnectorStatus,
  ProviderId,
  RoutingPolicy,
  SpecializedSkill,
  StepExecutionRecord,
  WorkflowBlueprint,
} from './bridge/types';
import { TopologyCanvas } from './components/TopologyCanvas';
import { OrchestratorStudio } from './components/OrchestratorStudio';
import { WorkflowBuilderView } from './components/WorkflowBuilderView';
import { SkillsCatalogView } from './components/SkillsCatalogView';
import { AccountMatrixView } from './components/AccountMatrixView';
import { AuditReportView } from './components/AuditReportView';

type ActiveSection = 'orchestrator' | 'builder' | 'skills' | 'accounts' | 'audit';

const SECTION_META: Record<ActiveSection, { label: string; breadcrumb: string }> = {
  orchestrator: {
    label: 'Topologi & Orkestrator',
    breadcrumb: 'Ruang Kerja / Topologi & Orkestrator',
  },
  builder: {
    label: 'Perancang Alur Kerja',
    breadcrumb: 'Ruang Kerja / Perancang Alur Kerja',
  },
  skills: {
    label: 'Skill Multi-Agen',
    breadcrumb: 'Ruang Kerja / Skill Multi-Agen',
  },
  accounts: {
    label: 'Skema Akun & Jejak',
    breadcrumb: 'Ruang Kerja / Skema Akun & Jejak',
  },
  audit: {
    label: 'Laporan Audit',
    breadcrumb: 'Ruang Kerja / Laporan Audit',
  },
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('orchestrator');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  // Core Multi-Agent Bridge State
  const [blueprints, setBlueprints] = useState<WorkflowBlueprint[]>(WORKFLOW_BLUEPRINTS);
  const [activeBlueprintId, setActiveBlueprintId] = useState<string>(WORKFLOW_BLUEPRINTS[0].id);
  const [prompt, setPrompt] = useState<string>(WORKFLOW_BLUEPRINTS[0].samplePrompt);
  const [routingPolicy, setRoutingPolicy] = useState<RoutingPolicy>('auto_failover');
  const [profiles, setProfiles] = useState<AccountProfileConfig[]>(INITIAL_ACCOUNT_PROFILES);
  const [skills, setSkills] = useState<SpecializedSkill[]>(INITIAL_SKILLS);
  const [traces, setTraces] = useState<ExecutionTrace[]>(INITIAL_TRACES);

  const [connectors, setConnectors] = useState<ProviderConnectorStatus>({
    gemini: true,
    claude: false,
    openai: false,
    checkedAt: new Date().toISOString(),
  });

  // Live Execution State
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [activeStepProvider, setActiveStepProvider] = useState<ProviderId | null>(null);
  const [liveStepRecords, setLiveStepRecords] = useState<StepExecutionRecord[]>([]);
  const [executionError, setExecutionError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchConnectorStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/bridge/status');
      if (!res.ok) return;
      const data = (await res.json()) as ProviderConnectorStatus;
      setConnectors(data);
    } catch {
      // Preserve existing state if offline
    }
  }, []);

  useEffect(() => {
    fetchConnectorStatus();
  }, [fetchConnectorStatus]);

  const activeBlueprint = useMemo(
    () => blueprints.find((b) => b.id === activeBlueprintId) ?? blueprints[0],
    [blueprints, activeBlueprintId]
  );

  const fleetSummary = useMemo(
    () =>
      calculateFleetEconomics(
        profiles,
        connectors,
        activeBlueprint,
        skills,
        routingPolicy
      ),
    [profiles, connectors, activeBlueprint, skills, routingPolicy]
  );

  const handleSelectBlueprint = (id: string) => {
    setActiveBlueprintId(id);
    const found = blueprints.find((b) => b.id === id);
    if (found) {
      setPrompt(found.samplePrompt);
      setLiveStepRecords([]);
      setExecutionError(null);
    }
  };

  const handleUpdateSteps = (nextSteps: PipelineStep[]) => {
    setBlueprints((prev) =>
      prev.map((bp) =>
        bp.id === activeBlueprint.id ? { ...bp, steps: nextSteps } : bp
      )
    );
  };

  const handleAddCustomSkill = (newSkill: SpecializedSkill) => {
    setSkills((prev) => [newSkill, ...prev]);
    // Automatically attach to the final step of the active blueprint so it takes immediate effect
    setBlueprints((prev) =>
      prev.map((bp) => {
        if (bp.id !== activeBlueprint.id || bp.steps.length === 0) return bp;
        const updatedSteps = bp.steps.map((st, idx) =>
          idx === bp.steps.length - 1
            ? { ...st, skillIds: [...st.skillIds, newSkill.id] }
            : st
        );
        return { ...bp, steps: updatedSteps };
      })
    );
  };

  const handleToggleSkillAcrossBlueprint = (skillId: string) => {
    const isCurrentlyAttached = activeBlueprint.steps.some((st) =>
      st.skillIds.includes(skillId)
    );
    setBlueprints((prev) =>
      prev.map((bp) => {
        if (bp.id !== activeBlueprint.id) return bp;
        const updatedSteps = bp.steps.map((st) => ({
          ...st,
          skillIds: isCurrentlyAttached
            ? st.skillIds.filter((id) => id !== skillId)
            : [...st.skillIds, skillId],
        }));
        return { ...bp, steps: updatedSteps };
      })
    );
  };

  const handleUpdateProfile = (
    provider: ProviderId,
    patch: Partial<AccountProfileConfig>
  ) => {
    setProfiles((prev) =>
      prev.map((p) => (p.provider === provider ? { ...p, ...patch } : p))
    );
  };

  const runOrchestration = async () => {
    const promptCheck = validatePromptInput(prompt);
    if (!promptCheck.valid) {
      setActiveSection('orchestrator');
      setExecutionError(promptCheck.error || 'Deskripsi tugas belum valid.');
      return;
    }

    setActiveSection('orchestrator');
    setIsExecuting(true);
    setExecutionError(null);
    setLiveStepRecords([]);
    setCurrentStepIndex(0);

    const completedSteps: StepExecutionRecord[] = [];
    const runStart = Date.now();
    let usedFailover = false;

    try {
      for (let i = 0; i < activeBlueprint.steps.length; i++) {
        const step = activeBlueprint.steps[i];
        setCurrentStepIndex(i);
        setActiveStepProvider(step.provider);

        const route = resolveStepRoute(step, profiles, connectors, routingPolicy);
        if (route.routeMode === 'blocked') {
          throw new Error(route.reason);
        }
        if (route.routeMode === 'failover_bridge') {
          usedFailover = true;
        }

        const handoffPayload = serializeMcpHandoffPayload(
          prompt,
          completedSteps,
          step.handoffMode
        );
        const systemInstruction = composeAgentSystemPrompt(
          step,
          activeBlueprint.framework,
          skills,
          activeBlueprint.steps.length
        );

        const res = await fetch('/api/bridge/execute-step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            effectiveProvider: route.effectiveProvider,
            effectiveModel: route.effectiveModel,
            systemInstruction,
            handoffPayload,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Gagal menjalankan tahap ${step.title}.`);
        }

        const appliedSkillNames = skills
          .filter((s) => step.skillIds.includes(s.id))
          .map((s) => s.name);

        const record: StepExecutionRecord = {
          stepId: step.id,
          stepTitle: step.title,
          role: step.role,
          requestedProvider: step.provider,
          effectiveProvider: route.effectiveProvider,
          effectiveModel: data.executedModel || route.effectiveModel,
          routeMode: route.routeMode,
          routeNote: route.reason,
          handoffInputPreview: handoffPayload,
          outputText: data.outputText,
          latencyMs: data.latencyMs,
          inputTokens: data.inputTokens,
          outputTokens: data.outputTokens,
          appliedSkillNames,
          status: 'completed',
        };

        completedSteps.push(record);
        setLiveStepRecords([...completedSteps]);
      }

      // Synthesize final unified deliverable via active orchestrator connector
      const synthStep: PipelineStep = {
        id: 'synth',
        order: 99,
        title: 'Sintesis Orkestrator',
        role: 'Pusat Orkestrator',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        handoffMode: 'mcp_compressed',
        skillIds: [],
        objective: 'Sintesis akhir',
      };
      const synthRoute = resolveStepRoute(
        synthStep,
        profiles,
        connectors,
        routingPolicy === 'strict_native' ? 'auto_failover' : routingPolicy
      );

      let finalSynthesisText = completedSteps[completedSteps.length - 1]?.outputText ?? '';
      let synthTokens = 0;

      if (synthRoute.routeMode !== 'blocked') {
        const synthRes = await fetch('/api/bridge/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: synthRoute.effectiveProvider,
            model: synthRoute.effectiveModel,
            prompt,
            stepSummaries: completedSteps.map((rec) => ({
              role: rec.role,
              provider: PROVIDER_META[rec.requestedProvider].name,
              output: rec.outputText,
            })),
          }),
        });
        if (synthRes.ok) {
          const synthData = await synthRes.json();
          finalSynthesisText = synthData.synthesisText || finalSynthesisText;
          synthTokens = synthData.totalTokens || 0;
        }
      }

      const totalTokens =
        completedSteps.reduce((acc, r) => acc + r.inputTokens + r.outputTokens, 0) +
        synthTokens;

      // Increment simulated account monthly usage counters realistically
      setProfiles((prev) =>
        prev.map((prof) => {
          const consumedByProvider = completedSteps
            .filter((r) => r.effectiveProvider === prof.provider)
            .reduce((sum, r) => sum + r.inputTokens + r.outputTokens, 0);
          if (consumedByProvider === 0) return prof;
          return {
            ...prof,
            usedTokensMonthK: Number(
              (prof.usedTokensMonthK + consumedByProvider / 1000).toFixed(2)
            ),
          };
        })
      );

      const estimatedCost = completedSteps.reduce((sum, rec) => {
        const prof = profiles.find((p) => p.provider === rec.effectiveProvider);
        const tierSpec = prof
          ? ACCOUNT_TIER_SPECS[rec.effectiveProvider][prof.selectedTier]
          : ACCOUNT_TIER_SPECS[rec.effectiveProvider].pro;
        return sum + ((rec.inputTokens + rec.outputTokens) / 1000) * tierSpec.costPer1kTokensUsd;
      }, 0);

      const newTrace: ExecutionTrace = {
        id: `trace-${Date.now()}`,
        timestamp: new Date().toISOString(),
        blueprintName: activeBlueprint.name,
        framework: activeBlueprint.framework,
        frameworkLabel: activeBlueprint.frameworkLabel,
        routingPolicy,
        prompt,
        status: usedFailover ? 'completed_with_failover' : 'completed',
        totalLatencyMs: Date.now() - runStart,
        totalTokens,
        estimatedCostUsd: Number(estimatedCost.toFixed(4)),
        steps: completedSteps,
        finalSynthesis: finalSynthesisText,
      };

      setTraces((prev) => [newTrace, ...prev]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Terjadi kegagalan saat menjalankan orkestrasi multi-agen.';
      setExecutionError(msg);
    } finally {
      setIsExecuting(false);
      setActiveStepProvider(null);
    }
  };

  const latestTrace = traces[0] ?? null;

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'orchestrator', label: 'Topologi & Orkestrator', icon: Network },
    { id: 'builder', label: 'Perancang Alur Kerja', icon: GitBranch },
    { id: 'skills', label: 'Skill Multi-Agen', icon: Cpu },
    { id: 'accounts', label: 'Skema Akun & Jejak', icon: Settings2 },
    { id: 'audit', label: 'Laporan Audit', icon: ClipboardCheck },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Left Workspace Sidebar (260px) */}
      <aside
        aria-label="Navigasi utama ruang kerja"
        className="hidden lg:flex lg:flex-col lg:w-[264px] lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800"
      >
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('orchestrator');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap shrink-0"
          >
            SinergiAI Bridge
          </a>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Connected Fleet Summary in Sidebar Footer */}
        <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            Status Jembatan 3 Platform
          </div>
          <div className="space-y-2 text-slate-600 dark:text-slate-400">
            {(['gemini', 'claude', 'openai'] as ProviderId[]).map((prov) => {
              const prof = profiles.find((p) => p.provider === prov);
              const enabled = prof?.enabled ?? true;
              const native = connectors[prov];
              return (
                <div key={prov} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {PROVIDER_META[prov].shortName}
                  </span>
                  <span className="text-[11px] tabular-nums">
                    {!enabled
                      ? 'Nonaktif'
                      : native
                        ? 'Native Aktif'
                        : 'Jembatan Aktif'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-500 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
            Protokol A2A &amp; Bus Memori MCP menyatukan konteks lintas akun tanpa kehilangan riwayat.
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between z-10">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold font-display text-slate-900 dark:text-slate-100">
                  SinergiAI Bridge
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (3_saas_dashboard.md: Breadcrumb left, primary CTA + theme/profile right) */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
              {SECTION_META[activeSection].breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              disabled={isExecuting}
              onClick={runOrchestration}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExecuting ? 'Mengeksekusi...' : 'Eksekusi Pipeline Aktif'}</span>
            </button>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
              {!avatarLoadError ? (
                <img
                  src="/src/assets/images/avatar_orchestrator_lead_1796443674074.jpg"
                  alt="Profil Arsitek Orkestrasi"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarLoadError(true)}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center">
                  AR
                </div>
              )}
              <div className="text-xs leading-tight">
                <div className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  Arsitek Sistem
                </div>
                <div className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Multi-Account Hub
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-[1360px] w-full mx-auto space-y-6">
          {/* Page Intro & Fleet Metric Strip */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden no-print">
            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800">
              <div className="max-w-3xl">
                <h1
                  className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Jembatan Otomatisasi Alur Kerja Google Gemini, Anthropic Claude &amp; OpenAI
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {fleetSummary.readinessMessage}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setActiveSection(
                      activeSection === 'audit' ? 'orchestrator' : 'audit'
                    )
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {activeSection === 'audit' ? (
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {activeSection === 'audit'
                      ? 'Kembali ke Topologi & Studio'
                      : 'Buka Laporan Audit'}
                  </span>
                </button>
              </div>
            </div>

            {/* 4-Column Structured KPI Strip (Tabular Numerals, Flat Dividers) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
              <div className="p-4 sm:px-6">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Node Platform Aktif
                </div>
                <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {fleetSummary.activeProvidersCount} / 3 Platform
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {fleetSummary.nativeConnectorsCount} konektor server terdeteksi
                </div>
              </div>

              <div className="p-4 sm:px-6">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Kapasitas Throughput Gabungan
                </div>
                <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {fleetSummary.totalRpmCapacity.toLocaleString('id-ID')} RPM
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {(fleetSummary.totalTpmCapacity / 1000000).toFixed(2)}M token/menit
                </div>
              </div>

              <div className="p-4 sm:px-6">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Penghematan Konteks MCP
                </div>
                <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {fleetSummary.tokenSavingsPct}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Deduplikasi artefak handoff lintas-agen
                </div>
              </div>

              <div className="p-4 sm:px-6">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Estimasi Biaya 1.000 Eksekusi
                </div>
                <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  ${fleetSummary.estimatedCostPer1000RunsUsd.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  ~${fleetSummary.estimatedCostPerRunUsd.toFixed(4)} per alur kerja
                </div>
              </div>
            </div>
          </div>

          {/* Active Workspace View */}
          {activeSection === 'orchestrator' && (
            <div className="space-y-6">
              <TopologyCanvas
                profiles={profiles}
                connectors={connectors}
                activeStepProvider={activeStepProvider}
                isExecuting={isExecuting}
                onRefreshConnectors={fetchConnectorStatus}
              />

              <OrchestratorStudio
                blueprints={blueprints}
                activeBlueprintId={activeBlueprint.id}
                onSelectBlueprint={handleSelectBlueprint}
                prompt={prompt}
                onChangePrompt={setPrompt}
                routingPolicy={routingPolicy}
                onChangeRoutingPolicy={setRoutingPolicy}
                profiles={profiles}
                connectors={connectors}
                skills={skills}
                isExecuting={isExecuting}
                currentStepIndex={currentStepIndex}
                liveStepRecords={liveStepRecords}
                latestTrace={latestTrace}
                executionError={executionError}
                onRunWorkflow={runOrchestration}
                onOpenBuilder={() => setActiveSection('builder')}
              />
            </div>
          )}

          {activeSection === 'builder' && (
            <WorkflowBuilderView
              blueprint={activeBlueprint}
              skills={skills}
              onUpdateSteps={handleUpdateSteps}
              onLaunchInStudio={() => setActiveSection('orchestrator')}
            />
          )}

          {activeSection === 'skills' && (
            <SkillsCatalogView
              skills={skills}
              activeBlueprint={activeBlueprint}
              onAddCustomSkill={handleAddCustomSkill}
              onToggleSkillAcrossBlueprint={handleToggleSkillAcrossBlueprint}
            />
          )}

          {activeSection === 'accounts' && (
            <AccountMatrixView
              profiles={profiles}
              connectors={connectors}
              routingPolicy={routingPolicy}
              activeBlueprint={activeBlueprint}
              traces={traces}
              onUpdateProfile={handleUpdateProfile}
              onChangeRoutingPolicy={setRoutingPolicy}
              onJumpToStudio={() => setActiveSection('orchestrator')}
            />
          )}

          {activeSection === 'audit' && (
            <AuditReportView
              profiles={profiles}
              connectors={connectors}
              activeBlueprint={activeBlueprint}
              skills={skills}
              routingPolicy={routingPolicy}
              traces={traces}
              onConnectorsUpdated={setConnectors}
              onChangeRoutingPolicy={setRoutingPolicy}
            />
          )}
        </main>

        <footer className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 max-w-[1360px] w-full mx-auto">
          <span>SinergiAI Bridge · Orkestrasi Multi-Agen Google Gemini, Anthropic Claude &amp; OpenAI</span>
          <span>Protokol Konteks Terpadu A2A &amp; MCP</span>
        </footer>
      </div>
    </div>
  );
}
