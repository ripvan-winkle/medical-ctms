<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { useSafetyManagement } from '../../../composables/useSafetyManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const emit = defineEmits(['view-detail'])

const {
  kpis, severityDist, relationDist, riskRecords, typeStats, projectRecords,
  sevColor, relColor, statusType, deadlineType, workspaceProjectNo,
  
} = useSafetyManagement()

const { currentPage, pageSize, pagedRows, total } = useListPagination(riskRecords)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'safety-overview'])), { currentPage, pageSize }, total)

const overdueRows = computed(() => riskRecords.value.filter(r => r.deadlineLevel === 'danger'))

/**
 * 以下三个分布原属「安全分析」页。
 * 该页与「安全事件总览」重叠较多（严重程度分布 / 相关性 / 各类型上报情况三块重复），
 * 已合并到本页，只保留这里独有的三块分析。
 */
const statusStats = computed(() => {
  const map = new Map()
  projectRecords.value.forEach(x => map.set(x.status, (map.get(x.status) || 0) + 1))
  const total = projectRecords.value.length || 1
  return [...map.entries()]
    .map(([status, count]) => ({ status, count, pct: Math.round(count / total * 100) }))
    .sort((a, b) => b.count - a.count)
})

const sourceStats = computed(() => {
  const map = new Map()
  projectRecords.value.forEach(x => {
    const k = x.source || '未填写'
    map.set(k, (map.get(k) || 0) + 1)
  })
  const total = projectRecords.value.length || 1
  return [...map.entries()]
    .map(([source, count]) => ({ source, count, pct: Math.round(count / total * 100) }))
    .sort((a, b) => b.count - a.count)
})

const reporterStats = computed(() => {
  const map = new Map()
  projectRecords.value.forEach(x => {
    const k = x.reporter || '未指定'
    if (!map.has(k)) map.set(k, { reporter: k, total: 0, reported: 0, overdue: 0 })
    const r = map.get(k)
    r.total++
    if (['已上报', '已结束', 'DSUR已签收'].includes(x.status)) r.reported++
    if (x.deadlineLevel === 'danger') r.overdue++
  })
  return [...map.values()]
    .map(r => ({ ...r, timelyRate: r.total ? Math.round(r.reported / r.total * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
})

function viewDetail(row) { emit('view-detail', row) }

function exportRisk() {
  if (!riskRecords.value.length) return ElMessage.warning('当前没有需关注的安全事件')
  const header = ['事件编号', '类型', '试验参与者', '事件名称', '严重程度', '相关性', '状态', '模拟提醒状态', '发生时间']
  downloadCsv(`安全事件风险清单_${workspaceProjectNo.value || '项目'}.csv`, header, riskRecords.value.map(r => [r.eventNo, r.eventType, `${r.subjectNo} ${r.subjectName}`, r.eventName, r.severity, r.relationship, r.status, r.deadlineStatus, r.occurredAt]))
  ElMessage.success(`已导出 ${riskRecords.value.length} 条记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap saf-overview-view">
    <PageHeader title="安全事件总览" />
    <el-alert title="安全事件、流程与时效统计均为模拟；24 小时仅为模拟提醒阈值，内部审批不是对外报告前置条件。" type="info" :closable="false" show-icon />
    <div class="saf-overview">
      <div class="saf-kpis">
        <div class="saf-kpi"><span>安全事件</span><b>{{ kpis.total }}<em>例</em></b></div>
        <div class="saf-kpi"><span>SAE</span><b>{{ kpis.sae }}<em>例</em></b></div>
        <div class="saf-kpi danger"><span>SUSAR</span><b>{{ kpis.susar }}<em>例</em></b></div>
        <div class="saf-kpi"><span>DSUR</span><b>{{ kpis.dsur }}<em>例</em></b></div>
        <div class="saf-kpi warn"><span>时效预警</span><b>{{ kpis.warning }}<em>项</em></b></div>
        <div class="saf-kpi danger"><span>超模拟阈值</span><b>{{ kpis.overdue }}<em>项</em></b></div>
        <div class="saf-kpi ok"><span>已结束</span><b>{{ kpis.closed }}<em>例</em></b></div>
        <div class="saf-kpi"><span>模拟及时率</span><b>{{ kpis.timelyRate }}<em>%</em></b></div>
      </div>
      <div class="saf-dists">
        <div class="saf-dist">
          <div class="saf-dist-title">严重程度分布<span v-if="kpis.fatal">（危及生命/死亡 {{ kpis.fatal }} 例）</span></div>
          <div v-for="d in severityDist" :key="d.name" class="saf-dist-row">
            <span class="saf-dist-name">{{ d.name }}</span>
            <div class="saf-dist-bar"><i :style="{ width: (kpis.total ? d.value / kpis.total * 100 : 0) + '%', background: sevColor(d.name) }"></i></div>
            <b>{{ d.value }}</b>
          </div>
        </div>
        <div class="saf-dist">
          <div class="saf-dist-title">与试验药物相关性（研究者判断）</div>
          <div v-for="d in relationDist" :key="d.name" class="saf-dist-row">
            <span class="saf-dist-name">{{ d.name }}</span>
            <div class="saf-dist-bar"><i :style="{ width: (kpis.total ? d.value / kpis.total * 100 : 0) + '%', background: relColor(d.name) }"></i></div>
            <b>{{ d.value }}</b>
          </div>
        </div>
      </div>
    </div>

    <div v-if="overdueRows.length" class="prominent-warning-panel saf-warning-panel">
      <div class="prominent-warning-title">
        <span class="prominent-warning-icon">!</span>
        <div>
          <strong>模拟提醒预警</strong>
          <span>{{ overdueRows.length }} 例超出模拟提醒阈值；研究者 SAE 报告与申办者 SUSAR 评估按适用要求及时执行</span>
        </div>
      </div>
      <div class="prominent-warning-metrics">
        <div class="prominent-warning-metric danger"><span>超模拟阈值</span><b>{{ kpis.overdue }}</b><em>例</em></div>
        <div class="prominent-warning-metric warning"><span>待模拟审批</span><b>{{ kpis.pending }}</b><em>例</em></div>
      </div>
    </div>

    <div class="saf-ov-grid">
      <div class="panel saf-panel">
        <div class="saf-panel-head">
          <strong>需关注事件</strong>
          <span>按时限紧迫度排序 · 共 {{ riskRecords.length }} 例</span>
          <el-button size="small" :icon="Download" style="margin-left:auto" @click="exportRisk">导出</el-button>
        </div>
        <TableScrollRegion label="安全事件风险清单">
        <el-table data-ctms-table-id="bd0478ab-1" :data="pagedRows" border stripe size="small" class="project-display-table" max-height="360" empty-text="当前没有需关注的安全事件">
          <el-table-column prop="eventNo" label="事件编号" width="126" fixed="left" />
          <el-table-column prop="eventType" label="类型" width="80" align="center" />
          <el-table-column label="试验参与者" width="106">
            <template #default="s">{{ s.row.subjectNo }} {{ s.row.subjectName }}</template>
          </el-table-column>
          <el-table-column prop="eventName" label="事件名称" min-width="140" show-overflow-tooltip />
          <el-table-column label="严重程度" width="92" align="center" fixed="right">
            <template #default="s">{{ s.row.severity }}</template>
          </el-table-column>
          <el-table-column label="模拟提醒状态" width="106" align="center" fixed="right">
            <template #default="s">
              <el-tag :type="deadlineType(s.row)" effect="plain" size="small">{{ s.row.deadlineStatus }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center" fixed="right">
            <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="70" fixed="right">
            <template #default="s">
              <el-button type="primary" text   :aria-label="`查看安全事件 ${s.row.eventNo}`" @click="viewDetail(s.row)">查看</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
        <PaginationScrollRegion v-if="riskRecords.length > 5" label="安全事件关注">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[5, 10, 20]" :total="riskRecords.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>
      </div>

      <div class="panel saf-panel">
        <div class="saf-panel-head"><strong>各事件类型上报情况</strong><span>共 {{ typeStats.length }} 类</span></div>
        <TableScrollRegion label="安全事件类型上报情况">
        <el-table data-ctms-table-id="bd0478ab-2" :data="typeStats" border stripe size="small" class="project-display-table" max-height="360" empty-text="暂无数据">
          <el-table-column prop="type" label="类型" width="80" />
          <el-table-column prop="total" label="总数" width="64" align="center" />
          <el-table-column prop="reported" label="已上报" width="74" align="center" />
          <el-table-column prop="overdue" label="超时限" width="74" align="center" />
          <el-table-column prop="closed" label="已结束" width="74" align="center" />
          <el-table-column label="及时率" min-width="130">
            <template #default="s">
              <div class="saf-rate">
                <el-progress :percentage="s.row.timelyRate" :stroke-width="6" :show-text="false" :color="s.row.timelyRate >= 90 ? '#67c23a' : s.row.timelyRate >= 60 ? '#e6a23c' : '#f56c6c'" />
                <span>{{ s.row.timelyRate }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <!-- 原「安全分析」页的三块独有分析（其余与其重叠，已去重） -->
    <div class="saf-stats-grid">
      <div class="panel saf-panel">
        <div class="saf-panel-head"><strong>流程状态分布</strong><span>共 {{ projectRecords.length }} 例</span></div>
        <TableScrollRegion label="安全事件流程状态分布">
        <el-table data-ctms-table-id="bd0478ab-3" :data="statusStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无数据">
          <el-table-column label="状态" width="120">
            <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="count" label="数量" width="76" align="center" />
          <el-table-column label="占比" min-width="140">
            <template #default="s">
              <div class="saf-rate">
                <el-progress :percentage="s.row.pct" :stroke-width="6" :show-text="false" />
                <span>{{ s.row.pct }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel saf-panel">
        <div class="saf-panel-head"><strong>事件来源分布</strong><span>院内 / 院外 / EDC 同步 / 申办方</span></div>
        <TableScrollRegion label="安全事件来源分布">
        <el-table data-ctms-table-id="bd0478ab-4" :data="sourceStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无数据">
          <el-table-column prop="source" label="来源" width="120" />
          <el-table-column prop="count" label="数量" width="76" align="center" />
          <el-table-column label="占比" min-width="140">
            <template #default="s">
              <div class="saf-rate">
                <el-progress :percentage="s.row.pct" :stroke-width="6" :show-text="false" />
                <span>{{ s.row.pct }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
    </div>

    <div class="panel saf-panel">
      <div class="saf-panel-head"><strong>报告人工作量</strong><span>共 {{ reporterStats.length }} 人</span></div>
      <TableScrollRegion label="安全事件报告人工作量">
      <el-table data-ctms-table-id="bd0478ab-5" :data="reporterStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无数据">
        <el-table-column prop="reporter" label="报告人" min-width="150" show-overflow-tooltip />
        <el-table-column prop="total" label="事件数" width="76" align="center" />
        <el-table-column prop="reported" label="已上报" width="76" align="center" />
        <el-table-column prop="overdue" label="超时限" width="76" align="center" />
        <el-table-column label="及时率" min-width="140">
          <template #default="s">
            <div class="saf-rate">
              <el-progress :percentage="s.row.timelyRate" :stroke-width="6" :show-text="false" :color="s.row.timelyRate >= 90 ? '#67c23a' : s.row.timelyRate >= 60 ? '#e6a23c' : '#f56c6c'" />
              <span>{{ s.row.timelyRate }}%</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </PageFrame>
</template>

<style scoped>
.saf-overview-view { display: flex; flex-direction: column; gap: 10px; overflow: auto; }
.saf-overview-view > * { flex: 0 0 auto; min-width: 0; }
.saf-ov-grid { display: grid; grid-template-columns: 1fr; gap: 12px; }
.saf-stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.saf-panel { min-width: 0; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.saf-panel-head { display: flex; align-items: center; gap: 10px; padding: 9px 13px; border-bottom: 1px solid #e6e6e7; }
.saf-panel-head strong { font-size: 13px; }
.saf-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.saf-rate { display: flex; align-items: center; gap: 8px; }
.saf-rate .el-progress { flex: 1; }
.saf-rate span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; white-space: nowrap; }
@media (max-width: 1100px) { .saf-overview-view .saf-overview { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) {
  .saf-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .saf-dists, .saf-stats-grid { grid-template-columns: minmax(0, 1fr); }
  .saf-panel-head { flex-wrap: wrap; }
}
</style>
