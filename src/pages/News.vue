<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { invalidatePage } from '../shared/pageCache'
import { notify } from '../shared/notifications'
import { computed, onMounted, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { getNews, syncNews } from '../services/news'
import { summarizeNewsProviders } from '../shared/newsStatus'
import { useSessionStore } from '../stores/session'
const session = useSessionStore()
const syncing = ref(false)
async function fetchLatestNews() {
  if (syncing.value) return
  syncing.value = true
  try {
    const result = await syncNews()
    invalidatePage('/news')
    resetFilters()
    await load(0)
    const message = `${result.inserted} berita baru disimpan. ${result.successful_sources} sumber berhasil.${result.failed_sources ? ` ${result.failed_sources} sumber gagal.` : ''}`
    notify(result.failed_sources ? 'warning' : 'success', result.failed_sources ? 'Sebagian berita berhasil diambil' : 'Berita berhasil diperbarui', message)
  } catch (err) {
    notify([409, 429].includes(err.status) ? 'warning' : 'error', 'Berita belum dapat diambil', err.message || 'Coba lagi beberapa saat.')
  } finally { syncing.value = false }
}

const status = ref(null), providerStatuses = ref([])
const providerSummary = computed(() => summarizeNewsProviders(providerStatuses.value, status.value))
const sourceCount = computed(() => new Set(rows.value.map(item => item.publisher).filter(Boolean)).size)
const languageCount = computed(() => new Set(rows.value.map(item => item.language).filter(Boolean)).size)
const rows = ref([])
const offset = ref(0)
const state = ref('loading')
const error = ref('')
const keyword = ref('')
const publisherFilter = ref('')
const languageFilter = ref('')
const countryFilter = ref('')
const sentimentFilter = ref('')
const issuerFilter = ref('')

const publishers = computed(() => [...new Set(rows.value.map(item => item.publisher).filter(Boolean))].sort())
const languages = computed(() => [...new Set(rows.value.map(item => item.language).filter(Boolean))].sort())
const countries = computed(() => [...new Set(rows.value.map(item => item.source_country).filter(Boolean))].sort())
const issuers = computed(() => [...new Set(rows.value.flatMap(item => (item.issuer_tags || []).map(tag => tag.symbol)).filter(Boolean))].sort())
const filteredRows = computed(() => {
  const query = keyword.value.trim().toLocaleLowerCase('id-ID')
  return rows.value.filter(item => {
    const searchable = [item.title, item.publisher, item.language, item.source_country, item.provider, ...(item.issuer_tags || []).map(tag => tag.symbol)].filter(Boolean).join(' ').toLocaleLowerCase('id-ID')
    return (!query || searchable.includes(query))
      && (!publisherFilter.value || item.publisher === publisherFilter.value)
      && (!languageFilter.value || item.language === languageFilter.value)
      && (!countryFilter.value || item.source_country === countryFilter.value)
      && (!sentimentFilter.value || item.sentiment === sentimentFilter.value)
      && (!issuerFilter.value || (item.issuer_tags || []).some(tag => tag.symbol === issuerFilter.value))
  })
})

async function load(nextOffset = offset.value) {
  state.value = 'loading'
  error.value = ''
  try {
    const result = await getNews(nextOffset)
    rows.value = Array.isArray(result.data) ? result.data : []
    status.value = result.meta?.provider_status ?? null
    providerStatuses.value = Array.isArray(result.meta?.provider_statuses) ? result.meta.provider_statuses : []
    offset.value = nextOffset
    state.value = 'ready'
  } catch (err) {
    error.value = err.message || 'Berita tidak dapat dimuat'
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}
function resetFilters() {
  keyword.value = ''
  publisherFilter.value = ''
  languageFilter.value = ''
  countryFilter.value = ''
  sentimentFilter.value = ''
  issuerFilter.value = ''
}
function formatTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Waktu tidak tersedia'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value)) + ' WIB'
}
function safeLink(value) {
  try {
    const parsed = new URL(value)
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : ''
  } catch {
    return ''
  }
}
onMounted(() => load(0))
function refreshNews() { invalidatePage('/news'); return load(offset.value) }
</script>

<template>
  <section class="news-page market-data-page min-w-0 w-full max-w-[1440px] m-[0_auto]">
    <header class="news-heading">
      <div>
        <p class="eyebrow">MARKET INTELLIGENCE</p>
        <h1>Berita Pasar</h1>
        <p class="intro">Pantau berita yang terindeks dari sumber eksternal untuk membantu memahami konteks pergerakan pasar.</p>
      </div>
      <div class="flex flex-wrap items-center gap-[8px]">
      <BaseButton v-if="session.can('role.manage')" variant="primary" type="button" :disabled="syncing || state === 'loading'" @click="fetchLatestNews">{{ syncing ? 'Mengambil berita...' : 'Ambil berita terbaru' }}</BaseButton>
      <BaseButton variant="primary" type="button" class="whitespace-nowrap" :disabled="syncing || state === 'loading'" @click="refreshNews">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
      </div>
    </header>
    <GlobalNotification />

    <section v-if="state === 'loading' && !rows.length" class="panel news-state bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px] max-w-[none]" aria-live="polite">
      <span class="news-loader" aria-hidden="true"></span>
      <strong>Memuat berita pasar...</strong>
      <p>Mengambil artikel yang sudah tersimpan di server.</p>
    </section>
    <section v-else-if="state === 'denied'" class="panel news-state bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px] max-w-[none]" role="alert">
      <strong>Akses berita tidak tersedia</strong>
      <p>Akun ini belum memiliki izin untuk melihat berita.</p>
    </section>
    <section v-else-if="state === 'error' && !rows.length" class="panel news-state bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px] max-w-[none]" role="alert">
      <strong>Berita gagal dimuat</strong>
      <p>{{ error }}</p>
      <BaseButton class="news-refresh" @click="load(offset)">Coba lagi</BaseButton>
    </section>

    <template v-else>
      <section class="news-kpis" aria-label="Ringkasan halaman berita">
        <article class="news-kpi"><span>Artikel di halaman ini</span><strong>{{ rows.length }}</strong><small>Data tersimpan</small></article>
        <article class="news-kpi"><span>Publisher terpantau</span><strong>{{ sourceCount }}</strong><small>Sumber pada halaman ini</small></article>
        <article class="news-kpi"><span>Bahasa terdeteksi</span><strong>{{ languageCount }}</strong><small>Bahasa pada halaman ini</small></article>
        <article class="news-kpi news-kpi-status"><span>Status provider</span><strong>{{ providerSummary.label }}</strong><small>Terakhir berhasil: {{ providerSummary.lastSuccess ? formatTime(providerSummary.lastSuccess) : 'Belum tersedia' }}</small></article>
      </section>
      <section class="panel news-toolbar bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
        <div class="news-toolbar-title flex items-center justify-between gap-[12px]">
          <div><h2>Arus berita</h2><p>Telusuri judul, publisher, bahasa, atau negara sumber.</p></div>
          <span class="news-count p-[5px_9px] rounded-[99px] bg-(--accent-soft) text-(--blue) text-[.75rem] font-[700] whitespace-nowrap">{{ filteredRows.length }} / {{ rows.length }} artikel</span>
        </div>
        <div class="news-filters">
          <label class="news-search">Cari berita
            <BaseInput v-model="keyword" type="search" placeholder="Contoh: bank, rupiah, BBCA..." autocomplete="off" />
          </label>
          <label>Publisher
            <BaseSelect v-model="publisherFilter" :options="[{ value: '', label: 'Semua publisher' }, ...publishers.map(item => ({ value: item, label: item }))]" />
          </label>
          <label>Bahasa
            <BaseSelect v-model="languageFilter" :options="[{ value: '', label: 'Semua bahasa' }, ...languages.map(item => ({ value: item, label: item }))]" />
          </label>
          <label>Negara sumber
            <BaseSelect v-model="countryFilter" :options="[{ value: '', label: 'Semua negara' }, ...countries.map(item => ({ value: item, label: item }))]" />
          </label>
          <label>Sentimen judul
            <BaseSelect v-model="sentimentFilter" :options="[{ value: '', label: 'Semua sentimen' }, { value: 'positive', label: 'Positif' }, { value: 'neutral', label: 'Netral' }, { value: 'negative', label: 'Negatif' }, { value: 'mixed', label: 'Campuran' }]" />
          </label>
          <label>Emiten
            <BaseSelect v-model="issuerFilter" :options="[{ value: '', label: 'Semua emiten' }, ...issuers.map(item => ({ value: item, label: item }))]" />
          </label>
          <BaseButton class="news-reset" :disabled="!keyword && !publisherFilter && !languageFilter && !countryFilter && !sentimentFilter && !issuerFilter" @click="resetFilters">Reset</BaseButton>
        </div>
        <p v-if="state === 'error'" class="news-inline-error text-(--error)! text-[.8rem]" role="alert">{{ error }}</p>
        <div v-if="state === 'loading' && rows.length" class="news-loading-line p-[8px_0] text-(--muted) text-[.75rem]">Memperbarui daftar berita...</div>
        <div v-if="!filteredRows.length" class="news-empty">
          <strong>{{ rows.length ? 'Tidak ada berita yang cocok' : 'Belum ada berita tersimpan' }}</strong>
          <p>{{ rows.length ? 'Ubah kata kunci atau filter untuk melihat artikel lain pada halaman ini.' : 'Belum ada artikel yang berhasil disinkronkan. Coba lagi setelah proses sinkronisasi berjalan.' }}</p>
          <BaseButton v-if="rows.length" class="news-reset" @click="resetFilters">Hapus filter</BaseButton>
        </div>
        <ol v-else class="news-feed [list-style:none] m-[12px_0_0] p-[0]">
          <li v-for="(item, index) in filteredRows" :key="item.id" class="news-item">
            <div class="news-item-index">{{ String(index + 1 + offset).padStart(2, '0') }}</div>
            <div class="news-item-body min-w-[0]">
              <div class="news-item-meta flex items-center flex-wrap gap-[7px]">
                <span class="news-publisher text-[.76rem] font-[750] text-(--ink)">{{ item.publisher || 'Publisher tidak diketahui' }}</span>
                <span v-if="item.provider" class="news-chip p-[3px_8px] [border:1px_solid_var(--line)] rounded-[99px] text-(--muted) text-[.68rem]">{{ item.provider }}</span>
                <span v-if="item.language" class="news-chip p-[3px_8px] [border:1px_solid_var(--line)] rounded-[99px] text-(--muted) text-[.68rem]">{{ item.language }}</span>
                <span v-if="item.source_country" class="news-chip p-[3px_8px] [border:1px_solid_var(--line)] rounded-[99px] text-(--muted) text-[.68rem]">{{ item.source_country }}</span>
                <span v-if="item.sentiment" class="news-chip p-[3px_8px] [border:1px_solid_var(--line)] rounded-[99px] text-(--muted) text-[.68rem]" :class="`news-sentiment-${item.sentiment}`">{{ { positive: 'Positif', neutral: 'Netral', negative: 'Negatif', mixed: 'Campuran' }[item.sentiment] || item.sentiment }} · {{ Number(item.sentiment_score || 0).toFixed(2) }}</span>
                <span v-for="tag in (item.issuer_tags || [])" :key="tag.symbol" class="news-chip news-issuer-chip p-[3px_8px] [border:1px_solid_var(--line)] rounded-[99px] text-(--muted) text-[.68rem] [border-color:color-mix(in_srgb,var(--blue)_35%,var(--line))] text-(--blue) font-[700]" :title="`${tag.issuer_name || tag.symbol}${tag.sector ? ` · ${tag.sector}` : ''}`">{{ tag.symbol }}<template v-if="tag.sector"> · {{ tag.sector }}</template></span>
              </div>
              <h3><a v-if="safeLink(item.url)" :href="safeLink(item.url)" target="_blank" rel="noopener noreferrer">{{ item.title }}</a><span v-else>{{ item.title }}</span></h3>
              <div class="news-item-footer flex items-center flex-wrap gap-[7px_16px] text-(--muted) text-[.7rem]">
                <span>Terindeks {{ formatTime(item.source_seen_at) }}</span>
                <span>Diambil {{ formatTime(item.fetched_at) }}</span>
                <a v-if="safeLink(item.url)" class="news-open-link" :href="safeLink(item.url)" target="_blank" rel="noopener noreferrer">Buka artikel <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </li>
        </ol>
        <footer class="news-pagination">
          <span>Menampilkan halaman {{ Math.floor(offset / 20) + 1 }}</span>
          <div>
            <BaseButton class="news-page-button" :disabled="offset === 0 || state === 'loading'" @click="load(Math.max(0, offset - 20))">← Sebelumnya</BaseButton>
            <BaseButton class="news-page-button" :disabled="rows.length < 20 || state === 'loading'" @click="load(offset + 20)">Berikutnya →</BaseButton>
          </div>
        </footer>
      </section>
    </template>
    <p v-if="rows.some(item => item.provider === 'gdelt')" class="text-(--muted) text-xs">Sumber indeks: <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">The GDELT Project</a>.</p>
    <p class="news-disclaimer m-[14px_2px] text-(--muted) text-[.72rem] leading-[1.55]">Sentimen merupakan heuristik berbasis kata pada judul, bukan model ML, bukan verifikasi fakta, dan bukan ukuran dampak kausal terhadap harga. Tag emiten memakai pencocokan kode/nama dari master emiten; berita tanpa kecocokan tetap ditampilkan tanpa tag. Gunakan sebagai konteks tambahan, bukan satu-satunya dasar keputusan investasi.</p>
  </section>
</template>
