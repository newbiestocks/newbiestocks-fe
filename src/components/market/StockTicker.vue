<script setup>
import { hasReachedEnd } from './scroll'
defineProps({
  items: { type: Array, default: () => [] },
  activeSymbol: { type: String, default: '' },
  hasMore: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'load-more'])

function onScroll(event) {
  const track = event.currentTarget
  if (hasReachedEnd(track)) emit('load-more')
}

function linePoints(points) {
  const values = points.map(point => Number(point.close_price)).filter(Number.isFinite)
  if (!values.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min
  return values.map((value, index) => {
    const x = values.length === 1 ? 50 : index / (values.length - 1) * 100
    const y = span ? 27 - ((value - min) / span) * 20 : 17
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}
function price(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value))
}
function change(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const n = Number(value)
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}
</script>

<template>
  <section class="stock-ticker" aria-label="Grafik mini pergerakan saham">
    <div class="ticker-track" @scroll.passive="onScroll">
      <button
        v-for="item in items"
        :key="item.symbol + ':' + item.source"
        type="button"
        class="ticker-card"
        :class="{ active: activeSymbol === item.symbol }"
        :aria-label="`Pilih saham ${item.symbol}`"
        @click="emit('select', item)"
      >
        <span class="ticker-top">
          <strong>{{ item.symbol }}</strong>
          <span class="ticker-source">{{ item.marketDate ? 'BEI EOD' : item.source }}</span>
        </span>
        <span class="ticker-value-row">
          <strong class="ticker-price">Rp {{ price(item.lastPrice) }}</strong>
          <span class="ticker-change" :class="(item.changeValue ?? item.changePct) > 0 ? 'positive' : (item.changeValue ?? item.changePct) < 0 ? 'negative' : 'neutral'">
            {{ item.changeValue != null ? `${Number(item.changeValue) > 0 ? '+' : ''}Rp ${price(item.changeValue)}` : change(item.changePct) }}
          </span>
<<<<<<< HEAD
=======
          <svg v-if="item.points?.length" viewBox="0 0 100 34" preserveAspectRatio="none" role="img" :aria-label="`Grafik historis ${item.symbol}`">
            <polyline :points="linePoints(item.points)" fill="none" :class="item.changePct < 0 ? 'line-down' : 'line-up'" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          </svg>
          <span v-else class="ticker-no-chart">Belum ada grafik</span>
>>>>>>> f4d8f5fd9c845bfdb33cdf1e948b4a3542b8c016
        </span>
        <svg v-if="item.points?.length" class="ticker-chart" viewBox="0 0 100 34" preserveAspectRatio="none" role="img" :aria-label="`Grafik penutupan ${item.symbol}`">
          <polyline :points="linePoints(item.points)" fill="none" :class="(item.changeValue ?? item.changePct) < 0 ? 'line-down' : (item.changeValue ?? item.changePct) > 0 ? 'line-up' : 'line-flat'" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        <span v-else class="ticker-no-chart">Data pembanding belum tersedia</span>
        <span class="ticker-caption">{{ item.marketDate ? 'Sebelumnya → penutupan' : 'Histori penutupan' }}</span>
      </button>
      <button v-if="hasMore" type="button" class="ticker-more" :disabled="loadingMore" @click="emit('load-more')">{{ loadingMore ? 'Memuat...' : 'Muat berikutnya' }}</button>
      <p v-if="!items.length" class="ticker-empty">Belum ada data historis untuk ditampilkan.</p>
    </div>
  </section>
</template>

<style scoped>
.stock-ticker{min-width:0;width:100%;overflow:hidden}
.ticker-track{display:flex;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:2px 1px 9px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.ticker-card{flex:0 0 210px;min-width:0;display:flex;flex-direction:column;gap:8px;text-align:left;text-decoration:none;padding:13px 14px 11px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);scroll-snap-align:start;transition:border-color .18s ease,background .18s ease,transform .18s ease}
.ticker-card:hover{border-color:var(--blue);transform:translateY(-1px)}
.ticker-card.active{border-color:var(--blue);background:var(--accent-soft)}
.ticker-top,.ticker-value-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ticker-top strong{font-size:.84rem;letter-spacing:.01em}
.ticker-source{max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:.61rem;font-weight:600}
.ticker-price{font-size:1.05rem;font-variant-numeric:tabular-nums;letter-spacing:-.02em;white-space:nowrap}
.ticker-more{flex:0 0 auto;align-self:center;border:1px solid var(--line);border-radius:8px;padding:8px;color:var(--blue);background:var(--surface)}
.ticker-change{font-size:.68rem;font-weight:750;font-variant-numeric:tabular-nums;white-space:nowrap}
.positive{color:var(--market-up)}.negative{color:var(--market-down)}.neutral{color:var(--muted)}
.ticker-chart{width:100%;height:34px;overflow:visible}
.ticker-caption{font-size:.59rem;color:var(--muted)}
.line-up{stroke:var(--market-up);stroke-dasharray:180;stroke-dashoffset:180;animation:ticker-draw 1.1s ease forwards}.line-down{stroke:var(--market-down);stroke-dasharray:180;stroke-dashoffset:180;animation:ticker-draw 1.1s ease forwards}.line-flat{stroke:var(--muted)}
@keyframes ticker-draw{to{stroke-dashoffset:0}}
.ticker-no-chart{font-size:.6rem;color:var(--muted)}
.ticker-empty{font-size:.78rem;color:var(--muted);padding:8px}
@media(max-width:600px){.ticker-card{flex-basis:185px;padding:11px}}
@media(prefers-reduced-motion:reduce){.ticker-card{transition:none}}
</style>
