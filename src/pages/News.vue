<script setup>
import { computed, onMounted, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { getNews } from '../services/news'

const rows = ref([])
const status = ref(null)
const providerStatuses = ref([])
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
const sourceCount = computed(() => new Set(rows.value.map(item => item.publisher).filter(Boolean)).size)
const languageCount = computed(() => new Set(rows.value.map(item => item.language).filter(Boolean)).size)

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
function statusLabel(value) {
  if (!value) return 'Belum pernah sinkron'
  if (value.status === 'ok') return 'Sinkronisasi berhasil'
  if (value.status === 'failed') return 'Sinkronisasi terakhir gagal'
  return 'Sinkronisasi berjalan'
}
onMounted(() => load(0))
</script>

<template>
  <section class="news-page">
    <header class="news-heading">
      <div>
        <p class="eyebrow">MARKET INTELLIGENCE</p>
        <h1>Berita Pasar</h1>
        <p class="intro">Pantau berita yang terindeks dari sumber eksternal untuk membantu memahami konteks pergerakan pasar.</p>
      </div>
      <button class="news-refresh" :disabled="state === 'loading'" @click="load(offset)">
        <span aria-hidden="true">↻</span> {{ state === 'loading' ? 'Memuat...' : 'Muat ulang' }}
      </button>
    </header>

    <div class="news-source-note">
      <span class="news-source-dot" aria-hidden="true"></span>
      <span>Data berita berasal dari GDELT dan feed RSS/Atom publik yang dikonfigurasi. Waktu terindeks mengikuti timestamp sumber dan dapat berbeda dari waktu publikasi.</span>
    </div>

    <div v-if="providerStatuses.length" class="news-provider-status" aria-label="Status sinkronisasi sumber berita">
      <span v-for="provider in providerStatuses" :key="provider.provider" class="news-provider-status-item" :class="`is-${provider.status}`">
        <span class="news-provider-status-dot" aria-hidden="true"></span>
        {{ provider.provider }} · {{ statusLabel(provider) }}
      </span>
    </div>

    <section v-if="state === 'loading' && !rows.length" class="panel news-state" aria-live="polite">
      <span class="news-loader" aria-hidden="true"></span>
      <strong>Memuat berita pasar...</strong>
      <p>Mengambil artikel yang sudah tersimpan di server.</p>
    </section>
    <section v-else-if="state === 'denied'" class="panel news-state" role="alert">
      <strong>Akses berita tidak tersedia</strong>
      <p>Akun ini belum memiliki izin untuk melihat berita.</p>
    </section>
    <section v-else-if="state === 'error' && !rows.length" class="panel news-state" role="alert">
      <strong>Berita gagal dimuat</strong>
      <p>{{ error }}</p>
      <button class="news-refresh" @click="load(offset)">Coba lagi</button>
    </section>

    <template v-else>
      <section class="news-kpis" aria-label="Ringkasan halaman berita">
        <article class="news-kpi">
          <span>Artikel di halaman ini</span>
          <strong>{{ rows.length }}</strong>
          <small>Data tersimpan</small>
        </article>
        <article class="news-kpi">
          <span>Publisher terpantau</span>
          <strong>{{ sourceCount }}</strong>
          <small>Sumber pada halaman ini</small>
        </article>
        <article class="news-kpi">
          <span>Bahasa terdeteksi</span>
          <strong>{{ languageCount }}</strong>
          <small>Bahasa pada halaman ini</small>
        </article>
        <article class="news-kpi news-kpi-status">
          <span>Status provider</span>
          <strong>{{ statusLabel(status) }}</strong>
          <small>Terakhir berhasil: {{ status?.last_success ? formatTime(status.last_success) : 'Belum tersedia' }}</small>
        </article>
      </section>

      <section class="panel news-toolbar">
        <div class="news-toolbar-title">
          <div><h2>Arus berita</h2><p>Telusuri judul, publisher, bahasa, atau negara sumber.</p></div>
          <span class="news-count">{{ filteredRows.length }} / {{ rows.length }} artikel</span>
        </div>
        <div class="news-filters">
          <label class="news-search">Cari berita
            <input v-model="keyword" type="search" placeholder="Contoh: bank, rupiah, BBCA..." autocomplete="off">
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
          <button class="news-reset" :disabled="!keyword && !publisherFilter && !languageFilter && !countryFilter && !sentimentFilter && !issuerFilter" @click="resetFilters">Reset</button>
        </div>
        <p v-if="state === 'error'" class="news-inline-error" role="alert">{{ error }}</p>
        <div v-if="state === 'loading' && rows.length" class="news-loading-line">Memperbarui daftar berita...</div>
        <div v-if="!filteredRows.length" class="news-empty">
          <strong>{{ rows.length ? 'Tidak ada berita yang cocok' : 'Belum ada berita tersimpan' }}</strong>
          <p>{{ rows.length ? 'Ubah kata kunci atau filter untuk melihat artikel lain pada halaman ini.' : 'Belum ada artikel yang berhasil disinkronkan. Coba lagi setelah proses sinkronisasi berjalan.' }}</p>
          <button v-if="rows.length" class="news-reset" @click="resetFilters">Hapus filter</button>
        </div>
        <ol v-else class="news-feed">
          <li v-for="(item, index) in filteredRows" :key="item.id" class="news-item">
            <div class="news-item-index">{{ String(index + 1 + offset).padStart(2, '0') }}</div>
            <div class="news-item-body">
              <div class="news-item-meta">
                <span class="news-publisher">{{ item.publisher || 'Publisher tidak diketahui' }}</span>
                <span v-if="item.provider" class="news-chip">{{ item.provider }}</span>
                <span v-if="item.language" class="news-chip">{{ item.language }}</span>
                <span v-if="item.source_country" class="news-chip">{{ item.source_country }}</span>
                <span v-if="item.sentiment" class="news-chip" :class="`news-sentiment-${item.sentiment}`">{{ { positive: 'Positif', neutral: 'Netral', negative: 'Negatif', mixed: 'Campuran' }[item.sentiment] || item.sentiment }} · {{ Number(item.sentiment_score || 0).toFixed(2) }}</span>
                <span v-for="tag in (item.issuer_tags || [])" :key="tag.symbol" class="news-chip news-issuer-chip" :title="`${tag.issuer_name || tag.symbol}${tag.sector ? ` · ${tag.sector}` : ''}`">{{ tag.symbol }}<template v-if="tag.sector"> · {{ tag.sector }}</template></span>
              </div>
              <h3><a v-if="safeLink(item.url)" :href="safeLink(item.url)" target="_blank" rel="noopener noreferrer">{{ item.title }}</a><span v-else>{{ item.title }}</span></h3>
              <div class="news-item-footer">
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
            <button class="news-page-button" :disabled="offset === 0 || state === 'loading'" @click="load(Math.max(0, offset - 20))">← Sebelumnya</button>
            <button class="news-page-button" :disabled="rows.length < 20 || state === 'loading'" @click="load(offset + 20)">Berikutnya →</button>
          </div>
        </footer>
      </section>
    </template>
    <p class="news-disclaimer">Sentimen merupakan heuristik berbasis kata pada judul, bukan model ML, bukan verifikasi fakta, dan bukan ukuran dampak kausal terhadap harga. Tag emiten memakai pencocokan kode/nama dari master emiten; berita tanpa kecocokan tetap ditampilkan tanpa tag. Gunakan sebagai konteks tambahan, bukan satu-satunya dasar keputusan investasi.</p>
  </section>
</template>
