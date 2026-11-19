<script setup>
import { computed } from 'vue'

const props = defineProps({
  type: { type: String, default: 'bar' },
  source: { type: Object, default: null }
})

const PALETTE = ['#5B8FF9', '#5AD8A6', '#F6BD16', '#E86452', '#6DC8EC', '#945FB9']

const W = 480, H = 250, PL = 44, PR = 14, PT = 16, PB = 30
const IW = W - PL - PR
const IH = H - PT - PB
const fmt = v => String(Math.round(Number(v) * 100) / 100)
const nice = v => Math.ceil(Number(v) * 100) / 100

/* ---------- kv：分类 → 单值 ---------- */
const kv = computed(() => {
  const rows = (props.source && props.source.rows) || []
  const total = rows.reduce((s, r) => s + Number(r.value || 0), 0)
  return rows.map((r, i) => ({
    label: r.label,
    value: Number(r.value || 0),
    pct: total ? (Number(r.value || 0) / total) * 100 : 0,
    color: PALETTE[i % PALETTE.length]
  }))
})
const kvMax = computed(() => nice(Math.max(1, ...kv.value.map(r => r.value))))
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map(f => ({ v: kvMax.value * f, y: PT + IH - f * IH })))
const band = computed(() => (kv.value.length ? IW / kv.value.length : 0))
const barW = computed(() => Math.min(40, band.value * 0.58))
const barX = i => PL + band.value * (i + 0.5) - barW.value / 2
const barY = v => PT + IH - (Number(v) / kvMax.value) * IH
const lx = i => (kv.value.length > 1 ? PL + (IW * i) / (kv.value.length - 1) : PL + IW / 2)

/* ---------- 条形图（横向） ---------- */
const HB_LABEL_W = 80, HB_X = 90, HB_ROW = 32, HB_H = 16
const HB_MAXW = W - HB_X - 48
const hbY = i => 26 + i * HB_ROW
const hbW = v => (Number(v) / kvMax.value) * HB_MAXW

/* ---------- series：分类 → 多序列 ---------- */
const series = computed(() => ((props.source && props.source.rows) || []).map(r => ({ label: r.label, values: r.values || [] })))
const lineMax = computed(() => nice(Math.max(1, ...series.value.flatMap(r => r.values))))
const lineTicks = computed(() => [0, 0.25, 0.5, 0.75, 1].map(f => ({ v: lineMax.value * f, y: PT + IH - f * IH })))
const slx = i => (series.value.length > 1 ? PL + (IW * i) / (series.value.length - 1) : PL + IW / 2)
const sly = v => PT + IH - (Number(v) / lineMax.value) * IH
const linePts = si => series.value.map((r, i) => `${slx(i)},${sly(r.values[si] || 0)}`).join(' ')
const sBand = computed(() => (series.value.length ? IW / series.value.length : 0))
const sBarW = computed(() => Math.min(18, (sBand.value * 0.7) / 2))
const sBarX = (i, si) => PL + sBand.value * (i + 0.5) - sBarW.value + si * sBarW.value
const sBarY = v => PT + IH - (Number(v) / lineMax.value) * IH
const seriesNames = computed(() => ((props.source && props.source.fields) || []).slice(1))

/* ---------- 堆叠柱 ---------- */
const stackMax = computed(() => nice(Math.max(1, ...series.value.map(r => (r.values || []).reduce((s, v) => s + Number(v || 0), 0)))))
const stackY = v => PT + IH - (Number(v) / stackMax.value) * IH
const stackTicks = computed(() => [0, 0.25, 0.5, 0.75, 1].map(f => ({ v: stackMax.value * f, y: PT + IH - f * IH })))
const stackBars = computed(() => series.value.map(r => {
  let acc = 0
  return (r.values || []).map((v, si) => {
    const v0 = acc
    acc += Number(v || 0)
    return { si, v0, v1: acc, color: PALETTE[si % PALETTE.length] }
  })
}))

/* ---------- 面积图（多边形补底） ---------- */
function areaOf(points, baseY) {
  if (!points.length) return ''
  const xs = points.map(p => p[0])
  return `${Math.min(...xs)},${baseY} ` + points.map(p => p.join(',')).join(' ') + ` ${Math.max(...xs)},${baseY}`
}

/* ---------- 饼 / 环形 ---------- */
const arcs = computed(() => {
  let acc = 0
  return kv.value.map(r => {
    const a0 = (acc / 100) * Math.PI * 2 - Math.PI / 2
    acc += r.pct
    const a1 = (acc / 100) * Math.PI * 2 - Math.PI / 2
    return { ...r, a0, a1, single: r.pct >= 99.99 }
  })
})
const PI_R = 88, PI_RIN = 52, CX = 126, CY = 125
function arcPath(r, R, rin) {
  if (r.single) {
    return rin
      ? ''
      : `M${CX} ${CY - R} A${R} ${R} 0 1 1 ${CX} ${CY + R} A${R} ${R} 0 1 1 ${CX} ${CY - R} Z`
  }
  const large = r.a1 - r.a0 > Math.PI ? 1 : 0
  const x0 = CX + Math.cos(r.a0) * R, y0 = CY + Math.sin(r.a0) * R
  const x1 = CX + Math.cos(r.a1) * R, y1 = CY + Math.sin(r.a1) * R
  if (rin) {
    const xi1 = CX + Math.cos(r.a1) * rin, yi1 = CY + Math.sin(r.a1) * rin
    const xi0 = CX + Math.cos(r.a0) * rin, yi0 = CY + Math.sin(r.a0) * rin
    return `M${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1} L${xi1} ${yi1} A${rin} ${rin} 0 ${large} 0 ${xi0} ${yi0} Z`
  }
  return `M${CX} ${CY} L${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`
}
const pieTotal = computed(() => kv.value.reduce((s, r) => s + r.value, 0))

/* ---------- 雷达图 ---------- */
const RD_CX = 150, RD_CY = 125, RD_R = 84
const radar = computed(() => {
  const rows = kv.value
  const n = rows.length
  if (!n) return []
  const max = kvMax.value || 1
  return rows.map((r, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2
    const rr = r.value / max
    const cos = Math.cos(a)
    return {
      ...r,
      ax: RD_CX + cos * RD_R, ay: RD_CY + Math.sin(a) * RD_R,
      x: RD_CX + cos * RD_R * rr, y: RD_CY + Math.sin(a) * RD_R * rr,
      lx: RD_CX + cos * (RD_R + 16), ly: RD_CY + Math.sin(a) * (RD_R + 16),
      anchor: Math.abs(cos) < 0.2 ? 'middle' : (cos > 0 ? 'start' : 'end')
    }
  })
})
const radarPts = computed(() => radar.value.map(r => `${r.x},${r.y}`).join(' '))
const radarRings = computed(() => [0.25, 0.5, 0.75, 1].map(f => kv.value.map((_, i) => {
  const a = -Math.PI / 2 + (i / kv.value.length) * Math.PI * 2
  return `${RD_CX + Math.cos(a) * RD_R * f},${RD_CY + Math.sin(a) * RD_R * f}`
}).join(' ')))

/* ---------- 漏斗图 ---------- */
const funnel = computed(() => {
  const rows = kv.value
  const n = rows.length
  if (!n) return []
  const max = kvMax.value || 1
  const top = 24, bottom = H - 14
  const h = (bottom - top) / n
  const halfW = 200
  const cx = W / 2
  return rows.map((r, i) => {
    const w0 = (r.value / max) * halfW
    const next = rows[i + 1]
    const w1 = next ? (next.value / max) * halfW : w0 * 0.55
    const y0 = top + i * h
    const y1 = y0 + h - 4
    return {
      ...r, y0, y1, cx,
      path: `M${cx - w0} ${y0} L${cx + w0} ${y0} L${cx + w1} ${y1} L${cx - w1} ${y1} Z`
    }
  })
})

/* ---------- 热力图 ---------- */
const hm = computed(() => ({
  rows: (props.source && props.source.rows) || [],
  cols: (props.source && props.source.cols) || [],
  matrix: (props.source && props.source.matrix) || []
}))
const hmVals = computed(() => hm.value.matrix.flat())
const hmMax = computed(() => Math.max(1, ...hmVals.value))
const hmMin = computed(() => Math.min(0, ...hmVals.value))
function hmColor(v) {
  const t = hmMax.value === hmMin.value ? 1 : (Number(v) - hmMin.value) / (hmMax.value - hmMin.value)
  const c0 = [238, 244, 251], c1 = [24, 95, 165]
  const c = c0.map((a, i) => Math.round(a + (c1[i] - a) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}
function hmText(v) {
  const t = hmMax.value === hmMin.value ? 1 : (Number(v) - hmMin.value) / (hmMax.value - hmMin.value)
  return t > 0.55 ? '#fff' : '#2c3e50'
}
const hmCell = computed(() => ({
  x0: 78,
  y0: 30,
  w: hm.value.cols.length ? (W - 78 - 10) / hm.value.cols.length : 0,
  h: hm.value.rows.length ? (H - 30 - 10) / hm.value.rows.length : 0
}))

/* ---------- 表格 ---------- */
const tbl = computed(() => ({
  fields: (props.source && props.source.fields) || [],
  rows: (props.source && props.source.rows) || []
}))

/* ---------- 形态判定 ---------- */
const kind = computed(() => (props.source && props.source.kind) || '')
const mode = computed(() => {
  const t = props.type
  if (t === 'table') return kind.value === 'table' ? 'table' : 'bad'
  if (t === 'heatmap') return kind.value === 'matrix' ? 'heatmap' : 'bad'
  if (['pie', 'donut', 'radar', 'funnel', 'stat'].includes(t)) return kind.value === 'kv' ? t : 'bad'
  if (t === 'hbar') return kind.value === 'kv' ? 'hbar-kv' : 'bad'
  if (['bar', 'line', 'area'].includes(t)) {
    if (kind.value === 'kv') return t + '-kv'
    if (kind.value === 'series') return t + '-series'
    return 'bad'
  }
  if (t === 'stackedBar') return kind.value === 'series' ? 'stacked-series' : 'bad'
  return 'bad'
})
</script>

<template>
  <div class="rc-root">
    <!-- 表格 -->
    <div v-if="mode === 'table'" class="rc-table-wrap" role="region" aria-label="报表数据表，支持横向滚动" tabindex="0">
      <table class="rc-table">
        <thead>
          <tr>
            <th scope="col" v-for="f in tbl.fields" :key="f.prop" :style="{ minWidth: f.width + 'px' }">{{ f.label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in tbl.rows" :key="i">
            <td v-for="f in tbl.fields" :key="f.prop">{{ r[f.prop] ?? '—' }}</td>
          </tr>
          <tr v-if="!tbl.rows.length">
            <td :colspan="tbl.fields.length || 1" class="rc-empty">暂无数据</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 柱状图（单序列） -->
    <svg v-else-if="mode === 'bar-kv'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in ticks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <g v-for="(r, i) in kv" :key="'b' + r.label">
        <rect :x="barX(i)" :y="barY(r.value)" :width="barW" :height="PT + IH - barY(r.value)" :fill="r.color" rx="2" />
        <text :x="barX(i) + barW / 2" :y="barY(r.value) - 5" class="rc-val" text-anchor="middle">{{ fmt(r.value) }}</text>
        <text :x="PL + band * (i + 0.5)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <line :x1="PL" :x2="W - PR" :y1="PT + IH" :y2="PT + IH" class="rc-axis" />
    </svg>

    <!-- 条形图（横向） -->
    <svg v-else-if="mode === 'hbar-kv'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="(r, i) in kv" :key="'h' + r.label">
        <text :x="HB_X - 8" :y="hbY(i) + 12" class="rc-axis-text" text-anchor="end">{{ r.label }}</text>
        <rect :x="HB_X" :y="hbY(i)" :width="Math.max(2, hbW(r.value))" :height="HB_H" :fill="r.color" rx="2" />
        <text :x="HB_X + Math.max(2, hbW(r.value)) + 6" :y="hbY(i) + 12" class="rc-val">{{ fmt(r.value) }}</text>
      </g>
    </svg>

    <!-- 折线图（单序列） -->
    <svg v-else-if="mode === 'line-kv'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in ticks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <polyline :points="kv.map((r, i) => `${lx(i)},${barY(r.value)}`).join(' ')" fill="none" stroke="#5B8FF9" stroke-width="2" />
      <g v-for="(r, i) in kv" :key="'p' + r.label">
        <circle :cx="lx(i)" :cy="barY(r.value)" r="3.5" fill="#5B8FF9" />
        <text :x="lx(i)" :y="barY(r.value) - 8" class="rc-val" text-anchor="middle">{{ fmt(r.value) }}</text>
        <text :x="lx(i)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <line :x1="PL" :x2="W - PR" :y1="PT + IH" :y2="PT + IH" class="rc-axis" />
    </svg>

    <!-- 面积图（单序列） -->
    <svg v-else-if="mode === 'area-kv'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in ticks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <polygon :points="areaOf(kv.map((r, i) => [lx(i), barY(r.value)]), PT + IH)" fill="#5B8FF9" fill-opacity="0.16" />
      <polyline :points="kv.map((r, i) => `${lx(i)},${barY(r.value)}`).join(' ')" fill="none" stroke="#5B8FF9" stroke-width="2" />
      <g v-for="(r, i) in kv" :key="'ap' + r.label">
        <circle :cx="lx(i)" :cy="barY(r.value)" r="3.5" fill="#5B8FF9" />
        <text :x="lx(i)" :y="barY(r.value) - 8" class="rc-val" text-anchor="middle">{{ fmt(r.value) }}</text>
        <text :x="lx(i)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <line :x1="PL" :x2="W - PR" :y1="PT + IH" :y2="PT + IH" class="rc-axis" />
    </svg>

    <!-- 饼图（实心） -->
    <svg v-else-if="mode === 'pie'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="r in arcs" :key="'a' + r.label">
        <path :d="arcPath(r, PI_R, 0)" :fill="r.color" />
      </g>
      <g v-for="(r, i) in kv" :key="'l' + r.label" :transform="`translate(252,${34 + i * 26})`">
        <rect width="10" height="10" :fill="r.color" rx="2" y="1" />
        <text x="16" y="10" class="rc-legend">{{ r.label }}</text>
        <text x="206" y="10" class="rc-legend rc-legend-val" text-anchor="end">{{ fmt(r.value) }} · {{ r.pct.toFixed(1) }}%</text>
      </g>
    </svg>

    <!-- 环形图（带中心合计） -->
    <svg v-else-if="mode === 'donut'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="r in arcs" :key="'d' + r.label">
        <path :d="arcPath(r, PI_R, PI_RIN)" :fill="r.color" />
      </g>
      <text :x="CX" :y="CY - 4" text-anchor="middle" class="rc-pie-total">{{ fmt(pieTotal) }}</text>
      <text :x="CX" :y="CY + 14" text-anchor="middle" class="rc-axis-text">合计</text>
      <g v-for="(r, i) in kv" :key="'dl' + r.label" :transform="`translate(252,${34 + i * 26})`">
        <rect width="10" height="10" :fill="r.color" rx="2" y="1" />
        <text x="16" y="10" class="rc-legend">{{ r.label }}</text>
        <text x="206" y="10" class="rc-legend rc-legend-val" text-anchor="end">{{ fmt(r.value) }} · {{ r.pct.toFixed(1) }}%</text>
      </g>
    </svg>

    <!-- 雷达图 -->
    <svg v-else-if="mode === 'radar'" viewBox="0 0 480 250" class="rc-svg">
      <polygon v-for="(ring, ri) in radarRings" :key="'rr' + ri" :points="ring" fill="none" class="rc-grid" />
      <line v-for="(r, i) in radar" :key="'ra' + i" :x1="RD_CX" :y1="RD_CY" :x2="r.ax" :y2="r.ay" class="rc-grid" />
      <polygon :points="radarPts" fill="#5B8FF9" fill-opacity="0.2" stroke="#5B8FF9" stroke-width="2" />
      <g v-for="(r, i) in radar" :key="'rd' + i">
        <circle :cx="r.x" :cy="r.y" r="3" fill="#5B8FF9" />
        <text :x="r.lx" :y="r.ly + 4" class="rc-axis-text" :text-anchor="r.anchor">{{ r.label }}</text>
        <text :x="r.x" :y="r.y - 7" class="rc-val" text-anchor="middle">{{ fmt(r.value) }}</text>
      </g>
      <g :transform="`translate(330,30)`">
        <text class="rc-legend">{{ (source && source.fields && source.fields[0]) || '分类' }}</text>
      </g>
    </svg>

    <!-- 漏斗图 -->
    <svg v-else-if="mode === 'funnel'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="(r, i) in funnel" :key="'f' + i">
        <path :d="r.path" :fill="r.color" fill-opacity="0.9" />
        <text :x="r.cx" :y="(r.y0 + r.y1) / 2 + 4" class="rc-funnel-label" text-anchor="middle">
          {{ r.label }} · {{ fmt(r.value) }}（{{ r.pct.toFixed(1) }}%）
        </text>
      </g>
    </svg>

    <!-- 指标卡 -->
    <div v-else-if="mode === 'stat'" class="rc-stat">
      <div v-for="r in kv" :key="'st' + r.label" class="rc-stat-card">
        <div class="rc-stat-label">{{ r.label }}</div>
        <div class="rc-stat-value" :style="{ color: r.color }">{{ fmt(r.value) }}</div>
        <div class="rc-stat-bar"><span :style="{ width: Math.max(3, (r.value / kvMax) * 100) + '%', background: r.color }"></span></div>
        <div class="rc-stat-pct">占比 {{ r.pct.toFixed(1) }}%</div>
      </div>
    </div>

    <!-- 多序列柱状图 -->
    <svg v-else-if="mode === 'bar-series'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in lineTicks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <g v-for="(r, i) in series" :key="'s' + r.label">
        <rect v-for="(v, si) in r.values" :key="si" :x="sBarX(i, si)" :y="sBarY(v)"
          :width="sBarW" :height="PT + IH - sBarY(v)" :fill="PALETTE[si % PALETTE.length]" rx="2" />
        <text :x="PL + sBand * (i + 0.5)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <line :x1="PL" :x2="W - PR" :y1="PT + IH" :y2="PT + IH" class="rc-axis" />
      <g v-for="(n, si) in seriesNames" :key="'lg' + si" :transform="`translate(${PL + si * 110},0)`">
        <rect width="9" height="9" :fill="PALETTE[si % PALETTE.length]" rx="2" />
        <text x="13" y="8" class="rc-legend">{{ n }}</text>
      </g>
    </svg>

    <!-- 堆叠柱状图 -->
    <svg v-else-if="mode === 'stacked-series'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in stackTicks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <g v-for="(r, i) in series" :key="'sb' + r.label">
        <rect v-for="(seg, si) in stackBars[i]" :key="si"
          :x="PL + sBand * (i + 0.5) - sBarW" :y="stackY(seg.v1)"
          :width="sBarW * 2" :height="stackY(seg.v0) - stackY(seg.v1)" :fill="seg.color" />
        <text :x="PL + sBand * (i + 0.5)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <line :x1="PL" :x2="W - PR" :y1="PT + IH" :y2="PT + IH" class="rc-axis" />
      <g v-for="(n, si) in seriesNames" :key="'slg' + si" :transform="`translate(${PL + si * 110},0)`">
        <rect width="9" height="9" :fill="PALETTE[si % PALETTE.length]" rx="2" />
        <text x="13" y="8" class="rc-legend">{{ n }}</text>
      </g>
    </svg>

    <!-- 多序列折线图 -->
    <svg v-else-if="mode === 'line-series'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in lineTicks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <polyline v-for="si in seriesNames.length" :key="'pl' + si" :points="linePts(si - 1)" fill="none"
        :stroke="PALETTE[(si - 1) % PALETTE.length]" stroke-width="2" />
      <g v-for="(r, i) in series" :key="'x' + r.label">
        <text :x="slx(i)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <g v-for="(n, si) in seriesNames" :key="'lg' + si" :transform="`translate(${PL + si * 110},0)`">
        <rect width="9" height="9" :fill="PALETTE[si % PALETTE.length]" rx="2" />
        <text x="13" y="8" class="rc-legend">{{ n }}</text>
      </g>
    </svg>

    <!-- 多序列面积图 -->
    <svg v-else-if="mode === 'area-series'" viewBox="0 0 480 250" class="rc-svg">
      <g v-for="t in lineTicks" :key="'t' + t.y">
        <line :x1="PL" :x2="W - PR" :y1="t.y" :y2="t.y" class="rc-grid" />
        <text :x="PL - 6" :y="t.y + 4" class="rc-axis-text" text-anchor="end">{{ fmt(t.v) }}</text>
      </g>
      <polygon v-for="(n, si) in seriesNames" :key="'ag' + si"
        :points="areaOf(series.map((r, i) => [slx(i), sly(r.values[si] || 0)]), PT + IH)"
        :fill="PALETTE[si % PALETTE.length]" fill-opacity="0.14" />
      <polyline v-for="si in seriesNames.length" :key="'al' + si" :points="linePts(si - 1)" fill="none"
        :stroke="PALETTE[(si - 1) % PALETTE.length]" stroke-width="2" />
      <g v-for="(r, i) in series" :key="'ax' + r.label">
        <text :x="slx(i)" :y="H - 10" class="rc-axis-text" text-anchor="middle">{{ r.label }}</text>
      </g>
      <g v-for="(n, si) in seriesNames" :key="'alg' + si" :transform="`translate(${PL + si * 110},0)`">
        <rect width="9" height="9" :fill="PALETTE[si % PALETTE.length]" rx="2" />
        <text x="13" y="8" class="rc-legend">{{ n }}</text>
      </g>
    </svg>

    <!-- 热力图 -->
    <svg v-else-if="mode === 'heatmap'" viewBox="0 0 480 250" class="rc-svg">
      <text v-for="(c, ci) in hm.cols" :key="'hc' + c" :x="hmCell.x0 + hmCell.w * (ci + 0.5)" :y="20"
        class="rc-axis-text" text-anchor="middle">{{ c }}</text>
      <text v-for="(r, ri) in hm.rows" :key="'hr' + r" :x="hmCell.x0 - 8" :y="hmCell.y0 + hmCell.h * (ri + 0.5) + 4"
        class="rc-axis-text" text-anchor="end">{{ r }}</text>
      <g v-for="(r, ri) in hm.rows" :key="'row' + ri">
        <rect v-for="(c, ci) in hm.cols" :key="'cell' + ri + '-' + ci"
          :x="hmCell.x0 + hmCell.w * ci" :y="hmCell.y0 + hmCell.h * ri"
          :width="hmCell.w - 3" :height="hmCell.h - 3" rx="3"
          :fill="hmColor(hm.matrix[ri][ci])" />
        <text v-for="(c, ci) in hm.cols" :key="'ct' + ri + '-' + ci"
          :x="hmCell.x0 + hmCell.w * (ci + 0.5)" :y="hmCell.y0 + hmCell.h * (ri + 0.5) + 4"
          class="rc-heat-val" text-anchor="middle" :fill="hmText(hm.matrix[ri][ci])">{{ hm.matrix[ri][ci] }}</text>
      </g>
      <g :transform="`translate(${W - 74},${H - 16})`">
        <rect width="70" height="8" rx="4" fill="url(#rc-heat-grad)" />
        <defs>
          <linearGradient id="rc-heat-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#eef4fb" />
            <stop offset="100%" stop-color="#185fa5" />
          </linearGradient>
        </defs>
        <text x="0" y="20" class="rc-axis-text">{{ fmt(hmMin) }}</text>
        <text x="70" y="20" class="rc-axis-text" text-anchor="end">{{ fmt(hmMax) }}</text>
      </g>
    </svg>

    <div v-else class="rc-empty">该图表类型与所选数据源不匹配，请更换数据源或图表类型</div>
  </div>
</template>

<style scoped>
.rc-root { width: 100%; }
.rc-svg { width: 100%; height: auto; display: block; }
.rc-grid { stroke: #e6e6e7; stroke-width: 1; }
.rc-axis { stroke: #cacdd3; stroke-width: 1; }
.rc-axis-text { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); fill: var(--ctms-text-2); }
.rc-val { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); fill: #50505b; }
.rc-legend { font-size: var(--ctms-fs-aux); fill: var(--ctms-text-1); }
.rc-legend-val { fill: var(--ctms-text-2); }
.rc-pie-total { font-size: 18px; font-weight: 600; fill: #24242d; }
.rc-heat-val { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.rc-funnel-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); fill: #fff; }

.rc-stat { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; padding: 6px 2px; }
.rc-stat-card { border: 1px solid #eef0f3; border-radius: 6px; padding: 10px 12px; background: #fafbfc; }
.rc-stat-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rc-stat-value { font-size: 22px; font-weight: 600; line-height: 1.4; }
.rc-stat-bar { height: 4px; border-radius: 2px; background: #eef0f3; overflow: hidden; margin: 4px 0 3px; }
.rc-stat-bar span { display: block; height: 100%; border-radius: 2px; }
.rc-stat-pct { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }

.rc-table-wrap { max-height: 260px; overflow: auto; }
.rc-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.rc-table th {
  position: sticky; top: 0; background: #f7f7f8; color: #50505b; font-weight: 600;
  text-align: left; padding: 6px 9px; border-bottom: 1px solid #e6e6e7; white-space: nowrap;
}
.rc-table td { padding: 5px 9px; border-bottom: 1px solid #f2f3f5; color: #3c4450; white-space: nowrap; }
.rc-empty { padding: 40px 0; text-align: center; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-2); }
</style>
