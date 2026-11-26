<script setup>
const props = defineProps({
  items: { type: Array, default: () => [] },
  activeSymbol: { type: String, default: '' },
})
const emit = defineEmits(['select'])

function linePoints(points) {
  const values = points.map(point => Number(point.close_price)).filter(Number.isFinite)
  if (!values.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || Math.abs(max || 1) * 0.02
  return values.map((value, index) => {
    const x = values.length === 1 ? 50 : index / (values.length - 1) * 100
    const y = 30 - ((value - min) / span) * 25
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
    <div class="ticker-track">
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
          <span class="ticker-source">{{ item.source }}</span>
        </span>
        <strong class="ticker-price">Rp {{ price(item.lastPrice) }}</strong>
        <span class="ticker-bottom">
          <span class="ticker-change" :class="item.changePct > 0 ? 'positive' : item.changePct < 0 ? 'negative' : 'neutral'">
            {{ change(item.changePct) }}
          </span>
          <svg v-if="item.points?.length" viewBox="0 0 100 34" preserveAspectRatio="none" role="img" :aria-label="`Grafik historis ${item.symbol}">
            <polyline :points="linePoints(item.points)" fill="none" :class="item.changePct < 0 ? 'line-down' : 'line-up'" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          </svg>
          <span v-else class="ticker-no-chart">Belum ada grafik</span>
        </span>
      </button>
      <p v-if="!items.length" class="ticker-empty">Belum ada data historis untuk ditampilkan.</p>
    </div>
  </section>
</template>

<style scoped>
.stock-ticker{min-width:0;width:100%;overflow:hidden}
.ticker-track{display:flex;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:2px 1px 5px;scrollbar-width:none;-ms-overflow-style:none}
.ticker-track::-webkit-scrollbar{display:none;width:0;height:0}
.ticker-card{flex:0 0 176px;min-width:0;display:flex;flex-direction:column;gap:7px;text-align:left;padding:10px 11px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);scroll-snap-align:start;transition:border-color .18s ease,background .18s ease,transform .18s ease}
.ticker-card:hover{border-color:var(--blue);transform:translateY(-1px)}
.ticker-card.active{border-color:var(--blue);background:var(--accent-soft)}
.ticker-top,.ticker-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ticker-top strong{font-size:.78rem;letter-spacing:.01em}
.ticker-source{max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:.58rem}
.ticker-price{font-size:1rem;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.ticker-change{font-size:.68rem;font-weight:750;font-variant-numeric:tabular-nums}
.positive{color:#16a34a}.negative{color:#dc2626}.neutral{color:var(--muted)}
.ticker-bottom svg{width:76px;height:30px;flex:0 0 76px;overflow:visible}
.line-up{stroke:#16a34a;stroke-dasharray:180;stroke-dashoffset:180;animation:ticker-draw 1.1s ease forwards}.line-down{stroke:#dc2626;stroke-dasharray:180;stroke-dashoffset:180;animation:ticker-draw 1.1s ease forwards}\n@keyframes ticker-draw{to{stroke-dashoffset:0}}
.ticker-no-chart{font-size:.6rem;color:var(--muted)}
.ticker-empty{font-size:.78rem;color:var(--muted);padding:8px}
@media(max-width:600px){.ticker-card{flex-basis:158px}}
@media(prefers-reduced-motion:reduce){.ticker-card{transition:none}}
</style>
