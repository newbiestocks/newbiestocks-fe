<script setup>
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
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">RISET</p>
        <h1>Registry model</h1>
        <p class="intro">Model riset belum dikalibrasi dan tidak menghasilkan sinyal atau rekomendasi.</p>
      </div>
    </header><section class="panel"><p>Training dijalankan secara terpisah oleh operator dengan data point-in-time. Akurasi, balanced accuracy, F1, dan Brier adalah metrik evaluasi historis, bukan confidence prediksi dan bukan jaminan hasil. Model hanya layak ditinjau lebih lanjut bila walk-forward memiliki cukup fold dan mengungguli baseline mayoritas.</p><p v-if="state === 'loading'">Memuat model...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat model.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="!rows.length">Belum ada model riset yang terdaftar.</p><article v-for="model in rows" :key="model.id" class="model-card"><h2>{{ model.version }}</h2><p>{{ model.symbol }} - {{ model.source }} - {{ model.model_type }} - {{ model.status }}</p><p>Feature: {{ model.feature_version }} - Cutoff: {{ time(model.training_cutoff) }}</p><p>Train: {{ model.evaluation.train_start }} – {{ model.evaluation.train_end }} ({{ model.evaluation.train_samples }} sampel)<br>Test: {{ model.evaluation.test_start }} – {{ model.evaluation.test_end }} ({{ model.evaluation.test_samples }} sampel)</p><p>Akurasi holdout: {{ model.evaluation.accuracy }} · Balanced accuracy: {{ model.evaluation.balanced_accuracy ?? '—' }} · F1 positif: {{ model.evaluation.f1_positive ?? '—' }} · Baseline mayoritas: {{ model.evaluation.majority_baseline_accuracy }} · Brier belum dikalibrasi: {{ model.evaluation.brier_uncalibrated }}</p><p>Kalibrasi: {{ model.evaluation.calibration }} - Validasi: {{ model.evaluation.validation }}</p>
            <section v-if="model.evaluation.walk_forward" class="model-evaluation">
              <h3>Walk-forward evaluation</h3>
              <p>Status: {{ model.evaluation.walk_forward.status }} · Fold dievaluasi: {{ model.evaluation.walk_forward.evaluated_fold_count }} / {{ model.evaluation.walk_forward.fold_count }} · OOF samples: {{ model.evaluation.walk_forward.out_of_fold_samples }}</p>
              <p>Weighted accuracy: {{ model.evaluation.walk_forward.weighted_accuracy ?? 'Belum cukup data' }} · Mengungguli baseline: {{ model.evaluation.walk_forward.beats_majority_baseline ? 'Ya' : 'Belum' }} · Majority baseline: {{ model.evaluation.walk_forward.weighted_majority_baseline_accuracy ?? 'Belum tersedia' }} · Brier: {{ model.evaluation.walk_forward.weighted_brier_uncalibrated ?? 'Belum tersedia' }}</p>
              <div v-if="model.evaluation.walk_forward.folds?.length" class="market-table-wrap">
                <table><thead><tr><th>Fold</th><th>Status</th><th>Train</th><th>Test</th><th>Accuracy</th><th>Baseline</th><th>Brier</th></tr></thead>
                  <tbody><tr v-for="fold in model.evaluation.walk_forward.folds" :key="fold.fold">
                    <td>{{ fold.fold }}</td><td>{{ fold.status }}</td>
                    <td>{{ fold.train_samples ?? '-' }}</td><td>{{ fold.test_samples ?? '-' }}</td>
                    <td>{{ fold.accuracy ?? '-' }}</td><td>{{ fold.majority_baseline_accuracy ?? '-' }}</td><td>{{ fold.brier_uncalibrated ?? '-' }}</td>
                  </tr></tbody>
                </table>
              </div>
            </section>
            <section v-if="model.evaluation.deployment_gate" class="model-evaluation deployment-gate" aria-label="Kelayakan produksi model">
              <h3>Gerbang kesiapan produksi</h3>
              <strong class="deployment-blocked">TERKUNCI · RESEARCH ONLY</strong>
              <p>Model ini belum boleh digunakan untuk menerbitkan sinyal atau rekomendasi.</p>
              <ul><li v-for="reason in model.evaluation.deployment_gate.blocking_reasons" :key="reason">{{ blockerLabel(reason) }}</li></ul>
            </section>
            <p>{{ model.evaluation.limitations }}</p>
            <button class="action" :disabled="previewing !== null" @click="preview(model.id)">{{ previewing === model.id ? 'Menghitung...' : 'Preview riset (belum dikalibrasi)' }}</button>
            <p v-if="previewErrors[model.id]" role="alert" class="auth-error">{{ previewErrors[model.id] }}</p>
            <section v-if="previews[model.id]" class="model-evaluation">
              <h3>Preview probabilitas riset</h3>
              <p><strong>{{ previews[model.id].probability_up_5_observations_uncalibrated }}</strong> — probabilitas arah naik lima observasi yang belum dikalibrasi.</p>
              <p>As of: {{ time(previews[model.id].as_of) }} · Candle terakhir: {{ previews[model.id].latest_market_date }}</p>
              <p>Return 5: {{ previews[model.id].features.return_5 }} · Return 20: {{ previews[model.id].features.return_20 }} · SMA5/SMA20: {{ previews[model.id].features.sma_5_over_20 }}</p>
              <small>Artifact SHA-256: {{ previews[model.id].artifact_hash }}</small>
              <p role="note">Ini bukan confidence, sinyal BUY/HOLD/SELL, rekomendasi, atau prediksi produksi.</p>
            </section><small>Dataset SHA-256: {{ model.dataset_hash }}<br>Artifact SHA-256: {{ model.artifact_hash }}</small></article><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>


<style scoped>
.deployment-gate{margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--app-bg)}
.deployment-gate h3{margin:0 0 7px;font-size:.82rem}
.deployment-blocked{display:inline-flex;margin:2px 0 5px;color:var(--warning,#d97706);font-size:.72rem;font-weight:800;letter-spacing:.03em}
.deployment-gate p,.deployment-gate ul{color:var(--muted);font-size:.72rem;line-height:1.5}
.deployment-gate ul{margin:6px 0 0;padding-left:18px}
</style>
