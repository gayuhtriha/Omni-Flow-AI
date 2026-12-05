import type {
  AccountProfileConfig,
  AccountTier,
  CommunicationLink,
  ExecutionTrace,
  ProviderId,
  SpecializedSkill,
  TierSpec,
  WorkflowBlueprint,
} from './types';

export const PROVIDER_META: Record<
  ProviderId,
  {
    name: string;
    shortName: string;
    vendor: string;
    strength: string;
    defaultModel: string;
    fastModel: string;
    envVarName: string;
  }
> = {
  gemini: {
    name: 'Google Gemini',
    shortName: 'Gemini',
    vendor: 'Google DeepMind',
    strength: 'Sintesis konteks panjang 1M+ token, penalaran cepat & ekstraksi multimodal',
    defaultModel: 'gemini-4-hydrogen',
    fastModel: 'gemini-3.1-flash-lite',
    envVarName: 'GEMINI_API_KEY',
  },
  claude: {
    name: 'Anthropic Claude',
    shortName: 'Claude',
    vendor: 'Anthropic',
    strength: 'Arsitektur perangkat lunak, penulisan terstruktur & audit nuansa logika',
    defaultModel: 'claude-sonnet-4-20250514',
    fastModel: 'claude-3-5-haiku-latest',
    envVarName: 'ANTHROPIC_API_KEY',
  },
  openai: {
    name: 'OpenAI GPT',
    shortName: 'OpenAI',
    vendor: 'OpenAI',
    strength: 'Validasi skema JSON ketat, sintesis keputusan & kepatuhan kontrak API',
    defaultModel: 'gpt-4.1',
    fastModel: 'gpt-4o-mini',
    envVarName: 'OPENAI_API_KEY',
  },
};

export const ACCOUNT_TIER_SPECS: Record<ProviderId, Record<AccountTier, TierSpec>> = {
  gemini: {
    free: {
      tier: 'free',
      label: 'Gratis / AI Studio Starter',
      audience: 'Eksplorasi individu & prototipe alur kerja',
      rpmLimit: 15,
      tpmLimit: 250000,
      contextWindowK: 1000,
      monthlyBudgetTokensM: 15,
      costPer1kTokensUsd: 0,
      priorityLevel: 'Antrean Standar',
    },
    pro: {
      tier: 'pro',
      label: 'Pro / Pay-As-You-Go Tier 1',
      audience: 'Pengembang aktif & otomatisasi harian',
      rpmLimit: 360,
      tpmLimit: 2000000,
      contextWindowK: 1000,
      monthlyBudgetTokensM: 120,
      costPer1kTokensUsd: 0.0006,
      priorityLevel: 'Prioritas Reguler',
    },
    team: {
      tier: 'team',
      label: 'Tim / Workspace Tier 2',
      audience: 'Tim produk lintas divisi & pipeline produksi',
      rpmLimit: 1000,
      tpmLimit: 4000000,
      contextWindowK: 2000,
      monthlyBudgetTokensM: 500,
      costPer1kTokensUsd: 0.0005,
      priorityLevel: 'Prioritas Tinggi',
    },
    enterprise: {
      tier: 'enterprise',
      label: 'Enterprise / Provisioned',
      audience: 'Operasional skala besar dengan SLA khusus',
      rpmLimit: 4000,
      tpmLimit: 10000000,
      contextWindowK: 2000,
      monthlyBudgetTokensM: 2500,
      costPer1kTokensUsd: 0.0004,
      priorityLevel: 'Throughput Terdedikasi',
    },
  },
  claude: {
    free: {
      tier: 'free',
      label: 'Gratis / Evaluasi Awal',
      audience: 'Uji coba prompt & validasi draf terbatas',
      rpmLimit: 5,
      tpmLimit: 25000,
      contextWindowK: 200,
      monthlyBudgetTokensM: 2,
      costPer1kTokensUsd: 0,
      priorityLevel: 'Kuota Terbatas',
    },
    pro: {
      tier: 'pro',
      label: 'Pro / Build Tier 2',
      audience: 'Rekayasa perangkat lunak & analisis dokumen',
      rpmLimit: 50,
      tpmLimit: 80000,
      contextWindowK: 200,
      monthlyBudgetTokensM: 60,
      costPer1kTokensUsd: 0.003,
      priorityLevel: 'Prioritas Reguler',
    },
    team: {
      tier: 'team',
      label: 'Tim / Scale Tier 3',
      audience: 'Kolaborasi multi-agen engineering & riset',
      rpmLimit: 1000,
      tpmLimit: 400000,
      contextWindowK: 200,
      monthlyBudgetTokensM: 350,
      costPer1kTokensUsd: 0.0028,
      priorityLevel: 'Prioritas Tinggi',
    },
    enterprise: {
      tier: 'enterprise',
      label: 'Enterprise / Tier 4 Custom',
      audience: 'Organisasi teregulasi dengan audit penuh',
      rpmLimit: 4000,
      tpmLimit: 2000000,
      contextWindowK: 500,
      monthlyBudgetTokensM: 2000,
      costPer1kTokensUsd: 0.0024,
      priorityLevel: 'Throughput Terdedikasi',
    },
  },
  openai: {
    free: {
      tier: 'free',
      label: 'Gratis / Sandbox Tier',
      audience: 'Pengujian skema kontrak JSON & validasi ringan',
      rpmLimit: 3,
      tpmLimit: 40000,
      contextWindowK: 128,
      monthlyBudgetTokensM: 3,
      costPer1kTokensUsd: 0,
      priorityLevel: 'Kuota Dasar',
    },
    pro: {
      tier: 'pro',
      label: 'Pro / Usage Tier 2',
      audience: 'Otomatisasi workflow API & ekstraksi terstruktur',
      rpmLimit: 500,
      tpmLimit: 450000,
      contextWindowK: 128,
      monthlyBudgetTokensM: 100,
      costPer1kTokensUsd: 0.002,
      priorityLevel: 'Prioritas Reguler',
    },
    team: {
      tier: 'team',
      label: 'Tim / Usage Tier 4',
      audience: 'Orkestrasi produksi lintas departemen',
      rpmLimit: 5000,
      tpmLimit: 2000000,
      contextWindowK: 128,
      monthlyBudgetTokensM: 600,
      costPer1kTokensUsd: 0.0018,
      priorityLevel: 'Prioritas Tinggi',
    },
    enterprise: {
      tier: 'enterprise',
      label: 'Enterprise / Scale Tier 5',
      audience: 'Beban kerja misi-kritis latensi rendah',
      rpmLimit: 10000,
      tpmLimit: 10000000,
      contextWindowK: 128,
      monthlyBudgetTokensM: 3000,
      costPer1kTokensUsd: 0.0015,
      priorityLevel: 'Throughput Terdedikasi',
    },
  },
};

export const INITIAL_ACCOUNT_PROFILES: AccountProfileConfig[] = [
  {
    provider: 'gemini',
    providerName: 'Google Gemini',
    selectedTier: 'pro',
    accountAlias: 'Workspace Utama · Google AI',
    preferredModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    usedTokensMonthK: 14200,
    enabled: true,
  },
  {
    provider: 'claude',
    providerName: 'Anthropic Claude',
    selectedTier: 'pro',
    accountAlias: 'Node Arsitektur · Anthropic',
    preferredModel: 'claude-sonnet-4-20250514',
    fallbackModel: 'claude-3-5-haiku-latest',
    usedTokensMonthK: 8450,
    enabled: true,
  },
  {
    provider: 'openai',
    providerName: 'OpenAI GPT',
    selectedTier: 'pro',
    accountAlias: 'Node Validasi · OpenAI',
    preferredModel: 'gpt-4.1',
    fallbackModel: 'gpt-4o-mini',
    usedTokensMonthK: 9800,
    enabled: true,
  },
];

export const INITIAL_SKILLS: SpecializedSkill[] = [
  {
    id: 'skill-dag-orchestrator',
    name: 'Dekomposisi Tugas DAG Orkestrator',
    category: 'orchestrator',
    categoryLabel: 'Orkestrator',
    targetProviders: ['gemini', 'claude', 'openai'],
    summary:
      'Memecah permintaan kompleks menjadi graf langkah terarah dengan kriteria keberhasilan eksplisit untuk tiap agen.',
    systemDirective:
      'Susun pemecahan masalah secara sistematis: identifikasi ruang lingkup utama, ketergantungan antar-tahap, dan kriteria hasil terukur sebelum menarik kesimpulan.',
    handoffRule: 'Sertakan daftar poin keputusan kunci untuk diteruskan ke agen berikutnya.',
    tokenImpactPct: -12,
    activeByDefault: true,
  },
  {
    id: 'skill-mcp-normalizer',
    name: 'Normalisasi Konteks Protokol MCP',
    category: 'bridge_mcp',
    categoryLabel: 'Jembatan MCP',
    targetProviders: ['gemini', 'claude', 'openai'],
    summary:
      'Menstandarkan pertukaran memori antar vendor (Gemini, Claude, OpenAI) agar format konteks dan istilah teknis tetap konsisten.',
    systemDirective:
      'Pertahankan kesinambungan konteks dari artefak agen sebelumnya. Gunakan terminologi yang seragam dan rujuk fakta yang sudah tervalidasi di memori bersama.',
    handoffRule: 'Kemas ringkasan konteks dalam blok Fakta Utama, Keputusan, dan Tindak Lanjut.',
    tokenImpactPct: -18,
    activeByDefault: true,
  },
  {
    id: 'skill-cross-verifier',
    name: 'Audit Silang & Anti-Halusinasi',
    category: 'verifier',
    categoryLabel: 'Verifikator',
    targetProviders: ['claude', 'openai', 'gemini'],
    summary:
      'Memeriksa konsistensi klaim, potensi asumsi tersembunyi, dan celah logika dari keluaran agen hulu sebelum tahap akhir.',
    systemDirective:
      'Evaluasi secara kritis masukan dari agen sebelumnya: koreksi kontradiksi logis, tandai asumsi yang belum terbukti, dan perkuat argumen dengan alasan konkret.',
    handoffRule: 'Tampilkan koreksi penting jika ditemukan ketidaksesuaian antar langkah.',
    tokenImpactPct: 6,
    activeByDefault: true,
  },
  {
    id: 'skill-token-compressor',
    name: 'Optimasi & Kompresi Anggaran Token',
    category: 'optimizer',
    categoryLabel: 'Efisiensi Kuota',
    targetProviders: ['gemini', 'claude', 'openai'],
    summary:
      'Memangkas pengulangan kata dan basa-basi antar-agen sehingga penggunaan kuota pada akun Gratis maupun Pro jauh lebih hemat.',
    systemDirective:
      'Jawab dengan kepadatan informasi tinggi, langsung pada inti teknis dan operasional tanpa kalimat pembuka klise atau pengulangan yang tidak perlu.',
    handoffRule: 'Pangkas narasi redundan saat meneruskan payload ke langkah hilir.',
    tokenImpactPct: -28,
    activeByDefault: false,
  },
  {
    id: 'skill-security-guardrail',
    name: 'Penjaga Keamanan & Privasi Data',
    category: 'guardrail',
    categoryLabel: 'Keamanan',
    targetProviders: ['claude', 'openai', 'gemini'],
    summary:
      'Memastikan rekomendasi kode maupun alur bisnis mematuhi praktik autentikasi aman, validasi input, dan perlindungan rahasia.',
    systemDirective:
      'Pastikan setiap rancangan teknis bebas dari kredensial tertanam, menerapkan validasi input ketat, dan menjaga batasan hak akses antar layanan.',
    handoffRule: 'Blokir penyertaan token rahasia atau data sensitif mentah pada artefak.',
    tokenImpactPct: 4,
    activeByDefault: true,
  },
  {
    id: 'skill-actionable-contract',
    name: 'Penyusun Rencana Eksekusi Siap Pakai',
    category: 'orchestrator',
    categoryLabel: 'Orkestrator',
    targetProviders: ['openai', 'gemini', 'claude'],
    summary:
      'Mengubah hasil diskusi multi-agen menjadi daftar langkah implementasi konkret beserta indikator keberhasilan.',
    systemDirective:
      'Akhiri analisis dengan rencana tindak lanjut berurutan yang jelas: penanggung jawab sistem, langkah teknis spesifik, dan metrik verifikasi.',
    handoffRule: 'Hasilkan keluaran akhir yang langsung siap dieksekusi oleh tim.',
    tokenImpactPct: 5,
    activeByDefault: true,
  },
];

export const COMMUNICATION_LINKS: CommunicationLink[] = [
  {
    id: 'link-orch-gemini',
    sourceNode: 'orchestrator',
    targetNode: 'gemini',
    label: 'Orkestrator <-> Google Gemini',
    protocol: 'Supervisor Dispatch',
    payloadFormat: 'JSON-RPC 2.0 / Konteks Dokumen Panjang',
    compressionRatio: '1.0x Native Stream',
    description:
      'Jalur utama pendelegasian pemetaan konteks luas, ekstraksi fakta cepat, dan sintesis awal menggunakan mesin Gemini.',
    sampleEnvelope:
      '{"protocol":"A2A/1.2","route":"orchestrator->gemini","model":"gemini-4-hydrogen","contextMode":"long_window","skills":["dag-orchestrator"]}',
  },
  {
    id: 'link-gemini-claude',
    sourceNode: 'gemini',
    targetNode: 'claude',
    label: 'Google Gemini -> Anthropic Claude',
    protocol: 'A2A Direct',
    payloadFormat: 'Artefak Terstruktur MCP + Peta Fakta',
    compressionRatio: 'Hemat 34% Token Handoff',
    description:
      'Meneruskan peta fakta hasil ekstraksi Gemini ke Claude untuk perancangan arsitektur mendalam, penulisan kode, atau analisis kebijakan.',
    sampleEnvelope:
      '{"handoff":"gemini->claude","artifactType":"research_digest","verifiedFacts":6,"targetTask":"deep_architecture_design"}',
  },
  {
    id: 'link-claude-openai',
    sourceNode: 'claude',
    targetNode: 'openai',
    label: 'Anthropic Claude -> OpenAI GPT',
    protocol: 'Verifier Loop',
    payloadFormat: 'Kontrak Evaluasi & Skema Tindakan',
    compressionRatio: 'Hemat 29% Token Handoff',
    description:
      'Mengirim rancangan solusi dari Claude ke OpenAI untuk audit silang logika, pengecekan kepatuhan kontrak, dan pemformatan hasil eksekusi.',
    sampleEnvelope:
      '{"handoff":"claude->openai","artifactType":"architecture_proposal","auditChecks":["consistency","edge_cases","execution_plan"]}',
  },
  {
    id: 'link-orch-claude',
    sourceNode: 'orchestrator',
    targetNode: 'claude',
    label: 'Orkestrator <-> Anthropic Claude',
    protocol: 'Supervisor Dispatch',
    payloadFormat: 'Instruksi Sistem Berlapis + Guardrail',
    compressionRatio: '1.0x Native Stream',
    description:
      'Koneksi kendali langsung dari pusat orkestrasi ke Claude dengan dukungan rute failover transparan bila kuota akun mencapai batas.',
    sampleEnvelope:
      '{"protocol":"A2A/1.2","route":"orchestrator->claude","failoverPolicy":"auto_bridge","skills":["cross-verifier","security-guardrail"]}',
  },
  {
    id: 'link-orch-openai',
    sourceNode: 'orchestrator',
    targetNode: 'openai',
    label: 'Orkestrator <-> OpenAI GPT',
    protocol: 'Supervisor Dispatch',
    payloadFormat: 'Skema Keputusan & Rencana Operasional',
    compressionRatio: '1.0x Native Stream',
    description:
      'Koneksi kendali langsung dari pusat orkestrasi ke OpenAI untuk validasi skema ketat, penyusunan daftar aksi, dan keputusan akhir.',
    sampleEnvelope:
      '{"protocol":"A2A/1.2","route":"orchestrator->openai","outputContract":"actionable_synthesis","skills":["actionable-contract"]}',
  },
  {
    id: 'link-mcp-bus',
    sourceNode: 'mcp_bus',
    targetNode: 'orchestrator',
    label: 'Bus Memori MCP <-> Semua Agen',
    protocol: 'MCP Context Bus',
    payloadFormat: 'Shared State Store & Riwayat Artefak',
    compressionRatio: 'Deduplikasi Konteks 42%',
    description:
      'Lapisan memori bersama Model Context Protocol yang menjaga agar ketiga AI berbagi konteks yang sama tanpa mengirim ulang dokumen berulang kali.',
    sampleEnvelope:
      '{"mcpVersion":"2026.1","sharedMemoryKeys":["task_goal","extracted_constraints","verified_decisions"],"ttlSec":3600}',
  },
];

export const WORKFLOW_BLUEPRINTS: WorkflowBlueprint[] = [
  {
    id: 'bp-supervisor-product',
    name: 'Orkestrasi Arsitektur & Peluncuran Produk Lintas-AI',
    framework: 'supervisor_hub',
    frameworkLabel: 'Supervisor Hub-and-Spoke',
    summary:
      'Orkestrator membagi tugas ke Gemini (riset & pemetaan kebutuhan), Claude (rancangan sistem & mitigasi risiko), dan OpenAI (rencana eksekusi & KPI).',
    samplePrompt:
      'Rancang sistem otomatisasi layanan pelanggan omnichannel untuk bisnis e-commerce Indonesia dengan 50.000 pesanan/bulan agar waktu respons turun di bawah 30 detik namun tetap akurat dan aman.',
    steps: [
      {
        id: 'step-1',
        order: 1,
        title: 'Pemetaan Konteks & Dekomposisi Kebutuhan',
        role: 'Analis Riset & Pemetaan Sistem',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-dag-orchestrator', 'skill-mcp-normalizer'],
        objective:
          'Petakan kebutuhan fungsional, beban kerja utama, batasan integrasi, dan prioritas metrik keberhasilan.',
      },
      {
        id: 'step-2',
        order: 2,
        title: 'Perancangan Arsitektur & Mitigasi Risiko',
        role: 'Arsitek Solusi & Keamanan',
        provider: 'claude',
        model: 'claude-sonnet-4-20250514',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-mcp-normalizer', 'skill-security-guardrail'],
        objective:
          'Susun desain komponen teknis, alur data, perlindungan keamanan, dan strategi penanganan lonjakan trafik.',
      },
      {
        id: 'step-3',
        order: 3,
        title: 'Verifikasi Silang & Peta Jalan Implementasi',
        role: 'Auditor Eksekusi & Sintesis Akhir',
        provider: 'openai',
        model: 'gpt-4.1',
        handoffMode: 'full_context',
        skillIds: ['skill-cross-verifier', 'skill-actionable-contract'],
        objective:
          'Audit keselarasan antara kebutuhan dan arsitektur, lalu hasilkan tahapan implementasi konkret beserta target terukur.',
      },
    ],
  },
  {
    id: 'bp-sequential-code-audit',
    name: 'Pipeline Audit Kode, Keamanan & Refaktor A2A',
    framework: 'sequential_a2a',
    frameworkLabel: 'Pipeline Sekuensial A2A',
    summary:
      'Rantai handoff ketat: Gemini memetakan alur modul, Claude merancang perbaikan kode bersih, dan OpenAI memverifikasi celah keamanan serta uji regresi.',
    samplePrompt:
      'Susun arsitektur endpoint webhook pembayaran lintas gateway (QRIS, Virtual Account, Kartu) yang tahan duplikasi transaksi (idempotent), aman dari pemalsuan tanda tangan, dan mudah diaudit.',
    steps: [
      {
        id: 'step-c1',
        order: 1,
        title: 'Analisis Alur Transaksi & Titik Rawan',
        role: 'Analis Protokol Integrasi',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-dag-orchestrator', 'skill-security-guardrail'],
        objective:
          'Identifikasi seluruh skenario kegagalan jaringan, race condition, dan ancaman keamanan pada alur webhook.',
      },
      {
        id: 'step-c2',
        order: 2,
        title: 'Desain Pola Idempotency & Struktur Layanan',
        role: 'Insinyur Backend Utama',
        provider: 'claude',
        model: 'claude-sonnet-4-20250514',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-mcp-normalizer', 'skill-security-guardrail'],
        objective:
          'Rancang skema kunci idempotensi, verifikasi HMAC, antrean retry eksponensial, dan pencatatan audit.',
      },
      {
        id: 'step-c3',
        order: 3,
        title: 'Daftar Uji Keamanan & Kontrak Operasional',
        role: 'Verifikator QA & Keamanan',
        provider: 'openai',
        model: 'gpt-4.1',
        handoffMode: 'strict_json',
        skillIds: ['skill-cross-verifier', 'skill-actionable-contract'],
        objective:
          'Verifikasi tidak ada celah terbuka dan susun daftar skenario pengujian otomatis yang wajib lulus sebelum rilis.',
      },
    ],
  },
  {
    id: 'bp-consensus-strategy',
    name: 'Konsensus Strategi Bisnis & Verifikasi Fakta',
    framework: 'consensus_verifier',
    frameworkLabel: 'Konsensus & Verifikasi Silang',
    summary:
      'Menggabungkan dua sudut pandang analitis berbeda lalu menyaring klaim lemah melalui agen verifikator independen.',
    samplePrompt:
      'Evaluasi strategi ekspansi aplikasi manajemen inventori UMKM dari model langganan bulanan murni ke model hibrida (SaaS + pembiayaan rantai pasok) untuk pasar Asia Tenggara.',
    steps: [
      {
        id: 'step-s1',
        order: 1,
        title: 'Analisis Peluang Pasar & Unit Economics',
        role: 'Analis Strategi Pertumbuhan',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-dag-orchestrator', 'skill-token-compressor'],
        objective:
          'Uraikan potensi pendapatan, daya tarik bagi UMKM, serta faktor pendorong adopsi di lapangan.',
      },
      {
        id: 'step-s2',
        order: 2,
        title: 'Uji Tekanan Risiko Regulasi & Kredit',
        role: 'Analis Risiko & Kepatuhan',
        provider: 'claude',
        model: 'claude-sonnet-4-20250514',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-cross-verifier', 'skill-mcp-normalizer'],
        objective:
          'Uji asumsi bisnis terhadap risiko gagal bayar, kepatuhan regulasi keuangan, dan beban operasional.',
      },
      {
        id: 'step-s3',
        order: 3,
        title: 'Keputusan Konsensus & Rekomendasi Eksekutif',
        role: 'Moderator Konsensus Eksekutif',
        provider: 'openai',
        model: 'gpt-4.1',
        handoffMode: 'full_context',
        skillIds: ['skill-cross-verifier', 'skill-actionable-contract'],
        objective:
          'Timbang pro-kontra kedua agen sebelumnya dan rumuskan rekomendasi keputusan bertahap yang paling realistis.',
      },
    ],
  },
  {
    id: 'bp-adaptive-efficiency',
    name: 'Router Hemat Kuota Lintas Skema Akun',
    framework: 'adaptive_router',
    frameworkLabel: 'Router Efisiensi Adaptif',
    summary:
      'Mengoptimalkan pemakaian kuota lintas akun Gratis dan Pro dengan kompresi konteks MCP penuh untuk pemrosesan rutin berkecepatan tinggi.',
    samplePrompt:
      'Ubah catatan rapat lintas divisi (Produk, Engineering, Operasional) mengenai keterlambatan pengiriman fitur kuartal 3 menjadi ringkasan akar masalah, pembagian tanggung jawab, dan jadwal pemulihan 14 hari.',
    steps: [
      {
        id: 'step-a1',
        order: 1,
        title: 'Ekstraksi Cepat & Kompresi Fakta Utama',
        role: 'Agen Triage Cepat',
        provider: 'gemini',
        model: 'gemini-3.1-flash-lite',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-token-compressor', 'skill-mcp-normalizer'],
        objective:
          'Saring inti kendala, ketergantungan tim, dan tenggat waktu dengan pemakaian token seminimal mungkin.',
      },
      {
        id: 'step-a2',
        order: 2,
        title: 'Penyusunan Rencana Pemulihan 14 Hari',
        role: 'Koordinator Operasional',
        provider: 'openai',
        model: 'gpt-4o-mini',
        handoffMode: 'mcp_compressed',
        skillIds: ['skill-token-compressor', 'skill-actionable-contract'],
        objective:
          'Susun jadwal pemulihan harian yang realistis beserta indikator keberhasilan tiap divisi.',
      },
    ],
  },
];

export const INITIAL_TRACES: ExecutionTrace[] = [
  {
    id: 'trace-seed-01',
    timestamp: '2026-12-04T19:48:12.000Z',
    blueprintName: 'Orkestrasi Arsitektur & Peluncuran Produk Lintas-AI',
    framework: 'supervisor_hub',
    frameworkLabel: 'Supervisor Hub-and-Spoke',
    routingPolicy: 'auto_failover',
    prompt:
      'Rancang integrasi sinkronisasi inventori real-time antara gudang fisik dan 3 marketplace besar dengan toleransi gangguan jaringan.',
    status: 'completed',
    totalLatencyMs: 3840,
    totalTokens: 1860,
    estimatedCostUsd: 0.0029,
    steps: [
      {
        stepId: 'step-1',
        stepTitle: 'Pemetaan Konteks & Dekomposisi Kebutuhan',
        role: 'Analis Riset & Pemetaan Sistem',
        requestedProvider: 'gemini',
        effectiveProvider: 'gemini',
        effectiveModel: 'gemini-4-hydrogen',
        routeMode: 'native',
        routeNote: 'Konektor native Google Gemini aktif (Pro Tier)',
        handoffInputPreview: 'Tugas awal pengguna + Kontrak DAG Orkestrator',
        outputText:
          '1. Kebutuhan Inti: Sinkronisasi stok dua arah dengan latensi < 3 detik.\n2. Tantangan Utama: Overselling saat flash sale & pembatasan rate-limit API tiap marketplace.\n3. Metrik Target: Akurasi stok 99,95% dan pemulihan antrean otomatis saat webhook gagal.',
        latencyMs: 1180,
        inputTokens: 210,
        outputTokens: 380,
        appliedSkillNames: [
          'Dekomposisi Tugas DAG Orkestrator',
          'Normalisasi Konteks Protokol MCP',
        ],
        status: 'completed',
      },
      {
        stepId: 'step-2',
        stepTitle: 'Perancangan Arsitektur & Mitigasi Risiko',
        role: 'Arsitek Solusi & Keamanan',
        requestedProvider: 'claude',
        effectiveProvider: 'claude',
        effectiveModel: 'claude-sonnet-4-20250514',
        routeMode: 'native',
        routeNote: 'Rute A2A tervalidasi melalui Bus Memori MCP',
        handoffInputPreview: '[MCP Envelope] 3 fakta terverifikasi dari Google Gemini',
        outputText:
          'Arsitektur Event-Driven Ledger: Gunakan buku besar stok tunggal berbasis event log (outbox pattern), buffer stok pengaman dinamis 5% saat trafik puncak, serta pembatas arus (token bucket) spesifik per akun marketplace.',
        latencyMs: 1420,
        inputTokens: 340,
        outputTokens: 440,
        appliedSkillNames: [
          'Normalisasi Konteks Protokol MCP',
          'Penjaga Keamanan & Privasi Data',
        ],
        status: 'completed',
      },
      {
        stepId: 'step-3',
        stepTitle: 'Verifikasi Silang & Peta Jalan Implementasi',
        role: 'Auditor Eksekusi & Sintesis Akhir',
        requestedProvider: 'openai',
        effectiveProvider: 'openai',
        effectiveModel: 'gpt-4.1',
        routeMode: 'native',
        routeNote: 'Verifikasi konsensus selesai tanpa konflik skema',
        handoffInputPreview: '[MCP Envelope] Artefak Gemini + Arsitektur Claude',
        outputText:
          'Audit Silang Lulus: Outbox pattern mencegah kehilangan pembaruan stok. Tahap Minggu 1: Skema buku besar & idempotency key. Minggu 2: Worker sinkronisasi berprioritas & rekonsiliasi berkala tiap 15 menit.',
        latencyMs: 1240,
        inputTokens: 490,
        outputTokens: 490,
        appliedSkillNames: [
          'Audit Silang & Anti-Halusinasi',
          'Penyusun Rencana Eksekusi Siap Pakai',
        ],
        status: 'completed',
      },
    ],
    finalSynthesis:
      'Solusi terpadu menggabungkan Event-Driven Outbox Ledger (mencegah kehilangan event), Buffer Stok Dinamis saat lonjakan pesanan, dan Adaptive Rate-Limiter per marketplace dengan rekonsiliasi otomatis 15 menit.',
  },
];
