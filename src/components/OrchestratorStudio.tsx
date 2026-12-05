import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Play,
  RotateCcw,
} from 'lucide-react';
import { PROVIDER_META } from '../bridge/presets';
import { resolveStepRoute, validatePromptInput } from '../bridge/engine';
import type {
  AccountProfileConfig,
  ExecutionTrace,
  ProviderConnectorStatus,
  RoutingPolicy,
  SpecializedSkill,
  StepExecutionRecord,
  WorkflowBlueprint,
} from '../bridge/types';

interface OrchestratorStudioProps {
  blueprints: WorkflowBlueprint[];
  activeBlueprintId: string;
  onSelectBlueprint: (id: string) => void;
  prompt: string;
  onChangePrompt: (val: string) => void;
  routingPolicy: RoutingPolicy;
  onChangeRoutingPolicy: (policy: RoutingPolicy) => void;
  profiles: AccountProfileConfig[];
  connectors: ProviderConnectorStatus;
  skills: SpecializedSkill[];
  isExecuting: boolean;
  currentStepIndex: number;
  liveStepRecords: StepExecutionRecord[];
  latestTrace: ExecutionTrace | null;
  executionError: string | null;
  onRunWorkflow: () => void;
  onOpenBuilder: () => void;
}

const ROUTING_POLICY_OPTIONS: Array<{ id: RoutingPolicy; label: string; hint: string }> = [
  {
    id: 'auto_failover',
    label: 'Failover Otomatis',
    hint: 'Mengalihkan mulus ke konektor aktif bila kunci/kuota salah satu vendor belum tersedia.',
  },
  {
    id: 'cost_optimized',
    label: 'Hemat Kuota',
    hint: 'Memprioritaskan model ringan berbiaya rendah untuk menghemat batas token bulanan.',
  },
  {
    id: 'quality_first',
    label: 'Kualitas Utama',
    hint: 'Memilih model penalaran utama pada setiap platform aktif.',
  },
  {
    id: 'strict_native',
    label: 'Native Ketat',
    hint: 'Wajib menggunakan kunci API asli tiap vendor tanpa pengalihan lintas-platform.',
  },
];

export const OrchestratorStudio: React.FC<OrchestratorStudioProps> = ({
  blueprints,
  activeBlueprintId,
  onSelectBlueprint,
  prompt,
  onChangePrompt,
  routingPolicy,
  onChangeRoutingPolicy,
  profiles,
  connectors,
  skills,
  isExecuting,
  currentStepIndex,
  liveStepRecords,
  latestTrace,
  executionError,
  onRunWorkflow,
  onOpenBuilder,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [expandedPayloads, setExpandedPayloads] = useState<Record<string, boolean>>({});

  const activeBlueprint =
    blueprints.find((b) => b.id === activeBlueprintId) ?? blueprints[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePromptInput(prompt);
    if (!check.valid) {
      setValidationError(check.error || 'Input tidak valid.');
      return;
    }
    setValidationError(null);
    onRunWorkflow();
  };

  const togglePayloadPreview = (stepId: string) => {
    setExpandedPayloads((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  const displayedRecords =
    isExecuting || liveStepRecords.length > 0
      ? liveStepRecords
      : latestTrace?.steps ?? [];

  const activePolicyHint =
    ROUTING_POLICY_OPTIONS.find((opt) => opt.id === routingPolicy)?.hint ?? '';

  return (
    <section
      aria-labelledby="studio-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="studio-heading"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Studio Eksekusi Multi-Agen &amp; Kerangka Kerja
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Pilih pola orkestrasi, periksa rute akun tiap tahap, lalu jalankan kolaborasi lintas Google Gemini, Claude, dan OpenAI.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenBuilder}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sesuaikan Langkah Pipeline</span>
        </button>
      </div>

      {/* Blueprint Framework Selector */}
      <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Kerangka langkah kerja multi-agen">
          {blueprints.map((bp) => {
            const selected = bp.id === activeBlueprint.id;
            return (
              <button
                key={bp.id}
                type="button"
                role="tab"
                aria-selected={selected}
                disabled={isExecuting}
                onClick={() => {
                  onSelectBlueprint(bp.id);
                  setValidationError(null);
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  selected
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {bp.frameworkLabel}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {activeBlueprint.name}
          </span>{' '}
          · {activeBlueprint.summary}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Left Column: Task Input + Pre-Flight Route Plan */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="orchestrator-prompt"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Instruksi Tugas Lintas-Platform
              </label>
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => {
                  onChangePrompt(activeBlueprint.samplePrompt);
                  setValidationError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Muat Contoh Skenario</span>
              </button>
            </div>
            <textarea
              id="orchestrator-prompt"
              rows={5}
              value={prompt}
              disabled={isExecuting}
              onChange={(e) => {
                onChangePrompt(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Jelaskan masalah teknis, analisis bisnis, atau alur kerja yang ingin diselesaikan bersama oleh Gemini, Claude, dan OpenAI..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {validationError && (
              <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </p>
            )}
          </div>

          {/* Routing Policy Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Kebijakan Rute &amp; Skema Akun
            </span>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Kebijakan rute multi-akun">
              {ROUTING_POLICY_OPTIONS.map((opt) => {
                const active = routingPolicy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isExecuting}
                    onClick={() => onChangeRoutingPolicy(opt.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-blue-600 bg-blue-50/80 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              {activePolicyHint}
            </p>
          </div>

          {/* Planned Step Execution Chain */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Rencana Rantai Agen ({activeBlueprint.steps.length} Tahap)
              </span>
              <span className="tabular-nums">Urutan Eksekusi</span>
            </div>

            <ol className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {activeBlueprint.steps.map((step, idx) => {
                const route = resolveStepRoute(step, profiles, connectors, routingPolicy);
                const stepSkills = skills.filter((s) => step.skillIds.includes(s.id));
                return (
                  <li key={step.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        0{idx + 1}. {step.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                        ~{route.estimatedTokens} tok
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      <span>{PROVIDER_META[step.provider].name}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{step.role}</span>
                      {route.routeMode === 'failover_bridge' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Jembatan ke {PROVIDER_META[route.effectiveProvider].shortName}
                          </span>
                        </>
                      )}
                      {route.routeMode === 'blocked' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-red-600 dark:text-red-400 font-medium">
                            Terblokir (Native Ketat)
                          </span>
                        </>
                      )}
                    </div>
                    {stepSkills.length > 0 && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-500">
                        Skill: {stepSkills.map((s) => s.name).join(' / ')}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          <button
            type="submit"
            disabled={isExecuting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isExecuting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>
                  Menjalankan Tahap {Math.min(currentStepIndex + 1, activeBlueprint.steps.length)} dari{' '}
                  {activeBlueprint.steps.length}...
                </span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Jalankan Orkestrasi Multi-Agen</span>
              </>
            )}
          </button>
        </form>

        {/* Right Column: Live Multi-Agent Output Stream & Synthesis */}
        <div className="lg:col-span-7 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Aliran Hasil Handoff &amp; Sintesis Terpadu
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isExecuting
                  ? 'Memproses pertukaran konteks antar-agen secara langsung...'
                  : latestTrace
                    ? `Menampilkan hasil eksekusi: ${latestTrace.blueprintName}`
                    : 'Siap menjalankan alur kerja pertama Anda.'}
              </p>
            </div>
            {latestTrace && !isExecuting && (
              <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>{latestTrace.totalTokens.toLocaleString('id-ID')} token</span>
                <span aria-hidden="true"> · </span>
                <span>{latestTrace.totalLatencyMs.toLocaleString('id-ID')} ms</span>
                <span aria-hidden="true"> · </span>
                <span>${latestTrace.estimatedCostUsd.toFixed(4)}</span>
              </div>
            )}
          </div>

          {executionError && (
            <div
              role="alert"
              className="p-4 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/40 text-sm text-red-800 dark:text-red-300 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Eksekusi Orkestrasi Terhenti</p>
                <p className="text-xs leading-relaxed">{executionError}</p>
              </div>
            </div>
          )}

          {/* Step Outputs */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {displayedRecords.map((rec, index) => {
              const isExpanded = Boolean(expandedPayloads[rec.stepId]);
              return (
                <article key={`${rec.stepId}-${index}`} className="py-4 first:pt-0 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        0{index + 1}. {rec.stepTitle}
                      </h4>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {PROVIDER_META[rec.requestedProvider].name}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{rec.role}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{rec.effectiveModel}</span>
                        {rec.routeMode === 'failover_bridge' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-amber-700 dark:text-amber-400">
                              Failover via {PROVIDER_META[rec.effectiveProvider].shortName}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{rec.latencyMs} ms</span>
                      <span aria-hidden="true"> · </span>
                      <span>{rec.inputTokens + rec.outputTokens} tok</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Rute: {rec.routeNote}
                  </p>

                  <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-lg">
                    {rec.outputText}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      {rec.appliedSkillNames.length > 0
                        ? `Skill diterapkan: ${rec.appliedSkillNames.join(' · ')}`
                        : 'Eksekusi standar tanpa skill tambahan'}
                    </span>

                    <button
                      type="button"
                      onClick={() => togglePayloadPreview(rec.stepId)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
                    >
                      <span>{isExpanded ? 'Sembunyikan Konteks Input' : 'Lihat Konteks Handoff'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <pre className="p-3 rounded-lg bg-slate-950 text-slate-200 text-[11px] font-mono whitespace-pre-wrap leading-relaxed">
                      {rec.handoffInputPreview}
                    </pre>
                  )}
                </article>
              );
            })}

            {/* Loading Skeleton for In-Flight Step */}
            {isExecuting && currentStepIndex < activeBlueprint.steps.length && (
              <div className="py-4 space-y-2.5" aria-live="polite">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-2">
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Sedang Memproses Tahap 0{currentStepIndex + 1}:{' '}
                      {activeBlueprint.steps[currentStepIndex].title} (
                      {PROVIDER_META[activeBlueprint.steps[currentStepIndex].provider].name})
                    </span>
                  </div>
                </div>
                <div className="space-y-2 p-3.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/40">
                  <div className="h-3.5 w-5/6 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                  <div className="h-3.5 w-4/6 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                  <div className="h-3.5 w-3/6 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                </div>
              </div>
            )}
          </div>

          {/* Final Unified Synthesis */}
          {!isExecuting && latestTrace?.finalSynthesis && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sintesis Akhir Pusat Orkestrator</span>
              </div>
              <div className="p-4 rounded-lg bg-slate-900 dark:bg-slate-950 text-slate-100 text-sm leading-relaxed whitespace-pre-line">
                {latestTrace.finalSynthesis}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
