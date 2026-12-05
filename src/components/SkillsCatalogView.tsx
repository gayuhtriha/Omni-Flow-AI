import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Search } from 'lucide-react';
import { PROVIDER_META } from '../bridge/presets';
import { validateCustomSkillInput } from '../bridge/engine';
import type {
  ProviderId,
  SpecializedSkill,
  WorkflowBlueprint,
} from '../bridge/types';

interface SkillsCatalogViewProps {
  skills: SpecializedSkill[];
  activeBlueprint: WorkflowBlueprint;
  onAddCustomSkill: (skill: SpecializedSkill) => void;
  onToggleSkillAcrossBlueprint: (skillId: string) => void;
}

const CATEGORY_FILTERS: Array<{
  id: 'all' | SpecializedSkill['category'];
  label: string;
}> = [
  { id: 'all', label: 'Semua Skill' },
  { id: 'orchestrator', label: 'Orkestrator' },
  { id: 'bridge_mcp', label: 'Jembatan MCP' },
  { id: 'verifier', label: 'Verifikator' },
  { id: 'optimizer', label: 'Efisiensi Kuota' },
  { id: 'guardrail', label: 'Keamanan' },
];

export const SkillsCatalogView: React.FC<SkillsCatalogViewProps> = ({
  skills,
  activeBlueprint,
  onAddCustomSkill,
  onToggleSkillAcrossBlueprint,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | SpecializedSkill['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom Skill Creator State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SpecializedSkill['category']>('orchestrator');
  const [summary, setSummary] = useState('');
  const [systemDirective, setSystemDirective] = useState('');
  const [handoffRule, setHandoffRule] = useState('');
  const [targetProviders, setTargetProviders] = useState<ProviderId[]>([
    'gemini',
    'claude',
    'openai',
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const filteredSkills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skills.filter((skill) => {
      if (categoryFilter !== 'all' && skill.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        skill.name.toLowerCase().includes(q) ||
        skill.summary.toLowerCase().includes(q) ||
        skill.systemDirective.toLowerCase().includes(q)
      );
    });
  }, [skills, categoryFilter, searchQuery]);

  const isSkillAttachedToBlueprint = (skillId: string): boolean =>
    activeBlueprint.steps.some((step) => step.skillIds.includes(skillId));

  const toggleTargetProvider = (provider: ProviderId) => {
    setTargetProviders((prev) =>
      prev.includes(provider)
        ? prev.filter((p) => p !== provider)
        : [...prev, provider]
    );
  };

  const handleCreateSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCustomSkillInput({
      name,
      summary,
      systemDirective,
      handoffRule,
      targetProviders,
    });
    if (!validation.valid) {
      setFormError(validation.error || 'Data skill belum valid.');
      setCreatedNotice(null);
      return;
    }

    const categoryLabels: Record<SpecializedSkill['category'], string> = {
      orchestrator: 'Orkestrator',
      bridge_mcp: 'Jembatan MCP',
      verifier: 'Verifikator',
      optimizer: 'Efisiensi Kuota',
      guardrail: 'Keamanan',
    };

    const newSkill: SpecializedSkill = {
      id: `skill-custom-${Date.now()}`,
      name: name.trim(),
      category,
      categoryLabel: categoryLabels[category],
      targetProviders,
      summary: summary.trim(),
      systemDirective: systemDirective.trim(),
      handoffRule: handoffRule.trim(),
      tokenImpactPct: category === 'optimizer' ? -15 : 0,
      activeByDefault: true,
      isCustom: true,
    };

    onAddCustomSkill(newSkill);
    setName('');
    setSummary('');
    setSystemDirective('');
    setHandoffRule('');
    setFormError(null);
    setCreatedNotice(`Skill "${newSkill.name}" berhasil ditambahkan dan diaktifkan pada pipeline saat ini.`);
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="skills-catalog-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="skills-catalog-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Pustaka Skill Khusus Multi-Agen &amp; Orkestrator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Setiap skill menyuntikkan protokol instruksi sistem dan kontrak handoff nyata saat alur kerja lintas-AI dieksekusi.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari skill khusus"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau fungsi skill..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Interactive Category Segmented Filter */}
        <div className="px-6 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {filteredSkills.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tidak ditemukan skill yang cocok dengan pencarian Anda.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ubah kata kunci pencarian atau buat skill kustom baru melalui formulir di bawah.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-3.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Tampilkan Semua Skill
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredSkills.map((skill) => {
              const attached = isSkillAttachedToBlueprint(skill.id);
              const tokenLabel =
                skill.tokenImpactPct < 0
                  ? `${skill.tokenImpactPct}% hemat token`
                  : skill.tokenImpactPct > 0
                    ? `+${skill.tokenImpactPct}% kedalaman audit`
                    : 'Netral token';

              return (
                <div
                  key={skill.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors"
                >
                  <div className="space-y-2 max-w-3xl">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span>{skill.categoryLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        Kompatibel:{' '}
                        {skill.targetProviders
                          .map((p) => PROVIDER_META[p].shortName)
                          .join(', ')}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{tokenLabel}</span>
                      {skill.isCustom && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            Kustom Pengguna
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {skill.name}
                    </h3>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {skill.summary}
                    </p>

                    <div className="pt-1 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                      <p>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Direktif Sistem:
                        </span>{' '}
                        {skill.systemDirective}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Kontrak Handoff:
                        </span>{' '}
                        {skill.handoffRule}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleSkillAcrossBlueprint(skill.id)}
                      className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        attached
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {attached ? 'Aktif di Pipeline' : 'Pasang ke Pipeline'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom Skill Authoring Form */}
      <section
        aria-labelledby="create-skill-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
      >
        <h3
          id="create-skill-heading"
          className="text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Buat Skill Khusus Baru
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
          Tambahkan modul keahlian baru (mis. Standar Akuntansi PSAK, Audit OWASP API, atau Lokalisasi Bahasa Hukum) untuk digunakan lintas Gemini, Claude, dan OpenAI.
        </p>

        <form onSubmit={handleCreateSkill} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="skill-name-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Nama Skill Khusus
              </label>
              <input
                id="skill-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: Auditor Kontrak OpenAPI 3.1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="skill-category-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Kategori Peran
              </label>
              <select
                id="skill-category-select"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as SpecializedSkill['category'])
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="orchestrator">Orkestrator</option>
                <option value="bridge_mcp">Jembatan MCP</option>
                <option value="verifier">Verifikator</option>
                <option value="optimizer">Efisiensi Kuota</option>
                <option value="guardrail">Keamanan</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Platform AI Target
              </span>
              <div className="flex items-center gap-2 pt-1">
                {(['gemini', 'claude', 'openai'] as ProviderId[]).map((prov) => {
                  const checked = targetProviders.includes(prov);
                  return (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => toggleTargetProvider(prov)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        checked
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {PROVIDER_META[prov].shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="skill-summary-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Ringkasan Fungsi
              </label>
              <input
                id="skill-summary-input"
                type="text"
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Menjelaskan kegunaan skill ini dalam kolaborasi multi-agen..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="skill-handoff-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Aturan Handoff ke Agen Hilir
              </label>
              <input
                id="skill-handoff-input"
                type="text"
                value={handoffRule}
                onChange={(e) => {
                  setHandoffRule(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Contoh: Lampirkan daftar endpoint yang telah tervalidasi."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="skill-directive-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Instruksi Sistem Agen (System Directive)
            </label>
            <textarea
              id="skill-directive-input"
              rows={3}
              value={systemDirective}
              onChange={(e) => {
                setSystemDirective(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Tuliskan instruksi perilaku teknis yang akan disuntikkan ke prompt sistem agen..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {formError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}

          {createdNotice && (
            <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{createdNotice}</span>
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan &amp; Aktifkan Skill</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
