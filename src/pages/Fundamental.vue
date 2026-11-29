<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import IssuerClassificationReview from '../components/fundamental/IssuerClassificationReview.vue'
import { useSessionStore } from '../stores/session'
import { computed, onMounted } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import FundamentalMetricTable from '../components/fundamental/FundamentalMetricTable.vue'
import { useFundamentals } from '../composables/useFundamentals'
import { fundamentalTime, fundamentalValue } from '../shared/fundamental'
const session = useSessionStore()
const { form, applied, sources, sourceState, sourceError, rows, summary, scores, offset,
  state, error, hasMore, canSearch, loadSources, load, resetForm, retry } = useFundamentals()
const categoryLabels = { profitability: 'Profitabilitas', growth: 'Pertumbuhan', solvency: 'Solvabilitas', valuation: 'Valuasi' }
const emptyMessage = computed(() => !canSearch.value
  ? 'Belum ada laporan keuangan yang diimpor. Metrik fundamental belum tersedia.'
  : state.value === 'idle' ? 'Pilih saham dan terapkan filter untuk melihat metrik.'
    : 'Tidak ada metrik yang tersedia untuk saham dan waktu acuan ini.')
onMounted(loadSources)
</script>
<template>
  <section class="market-data-page min-w-0">
    <header class="page-heading">
      <div>
        <p class="eyebrow">DATA LAPORAN KEUANGAN</p>
        <h1>Fundamental</h1>
        <p class="intro">Metrik keuangan, periode laporan, dan sumber publikasinya.</p>
      </div>
    </header>
    <GlobalNotification />

    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="fundamental-status">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="fundamental-status" class="m-0!">Ketersediaan data</h2>
        <span class="rounded-full border border-(--line) bg-(--accent-soft) px-3 py-1 text-xs font-semibold text-(--muted)">
          {{ sourceState === 'loading' ? 'Memuat' : sourceState === 'denied' ? 'Akses ditolak' : sourceState === 'error' ? 'Gagal dimuat' : sources.length ? 'Laporan tersedia' : 'Belum tersedia' }}
        </span>
      </div>
      <p v-if="sourceState === 'loading'" role="status" class="mt-3 text-sm text-(--muted)">Memeriksa laporan keuangan tersimpan...</p>
      <p v-else-if="sourceState === 'denied'" role="alert" class="mt-3 text-sm text-(--error)">Anda tidak memiliki izin melihat data fundamental.</p>
      <div v-else-if="sourceState === 'error'" role="alert" class="mt-3 flex flex-wrap items-center gap-3 text-sm text-(--error)">
        <span>{{ sourceError }}</span><BaseButton type="button" @click="loadSources">Coba lagi</BaseButton>
      </div>
      <template v-else>
        <p class="mt-3 mb-0 text-xs! leading-relaxed text-(--muted)">
          {{ sources.length ? 'Laporan yang sudah diimpor dapat ditelusuri berdasarkan saham dan waktu ketersediaannya.' : 'Data yang tersedia saat ini adalah ringkasan perdagangan BEI EOD. Data tersebut belum mencakup laba, pendapatan, aset, liabilitas, dan ekuitas untuk analisis fundamental.' }}
        </p>
        <div v-if="!sources.length" class="mt-4 flex flex-wrap gap-4 text-xs">
          <RouterLink to="/stocks" class="inline-flex items-center justify-center rounded-lg border border-(--blue) bg-(--blue) px-3 py-2 font-semibold text-(--button-text) no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--blue)">Lihat Data Saham</RouterLink>
          <RouterLink to="/screener" class="inline-flex items-center justify-center rounded-lg border border-(--line) bg-(--surface) px-3 py-2 font-semibold text-(--ink) no-underline hover:bg-(--accent-soft) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--blue)">Buka Screener BEI</RouterLink>
        </div>
      </template>
    </section>

    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="fundamental-filters">
      <h2 id="fundamental-filters">Filter laporan</h2>
      <p class="text-xs! text-(--muted)">Waktu acuan menggunakan WIB. Laporan yang diimpor setelah waktu tersebut tidak ikut ditampilkan.</p>
      <form @submit.prevent="load(true)">
        <fieldset class="m-0 grid min-w-0 grid-cols-1 items-end gap-3 border-0 p-0 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto]" :disabled="!canSearch || state === 'loading'">
          <label class="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Kode saham
            <BaseInput v-model="form.symbol" @input="form.symbol = form.symbol.toUpperCase()" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Contoh: BBCA" required class="min-w-0 w-full border border-(--line) bg-(--surface) text-(--ink) disabled:opacity-50" />
          </label>
          <label v-if="sources.length" class="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Sumber laporan
            <BaseSelect v-model="form.source" :disabled="!canSearch || state === 'loading'" :options="[{ value: '', label: 'Semua laporan tersimpan' }, ...sources.map(item => ({ value: item.id, label: item.label }))]" />
          </label>
          <label v-else class="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Sumber laporan<BaseInput value="Belum ada laporan" disabled class="min-w-0 w-full border border-(--line) bg-(--surface) text-(--muted) disabled:opacity-50" /></label>
          <label class="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Waktu acuan (WIB)
            <BaseInput v-model="form.as_of" type="datetime-local" step="1" class="min-w-0 w-full border border-(--line) bg-(--surface) text-(--ink) disabled:opacity-50" />
          </label>
          <div class="flex flex-wrap gap-2 text-xs">
            <BaseButton type="submit" class="inline-flex items-center justify-center border! border-(--blue)! bg-(--blue)! text-(--button-text)! no-underline! disabled:opacity-50">{{ state === 'loading' ? 'Memuat...' : 'Terapkan filter' }}</BaseButton>
            <BaseButton type="button" class="inline-flex items-center justify-center border! border-(--line)! bg-(--surface)! text-(--ink)! no-underline! disabled:opacity-50" @click="resetForm">Reset</BaseButton>
          </div>
        </fieldset>
      </form>
      <p v-if="!canSearch && sourceState === 'ready'" class="mt-3 mb-0 text-xs! text-(--muted)">Pencarian tersedia setelah laporan keuangan diimpor.</p>
    </section>

    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="fundamental-summary" :aria-busy="state === 'loading'">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="fundamental-summary" class="m-0!">Ringkasan metrik</h2>
        <span v-if="applied" class="text-sm text-(--muted)">{{ applied.symbol }} ? {{ applied.as_of ? fundamentalTime(applied.as_of + '+07:00') : 'Terbaru yang tersimpan' }}</span>
      </div>
      <p v-if="state === 'loading'" role="status" class="py-6 text-center text-sm text-(--muted)">Memuat metrik fundamental...</p>
      <p v-else-if="state === 'denied'" role="alert" class="text-sm text-(--error)">Anda tidak memiliki izin melihat data fundamental.</p>
      <div v-else-if="state === 'error'" role="alert" class="flex flex-wrap items-center gap-3 text-sm text-(--error)"><span>{{ error }}</span><BaseButton type="button" @click="retry">Coba lagi</BaseButton></div>
      <FundamentalMetricTable v-else :rows="summary?.metrics || []" :empty-message="emptyMessage" label="Ringkasan metrik fundamental terbaru" />
      <p v-if="summary?.metrics?.length" class="mt-3 mb-0 text-xs leading-relaxed text-(--muted)">Setiap metrik memakai periode terakhir yang tersedia dari sumbernya. Periode antar-metrik dapat berbeda.</p>
    </section>

    <section v-if="state === 'ready' && scores?.scores?.length" class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="fundamental-score">
      <h2 id="fundamental-score">Skor fundamental</h2>
      <p class="text-sm text-(--muted)">Penilaian heuristik per sumber dan periode laporan. Skor bukan probabilitas maupun rekomendasi transaksi; belum disesuaikan dengan sektor.</p>
      <div class="grid min-w-0 gap-4 lg:grid-cols-2">
        <article v-for="item in scores.scores" :key="item.source" class="min-w-0 rounded-lg border border-(--line) p-4">
          <h3 class="mt-0 text-sm font-semibold">{{ item.source }} ? {{ fundamentalTime(item.fiscal_period, true) }}</h3>
          <p v-if="item.score != null" class="text-sm"><strong class="text-lg">{{ fundamentalValue(item.score) }}/100</strong> ? {{ item.assessment }}</p>
          <p v-else class="text-sm text-(--muted)">Data belum cukup untuk menghitung skor. Minimal dua kategori harus tersedia.</p>
          <p class="text-xs text-(--muted)">Cakupan kategori: {{ fundamentalValue(item.coverage_percent) }}%</p>
          <dl class="m-0 grid gap-2 text-sm">
            <div v-for="(category, name) in item.categories" :key="name" class="flex flex-wrap justify-between gap-2 border-t border-(--line) pt-2">
              <dt>{{ categoryLabels[name] || name }}</dt><dd class="m-0 text-(--muted)">{{ category.status === 'available' ? `${fundamentalValue(category.score)} / ${category.weight}` : 'Belum tersedia' }}</dd>
            </div>
          </dl>
          <ul v-if="item.caveats?.length" class="mb-0 pl-4 text-xs leading-relaxed text-(--muted)"><li v-for="note in item.caveats" :key="note">{{ note }}</li></ul>
        </article>
      </div>
    </section>

    <section v-if="state === 'ready' && applied" class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="fundamental-history">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 id="fundamental-history" class="m-0!">Riwayat laporan</h2><span class="text-sm text-(--muted)">{{ applied.symbol }} ? Halaman {{ offset / 20 + 1 }}</span></div>
      <FundamentalMetricTable :rows="rows" history empty-message="Tidak ada riwayat laporan untuk filter ini." label="Riwayat metrik fundamental" />
      <nav v-if="offset || hasMore" aria-label="Halaman riwayat fundamental" class="mt-4 flex flex-wrap justify-end gap-2 text-sm">
        <BaseButton type="button" :disabled="!offset" class="border border-(--line) no-underline disabled:opacity-50" @click="load(false, offset - 20)">Sebelumnya</BaseButton>
        <BaseButton type="button" :disabled="!hasMore" class="border border-(--line) no-underline disabled:opacity-50" @click="load(false, offset + 20)">Berikutnya</BaseButton>
      </nav>
    </section>
    <IssuerClassificationReview v-if="session.can('issuer.classification.manage')" />
  </section>
</template>
