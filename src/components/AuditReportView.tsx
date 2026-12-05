import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  FileText,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  AUDIT_PILLAR_LABELS,
  evaluateSystemAudit,
  generateAuditJson,
  generateAuditMarkdown,
} from '../bridge/audit';
import type {
  AuditCheckStatus,
  AuditPillarId,
  LiveServerProbeResult,
} from '../bridge/audit';
import type {
  AccountProfileConfig,
  ExecutionTrace,
  ProviderConnectorStatus,
  RoutingPolicy,
  SpecializedSkill,
  WorkflowBlueprint,
} from '../bridge/types';

interface AuditReportViewProps {
  profiles: AccountProfileConfig[];
  connectors: ProviderConnectorStatus;
  activeBlueprint: WorkflowBlueprint;
  skills: SpecializedSkill[];
  routingPolicy: RoutingPolicy;
  traces: ExecutionTrace[];
  onConnectorsUpdated: (next: ProviderConnectorStatus) => void;
  onChangeRoutingPolicy: (policy: RoutingPolicy) => void;
}

export const AuditReportView: React.FC<AuditReportViewProps> = ({
  profiles,
  connectors,
  activeBlueprint,
  skills,
  routingPolicy,
  traces,
  onConnectorsUpdated,
  onChangeRoutingPolicy,
}) => {
  const [pillarFilter, setPillarFilter] = useState<'all' | AuditPillarId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AuditCheckStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'orc-01': true,
    'sec-01': true,
  });

  const [liveProbe, setLiveProbe] = useState<LiveServerProbeResult | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [exportBanner, setExportBanner] = useState<string | null>(null);

  const report = useMemo(
    () =>
      evaluateSystemAudit({
        profiles,
        connectors,
        activeBlueprint,
        skills,
        routingPolicy,
        traces,
        liveProbe,
      }),
    [profiles, connectors, activeBlueprint, skills, routingPolicy, traces, liveProbe]
  );

  const filteredChecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.checks.filter((item) => {
      if (pillarFilter !== 'all' && item.pillar !== pillarFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.evidence.toLowerCase().includes(q) ||
        item.recommendation.toLowerCase().includes(q)
      );
    });
  }, [report.checks, pillarFilter, statusFilter, searchQuery]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunLiveVerification = async () => {
    setProbing(true);
    setProbeError(null);
    try {
      const res = await fetch('/api/bridge/audit-probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verifyModelPing: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProbeError(data?.error || 'Verifikasi diagnostik server gagal dijalankan.');
        return;
      }
      if (data.connectors) {
        onConnectorsUpdated(data.connectors as ProviderConnectorStatus);
      }
      setLiveProbe({
        checkedAt: data.checkedAt,
        httpSecurityHeaders: data.httpSecurityHeaders,
        payloadGuardActive: data.payloadGuardActive,
        activeNativeConnectors: data.activeNativeConnectors ?? [],
        bridgedConnectors: data.bridgedConnectors ?? [],
        probeLatencyMs: data.probeLatencyMs,
        probeModelUsed: data.probeModelUsed,
        probeSummary: data.probeSummary,
      });
    } catch {
      setProbeError('Tidak dapat menghubungi endpoint diagnostik server.');
    } finally {
      setProbing(false);
    }
  };

  const triggerBlobDownload = (content: string, filename: string, mimeType: string, label: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setExportBanner(`Berkas ${label} (${filename}) berhasil diunduh.`);
    setTimeout(() => setExportBanner(null), 3500);
  };

  const handleDownloadMarkdown = () => {
    const md = generateAuditMarkdown(report);
    triggerBlobDownload(
      md,
      `laporan-audit-sinergiai-${report.reportId.toLowerCase()}.md`,
      'text/markdown;charset=utf-8',
      'Markdown'
    );
  };

  const handleDownloadJson = () => {
    const json = generateAuditJson(report);
    triggerBlobDownload(
      json,
      `laporan-audit-sinergiai-${report.reportId.toLowerCase()}.json`,
      'application/json;charset=utf-8',
      'JSON'
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6 print-audit-root">
      {/* Print-Only Formal Report Header */}
      <div className="hidden print:block pb-4 border-b border-slate-300">
        <div className="text-xs font-mono text-slate-600 tabular-nums">
          ID Laporan: {report.reportId} · Dicetak: {new Date(report.generatedAt).toLocaleString('id-ID')}
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-1">
          Laporan Audit Sistem — SinergiAI Bridge
        </h1>
        <p className="text-sm text-slate-700 mt-1">
          Alur Kerja Dievaluasi: {report.activeBlueprintName} ({report.activeFrameworkLabel}) · Kebijakan Rute:{' '}
          {report.routingPolicyLabel}
        </p>
      </div>

      {/* Main Audit Control & Summary Card */}
      <section
        aria-labelledby="audit-center-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print:border-slate-300"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>{report.reportId}</span>
              <span aria-hidden="true">·</span>
              <span>Pipeline: {report.activeBlueprintName}</span>
              <span aria-hidden="true">·</span>
              <span>Rute: {report.routingPolicyLabel}</span>
            </div>
            <h2
              id="audit-center-heading"
              className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Pusat Laporan Audit Keamanan, Orkestrasi &amp; Efisiensi Kuota
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {report.overallHeadline}
            </p>
          </div>

          {/* Interactive Action & Export Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              disabled={probing}
              onClick={handleRunLiveVerification}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Activity
                className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{probing ? 'Memverifikasi Server...' : 'Jalankan Verifikasi Langsung'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh Markdown</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ekspor JSON</span>
            </button>
          </div>
        </div>

        {/* Feedback Banners */}
        {exportBanner && (
          <div
            role="status"
            className="px-6 py-3 bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2 print:hidden"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{exportBanner}</span>
          </div>
        )}

        {probeError && (
          <div
            role="alert"
            className="px-6 py-3 bg-red-50/80 dark:bg-red-950/40 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2 print:hidden"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{probeError}</span>
          </div>
        )}

        {liveProbe && (
          <div className="px-6 py-3.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Diagnostik Server Terverifikasi:</strong>{' '}
                {liveProbe.probeSummary}
              </span>
            </div>
            <div className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              Latensi: {liveProbe.probeLatencyMs} ms
              {liveProbe.probeModelUsed ? ` · Model: ${liveProbe.probeModelUsed}` : ''} ·{' '}
              {new Date(liveProbe.checkedAt).toLocaleTimeString('id-ID')}
            </div>
          </div>
        )}

        {/* Quick Recovery Banner if user is on strict_native without credentials */}
        {report.counts.actionNeeded > 0 && routingPolicy === 'strict_native' && (
          <div className="px-6 py-3.5 bg-amber-50/80 dark:bg-amber-950/30 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Mode Native Ketat sedang dipilih, sehingga tahap tanpa kredensial pihak ketiga tertahan. Aktifkan kembali Failover Otomatis agar berjalan mulus sekarang.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChangeRoutingPolicy('auto_failover')}
              className="px-3 py-1.5 font-semibold rounded-md bg-amber-700 text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 print:hidden"
            >
              Aktifkan Failover Otomatis
            </button>
          </div>
        )}

        {/* 4-Pillar Summary Matrix (Flat Single-Elevation Grid, Tabular Numerals) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          {report.pillarStats.map((stat) => (
            <div key={stat.pillar} className="p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {stat.passedCount + stat.bridgedCount} / {stat.totalCount}
                </span>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  {stat.actionNeededCount === 0
                    ? 'Siap Operasional'
                    : `${stat.actionNeededCount} perlu tinjauan`}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {stat.passedCount} lulus
                {stat.bridgedCount > 0 ? ` · ${stat.bridgedCount} via jembatan` : ''}
                {stat.actionNeededCount > 0 ? ` · ${stat.actionNeededCount} penyesuaian` : ''}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Detailed Audit Checks Table & Filters */}
      <section
        aria-labelledby="audit-findings-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print:border-slate-300"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3
              id="audit-findings-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Rincian Pemeriksaan &amp; Rekomendasi Teknis ({filteredChecks.length} dari{' '}
              {report.counts.total})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Setiap butir dievaluasi langsung dari konfigurasi akun, rute failover, protokol MCP, dan postur server saat ini.
            </p>
          </div>

          <div className="relative w-full sm:w-64 print:hidden">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari butir pemeriksaan audit"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, temuan, bukti..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Interactive Filter Controls (Hidden in Print) */}
        <div className="px-6 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter pilar audit">
            <button
              type="button"
              role="tab"
              aria-selected={pillarFilter === 'all'}
              onClick={() => setPillarFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                pillarFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              Semua Pilar ({report.counts.total})
            </button>
            {(['keamanan', 'orkestrasi', 'kuota_token', 'antarmuka_mcp'] as AuditPillarId[]).map(
              (pid) => {
                const count = report.checks.filter((c) => c.pillar === pid).length;
                const active = pillarFilter === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPillarFilter(pid)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {AUDIT_PILLAR_LABELS[pid]} ({count})
                  </button>
                );
              }
            )}
          </div>

          <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-lg">
            {(
              [
                ['all', 'Semua Status'],
                ['passed', 'Lulus'],
                ['bridged_notice', 'Mode Jembatan'],
                ['action_needed', 'Perlu Tinjauan'],
              ] as const
            ).map(([stKey, stLabel]) => (
              <button
                key={stKey}
                type="button"
                onClick={() => setStatusFilter(stKey)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === stKey
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {stLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Findings List / Empty State */}
        {filteredChecks.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tidak ada butir pemeriksaan yang sesuai dengan penyaring saat ini.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Atur ulang penyaring pilar atau kata kunci untuk menampilkan seluruh hasil audit.
            </p>
            <button
              type="button"
              onClick={() => {
                setPillarFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-3.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Tampilkan Semua Pemeriksaan
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredChecks.map((item) => {
              const isExpanded = Boolean(expandedIds[item.id]);
              return (
                <article
                  key={item.id}
                  className="px-6 py-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors print:break-inside-avoid"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {item.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.pillarLabel}</span>
                      </div>

                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </h4>

                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
                        {item.status === 'passed' && (
                          <>
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-700 dark:text-emerald-400">
                              {item.statusLabel}
                            </span>
                          </>
                        )}
                        {item.status === 'bridged_notice' && (
                          <>
                            <ArrowRightLeft
                              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-amber-700 dark:text-amber-400">
                              {item.statusLabel}
                            </span>
                          </>
                        )}
                        {item.status === 'action_needed' && (
                          <>
                            <AlertTriangle
                              className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-red-700 dark:text-red-400">
                              {item.statusLabel}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpanded(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 print:hidden"
                      >
                        <span>{isExpanded ? 'Tutup Bukti' : 'Rincian Bukti'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Evidence & Recommendation (Always shown when printing to PDF) */}
                  <div
                    className={`${
                      isExpanded ? 'block' : 'hidden'
                    } print:block mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs`}
                  >
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-0.5">
                        Bukti Teknis Terukur:
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 font-mono leading-relaxed">
                        {item.evidence}
                      </p>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-0.5">
                        Rekomendasi Tindak Lanjut:
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.recommendation}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom Quick Export Strip */}
        <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 print:hidden">
          <span>
            Seluruh laporan dihasilkan tanpa menyertakan nilai kunci rahasia sehingga aman dibagikan ke pemangku kepentingan.
          </span>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Salinan Ringkasan (.md)</span>
          </button>
        </div>
      </section>
    </div>
  );
};
