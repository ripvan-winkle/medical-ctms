<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'
import {
  useQualityManagement, computeQualityKpis, computeRiskRecords, computeTypeStats
} from '../../../composables/useQualityManagement.js'

const emit = defineEmits(['view-detail'])

const {
  projectRecords, projectPlans, exportCsv, workspaceProjectNo,
  statusType, levelType, rateColor,
  
} = useQualityManagement()

/** 按质控计划筛选（空 = 全部；'__none__' = 无来源计划的手工任务） */
const planFilter = ref('')
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-overview'])), { planFilter })
/** 计划下拉：只列「当前项目里确实有任务」的计划，避免选到空计划 */
const planOptions = computed(() => {
  const seen = new Map()
  projectRecords.value.forEach(t => {
    if (!t.planNo || seen.has(t.planNo)) return
    const plan = projectPlans.value.find(p => p.planNo === t.planNo)
    seen.set(t.planNo, `${t.planNo} · ${plan?.qualityType || t.qualityType} · ${plan?.checkStage || t.checkStage}`)
  })
  return [...seen.entries()].map(([planNo, label]) => ({ planNo, label }))
})
const filteredRecords = computed(() => {
  const v = planFilter.value
  if (!v) return projectRecords.value
  if (v === '__none__') return projectRecords.value.filter(x => !x.planNo)
  return projectRecords.value.filter(x => x.planNo === v)
})
/** 概览指标/风险/类型统计全部按当前筛选口径派生 */
const ovKpis = computed(() => computeQualityKpis(filteredRecords.value))
const ovRisk = computed(() => computeRiskRecords(filteredRecords.value))
const ovTypeStats = computed(() => computeTypeStats(filteredRecords.value))
const typeRows = computed(() => ovTypeStats.value)

function exportRisk() {
  if (!ovRisk.value.length) return ElMessage.warning('当前没有需关注的质控任务')
  exportCsv(
    `质控风险清单_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['质控编号', '质控类型', '核查阶段', '问题等级', '问题数', '质控负责人', '整改责任人', '完成期限', '状态', '问题描述'],
    ovRisk.value.map(r => [r.taskNo, r.qualityType, r.checkStage, r.issueLevel || '—', r.issueCount || 0,
      r.checker, r.owner, r.dueDate, r.status, r.issueContent || ''])
  )
  ElMessage.success(`已导出 ${ovRisk.value.length} 条风险任务（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap qc-overview-view">
    <PageHeader title="质控总览" />
    <div class="qc-ov-filter">
      <span class="qc-ov-filter-label">质控计划</span>
      <el-select v-model="planFilter" clearable placeholder="全部计划" style="width: 340px">
        <el-option v-for="p in planOptions" :key="p.planNo" :label="p.label" :value="p.planNo" />
        <el-option label="手工任务（无来源计划）" value="__none__" />
      </el-select>
      <span class="qc-ov-filter-tip">
        <template v-if="planFilter">当前筛选：{{ filteredRecords.length }} 项任务</template>
        <template v-else>全部 {{ projectRecords.length }} 项任务</template>
      </span>
    </div>

    <div class="qc-kpis">
      <div class="qc-kpi"><span>质控任务</span><b>{{ ovKpis.total }}<em>项</em></b></div>
      <div class="qc-kpi"><span>待执行</span><b>{{ ovKpis.pending }}<em>项</em></b></div>
      <div class="qc-kpi"><span>进行中</span><b>{{ ovKpis.doing }}<em>项</em></b></div>
      <div class="qc-kpi warn"><span>整改中</span><b>{{ ovKpis.rectifying }}<em>项</em></b></div>
      <div class="qc-kpi danger"><span>已逾期</span><b>{{ ovKpis.overdue }}<em>项</em></b></div>
      <div class="qc-kpi ok"><span>已关闭</span><b>{{ ovKpis.closed }}<em>项</em></b></div>
      <div class="qc-kpi"><span>问题总数</span><b>{{ ovKpis.issues }}<em>个</em></b></div>
      <div class="qc-kpi"><span>整改完成率</span><b>{{ ovKpis.closeRate }}<em>%</em></b></div>
    </div>

    <div v-if="ovRisk.length" class="prominent-warning-panel qc-warning-panel">
      <div class="prominent-warning-title">
        <span class="prominent-warning-icon">!</span>
        <div>
          <strong>质控风险提示</strong>
          <span>共 {{ ovRisk.length }} 项任务需处理（逾期 / 重大未关闭 / 待整改），请责任人及时跟进</span>
        </div>
      </div>
      <div class="prominent-warning-metrics">
        <div class="prominent-warning-metric danger"><span>已逾期</span><b>{{ ovKpis.overdue }}</b><em>项</em></div>
        <div class="prominent-warning-metric warning"><span>重大未关闭</span><b>{{ ovRisk.filter(r => r.issueLevel === '重大').length }}</b><em>项</em></div>
      </div>
    </div>

    <div class="qc-ov-grid">
      <div class="panel qc-panel">
        <div class="qc-panel-head">
          <strong>需关注任务</strong>
          <span>按紧迫度排序 · 共 {{ ovRisk.length }} 项</span>
          <el-button size="small" :icon="Download" style="margin-left:auto" @click="exportRisk">导出</el-button>
        </div>
        <TableScrollRegion label="需关注质控任务">
        <el-table data-ctms-table-id="ed648e8f-1" :data="ovRisk" border stripe size="small" class="project-display-table" max-height="400" empty-text="当前没有需关注的质控任务">
          <el-table-column prop="taskNo" label="质控编号" width="120" />
          <el-table-column prop="qualityType" label="类型" width="88" />
          <el-table-column label="等级" width="76" align="center">
            <template #default="s">
              <el-tag v-if="s.row.issueLevel" :type="levelType(s.row.issueLevel)" effect="plain" size="small">{{ s.row.issueLevel }}</el-tag>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column prop="issueContent" label="问题" min-width="180" show-overflow-tooltip />
          <el-table-column prop="owner" label="责任人" width="86" />
          <el-table-column prop="dueDate" label="期限" width="98" />
          <el-table-column label="状态" width="84" align="center">
            <template #default="s">
              <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="70" fixed="right">
            <template #default="s">
              <el-button type="primary" text   @click="emit('view-detail', s.row)">查看</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel qc-panel">
        <div class="qc-panel-head">
          <strong>各质控类型完成情况</strong>
          <span>共 {{ typeRows.length }} 类</span>
        </div>
        <TableScrollRegion label="质控类型概览">
        <el-table data-ctms-table-id="ed648e8f-2" :data="typeRows" border stripe size="small" class="project-display-table" max-height="400" empty-text="暂无质控任务">
          <el-table-column prop="type" label="质控类型" min-width="96" />
          <el-table-column prop="total" label="任务" width="64" align="center" />
          <el-table-column prop="closed" label="已关闭" width="74" align="center" />
          <el-table-column prop="issues" label="问题" width="64" align="center" />
          <el-table-column prop="overdue" label="逾期" width="64" align="center" />
          <el-table-column label="完成率" width="140">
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
.qc-overview-view { overflow: auto; }
.qc-overview-view > * { flex: 0 0 auto; min-width: 0; }
.qc-ov-grid > .qc-panel { min-width: 0; }
.qc-ov-filter {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 10px 12px; margin-bottom: 10px;
  border: 1px solid #e6e6e7; border-radius: 6px; background: #fff;
}
.qc-ov-filter-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; font-weight: 500; }
.qc-ov-filter-tip { font-size: 12px; color: var(--ctms-text-2); }
@media (max-width: 767px) {
  .qc-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .qc-ov-filter > .el-select { max-width: 100%; }
  .qc-panel-head { flex-wrap: wrap; }
}
</style>
