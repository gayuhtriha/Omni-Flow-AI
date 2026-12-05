import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { PROVIDER_META } from '../bridge/presets';
import { validatePipelineStepInput } from '../bridge/engine';
import type {
  HandoffMode,
  PipelineStep,
  ProviderId,
  SpecializedSkill,
  WorkflowBlueprint,
} from '../bridge/types';

interface WorkflowBuilderViewProps {
  blueprint: WorkflowBlueprint;
  skills: SpecializedSkill[];
  onUpdateSteps: (steps: PipelineStep[]) => void;
  onLaunchInStudio: () => void;
}

const PROVIDER_MODELS: Record<ProviderId, string[]> = {
  gemini: ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
  claude: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-latest'],
  openai: ['gpt-4.1', 'gpt-4o-mini'],
};

const HANDOFF_LABELS: Record<HandoffMode, string> = {
  mcp_compressed: 'Ringkasan Terkompresi MCP (Hemat Token)',
  full_context: 'Konteks Riwayat Penuh',
  strict_json: 'Amplop JSON-RPC Ketat',
};

export const WorkflowBuilderView: React.FC<WorkflowBuilderViewProps> = ({
  blueprint,
  skills,
  onUpdateSteps,
  onLaunchInStudio,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newProvider, setNewProvider] = useState<ProviderId>('gemini');
  const [newHandoff, setNewHandoff] = useState<HandoffMode>('mcp_compressed');
  const [newObjective, setNewObjective] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const normalizeOrders = (items: PipelineStep[]): PipelineStep[] =>
    items.map((item, idx) => ({ ...item, order: idx + 1 }));

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= blueprint.steps.length) return;
    const clone = [...blueprint.steps];
    const [moved] = clone.splice(index, 1);
    clone.splice(targetIdx, 0, moved);
    onUpdateSteps(normalizeOrders(clone));
  };

  const handleDeleteStep = (stepId: string) => {
    if (blueprint.steps.length <= 1) return;
    const filtered = blueprint.steps.filter((s) => s.id !== stepId);
    onUpdateSteps(normalizeOrders(filtered));
  };

  const handleProviderChange = (stepId: string, provider: ProviderId) => {
    const updated = blueprint.steps.map((s) =>
      s.id === stepId
        ? { ...s, provider, model: PROVIDER_MODELS[provider][0] }
        : s
    );
    onUpdateSteps(updated);
  };

  const handleStepFieldChange = (
    stepId: string,
    patch: Partial<Pick<PipelineStep, 'model' | 'handoffMode' | 'objective'>>
  ) => {
    const updated = blueprint.steps.map((s) =>
      s.id === stepId ? { ...s, ...patch } : s
    );
    onUpdateSteps(updated);
  };

  const handleToggleStepSkill = (stepId: string, skillId: string) => {
    const updated = blueprint.steps.map((s) => {
      if (s.id !== stepId) return s;
      const exists = s.skillIds.includes(skillId);
      const nextIds = exists
        ? s.skillIds.filter((id) => id !== skillId)
        : [...s.skillIds, skillId];
      return { ...s, skillIds: nextIds };
    });
    onUpdateSteps(updated);
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePipelineStepInput({
      title: newTitle,
      role: newRole,
      objective: newObjective,
    });
    if (!check.valid) {
      setFormError(check.error || 'Data langkah belum lengkap.');
      return;
    }

    const created: PipelineStep = {
      id: `step-custom-${Date.now()}`,
      order: blueprint.steps.length + 1,
      title: newTitle.trim(),
      role: newRole.trim(),
      provider: newProvider,
      model: PROVIDER_MODELS[newProvider][0],
      handoffMode: newHandoff,
      skillIds: ['skill-mcp-normalizer'],
      objective: newObjective.trim(),
    };

    onUpdateSteps([...blueprint.steps, created]);
    setNewTitle('');
    setNewRole('');
    setNewObjective('');
    setFormError(null);
  };

  const handleExportBlueprint = () => {
    const jsonPayload = JSON.stringify(blueprint, null, 2);
    const blob = new Blob([jsonPayload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${blueprint.id}-sinergiai.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="builder-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="builder-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Perancang Langkah Kerja Lintas-Platform: {blueprint.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Atur urutan agen, pilih platform AI tiap tahap, tentukan kontrak pertukaran memori MCP, dan pasangkan skill khusus.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportBlueprint}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {copiedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Blueprint Diunduh</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onLaunchInStudio}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jalankan di Studio</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {blueprint.steps.map((step, index) => (
            <div key={step.id} className="p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Tahap 0{index + 1} · Peran: {step.role}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {step.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMoveStep(index, -1)}
                    aria-label={`Naikkan urutan ${step.title}`}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === blueprint.steps.length - 1}
                    onClick={() => handleMoveStep(index, 1)}
                    aria-label={`Turunkan urutan ${step.title}`}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={blueprint.steps.length <= 1}
                    onClick={() => handleDeleteStep(step.id)}
                    aria-label={`Hapus langkah ${step.title}`}
                    className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor={`provider-${step.id}`}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Platform AI Target
                  </label>
                  <select
                    id={`provider-${step.id}`}
                    value={step.provider}
                    onChange={(e) =>
                      handleProviderChange(step.id, e.target.value as ProviderId)
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="gemini">{PROVIDER_META.gemini.name}</option>
                    <option value="claude">{PROVIDER_META.claude.name}</option>
                    <option value="openai">{PROVIDER_META.openai.name}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`model-${step.id}`}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Model Spesialis
                  </label>
                  <select
                    id={`model-${step.id}`}
                    value={step.model}
                    onChange={(e) =>
                      handleStepFieldChange(step.id, { model: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {PROVIDER_MODELS[step.provider].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`handoff-${step.id}`}
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Mode Kontrak Handoff
                  </label>
                  <select
                    id={`handoff-${step.id}`}
                    value={step.handoffMode}
                    onChange={(e) =>
                      handleStepFieldChange(step.id, {
                        handoffMode: e.target.value as HandoffMode,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(HANDOFF_LABELS) as HandoffMode[]).map((mode) => (
                      <option key={mode} value={mode}>
                        {HANDOFF_LABELS[mode]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`objective-${step.id}`}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Instruksi Objektif Tahap Ini
                </label>
                <input
                  id={`objective-${step.id}`}
                  type="text"
                  value={step.objective}
                  onChange={(e) =>
                    handleStepFieldChange(step.id, { objective: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Skill Multi-Agen yang Dipasang pada Tahap Ini:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((skill) => {
                    const active = step.skillIds.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => handleToggleStepSkill(step.id, skill.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {skill.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add Step Form */}
      <section
        aria-labelledby="add-step-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
      >
        <h3
          id="add-step-heading"
          className="text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Tambah Langkah Agen Baru ke Pipeline
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
          Sisipkan node agen tambahan (mis. Verifikator Hukum, Optimasi SQL, atau Penyunting Eksekutif) ke akhir rantai kerja.
        </p>

        <form onSubmit={handleAddStep} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="new-step-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Judul Langkah
              </label>
              <input
                id="new-step-title"
                type="text"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: Audit Kepatuhan Regulasi"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="new-step-role"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Peran Spesialis Agen
              </label>
              <input
                id="new-step-role"
                type="text"
                value={newRole}
                onChange={(e) => {
                  setNewRole(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: Auditor Kepatuhan"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="new-step-provider"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Platform AI
              </label>
              <select
                id="new-step-provider"
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value as ProviderId)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="gemini">{PROVIDER_META.gemini.name}</option>
                <option value="claude">{PROVIDER_META.claude.name}</option>
                <option value="openai">{PROVIDER_META.openai.name}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="new-step-handoff"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kontrak Handoff
              </label>
              <select
                id="new-step-handoff"
                value={newHandoff}
                onChange={(e) => setNewHandoff(e.target.value as HandoffMode)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {(Object.keys(HANDOFF_LABELS) as HandoffMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {HANDOFF_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-step-objective"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Tujuan Eksekusi Langkah
            </label>
            <input
              id="new-step-objective"
              type="text"
              value={newObjective}
              onChange={(e) => {
                setNewObjective(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Jelaskan hasil spesifik yang wajib dihasilkan agen pada langkah ini..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {formError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambahkan ke Pipeline</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
