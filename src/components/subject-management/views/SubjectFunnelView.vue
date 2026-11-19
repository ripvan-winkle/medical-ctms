<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed } from 'vue'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { centerRows } from '../../../data/centerManagement.js'
import { subjectCenterQuality, subjectLifecycleStats } from '../../../utils/subjectFunnelStats.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const { kpis, funnel, funnelMax, statusStats, projectSubjects, statusType } = useSubjectManagement()

/** 相邻阶段的转化率，定位流失环节 */
const conversion = computed(() => {
  const f = funnel.value
  return f.slice(1).map((cur, i) => {
    const prev = f[i]
    return {
      from: prev.name,
      to: cur.name,
      prevValue: prev.value,
      value: cur.value,
      rate: prev.value ? Math.round(cur.value / prev.value * 100) : 0,
      lost: Math.max(0, prev.value - cur.value)
    }
  })
})

const centerQuality = computed(() => subjectCenterQuality(projectSubjects.value, centerRows))
const stageStats = computed(() => subjectLifecycleStats(projectSubjects.value))
</script>

<template>
  <PageFrame kind="overview" class="management-table-wrap subj-funnel-view">
    <PageHeader title="招募漏斗" />
    <div class="subj-kpis subj-funnel-kpis">
      <div class="subj-kpi"><span>筛选登记</span><b>{{ kpis.screened }}<em>例</em></b></div>
      <div class="subj-kpi"><span>签署知情同意</span><b>{{ kpis.icf }}<em>例</em></b></div>
      <div class="subj-kpi ok"><span>随机入组</span><b>{{ kpis.randomized }}<em>例</em></b></div>
      <div class="subj-kpi"><span>入组率（已决策）</span><b>{{ kpis.enrollRate }}<em>%</em></b></div>
      <div class="subj-kpi danger"><span>筛败率（已决策）</span><b>{{ kpis.screenFailRate }}<em>%</em></b></div>
    </div>

    <div class="subj-funnel-grid">
      <div class="subj-funnel">
        <div class="subj-funnel-title">入组漏斗</div>
        <div v-for="f in funnel" :key="f.name" class="subj-funnel-row">
          <span class="subj-funnel-name">{{ f.name }}</span>
          <div class="subj-funnel-bar">
            <i :style="{ width: (f.value / funnelMax * 100) + '%', background: f.color }">{{ f.value }}</i>
          </div>
          <span class="subj-funnel-conv">{{ kpis.screened ? Math.round(f.value / kpis.screened * 100) + '%' : '0%' }}</span>
        </div>
      </div>

      <div class="panel">
        <div class="subj-sec-head"><strong>阶段转化与流失</strong><span>定位流失环节</span></div>
        <TableScrollRegion label="阶段转化与流失">
        <el-table data-ctms-table-id="34892c5f-1" :data="conversion" border stripe size="small" class="project-display-table" empty-text="暂无数据">
          <el-table-column label="转化路径" min-width="220">
            <template #default="s">{{ s.row.from }} → {{ s.row.to }}</template>
          </el-table-column>
          <el-table-column prop="value" label="到达" width="70" align="center" />
          <el-table-column label="流失" width="70" align="center">
            <template #default="s"><span :class="{ 'subj-lost': s.row.lost }">{{ s.row.lost }}</span></template>
          </el-table-column>
          <el-table-column label="转化率" width="150">
            <template #default="s">
              <div class="subj-rate">
                <el-progress :percentage="s.row.rate" :stroke-width="6" :show-text="false" />
                <span>{{ s.row.rate }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <div class="subj-funnel-grid">
      <div class="panel">
        <div class="subj-sec-head"><strong>生命周期阶段分布</strong><span>共 {{ kpis.screened }} 例 · 按当前状态及记录分类</span></div>
        <TableScrollRegion label="生命周期阶段分布">
        <el-table data-ctms-table-id="34892c5f-2" :data="stageStats" border stripe size="small" class="project-display-table" empty-text="暂无数据">
          <el-table-column prop="name" label="阶段" min-width="140" />
          <el-table-column prop="count" label="试验参与者数" width="130" align="center" />
          <el-table-column label="占比" min-width="160">
            <template #default="s">
              <div class="subj-rate">
                <el-progress :percentage="kpis.screened ? Math.round(s.row.count / kpis.screened * 100) : 0" :stroke-width="6" :show-text="false" />
                <span>{{ kpis.screened ? Math.round(s.row.count / kpis.screened * 100) : 0 }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel">
        <div class="subj-sec-head"><strong>各中心筛选质量</strong><span>共 {{ centerQuality.length }} 个中心</span></div>
        <TableScrollRegion label="各中心筛选质量">
        <el-table data-ctms-table-id="34892c5f-3" :data="centerQuality" border stripe size="small" class="project-display-table" empty-text="暂无数据">
          <el-table-column prop="centerName" label="研究中心" min-width="180" show-overflow-tooltip />
          <el-table-column prop="screened" label="筛选" width="64" align="center" />
          <el-table-column prop="randomized" label="入组" width="64" align="center" />
          <el-table-column prop="screenFail" label="筛败" width="64" align="center" />
          <el-table-column label="入组 / 筛选" width="130">
            <template #default="s">
              <div class="subj-rate">
                <el-progress :percentage="s.row.enrollRate" :stroke-width="6" :show-text="false" :color="s.row.enrollRate >= 60 ? '#67c23a' : '#e6a23c'" />
                <span>{{ s.row.enrollRate }}%</span>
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
.subj-funnel-view { display: flex; flex-direction: column; gap: 12px; }
.subj-funnel-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.subj-funnel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.subj-funnel-grid > * { min-width: 0; }
.subj-sec-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 10px; padding: 9px 13px; border-bottom: 1px solid #e6e6e7; }
.subj-sec-head strong { font-size: 13px; }
.subj-sec-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.subj-lost { color: #a01838; font-weight: 600; }

@media (max-width: 1280px) { .subj-funnel-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } .subj-funnel-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .subj-funnel-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .subj-funnel-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
