import React, { useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  CheckCircle2,
  Database,
  AlertTriangle,
  Network,
  RefreshCw,
} from 'lucide-react';
import { ACCOUNT_TIER_SPECS, COMMUNICATION_LINKS, PROVIDER_META } from '../bridge/presets';
import type {
  AccountProfileConfig,
  CommunicationLink,
  ProviderConnectorStatus,
  ProviderId,
} from '../bridge/types';

interface TopologyCanvasProps {
  profiles: AccountProfileConfig[];
  connectors: ProviderConnectorStatus;
  activeStepProvider: ProviderId | null;
  isExecuting: boolean;
  onRefreshConnectors: () => void;
}

interface LinkProbeState {
  loading: boolean;
  verifiedVia?: string;
  modelUsed?: string;
  latencyMs?: number;
  note?: string;
  error?: string;
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  profiles,
  connectors,
  activeStepProvider,
  isExecuting,
  onRefreshConnectors,
}) => {
  const [selectedLinkId, setSelectedLinkId] = useState<string>(COMMUNICATION_LINKS[1].id);
  const [probeResult, setProbeResult] = useState<Record<string, LinkProbeState>>({});

  const selectedLink: CommunicationLink =
    COMMUNICATION_LINKS.find((l) => l.id === selectedLinkId) ?? COMMUNICATION_LINKS[0];

  const getProfileTierLabel = (provider: ProviderId): string => {
    const found = profiles.find((p) => p.provider === provider);
    if (!found) return 'Pro';
    return ACCOUNT_TIER_SPECS[provider][found.selectedTier].label.split('/')[0].trim();
  };

  const getConnectorSummary = (provider: ProviderId): string => {
    const profile = profiles.find((p) => p.provider === provider);
    if (profile && !profile.enabled) return 'Nonaktif di Skema';
    if (connectors[provider]) return 'Konektor Native';
    return 'Siap via Jembatan';
  };

  const handleProbeLink = async (link: CommunicationLink) => {
    setProbeResult((prev) => ({
      ...prev,
      [link.id]: { loading: true },
    }));

    const preferredProvider =
      link.targetNode === 'gemini' || link.targetNode === 'claude' || link.targetNode === 'openai'
        ? link.targetNode
        : link.sourceNode === 'gemini' ||
            link.sourceNode === 'claude' ||
            link.sourceNode === 'openai'
          ? link.sourceNode
          : 'gemini';

    try {
      const res = await fetch('/api/bridge/test-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linkLabel: link.label,
          protocol: link.protocol,
          preferredProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProbeResult((prev) => ({
          ...prev,
          [link.id]: {
            loading: false,
            error: data?.error || 'Gagal menguji sambungan komunikasi.',
          },
        }));
        return;
      }
      setProbeResult((prev) => ({
        ...prev,
        [link.id]: {
          loading: false,
          verifiedVia: data.verifiedVia,
          modelUsed: data.modelUsed,
          latencyMs: data.latencyMs,
          note: data.diagnosticNote,
        },
      }));
    } catch {
      setProbeResult((prev) => ({
        ...prev,
        [link.id]: {
          loading: false,
          error: 'Koneksi jaringan ke server bridge terputus.',
        },
      }));
    }
  };

  const currentProbe = probeResult[selectedLink.id];

  const isLinkHighlighted = (linkId: string): boolean => {
    if (selectedLinkId === linkId) return true;
    if (!isExecuting || !activeStepProvider) return false;
    if (activeStepProvider === 'gemini' && (linkId === 'link-orch-gemini' || linkId === 'link-gemini-claude')) {
      return true;
    }
    if (activeStepProvider === 'claude' && (linkId === 'link-orch-claude' || linkId === 'link-gemini-claude' || linkId === 'link-claude-openai')) {
      return true;
    }
    if (activeStepProvider === 'openai' && (linkId === 'link-orch-openai' || linkId === 'link-claude-openai')) {
      return true;
    }
    return false;
  };

  return (
    <section
      aria-labelledby="topology-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="topology-heading"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Skema Topologi &amp; Jembatan Komunikasi Lintas-AI
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Klik jalur komunikasi untuk memeriksa skema kontrak A2A, memori bersama MCP, serta menguji latensi handoff nyata.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshConnectors}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Periksa Status Konektor</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Visual Communication Graph */}
        <div className="xl:col-span-7 p-6 flex flex-col justify-between bg-slate-50/60 dark:bg-slate-950/40">
          <div className="w-full overflow-x-auto">
            <svg
              data-testid="topology-svg"
              viewBox="0 0 760 390"
              className="w-full h-auto min-w-[560px] select-none"
              role="img"
              aria-label="Diagram topologi jaringan komunikasi antara Pusat Orkestrator, Google Gemini, Anthropic Claude, OpenAI GPT, dan Bus Memori MCP"
            >
              <defs>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" className="fill-blue-600 dark:fill-blue-400" />
                </marker>
                <marker
                  id="arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" className="fill-slate-400 dark:fill-slate-600" />
                </marker>
              </defs>

              {/* Subtle Architectural Grid Lines */}
              <g className="stroke-slate-200/70 dark:stroke-slate-800/60" strokeWidth="1">
                <line x1="40" y1="85" x2="720" y2="85" strokeDasharray="3 5" />
                <line x1="40" y1="195" x2="720" y2="195" strokeDasharray="3 5" />
                <line x1="40" y1="305" x2="720" y2="305" strokeDasharray="3 5" />
              </g>

              {/* Link 1: Gemini -> Claude Direct A2A */}
              <path
                d="M 250 76 Q 380 34 510 76"
                fill="none"
                strokeWidth={isLinkHighlighted('link-gemini-claude') ? 3 : 1.75}
                markerEnd={
                  isLinkHighlighted('link-gemini-claude')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-gemini-claude')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-gemini-claude')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-300 dark:stroke-slate-700 hover:stroke-slate-500'
                }`}
              />
              <text
                x="380"
                y="44"
                textAnchor="middle"
                onClick={() => setSelectedLinkId('link-gemini-claude')}
                className="cursor-pointer text-[11px] font-medium fill-slate-600 dark:fill-slate-400"
              >
                A2A Handoff · Peta Fakta
              </text>

              {/* Link 2: Claude -> OpenAI Verifier Loop */}
              <path
                d="M 615 126 L 615 260"
                fill="none"
                strokeWidth={isLinkHighlighted('link-claude-openai') ? 3 : 1.75}
                markerEnd={
                  isLinkHighlighted('link-claude-openai')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-claude-openai')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-claude-openai')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-300 dark:stroke-slate-700 hover:stroke-slate-500'
                }`}
              />
              <text
                x="682"
                y="196"
                textAnchor="middle"
                onClick={() => setSelectedLinkId('link-claude-openai')}
                className="cursor-pointer text-[11px] font-medium fill-slate-600 dark:fill-slate-400"
              >
                Audit Silang
              </text>

              {/* Link 3: Orchestrator <-> Gemini */}
              <line
                x1="305"
                y1="170"
                x2="225"
                y2="122"
                strokeWidth={isLinkHighlighted('link-orch-gemini') ? 3 : 1.75}
                markerEnd={
                  isLinkHighlighted('link-orch-gemini')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-orch-gemini')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-orch-gemini')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-300 dark:stroke-slate-700 hover:stroke-slate-500'
                }`}
              />

              {/* Link 4: Orchestrator <-> Claude */}
              <line
                x1="455"
                y1="170"
                x2="535"
                y2="122"
                strokeWidth={isLinkHighlighted('link-orch-claude') ? 3 : 1.75}
                markerEnd={
                  isLinkHighlighted('link-orch-claude')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-orch-claude')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-orch-claude')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-300 dark:stroke-slate-700 hover:stroke-slate-500'
                }`}
              />

              {/* Link 5: Orchestrator <-> OpenAI */}
              <line
                x1="455"
                y1="220"
                x2="535"
                y2="275"
                strokeWidth={isLinkHighlighted('link-orch-openai') ? 3 : 1.75}
                markerEnd={
                  isLinkHighlighted('link-orch-openai')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-orch-openai')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-orch-openai')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-300 dark:stroke-slate-700 hover:stroke-slate-500'
                }`}
              />

              {/* Link 6: MCP Bus <-> Orchestrator */}
              <line
                x1="235"
                y1="278"
                x2="305"
                y2="222"
                strokeWidth={isLinkHighlighted('link-mcp-bus') ? 3 : 1.75}
                strokeDasharray="5 3"
                markerEnd={
                  isLinkHighlighted('link-mcp-bus')
                    ? 'url(#arrow-active)'
                    : 'url(#arrow-muted)'
                }
                onClick={() => setSelectedLinkId('link-mcp-bus')}
                className={`cursor-pointer transition-colors ${
                  isLinkHighlighted('link-mcp-bus')
                    ? 'stroke-blue-600 dark:stroke-blue-400'
                    : 'stroke-slate-400 dark:stroke-slate-600 hover:stroke-slate-500'
                }`}
              />

              {/* Node: Google Gemini (Top Left) */}
              <g
                onClick={() => setSelectedLinkId('link-orch-gemini')}
                className="cursor-pointer"
              >
                <rect
                  x="48"
                  y="52"
                  width="202"
                  height="72"
                  rx="10"
                  className={`fill-white dark:fill-slate-900 transition-colors ${
                    activeStepProvider === 'gemini'
                      ? 'stroke-blue-600 dark:stroke-blue-400 stroke-2'
                      : 'stroke-slate-300 dark:stroke-slate-700 stroke-1'
                  }`}
                />
                <text
                  x="64"
                  y="78"
                  className="text-[13px] font-bold fill-slate-900 dark:fill-slate-100"
                >
                  Google Gemini
                </text>
                <text
                  x="64"
                  y="96"
                  className="text-[11px] fill-slate-600 dark:fill-slate-400 font-mono"
                >
                  {PROVIDER_META.gemini.defaultModel}
                </text>
                <text
                  x="64"
                  y="113"
                  className="text-[10.5px] fill-slate-500 dark:fill-slate-400"
                >
                  {getProfileTierLabel('gemini')} · {getConnectorSummary('gemini')}
                </text>
              </g>

              {/* Node: Anthropic Claude (Top Right) */}
              <g
                onClick={() => setSelectedLinkId('link-orch-claude')}
                className="cursor-pointer"
              >
                <rect
                  x="510"
                  y="52"
                  width="202"
                  height="72"
                  rx="10"
                  className={`fill-white dark:fill-slate-900 transition-colors ${
                    activeStepProvider === 'claude'
                      ? 'stroke-blue-600 dark:stroke-blue-400 stroke-2'
                      : 'stroke-slate-300 dark:stroke-slate-700 stroke-1'
                  }`}
                />
                <text
                  x="526"
                  y="78"
                  className="text-[13px] font-bold fill-slate-900 dark:fill-slate-100"
                >
                  Anthropic Claude
                </text>
                <text
                  x="526"
                  y="96"
                  className="text-[11px] fill-slate-600 dark:fill-slate-400 font-mono"
                >
                  claude-sonnet-4
                </text>
                <text
                  x="526"
                  y="113"
                  className="text-[10.5px] fill-slate-500 dark:fill-slate-400"
                >
                  {getProfileTierLabel('claude')} · {getConnectorSummary('claude')}
                </text>
              </g>

              {/* Node: Central Orchestrator Hub */}
              <g>
                <rect
                  x="295"
                  y="152"
                  width="170"
                  height="84"
                  rx="12"
                  className="fill-slate-900 dark:fill-blue-950 stroke-slate-800 dark:stroke-blue-500 stroke-1"
                />
                <text
                  x="380"
                  y="182"
                  textAnchor="middle"
                  className="text-[13px] font-bold fill-white"
                >
                  Pusat Orkestrator
                </text>
                <text
                  x="380"
                  y="201"
                  textAnchor="middle"
                  className="text-[11px] fill-slate-300"
                >
                  Router DAG &amp; Failover
                </text>
                <text
                  x="380"
                  y="220"
                  textAnchor="middle"
                  className="text-[10.5px] fill-blue-300 font-mono"
                >
                  {isExecuting ? 'Mengeksekusi Alur...' : 'Siap Mendelegasikan'}
                </text>
              </g>

              {/* Node: MCP Shared Memory Bus (Bottom Left) */}
              <g
                onClick={() => setSelectedLinkId('link-mcp-bus')}
                className="cursor-pointer"
              >
                <rect
                  x="48"
                  y="264"
                  width="202"
                  height="72"
                  rx="10"
                  className={`fill-white dark:fill-slate-900 transition-colors ${
                    selectedLinkId === 'link-mcp-bus'
                      ? 'stroke-blue-600 dark:stroke-blue-400 stroke-2'
                      : 'stroke-slate-300 dark:stroke-slate-700 stroke-1'
                  }`}
                />
                <text
                  x="64"
                  y="290"
                  className="text-[13px] font-bold fill-slate-900 dark:fill-slate-100"
                >
                  Bus Memori MCP
                </text>
                <text
                  x="64"
                  y="308"
                  className="text-[11px] fill-slate-600 dark:fill-slate-400 font-mono"
                >
                  Shared Context v2026.1
                </text>
                <text
                  x="64"
                  y="325"
                  className="text-[10.5px] fill-slate-500 dark:fill-slate-400"
                >
                  Deduplikasi Konteks · Aktif
                </text>
              </g>

              {/* Node: OpenAI GPT (Bottom Right) */}
              <g
                onClick={() => setSelectedLinkId('link-orch-openai')}
                className="cursor-pointer"
              >
                <rect
                  x="510"
                  y="264"
                  width="202"
                  height="72"
                  rx="10"
                  className={`fill-white dark:fill-slate-900 transition-colors ${
                    activeStepProvider === 'openai'
                      ? 'stroke-blue-600 dark:stroke-blue-400 stroke-2'
                      : 'stroke-slate-300 dark:stroke-slate-700 stroke-1'
                  }`}
                />
                <text
                  x="526"
                  y="290"
                  className="text-[13px] font-bold fill-slate-900 dark:fill-slate-100"
                >
                  OpenAI GPT
                </text>
                <text
                  x="526"
                  y="308"
                  className="text-[11px] fill-slate-600 dark:fill-slate-400 font-mono"
                >
                  {PROVIDER_META.openai.defaultModel}
                </text>
                <text
                  x="526"
                  y="325"
                  className="text-[10.5px] fill-slate-500 dark:fill-slate-400"
                >
                  {getProfileTierLabel('openai')} · {getConnectorSummary('openai')}
                </text>
              </g>
            </svg>
          </div>

          {/* Accessible Link Selector Bar */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Pilih Jalur Komunikasi untuk Inspeksi Protokol:
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Daftar jalur komunikasi lintas platform">
              {COMMUNICATION_LINKS.map((link) => {
                const active = link.id === selectedLinkId;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => setSelectedLinkId(link.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Link Inspector Panel */}
        <div className="xl:col-span-5 p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Network className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>{selectedLink.protocol}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedLink.compressionRatio}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                {selectedLink.label}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {selectedLink.description}
              </p>
            </div>

            <div className="py-3 border-y border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500 dark:text-slate-400">Format Kontrak Payload</span>
                <span className="font-medium text-slate-900 dark:text-slate-100 text-right">
                  {selectedLink.payloadFormat}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500 dark:text-slate-400">Efisiensi Memori</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {selectedLink.compressionRatio}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <Database className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Contoh Amplop Kontrak Handoff</span>
              </div>
              <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-[11.5px] leading-relaxed font-mono whitespace-pre-wrap break-words">
                {(() => {
                  try {
                    return JSON.stringify(JSON.parse(selectedLink.sampleEnvelope), null, 2);
                  } catch {
                    return selectedLink.sampleEnvelope;
                  }
                })()}
              </pre>
            </div>

            {currentProbe && !currentProbe.loading && (
              <div className="pt-2 text-xs space-y-1">
                {currentProbe.error ? (
                  <div className="flex items-start gap-2 text-red-700 dark:text-red-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{currentProbe.error}</span>
                  </div>
                ) : (
                  <div className="space-y-1 text-slate-700 dark:text-slate-300">
                    <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Jalur Terverifikasi · {currentProbe.verifiedVia?.toUpperCase()} ({currentProbe.modelUsed}) ·{' '}
                        <span className="font-mono tabular-nums">{currentProbe.latencyMs} ms</span>
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {currentProbe.note}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Uji pengiriman paket diagnostik nyata ke server
            </span>
            <button
              type="button"
              disabled={Boolean(currentProbe?.loading)}
              onClick={() => handleProbeLink(selectedLink)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {currentProbe?.loading ? (
                <>
                  <Activity className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Menguji Jalur...</span>
                </>
              ) : (
                <>
                  <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Uji Jembatan Komunikasi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
