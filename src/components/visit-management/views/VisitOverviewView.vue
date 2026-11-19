<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed } from 'vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { ElMessage } from 'element-plus'
import { Warning, Download } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useVisitRecordNavigation } from '../../../composables/useVisitRecordNavigation.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const {
  projectVisits, kpis, riskVisits, groupStats, currentVersion, currentProject, workspaceProjectNo,
  complete, exportCsv, alertType, statusType, daysText, rateColor, validScope
} = useVisitManagement()
const { role } = useRoleManagement()
const canEditVisit = computed(() => validScope.value && keepItem(role.value, 'visit', { key: 'overview' }, visitMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('visit.schedule.edit'))

/** 超窗 / 临期分开呈现，便于按处理方式区分 */
const overdueList = computed(() => riskVisits.value.filter(v => v.windowStatus === '已超窗' || v.status === '未完成'))
const soonList = computed(() => riskVisits.value.filter(v => v.windowStatus === '即将超窗' && v.status !== '未完成'))

const openRecord = useVisitRecordNavigation()
function doComplete(row) {
  if (!canEditVisit.value || !complete(row)) return ElMessage.warning('项目、权限或访视状态不可用')
  ElMessage.success(`${row.screenNo} / ${row.visitName} 已登记完成`)
}
/** 导出风险清单，便于 CRC 线下跟进 */
function exportRisk() {
  if (!riskVisits.value.length) return ElMessage.warning('当前没有风险访视')
  exportCsv(
    `访视风险清单_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['筛选号', '试验参与者', '访视组', '访视名称', '计划日期', '允许时间窗', '责任CRC', '状态', '时间窗', '剩余'],
    riskVisits.value.map(r => [r.screenNo, r.subjectName, r.visitGroup, r.visitName, r.plannedDate,
      `${r.windowStart} ~ ${r.windowEnd}`, r.owner, r.status, r.windowStatus, daysText(r)])
  )
  ElMessage.success(`已导出 ${riskVisits.value.length} 条风险访视（CSV）`)
}
</script>

<template>
  <PageFrame kind="overview" class="management-table-wrap visit-overview">
    <PageHeader title="访视总览" />
    <div class="visit-kpis">
      <div class="visit-kpi"><span>计划访视</span><b>{{ kpis.total }}<em>次</em></b></div>
      <div class="visit-kpi ok"><span>已完成</span><b>{{ kpis.done }}<em>次</em></b></div>
      <div class="visit-kpi"><span>进行中</span><b>{{ kpis.doing }}<em>次</em></b></div>
      <div class="visit-kpi"><span>待访视</span><b>{{ kpis.pending }}<em>次</em></b></div>
      <div class="visit-kpi danger"><span>已超窗</span><b>{{ kpis.overdue }}<em>次</em></b></div>
      <div class="visit-kpi warn"><span>即将超窗</span><b>{{ kpis.soon }}<em>次</em></b></div>
      <div class="visit-kpi danger"><span>未完成</span><b>{{ kpis.missed }}<em>次</em></b></div>
      <div class="visit-kpi"><span>访视完成率</span><b>{{ kpis.rate }}<em>%</em></b></div>
    </div>

    <div v-if="riskVisits.length" class="prominent-warning-panel visit-warning-panel">
      <div class="prominent-warning-title">
        <span class="prominent-warning-icon">!</span>
        <div>
          <strong>访视超窗预警</strong>
          <span>共 {{ riskVisits.length }} 条访视需处理，请责任 CRC 及时确认并完成</span>
        </div>
      </div>
      <div class="prominent-warning-metrics">
        <div class="prominent-warning-metric danger"><span>已超窗 / 未完成</span><b>{{ overdueList.length }}</b><em>条</em></div>
        <div class="prominent-warning-metric warning"><span>即将超窗</span><b>{{ soonList.length }}</b><em>条</em></div>
      </div>
    </div>

    <div class="visit-overview-grid">
      <!-- 待处理访视：可直接操作 -->
      <div class="panel visit-panel">
        <div class="visit-panel-head">
          <strong>待处理访视</strong>
          <span>按紧迫度排序 · 共 {{ riskVisits.length }} 条</span>
          <el-button size="small" :icon="Download" @click="exportRisk" style="margin-left:auto">导出</el-button>
        </div>
        <TableScrollRegion label="待处理访视">
        <el-table data-ctms-table-id="d1881b8d-1" :data="riskVisits" border stripe size="small" class="project-display-table" max-height="420" empty-text="当前没有需要处理的访视">
          <el-table-column prop="screenNo" label="筛选号" width="106" />
          <el-table-column prop="visitName" label="访视名称" min-width="120" show-overflow-tooltip />
          <el-table-column prop="plannedDate" label="计划日期" width="104" />
          <el-table-column label="时间窗" width="100">
            <template #default="scope">
              <el-tag :type="alertType(scope.row.windowStatus)" effect="plain" size="small">{{ scope.row.windowStatus }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="剩余" width="92">
            <template #default="scope">
              <span :class="['visit-days', { danger: scope.row.windowStatus === '已超窗', warn: scope.row.windowStatus === '即将超窗' }]">
                {{ daysText(scope.row) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="owner" label="责任CRC" width="86" />
          <el-table-column label="操作" width="118" fixed="right">
            <template #default="scope">
              <el-button type="primary" text   @click="openRecord(scope.row, 'view')">查看</el-button>
              <el-button type="primary" text v-if="canEditVisit && scope.row.status !== '已完成'"   @click="doComplete(scope.row)">登记</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <!-- 访视组完成情况 -->
      <div class="panel visit-panel">
        <div class="visit-panel-head">
          <strong>各访视组完成情况</strong>
          <span>版本 {{ currentVersion || '—' }}</span>
        </div>
        <TableScrollRegion label="各访视组完成情况">
        <el-table data-ctms-table-id="d1881b8d-2" :data="groupStats" border stripe size="small" class="project-display-table" max-height="420" empty-text="暂无访视组数据">
          <el-table-column prop="group" label="访视组" min-width="110" />
          <el-table-column prop="total" label="计划" width="66" align="center" />
          <el-table-column prop="done" label="已完成" width="76" align="center" />
          <el-table-column prop="overdue" label="超窗" width="66" align="center" />
          <el-table-column prop="unplanned" label="计划外" width="76" align="center" />
          <el-table-column label="完成率" width="150">
            <template #default="scope">
              <div class="visit-rate">
                <el-progress :percentage="scope.row.rate" :stroke-width="6" :show-text="false" :color="rateColor(scope.row.rate)" />
                <span>{{ scope.row.rate }}%</span>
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
.visit-overview { overflow: auto; }
.visit-overview-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 12px; flex: 0 0 auto; }
.visit-panel { min-width: 0; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.visit-panel-head {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 13px; border-bottom: 1px solid #e6e6e7;
}
.visit-panel-head strong { font-size: 13px; }
.visit-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.visit-days { font-size: 12px; color: #50505b; }
.visit-days.warn { color: #d69e00; font-weight: 600; }
.visit-days.danger { color: #a01838; font-weight: 600; }
@media (max-width: 1600px) { .visit-overview-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) {
  .visit-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .visit-warning-panel { flex-wrap: wrap; }
  .visit-warning-panel .prominent-warning-title { min-width: 0; }
  .visit-warning-panel .prominent-warning-metrics { flex-wrap: wrap; }
  .visit-panel-head { flex-wrap: wrap; }
}
</style>
