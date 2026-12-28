export type Lang = 'en' | 'id'

const en = {
  'nav.investigate': 'Investigate',
  'nav.watchlist': 'Watchlist',
  'nav.evaluation': 'Evaluation',
  'nav.history': 'History',

  'layout.tagline': 'Transaction risk console',
  'layout.serverOnline': 'Server online',
  'layout.serverOffline': 'Server unreachable',
  'layout.footer': 'Flagging decisions are handled by the deterministic rules engine.',

  'investigate.section': 'Investigation',
  'investigate.title': 'Look up a transaction',
  'investigate.description':
    'Search by transaction ID. The system computes a risk score, retrieves matching policy references, and drafts a written report.',
  'investigate.empty': 'Type an ID, or pick a sample above to start.',
  'investigate.loadingPrefix': 'Processing',
  'investigate.loadingSuffix':
    '— data lookup, scoring, policy retrieval, and report drafting.',
  'investigate.errorNotFound': 'Transaction not found',
  'investigate.errorGeneric': 'Investigation failed',
  'investigate.errorNotFoundDetail': 'No row matches ID',

  'form.placeholder': 'Transaction ID',
  'form.trySample': 'Samples',
  'form.processing': 'Processing',
  'form.investigate': 'Investigate',
  'form.sample.highFraud': 'High · fraud',
  'form.sample.highNotFraud': 'High · clean',
  'form.sample.medium': 'Medium',
  'form.sample.lowClean': 'Low · clean',
  'form.sample.lowFraud': 'Low · fraud missed',

  'risk.low': 'Low',
  'risk.medium': 'Medium',
  'risk.high': 'High',
  'risk.badge.low': 'Low risk',
  'risk.badge.medium': 'Medium risk',
  'risk.badge.high': 'High risk',

  'score.suffix': 'of 100',

  'report.headlineFlag': 'Flag for manual review',
  'report.headlineReview': 'Review recommended',
  'report.headlineClear': 'Cleared',
  'report.summary':
    'The risk score is computed by a deterministic rules engine. Policy references are drawn from internal AML, KYC, and Fraud Investigation SOP documents.',
  'report.label.transaction': 'Transaction',
  'report.stat.flagged': 'Flagged',
  'report.stat.reviewNeeded': 'Review',
  'report.stat.decisionSource': 'Decision source',
  'report.stat.factorCount': 'Factors',
  'report.stat.yes': 'Yes',
  'report.stat.no': 'No',
  'report.stat.signal': 'signal',
  'report.stat.signals': 'signals',
  'report.card.factors.title': 'Suspicious factors',
  'report.card.factors.subtitle': 'Output of the scoring engine',
  'report.card.factors.empty': 'No suspicious signals.',
  'report.card.actions.title': 'Recommended actions',
  'report.card.actions.subtitle': 'Drafted from retrieved policy context',
  'report.card.actions.empty': 'No actions recommended.',
  'report.card.policy.title': 'Policy references',
  'report.card.policy.subtitle': 'AML, KYC, and SOP documents',
  'report.card.policy.empty': 'No matching policy found.',
  'report.card.policy.fallback': 'Policy',
  'report.policy.showMore': 'Show more',
  'report.policy.showLess': 'Show less',
  'report.card.assessment.title': 'Analyst summary',
  'report.card.assessment.subtitle': 'Final assessment',

  'suspicious.section': 'Watchlist',
  'suspicious.title': 'Most suspicious transactions',
  'suspicious.description':
    'Ranked by anomaly, device, and velocity signals, then scored by the rules engine. Select a row to open the full investigation.',
  'suspicious.topN': 'Top {n}',
  'suspicious.open': 'Investigate {id}',
  'suspicious.loading': 'Loading…',
  'suspicious.errorPrefix': 'Failed to load',
  'suspicious.col.transaction': 'Transaction',
  'suspicious.col.amount': 'Amount',
  'suspicious.col.anomaly': 'Anomaly',
  'suspicious.col.score': 'Score',
  'suspicious.col.risk': 'Risk',
  'suspicious.col.signals': 'Top signals',

  'evaluate.section': 'Engine performance',
  'evaluate.title': 'How well does the scoring engine catch fraud?',
  'evaluate.description':
    'The scoring engine runs against every row in SQLite, then predicted_flag is compared against the dataset fraud_flag.',
  'evaluate.threshold.label': 'Flag threshold',
  'evaluate.threshold.helpPrefix': 'A transaction is flagged when risk_score ≥',
  'evaluate.threshold.lo': 'aggressive · high recall',
  'evaluate.threshold.hi': 'conservative · high precision',
  'evaluate.loading': 'Computing metrics…',
  'evaluate.errorPrefix': 'Failed',
  'evaluate.metric.accuracy': 'Accuracy',
  'evaluate.metric.precision': 'Precision',
  'evaluate.metric.recall': 'Recall',
  'evaluate.metric.f1': 'F1 score',
  'evaluate.hint.rows': 'rows',
  'evaluate.hint.precision': 'flagged → actual fraud',
  'evaluate.hint.recall': 'fraud → caught',
  'evaluate.hint.f1': 'balance',
  'evaluate.cm.title': 'Confusion matrix',
  'evaluate.cm.subtitle': 'Predicted vs. actual fraud labels',
  'evaluate.cm.tp': 'True positive',
  'evaluate.cm.fp': 'False positive',
  'evaluate.cm.fn': 'False negative',
  'evaluate.cm.tn': 'True negative',
  'evaluate.cm.predictedFraud': 'Predicted fraud',
  'evaluate.cm.predictedClean': 'Predicted clean',
  'evaluate.cm.actualFraud': 'Actually fraud',
  'evaluate.cm.actualClean': 'Actually clean',
  'evaluate.cm.ofDataset': 'of dataset',
  'evaluate.note.heading': 'Why is recall low?',
  'evaluate.note.mlHeading': 'This evaluation includes training data.',
  'evaluate.note.mlBody':
    'The metrics above cover the full dataset, including rows used to train the model. Use held-out test metrics to assess performance on unseen transactions; full-set results can overestimate it.',
  'evaluate.note.body':
    'Only anomaly_score has meaningful correlation with fraud_flag (~0.67). Other features are essentially uncorrelated, so the rules engine keeps precision high while recall stays bounded. Lifting recall further would require a trained statistical classifier.',

  'error.boundary.title': 'Something went wrong',
  'error.boundary.body': 'The app hit an unexpected error. Try reloading.',
  'error.boundary.reload': 'Reload',

  'theme.system': 'System',
  'theme.light': 'Light',
  'theme.dark': 'Dark',

  'history.section': 'History',
  'history.title': 'Past investigations',
  'history.description':
    'Every investigation runs through this log. Select a transaction link to read its saved report.',
  'history.empty': 'No investigations yet. Run one to populate this list.',
  'history.col.timestamp': 'Time',
  'history.col.transaction': 'Transaction',
  'history.col.score': 'Score',
  'history.col.risk': 'Risk',
  'history.col.summary': 'Summary',
  'history.limitN': 'Latest {n}',
  'history.loading': 'Loading…',

  'investigate.step.lookup': 'Pull transaction record',
  'investigate.step.score': 'Compute risk score',
  'investigate.step.retrieve': 'Retrieve policy excerpts',
  'investigate.step.generate': 'Generate investigation narrative',
  'investigate.step.compose': 'Compose case file',
  'evaluate.metrics.title': 'Metrics',
  'evaluate.cm.fnSub': 'Missed',
  'evaluate.cm.fpSub': 'Over-flagged',
  'evaluate.engine.label': 'Scoring engine',
  'evaluate.engine.rule': 'Rule-based',
  'evaluate.engine.ml': 'ML model',
  'evaluate.engine.ruleDescription':
    'Hand-coded thresholds in app/tools/risk_scoring_tool.py. High precision, bounded recall — only anomaly_score has signal.',
  'evaluate.engine.mlDescription':
    'RandomForest trained on the same features, including categorical encoders for payment_channel and authentication_type. Trades a little precision for much higher recall.',
  'evaluate.engine.notTrained':
    'ML model has not been trained yet. Run `python -m scripts.train_classifier` to train it.',
}

const id: typeof en = {
  'nav.investigate': 'Investigasi',
  'nav.watchlist': 'Daftar Pantauan',
  'nav.evaluation': 'Evaluasi',
  'nav.history': 'Riwayat',

  'layout.tagline': 'Konsol risiko transaksi',
  'layout.serverOnline': 'Server aktif',
  'layout.serverOffline': 'Server tidak terjangkau',
  'layout.footer': 'Keputusan flagging dilakukan oleh mesin aturan deterministik.',

  'investigate.section': 'Investigasi',
  'investigate.title': 'Cari transaksi',
  'investigate.description':
    'Cari berdasarkan ID transaksi. Sistem menghitung skor risiko, menarik referensi kebijakan, dan menyusun laporan tertulis.',
  'investigate.empty': 'Ketik ID atau pilih contoh di atas untuk memulai.',
  'investigate.loadingPrefix': 'Memproses',
  'investigate.loadingSuffix':
    '— pencarian data, skor, retrieval kebijakan, dan penyusunan laporan.',
  'investigate.errorNotFound': 'Transaksi tidak ditemukan',
  'investigate.errorGeneric': 'Investigasi gagal',
  'investigate.errorNotFoundDetail': 'Tidak ada baris dengan ID',

  'form.placeholder': 'ID transaksi',
  'form.trySample': 'Contoh',
  'form.processing': 'Memproses',
  'form.investigate': 'Investigasi',
  'form.sample.highFraud': 'Tinggi · fraud',
  'form.sample.highNotFraud': 'Tinggi · bersih',
  'form.sample.medium': 'Sedang',
  'form.sample.lowClean': 'Rendah · bersih',
  'form.sample.lowFraud': 'Rendah · fraud terlewat',

  'risk.low': 'Rendah',
  'risk.medium': 'Sedang',
  'risk.high': 'Tinggi',
  'risk.badge.low': 'Risiko rendah',
  'risk.badge.medium': 'Risiko sedang',
  'risk.badge.high': 'Risiko tinggi',

  'score.suffix': 'dari 100',

  'report.headlineFlag': 'Perlu ditinjau manual',
  'report.headlineReview': 'Disarankan untuk ditinjau',
  'report.headlineClear': 'Lolos otomatis',
  'report.summary':
    'Skor risiko dihitung oleh mesin aturan deterministik. Referensi kebijakan diambil dari dokumen AML, KYC, dan SOP Investigasi Fraud internal.',
  'report.label.transaction': 'Transaksi',
  'report.stat.flagged': 'Ditandai',
  'report.stat.reviewNeeded': 'Tinjauan',
  'report.stat.decisionSource': 'Sumber keputusan',
  'report.stat.factorCount': 'Faktor',
  'report.stat.yes': 'Ya',
  'report.stat.no': 'Tidak',
  'report.stat.signal': 'sinyal',
  'report.stat.signals': 'sinyal',
  'report.card.factors.title': 'Faktor mencurigakan',
  'report.card.factors.subtitle': 'Output mesin skor',
  'report.card.factors.empty': 'Tidak ada sinyal mencurigakan.',
  'report.card.actions.title': 'Tindakan rekomendasi',
  'report.card.actions.subtitle': 'Disusun dari konteks kebijakan',
  'report.card.actions.empty': 'Tidak ada tindakan yang direkomendasikan.',
  'report.card.policy.title': 'Referensi kebijakan',
  'report.card.policy.subtitle': 'Dokumen AML, KYC, dan SOP',
  'report.card.policy.empty': 'Tidak ada kebijakan yang cocok.',
  'report.card.policy.fallback': 'Kebijakan',
  'report.policy.showMore': 'Tampilkan selengkapnya',
  'report.policy.showLess': 'Sembunyikan',
  'report.card.assessment.title': 'Ringkasan analis',
  'report.card.assessment.subtitle': 'Penilaian akhir',

  'suspicious.section': 'Daftar pantauan',
  'suspicious.title': 'Transaksi paling mencurigakan',
  'suspicious.description':
    'Diurutkan berdasarkan sinyal anomaly, device, dan velocity, lalu di-skor oleh mesin aturan. Klik salah satu baris untuk membuka investigasi lengkap.',
  'suspicious.topN': '{n} teratas',
  'suspicious.open': 'Investigasi {id}',
  'suspicious.loading': 'Memuat…',
  'suspicious.errorPrefix': 'Gagal memuat',
  'suspicious.col.transaction': 'Transaksi',
  'suspicious.col.amount': 'Nominal',
  'suspicious.col.anomaly': 'Anomaly',
  'suspicious.col.score': 'Skor',
  'suspicious.col.risk': 'Risiko',
  'suspicious.col.signals': 'Sinyal utama',

  'evaluate.section': 'Performa mesin',
  'evaluate.title': 'Seberapa baik mesin skor menangkap fraud?',
  'evaluate.description':
    'Mesin skor dijalankan terhadap seluruh baris di SQLite, lalu predicted_flag dibandingkan dengan label fraud_flag.',
  'evaluate.threshold.label': 'Ambang flagging',
  'evaluate.threshold.helpPrefix': 'Transaksi ditandai jika risk_score ≥',
  'evaluate.threshold.lo': 'agresif · recall tinggi',
  'evaluate.threshold.hi': 'konservatif · presisi tinggi',
  'evaluate.loading': 'Menghitung metrik…',
  'evaluate.errorPrefix': 'Gagal',
  'evaluate.metric.accuracy': 'Akurasi',
  'evaluate.metric.precision': 'Presisi',
  'evaluate.metric.recall': 'Recall',
  'evaluate.metric.f1': 'Skor F1',
  'evaluate.hint.rows': 'baris',
  'evaluate.hint.precision': 'ditandai → benar fraud',
  'evaluate.hint.recall': 'fraud → tertangkap',
  'evaluate.hint.f1': 'keseimbangan',
  'evaluate.cm.title': 'Matriks konfusi',
  'evaluate.cm.subtitle': 'Prediksi vs label fraud sebenarnya',
  'evaluate.cm.tp': 'Benar positif',
  'evaluate.cm.fp': 'Salah positif',
  'evaluate.cm.fn': 'Salah negatif',
  'evaluate.cm.tn': 'Benar negatif',
  'evaluate.cm.predictedFraud': 'Diprediksi fraud',
  'evaluate.cm.predictedClean': 'Diprediksi bersih',
  'evaluate.cm.actualFraud': 'Aslinya fraud',
  'evaluate.cm.actualClean': 'Aslinya bersih',
  'evaluate.cm.ofDataset': 'dari total',
  'evaluate.note.heading': 'Kenapa recall rendah?',
  'evaluate.note.mlHeading': 'Evaluasi ini mencakup data pelatihan.',
  'evaluate.note.mlBody':
    'Metrik di atas memakai seluruh dataset, termasuk baris yang digunakan untuk melatih model. Gunakan metrik data uji terpisah untuk menilai transaksi yang belum pernah dilihat model; hasil seluruh dataset dapat terlihat terlalu tinggi.',
  'evaluate.note.body':
    'Hanya anomaly_score yang punya korelasi kuat dengan fraud_flag (~0.67). Kolom lain hampir tidak berkorelasi, sehingga mesin aturan menjaga presisi tinggi sementara recall tetap terbatas. Peningkatan recall lebih lanjut membutuhkan klasifikasi statistik terlatih.',

  'error.boundary.title': 'Terjadi kesalahan',
  'error.boundary.body': 'Aplikasi mengalami error tak terduga. Coba muat ulang.',
  'error.boundary.reload': 'Muat ulang',

  'theme.system': 'Sistem',
  'theme.light': 'Terang',
  'theme.dark': 'Gelap',

  'history.section': 'Riwayat',
  'history.title': 'Riwayat investigasi',
  'history.description':
    'Setiap investigasi tercatat di tabel ini. Pilih tautan transaksi untuk membaca laporan yang tersimpan.',
  'history.empty': 'Belum ada investigasi. Jalankan satu untuk mengisi daftar.',
  'history.col.timestamp': 'Waktu',
  'history.col.transaction': 'Transaksi',
  'history.col.score': 'Skor',
  'history.col.risk': 'Risiko',
  'history.col.summary': 'Ringkasan',
  'history.limitN': '{n} terakhir',
  'history.loading': 'Memuat…',

  'investigate.step.lookup': 'Ambil data transaksi',
  'investigate.step.score': 'Hitung skor risiko',
  'investigate.step.retrieve': 'Tarik kutipan kebijakan',
  'investigate.step.generate': 'Susun narasi investigasi',
  'investigate.step.compose': 'Rangkai berkas kasus',
  'evaluate.metrics.title': 'Metrik',
  'evaluate.cm.fnSub': 'Terlewat',
  'evaluate.cm.fpSub': 'Over-flag',
  'evaluate.engine.label': 'Mesin scoring',
  'evaluate.engine.rule': 'Berbasis aturan',
  'evaluate.engine.ml': 'Model ML',
  'evaluate.engine.ruleDescription':
    'Threshold tertulis tangan di app/tools/risk_scoring_tool.py. Presisi tinggi, recall terbatas — hanya anomaly_score yang punya signal.',
  'evaluate.engine.mlDescription':
    'RandomForest dilatih di feature yang sama, termasuk encoder kategorikal untuk payment_channel dan authentication_type. Tukar sedikit presisi untuk recall yang jauh lebih tinggi.',
  'evaluate.engine.notTrained':
    'Model ML belum dilatih. Jalankan `python -m scripts.train_classifier` untuk melatihnya.',
}

const DICT: Record<Lang, typeof en> = { en, id }

export type TKey = keyof typeof en

export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>): string {
  let str: string = DICT[lang][key] ?? key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(`{${k}}`, String(v))
    }
  }
  return str
}
