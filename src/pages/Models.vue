<script setup>
// Metrik di sini adalah evaluasi historis agregat, bukan confidence prediksi.
import { onMounted, ref } from 'vue'
import { getModels } from '../services/models'
const rows = ref([]), offset = ref(0), state = ref('loading'), error = ref('')
async function load() {
  state.value = 'loading'; error.value = ''
  try { rows.value = await getModels(offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
onMounted(load)
</script>
<template>
  <section><p class="eyebrow">RISET</p><h1>Registry model</h1><p class="intro">Model riset belum dikalibrasi dan tidak menghasilkan sinyal atau rekomendasi.</p><section class="panel"><p>Training dijalankan secara terpisah oleh operator dengan data point-in-time. Akurasi dan Brier adalah metrik agregat pada holdout historis, bukan confidence prediksi dan bukan jaminan hasil.</p><p v-if="state === 'loading'">Memuat model...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat model.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="!rows.length">Belum ada model riset yang terdaftar.</p><article v-for="model in rows" :key="model.id" class="model-card"><h2>{{ model.version }}</h2><p>{{ model.symbol }} - {{ model.source }} - {{ model.model_type }} - {{ model.status }}</p><p>Feature: {{ model.feature_version }} - Cutoff: {{ time(model.training_cutoff) }}</p><p>Train: {{ model.evaluation.train_start }} – {{ model.evaluation.train_end }} ({{ model.evaluation.train_samples }} sampel)<br>Test: {{ model.evaluation.test_start }} – {{ model.evaluation.test_end }} ({{ model.evaluation.test_samples }} sampel)</p><p>Akurasi holdout: {{ model.evaluation.accuracy }} - Baseline mayoritas: {{ model.evaluation.majority_baseline_accuracy }} - Brier belum dikalibrasi: {{ model.evaluation.brier_uncalibrated }}</p><p>Kalibrasi: {{ model.evaluation.calibration }} - Validasi: {{ model.evaluation.validation }}</p><p>{{ model.evaluation.limitations }}</p><small>Dataset SHA-256: {{ model.dataset_hash }}<br>Artifact SHA-256: {{ model.artifact_hash }}</small></article><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>
