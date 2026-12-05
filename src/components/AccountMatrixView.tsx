import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ACCOUNT_TIER_SPECS, PROVIDER_META } from '../bridge/presets';
import { resolveStepRoute } from '../bridge/engine';
import type {
  AccountProfileConfig,
  AccountTier,
  ExecutionTrace,
  ProviderConnectorStatus,
  ProviderId,
  RoutingPolicy,
  WorkflowBlueprint,
} from '../bridge/types';

interface AccountMatrixViewProps {
  profiles: AccountProfileConfig[];
  connectors: ProviderConnectorStatus;
  routingPolicy: RoutingPolicy;
  activeBlueprint: WorkflowBlueprint;
  traces: ExecutionTrace[];
  onUpdateProfile: (
    provider: ProviderId,
    patch: Partial<AccountProfileConfig>
  ) => void;
  onChangeRoutingPolicy: (policy: RoutingPolicy) => void;
  onJumpToStudio: () => void;
}

const TIER_ORDER: AccountTier[] = ['free', 'pro', 'team', 'enterprise'];

export const AccountMatrixView: React.FC<AccountMatrixViewProps> = ({
  profiles,
  connectors,
  routingPolicy,
  activeBlueprint,
  traces,
  onUpdateProfile,
  onChangeRoutingPolicy,
  onJumpToStudio,
}) => {
  const [traceSearch, setTraceSearch] = useState('');
  const [traceFilter, setTraceFilter] = useState<
    'all' | 'completed' | 'completed_with_failover' | 'failed'
  >('all');
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(
    traces[0]?.id ?? null
  );

  const filteredTraces = useMemo(() => {
    const q = traceSearch.trim().toLowerCase();
    return traces.filter((tr) => {
      if (traceFilter !== 'all' && tr.status !== traceFilter) return false;
      if (!q) return true;
      return (
        tr.blueprintName.toLowerCase().includes(q) ||
        tr.prompt.toLowerCase().includes(q) ||
        tr.frameworkLabel.toLowerCase().includes(q)
      );
    });
  }, [traces, traceSearch, traceFilter]);

  const inspectedTrace =
    filteredTraces.find((t) => t.id === selectedTraceId) ?? filteredTraces[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Multi-Account Schema & Quota Governance */}
      <section
        aria-labelledby="account-matrix-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="account-matrix-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Skema Semua Akun &amp; Tata Kelola Kuota Lintas-Platform
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Sesuaikan tingkatan akun (Gratis, Pro, Tim, Enterprise) tiap platform untuk menyelaraskan batas RPM/TPM, efisiensi token, dan rute failover otomatis. Kredensial rahasia dikelola aman di sisi server melalui panel Settings &gt; Secrets.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Kunci API terisolasi di server</span>
          </div>
        </div>

        {/* High-Density Account Tier Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-6 whitespace-nowrap">Platform &amp; Status Konektor</th>
                <th className="py-3 px-4 whitespace-nowrap">Skema Tingkatan Akun</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Batas RPM</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Batas TPM</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Konteks Maks</th>
                <th className="py-3 px-4 whitespace-nowrap">Simulasi Terpakai Bulan Ini</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Status Node</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {profiles.map((profile) => {
                const spec = ACCOUNT_TIER_SPECS[profile.provider][profile.selectedTier];
                const hasNative = connectors[profile.provider];
                const monthlyCapK = spec.monthlyBudgetTokensM * 1000;
                const pctUsed = Math.min(
                  100,
                  Math.round((profile.usedTokensMonthK / monthlyCapK) * 100)
                );

                return (
                  <tr
                    key={profile.provider}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                        {profile.providerName}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        {hasNative ? (
                          <>
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{PROVIDER_META[profile.provider].envVarName} terdeteksi</span>
                          </>
                        ) : (
                          <>
                            <ArrowRightLeft
                              className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Siap via Jembatan Failover</span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <select
                        aria-label={`Tingkatan akun ${profile.providerName}`}
                        value={profile.selectedTier}
                        onChange={(e) => {
                          const nextTier = e.target.value as AccountTier;
                          const nextCapK =
                            ACCOUNT_TIER_SPECS[profile.provider][nextTier]
                              .monthlyBudgetTokensM * 1000;
                          onUpdateProfile(profile.provider, {
                            selectedTier: nextTier,
                            usedTokensMonthK: Math.min(
                              profile.usedTokensMonthK,
                              nextCapK
                            ),
                          });
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
                      >
                        {TIER_ORDER.map((t) => (
                          <option key={t} value={t}>
                            {ACCOUNT_TIER_SPECS[profile.provider][t].label}
                          </option>
                        ))}
                      </select>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {spec.audience}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {spec.rpmLimit.toLocaleString('id-ID')}
                    </td>

                    <td className="py-4 px-4 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {spec.tpmLimit.toLocaleString('id-ID')}
                    </td>

                    <td className="py-4 px-4 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {spec.contextWindowK.toLocaleString('id-ID')}K
                    </td>

                    <td className="py-4 px-4 min-w-[200px]">
                      <div className="flex items-center justify-between font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums mb-1">
                        <span>{(profile.usedTokensMonthK / 1000).toFixed(1)}M tok</span>
                        <span>
                          {pctUsed}% dari {spec.monthlyBudgetTokensM}M
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label={`Simulasi pemakaian kuota bulanan ${profile.providerName}`}
                        min={0}
                        max={monthlyCapK}
                        step={Math.max(100, Math.round(monthlyCapK / 20))}
                        value={Math.min(profile.usedTokensMonthK, monthlyCapK)}
                        onChange={(e) =>
                          onUpdateProfile(profile.provider, {
                            usedTokensMonthK: Number(e.target.value),
                          })
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </td>

                    <td className="py-4 px-6 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProfile(profile.provider, {
                            enabled: !profile.enabled,
                          })
                        }
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          profile.enabled
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                        }`}
                      >
                        {profile.enabled ? 'Node Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Live Step Resolution Preview Table */}
        <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Simulasi Keputusan Rute Otomatis pada Alur Kerja Aktif ({activeBlueprint.name})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Memperlihatkan bagaimana tiap tahap dieksekusi berdasarkan kombinasi tingkatan akun, sisa kuota, dan kebijakan rute.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  ['auto_failover', 'Failover Otomatis'],
                  ['cost_optimized', 'Hemat Kuota'],
                  ['quality_first', 'Kualitas Utama'],
                  ['strict_native', 'Native Ketat'],
                ] as Array<[RoutingPolicy, string]>
              ).map(([policyId, label]) => (
                <button
                  key={policyId}
                  type="button"
                  onClick={() => onChangeRoutingPolicy(policyId)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    routingPolicy === policyId
                      ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {activeBlueprint.steps.map((step, idx) => {
              const decision = resolveStepRoute(
                step,
                profiles,
                connectors,
                routingPolicy
              );
              return (
                <div
                  key={step.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      0{idx + 1}. {step.title}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {' '}
                      · Target: {PROVIDER_META[step.provider].name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    {decision.routeMode === 'native' && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {(decision.routeMode === 'failover_bridge' ||
                      decision.routeMode === 'cost_tier_shift') && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {decision.routeMode === 'blocked' && (
                      <XCircle
                        className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{decision.reason}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Execution Trace History & Inspector */}
      <section
        aria-labelledby="trace-history-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="trace-history-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Riwayat Jejak Eksekusi &amp; Audit Handoff Lintas-AI
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Catatan transparan setiap pertukaran konteks, durasi respons, pemakaian token, dan jalur failover.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari riwayat eksekusi"
                value={traceSearch}
                onChange={(e) => setTraceSearch(e.target.value)}
                placeholder="Cari riwayat..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              {(
                [
                  ['all', 'Semua'],
                  ['completed', 'Native Penuh'],
                  ['completed_with_failover', 'Failover'],
                  ['failed', 'Gagal'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTraceFilter(val)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    traceFilter === val
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTraces.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Belum ada jejak eksekusi pada filter ini.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jalankan skenario kolaborasi multi-agen di Studio untuk merekam metrik performa nyata.
            </p>
            <button
              type="button"
              onClick={onJumpToStudio}
              className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              Buka Studio Orkestrasi
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="lg:col-span-6 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-6">Alur Kerja &amp; Kerangka</th>
                    <th className="py-3 px-4 text-right">Token</th>
                    <th className="py-3 px-6 text-right">Durasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {filteredTraces.map((tr) => {
                    const selected = inspectedTrace?.id === tr.id;
                    return (
                      <tr
                        key={tr.id}
                        onClick={() => setSelectedTraceId(tr.id)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-blue-50/70 dark:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3.5 px-6">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {tr.blueprintName}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                            <span>{tr.frameworkLabel}</span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {tr.status === 'completed'
                                ? 'Selesai Native'
                                : tr.status === 'completed_with_failover'
                                  ? 'Selesai via Jembatan'
                                  : 'Terhenti'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {tr.totalTokens.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {tr.totalLatencyMs.toLocaleString('id-ID')} ms
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-6 p-6 space-y-4">
              {inspectedTrace && (
                <>
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {new Date(inspectedTrace.timestamp).toLocaleString('id-ID')} · Estimasi $
                      {inspectedTrace.estimatedCostUsd.toFixed(4)}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {inspectedTrace.blueprintName}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Prompt: {inspectedTrace.prompt}
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                    {inspectedTrace.steps.map((st, idx) => (
                      <div key={`${st.stepId}-${idx}`} className="py-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            0{idx + 1}. {st.stepTitle} ({PROVIDER_META[st.requestedProvider].shortName})
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {st.effectiveModel} · {st.latencyMs} ms
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 line-clamp-3">
                          {st.outputText}
                        </p>
                      </div>
                    ))}
                  </div>

                  {inspectedTrace.finalSynthesis && (
                    <div className="text-xs space-y-1">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        Sintesis Akhir:
                      </span>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {inspectedTrace.finalSynthesis}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
