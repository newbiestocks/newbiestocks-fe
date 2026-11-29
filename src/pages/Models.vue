<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
// Metrik di sini adalah evaluasi historis agregat, bukan confidence prediksi.
import { onMounted, ref } from 'vue'
import { getModels, previewModel } from '../services/models'
const rows = ref([]), offset = ref(0), state = ref('loading'), error = ref('')
const previews = ref({}), previewErrors = ref({}), previewing = ref(null)
async function load() {
  state.value = 'loading'; error.value = ''
  try { rows.value = await getModels(offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
function blockerLabel(key) { return ({ minimum_walk_forward_folds: 'Jumlah fold walk-forward belum cukup', beats_majority_baseline: 'Belum terbukti mengungguli baseline mayoritas', probability_calibrated: 'Probabilitas belum dikalibrasi', transaction_costs_and_slippage_evaluated: 'Biaya transaksi dan slippage belum dievaluasi', cross_symbol_validation: 'Validasi lintas emiten belum dilakukan', market_regime_validation: 'Validasi lintas kondisi pasar belum dilakukan', production_monitoring_established: 'Monitoring produksi belum tersedia' })[key] || key }
async function preview(id) {
  previewing.value = id
  previewErrors.value = { ...previewErrors.value, [id]: '' }
  try { previews.value = { ...previews.value, [id]: await previewModel(id) } }
  catch (err) { previewErrors.value = { ...previewErrors.value, [id]: err.message } }
  finally { previewing.value = null }
}
onMounted(load)
</script>
<template>
  <section data-v-ui-e5d03843 class="market-data-page min-w-0">
    <header data-v-ui-e5d03843 class="page-heading">
      <div data-v-ui-e5d03843>
        <p data-v-ui-e5d03843 class="eyebrow">RISET</p>
        <h1 data-v-ui-e5d03843>Registry model</h1>
        <p data-v-ui-e5d03843 class="intro">Model riset belum dikalibrasi dan tidak menghasilkan sinyal atau rekomendasi.</p>
      </div>
    </header>
    <GlobalNotification /><section data-v-ui-e5d03843 class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><p data-v-ui-e5d03843>Training dijalankan secara terpisah oleh operator dengan data point-in-time. Akurasi, balanced accuracy, F1, dan Brier adalah metrik evaluasi historis, bukan confidence prediksi dan bukan jaminan hasil. Model hanya layak ditinjau lebih lanjut bila walk-forward memiliki cukup fold dan mengungguli baseline mayoritas.</p><p data-v-ui-e5d03843 v-if="state === 'loading'">Memuat model...</p><p data-v-ui-e5d03843 v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat model.</p><p data-v-ui-e5d03843 v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton data-v-ui-e5d03843 @click="load">Coba lagi</BaseButton></p><template v-else><p data-v-ui-e5d03843 v-if="!rows.length">Belum ada model riset yang terdaftar.</p><article data-v-ui-e5d03843 v-for="model in rows" :key="model.id" class="model-card [border-top:1px_solid_var(--line)] p-[16px_0]"><h2 data-v-ui-e5d03843>{{ model.version }}</h2><p data-v-ui-e5d03843>{{ model.symbol }} - {{ model.source }} - {{ model.model_type }} - {{ model.status }}</p><p data-v-ui-e5d03843>Feature: {{ model.feature_version }} - Cutoff: {{ time(model.training_cutoff) }}</p><p data-v-ui-e5d03843>Train: {{ model.evaluation.train_start }} – {{ model.evaluation.train_end }} ({{ model.evaluation.train_samples }} sampel)<br data-v-ui-e5d03843>Test: {{ model.evaluation.test_start }} – {{ model.evaluation.test_end }} ({{ model.evaluation.test_samples }} sampel)</p><p data-v-ui-e5d03843>Akurasi holdout: {{ model.evaluation.accuracy }} · Balanced accuracy: {{ model.evaluation.balanced_accuracy ?? '—' }} · F1 positif: {{ model.evaluation.f1_positive ?? '—' }} · Baseline mayoritas: {{ model.evaluation.majority_baseline_accuracy }} · Brier belum dikalibrasi: {{ model.evaluation.brier_uncalibrated }}</p><p data-v-ui-e5d03843>Kalibrasi: {{ model.evaluation.calibration }} - Validasi: {{ model.evaluation.validation }}</p>
            <section data-v-ui-e5d03843 v-if="model.evaluation.walk_forward" class="model-evaluation">
              <h3 data-v-ui-e5d03843>Walk-forward evaluation</h3>
              <p data-v-ui-e5d03843>Status: {{ model.evaluation.walk_forward.status }} · Fold dievaluasi: {{ model.evaluation.walk_forward.evaluated_fold_count }} / {{ model.evaluation.walk_forward.fold_count }} · OOF samples: {{ model.evaluation.walk_forward.out_of_fold_samples }}</p>
              <p data-v-ui-e5d03843>Weighted accuracy: {{ model.evaluation.walk_forward.weighted_accuracy ?? 'Belum cukup data' }} · Mengungguli baseline: {{ model.evaluation.walk_forward.beats_majority_baseline ? 'Ya' : 'Belum' }} · Majority baseline: {{ model.evaluation.walk_forward.weighted_majority_baseline_accuracy ?? 'Belum tersedia' }} · Brier: {{ model.evaluation.walk_forward.weighted_brier_uncalibrated ?? 'Belum tersedia' }}</p>
              <div data-v-ui-e5d03843 v-if="model.evaluation.walk_forward.folds?.length" class="market-table-wrap overflow-x-auto max-w-[100%]">
                <table data-v-ui-e5d03843><thead data-v-ui-e5d03843><tr data-v-ui-e5d03843><th data-v-ui-e5d03843>Fold</th><th data-v-ui-e5d03843>Status</th><th data-v-ui-e5d03843>Train</th><th data-v-ui-e5d03843>Test</th><th data-v-ui-e5d03843>Accuracy</th><th data-v-ui-e5d03843>Baseline</th><th data-v-ui-e5d03843>Brier</th></tr></thead>
                  <tbody data-v-ui-e5d03843><tr data-v-ui-e5d03843 v-for="fold in model.evaluation.walk_forward.folds" :key="fold.fold">
                    <td data-v-ui-e5d03843>{{ fold.fold }}</td><td data-v-ui-e5d03843>{{ fold.status }}</td>
                    <td data-v-ui-e5d03843>{{ fold.train_samples ?? '-' }}</td><td data-v-ui-e5d03843>{{ fold.test_samples ?? '-' }}</td>
                    <td data-v-ui-e5d03843>{{ fold.accuracy ?? '-' }}</td><td data-v-ui-e5d03843>{{ fold.majority_baseline_accuracy ?? '-' }}</td><td data-v-ui-e5d03843>{{ fold.brier_uncalibrated ?? '-' }}</td>
                  </tr></tbody>
                </table>
              </div>
            </section>
            <section data-v-ui-e5d03843 v-if="model.evaluation.deployment_gate" class="model-evaluation deployment-gate m-[12px_0] p-[12px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--app-bg)" aria-label="Kelayakan produksi model">
              <h3 data-v-ui-e5d03843>Gerbang kesiapan produksi</h3>
              <strong data-v-ui-e5d03843 class="deployment-blocked inline-flex m-[2px_0_5px] [color:var(--warning,#d97706)] text-[.72rem] font-[800] tracking-[.03em]">TERKUNCI · RESEARCH ONLY</strong>
              <p data-v-ui-e5d03843>Model ini belum boleh digunakan untuk menerbitkan sinyal atau rekomendasi.</p>
              <ul data-v-ui-e5d03843><li data-v-ui-e5d03843 v-for="reason in model.evaluation.deployment_gate.blocking_reasons" :key="reason">{{ blockerLabel(reason) }}</li></ul>
            </section>
            <p data-v-ui-e5d03843>{{ model.evaluation.limitations }}</p>
            <BaseButton data-v-ui-e5d03843 variant="primary" class="action" :disabled="previewing !== null" @click="preview(model.id)">{{ previewing === model.id ? 'Menghitung...' : 'Preview riset (belum dikalibrasi)' }}</BaseButton>
            <p data-v-ui-e5d03843 v-if="previewErrors[model.id]" role="alert" class="auth-error">{{ previewErrors[model.id] }}</p>
            <section data-v-ui-e5d03843 v-if="previews[model.id]" class="model-evaluation">
              <h3 data-v-ui-e5d03843>Preview probabilitas riset</h3>
              <p data-v-ui-e5d03843><strong data-v-ui-e5d03843>{{ previews[model.id].probability_up_5_observations_uncalibrated }}</strong> — probabilitas arah naik lima observasi yang belum dikalibrasi.</p>
              <p data-v-ui-e5d03843>As of: {{ time(previews[model.id].as_of) }} · Candle terakhir: {{ previews[model.id].latest_market_date }}</p>
              <p data-v-ui-e5d03843>Return 5: {{ previews[model.id].features.return_5 }} · Return 20: {{ previews[model.id].features.return_20 }} · SMA5/SMA20: {{ previews[model.id].features.sma_5_over_20 }}</p>
              <small data-v-ui-e5d03843>Artifact SHA-256: {{ previews[model.id].artifact_hash }}</small>
              <p data-v-ui-e5d03843 role="note">Ini bukan confidence, sinyal BUY/HOLD/SELL, rekomendasi, atau prediksi produksi.</p>
            </section><small data-v-ui-e5d03843>Dataset SHA-256: {{ model.dataset_hash }}<br data-v-ui-e5d03843>Artifact SHA-256: {{ model.artifact_hash }}</small></article><div data-v-ui-e5d03843 class="favorite-pagination flex gap-[12px]"><BaseButton data-v-ui-e5d03843 v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</BaseButton><BaseButton data-v-ui-e5d03843 v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</BaseButton></div></template></section></section></template>
