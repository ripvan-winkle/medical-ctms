<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'

const { kpis, typeStats, levelStats, projectRecords, rateColor, statusType } = useQualityManagement()

/** 状态分布 */
const statusStats = computed(() => {
  const map = new Map()
  projectRecords.value.forEach(x => {
    const k = x.status || '未知'
    map.set(k, (map.get(k) || 0) + 1)
  })
  const total = projectRecords.value.length || 1
  return [...map.entries()]
    .map(([status, count]) => ({ status, count, pct: Math.round(count / total * 100) }))
    .sort((a, b) => b.count - a.count)
})

/** 质控管理员工作量 */
const checkerStats = computed(() => {
  const map = new Map()
  projectRecords.value.forEach(x => {
    const k = x.checker || '未指定'
    if (!map.has(k)) map.set(k, { checker: k, total: 0, closed: 0, issues: 0 })
    const r = map.get(k)
    r.total++
    if (x.status === '已关闭') r.closed++
    r.issues += Number(x.issueCount) || 0
  })
  return [...map.values()]
    .map(r => ({ ...r, closeRate: r.total ? Math.round(r.closed / r.total * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
})

/**
 * 多维度分析（2026-10-27）
 *
 * 原来只有「质控类型」一个切面，看不出问题集中在哪、谁压力大、哪个阶段容易出事。
 * 这里把常用分析维度收成一组可切换的切面，共用同一张表（任务/问题/关闭/逾期/完成率/问题密度）。
 */
const DIMENSIONS = [
  { key: 'type', label: '质控类型', pick: r => r.qualityType || '未分类' },
  { key: 'checkStage', label: '核查阶段', pick: r => r.checkStage || '未标注' },
  { key: 'issueLevel', label: '问题等级', pick: r => r.issueLevel || '无问题' },
  { key: 'status', label: '任务状态', pick: r => r.status || '未知' },
  { key: 'checker', label: '质控负责人', pick: r => r.checker || '未指定' },
  { key: 'owner', label: '整改责任人', pick: r => r.owner || '未指定' },
  { key: 'overdue', label: '逾期情况', pick: r => (isOverdue(r) ? '已逾期' : '未逾期') }
]

const dimKey = ref('type')
const currentDim = computed(() => DIMENSIONS.find(d => d.key === dimKey.value) || DIMENSIONS[0])

function isOverdue(r) {
  if (r.status === '已关闭') return false
  if (!r.dueDate) return false
  return String(r.dueDate) < new Date().toISOString().slice(0, 10)
}

/** 按当前维度聚合 */
const dimStats = computed(() => {
  const pick = currentDim.value.pick
  const map = new Map()
  projectRecords.value.forEach(r => {
    const k = pick(r)
    if (!map.has(k)) map.set(k, { key: k, total: 0, closed: 0, issues: 0, overdue: 0 })
    const g = map.get(k)
    g.total += 1
    if (r.status === '已关闭') g.closed += 1
    g.issues += Number(r.issueCount) || 0
    if (isOverdue(r)) g.overdue += 1
  })
  return [...map.values()]
    .map(g => ({
      ...g,
      closeRate: g.total ? Math.round(g.closed / g.total * 100) : 0,
      density: g.total ? Math.round(g.issues / g.total * 100) / 100 : 0
    }))
    .sort((a, b) => b.total - a.total || b.issues - a.issues)
})

/** 当前维度下问题最集中的一项（用于底部一句话洞察） */
const dimInsight = computed(() => {
  const list = dimStats.value.filter(g => g.issues > 0)
  if (!list.length) return ''
  const top = list.slice().sort((a, b) => b.issues - a.issues)[0]
  return `按「${currentDim.value.label}」看，问题最集中的是「${top.key}」：${top.total} 项任务发现 ${top.issues} 个问题，问题密度 ${top.density}，完成率 ${top.closeRate}%`
})

/** 时间趋势：近 6 个月的任务量 / 问题量 */
const trendStats = computed(() => {
  const now = new Date()
  const months = []
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const map = new Map(months.map(m => [m, { month: m, total: 0, issues: 0, closed: 0 }]))
  projectRecords.value.forEach(r => {
    const m = String(r.createdAt || r.updatedAt || '').slice(0, 7)
    const g = map.get(m)
    if (!g) return
    g.total += 1
    g.issues += Number(r.issueCount) || 0
    if (r.status === '已关闭') g.closed += 1
  })
  return months.map(m => map.get(m))
})
const maxTrend = computed(() => Math.max(1, ...trendStats.value.map(m => Math.max(m.total, m.issues))))
const trendTotal = computed(() => trendStats.value.reduce((s, m) => s + m.total, 0))
const trendIssues = computed(() => trendStats.value.reduce((s, m) => s + m.issues, 0))

const levelTotal = computed(() => levelStats.value.reduce((s, l) => s + l.total, 0))
</script>

<template>
  <PageFrame class="management-table-wrap qc-stats-view">
    <PageHeader title="质控统计" />
    <div class="qc-kpis">
      <div class="qc-kpi"><span>质控任务</span><b>{{ kpis.total }}<em>项</em></b></div>
      <div class="qc-kpi ok"><span>已关闭</span><b>{{ kpis.closed }}<em>项</em></b></div>
      <div class="qc-kpi danger"><span>已逾期</span><b>{{ kpis.overdue }}<em>项</em></b></div>
      <div class="qc-kpi"><span>问题总数</span><b>{{ kpis.issues }}<em>个</em></b></div>
      <div class="qc-kpi"><span>整改完成率</span><b>{{ kpis.closeRate }}<em>%</em></b></div>
    </div>

    <!-- 多维度分析：切换维度看同一组指标，避免每个切面单独造一张表 -->
    <div class="panel qc-panel qc-dim-panel">
      <div class="qc-panel-head qc-dim-head">
        <strong>多维度分析</strong>
        <el-radio-group v-model="dimKey" size="small">
          <el-radio-button v-for="d in DIMENSIONS" :key="d.key" :value="d.key">{{ d.label }}</el-radio-button>
        </el-radio-group>
      </div>
      <TableScrollRegion label="质控多维分析">
      <el-table data-ctms-table-id="f2efa7b3-1" :data-ctms-table-variant="dimKey" :data="dimStats" border stripe size="small" class="project-display-table" max-height="320" empty-text="暂无数据">
        <el-table-column :label="currentDim.label" min-width="150" show-overflow-tooltip>
          <template #default="s"><b>{{ s.row.key }}</b></template>
        </el-table-column>
        <el-table-column prop="total" label="任务" width="70" align="center" />
        <el-table-column prop="issues" label="问题" width="70" align="center" />
        <el-table-column prop="closed" label="已关闭" width="80" align="center" />
        <el-table-column prop="overdue" label="逾期" width="70" align="center">
          <template #default="s"><span :class="{ 'qc-over-text': s.row.overdue }">{{ s.row.overdue }}</span></template>
        </el-table-column>
        <el-table-column label="问题密度" width="100" align="center">
          <template #default="s">{{ s.row.density }} 个/任务</template>
        </el-table-column>
        <el-table-column label="完成率" min-width="160">
          <template #default="s">
            <div class="qc-rate">
              <el-progress :percentage="s.row.closeRate" :stroke-width="6" :show-text="false" :color="rateColor(s.row.closeRate)" />
              <span>{{ s.row.closeRate }}%</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
      <div v-if="dimInsight" class="qc-level-foot">{{ dimInsight }}</div>
    </div>

    <!-- 时间趋势：近 6 个月任务量与问题量，看问题是在变多还是变少 -->
    <div class="panel qc-panel qc-trend-panel">
      <div class="qc-panel-head">
        <strong>时间趋势</strong>
        <span>近 6 个月 · 合计 {{ trendTotal }} 项任务 / {{ trendIssues }} 个问题</span>
      </div>
      <div class="qc-trend-body">
        <div v-for="m in trendStats" :key="m.month" class="qc-trend-col">
          <div class="qc-trend-bars">
            <i class="task" :style="{ height: (m.total ? Math.max(2, m.total / maxTrend * 100) : 0) + '%' }" :title="`任务 ${m.total}`"></i>
            <i class="issue" :style="{ height: (m.issues ? Math.max(2, m.issues / maxTrend * 100) : 0) + '%' }" :title="`问题 ${m.issues}`"></i>
          </div>
          <span class="qc-trend-val">{{ m.total }} / {{ m.issues }}</span>
          <span class="qc-trend-month">{{ m.month.slice(2) }}</span>
        </div>
      </div>
      <div class="qc-trend-legend">
        <span><i class="task"></i>任务量</span>
        <span><i class="issue"></i>问题量</span>
        <span class="qc-trend-hint">数字为「任务数 / 问题数」，按创建日期统计（缺失时使用更新时间）；0 表示当月没有匹配的任务记录。</span>
      </div>
    </div>

    <div class="qc-stats-grid">
      <div class="panel qc-panel">
        <div class="qc-panel-head"><strong>问题等级分布</strong><span>按任务计</span></div>
        <div class="qc-level-list">
          <div v-for="l in levelStats" :key="l.level" class="qc-level-row">
            <span class="qc-level-name" :class="l.level">{{ l.level }}</span>
            <div class="qc-level-bar">
              <i :class="l.level" :style="{ width: (levelTotal ? l.total / levelTotal * 100 : 0) + '%' }"></i>
            </div>
            <b>{{ l.total }}</b>
            <em v-if="l.open">（未关闭 {{ l.open }}）</em>
          </div>
        </div>
        <div class="qc-level-foot">
          已标注等级的任务共 {{ levelTotal }} 项，其中重大等级需在质控报告中重点说明。
        </div>
      </div>

      <div class="panel qc-panel">
        <div class="qc-panel-head"><strong>任务状态分布</strong><span>共 {{ projectRecords.length }} 项</span></div>
        <TableScrollRegion label="质控任务状态分布">
        <el-table data-ctms-table-id="f2efa7b3-2" :data="statusStats" border stripe size="small" class="project-display-table" max-height="260" empty-text="暂无任务">
          <el-table-column label="状态" width="110">
            <template #default="s">
              <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="count" label="数量" width="76" align="center" />
          <el-table-column label="占比" width="160">
            <template #default="s">
              <div class="qc-rate">
                <el-progress :percentage="s.row.pct" :stroke-width="6" :show-text="false" />
                <span>{{ s.row.pct }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <div class="qc-stats-grid">
      <div class="panel qc-panel">
        <div class="qc-panel-head"><strong>各质控类型完成情况</strong><span>共 {{ typeStats.length }} 类</span></div>
        <TableScrollRegion label="质控类型完成情况">
        <el-table data-ctms-table-id="f2efa7b3-3" :data="typeStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无数据">
          <el-table-column prop="type" label="质控类型" min-width="100" />
          <el-table-column prop="total" label="任务" width="64" align="center" />
          <el-table-column prop="closed" label="已关闭" width="74" align="center" />
          <el-table-column prop="issues" label="问题" width="64" align="center" />
          <el-table-column prop="overdue" label="逾期" width="64" align="center" />
          <el-table-column label="完成率" width="150">
            <template #default="s">
              <div class="qc-rate">
                <el-progress :percentage="s.row.closeRate" :stroke-width="6" :show-text="false" :color="rateColor(s.row.closeRate)" />
                <span>{{ s.row.closeRate }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel qc-panel">
        <div class="qc-panel-head"><strong>质控管理员工作量</strong><span>共 {{ checkerStats.length }} 人</span></div>
        <TableScrollRegion label="质控管理员工作量">
        <el-table data-ctms-table-id="f2efa7b3-4" :data="checkerStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无数据">
          <el-table-column prop="checker" label="质控负责人" min-width="110" />
          <el-table-column prop="total" label="负责任务" width="90" align="center" />
          <el-table-column prop="closed" label="已关闭" width="80" align="center" />
          <el-table-column prop="issues" label="发现问题" width="90" align="center" />
          <el-table-column label="完成率" width="150">
            <template #default="s">
              <div class="qc-rate">
                <el-progress :percentage="s.row.closeRate" :stroke-width="6" :show-text="false" :color="rateColor(s.row.closeRate)" />
                <span>{{ s.row.closeRate }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>
  </PageFrame>
</template>

<style scoped>
/**
 * 🔴 .qc-stats-view 是 flex 纵向布局，子项默认 flex-shrink:1
 *    ⇒ 面板会被压扁到只剩标题栏（表格被 overflow:hidden 裁掉）
 *    表现就是「点进去一瞬间有、随后消失」
 */
.qc-dim-panel { margin-bottom: 14px; flex: none; }
.qc-dim-panel :deep(.el-table) { flex: none; }
.qc-dim-head { flex-wrap: wrap; gap: 8px; }
.qc-over-text { color: #c45656; font-weight: 600; }
/**
 * 🔴 底部显示不全的根因同「面板被压扁」：
 *    flex 纵向布局里子项默认 flex-shrink:1，内容超出容器时被压缩/裁掉。
 *    这里让外层可滚动、子项不收缩。
 */
.qc-stats-view {
  display: flex; flex-direction: column; gap: 12px;
  height: 100%; overflow-y: auto; padding-bottom: 16px;
}
.qc-stats-view > * { flex: none; }

.qc-trend-panel { flex: none; }
.qc-trend-body {
  display: flex; align-items: flex-end; justify-content: space-around;
  gap: 12px; height: 160px; padding: 16px 20px 0;
}
.qc-trend-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; }
.qc-trend-bars { flex: 1; display: flex; align-items: flex-end; gap: 6px; width: 100%; justify-content: center; }
.qc-trend-bars i { width: 22px; border-radius: 3px 3px 0 0; transition: height .3s; }
.qc-trend-bars i.task { background: #4c8df6; }
.qc-trend-bars i.issue { background: #e6a23c; }
.qc-trend-val { margin-top: 6px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.qc-trend-month { margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-trend-legend {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px;
  padding: 10px 20px 14px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2);
}
.qc-trend-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 5px; }
.qc-trend-legend i.task { background: #4c8df6; }
.qc-trend-legend i.issue { background: #e6a23c; }
.qc-trend-hint { margin-left: auto; }
.qc-stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.qc-panel { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.qc-panel-head {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 13px; border-bottom: 1px solid #e6e6e7;
}
.qc-panel-head strong { font-size: 13px; }
.qc-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-level-list { padding: 14px 16px 6px; display: flex; flex-direction: column; gap: 12px; }
.qc-level-row { display: flex; align-items: center; gap: 10px; }
.qc-level-name { width: 40px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); flex: none; }
.qc-level-name.重大 { color: #a01838; }
.qc-level-name.一般 { color: #d69e00; }
.qc-level-name.提示 { color: var(--ctms-text-2); }
.qc-level-bar { flex: 1; height: 9px; border-radius: 5px; background: #f0f2f5; overflow: hidden; }
.qc-level-bar i { display: block; height: 100%; border-radius: 5px; }
.qc-level-bar i.重大 { background: #a01838; }
.qc-level-bar i.一般 { background: #d69e00; }
.qc-level-bar i.提示 { background: #b4b7be; }
.qc-level-row b { width: 28px; text-align: right; font-size: 13px; }
.qc-level-row em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-level-foot { padding: 6px 16px 14px; font-size: 12px; color: var(--ctms-text-2); }
@media (max-width: 767px) {
  .qc-stats-grid { grid-template-columns: minmax(0, 1fr); }
  .qc-trend-hint { flex-basis: 100%; margin-left: 0; }
  .qc-trend-body { gap: 4px; padding-inline: 8px; }
  .qc-trend-bars { gap: 3px; }
  .qc-trend-bars i { width: min(22px, 35%); }
}
</style>
