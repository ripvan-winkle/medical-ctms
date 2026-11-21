<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Search, Plus, Warning, Lock, Document, CircleCheck } from '@element-plus/icons-vue'
import { accessLogs as initialAccessLogs, remoteVisits as initialRemoteVisits, riskSignals, DEMO_TODAY, DEMO_NOW } from '../../data/remoteMonitoring.js'
import NewRemoteVisitDialog from './dialogs/NewRemoteVisitDialog.vue'
import RemoteVisitDetailDrawer from './dialogs/RemoteVisitDetailDrawer.vue'

import { useListPagination } from '../../composables/useListPagination.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'

/**
 * 当前模拟登录角色 —— 由上层平台透传。
 *
 * ⚠️ 此前这块完全没有角色维度（整个组件 0 处 `activeRole`），
 *    导致远程访视成为模块里唯一绕过脱敏 / 权限模型的部分。
 *    角色决定安全复核里文件的脱敏级别与水印。
 */
const props = defineProps({
  activeRole: { type: String, default: 'CRA' },
  applications: { type: Array, default: () => [] }
})

const { currentProject, projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
const { role } = useRoleManagement()
const canEdit = computed(() => validScope.value && (defaultRolePermissionKeys[role.value] || []).includes('remote.visits.edit'))
const route = useRoute()
const router = useRouter()
const clone = value => JSON.parse(JSON.stringify(value))
const visits = ref(clone(initialRemoteVisits))
const logs = ref(clone(initialAccessLogs))
const keyword = ref('')
const status = ref('')
const risk = ref('')
const createVisible = computed(() => route.query.detail === 'remote-visit-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, canEdit], ([open, editable]) => {
  if (!open) createContext.value = null
  else if (editable && !createContext.value) createContext.value = { projectNo: workspaceProjectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => canEdit.value && !!createContext.value && createContext.value.projectNo === workspaceProjectNo.value && createContext.value.role === role.value)
function openCreate() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'remote-visit-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const detailOpen = computed(() => route.query.detail === 'remote-visit')
const selectedVisit = ref(null)
watch(() => [detailOpen.value, route.query.record, workspaceProjectNo.value, validScope.value], ([open, record, projectNo, valid]) => {
  if (!open) { selectedVisit.value = null; return }
  if (!valid) return
  if (selectedVisit.value && record === selectedVisit.value.visitNo && selectedVisit.value.projectNo !== projectNo) return
  const matches = typeof record === 'string' && record ? visits.value.filter(item => String(item.visitNo) === record) : []
  const row = matches.length === 1 && matches[0].projectNo === projectNo ? matches[0] : null
  selectedVisit.value = row ? clone(row) : null
}, { immediate: true })
const visitCurrent = computed(() => {
  const row = selectedVisit.value
  if (!validScope.value || !row || row.projectNo !== workspaceProjectNo.value || route.query.record !== row.visitNo) return false
  return visits.value.filter(item => item.visitNo === row.visitNo).length === 1
})
function closeDetail() { const { detail, record, tab, mode, scope, finding, ...query } = route.query; router.replace({ query }) }
const showRiskSignals = ref(true)
const projectRiskSignals = computed(() => validScope.value ? riskSignals.filter(item => item.projectNo === workspaceProjectNo.value) : [])

const rows = computed(() => {
  if (!validScope.value) return []
  const key = keyword.value.trim().toLowerCase()
  return visits.value.filter(item => {
    const matchKeyword = !key || [item.visitNo, item.siteName, item.cra].some(value => String(value || '').toLowerCase().includes(key))
    return item.projectNo === workspaceProjectNo.value && matchKeyword && (!status.value || item.status === status.value) && (!risk.value || item.riskLevel === risk.value)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'remote', 'workbench', props.activeRole])), { keyword, status, risk, showRiskSignals, currentPage, pageSize }, total)

const stats = computed(() => {
  const projectVisits = validScope.value ? visits.value.filter(item => item.projectNo === workspaceProjectNo.value) : []
  const active = projectVisits.filter(item => ['待执行','执行中','待跟进','报告审核'].includes(item.status)).length
  const running = projectVisits.filter(item => item.status === '执行中').length
  const open = projectVisits.reduce((sum, item) => sum + (item.findings || []).filter(finding => finding.status !== '已关闭').length, 0)
  const due = projectVisits.reduce((sum, item) => sum + (item.findings || []).filter(finding => finding.status !== '已关闭' && finding.due < DEMO_TODAY).length, 0)
  return [
    { label: '活跃 RMV', value: active, note: '待执行 / 执行 / 跟进' },
    { label: '正在远程监查', value: running, note: '当前授权窗口有效' },
    { label: '开放 Finding', value: open, note: '需中心回复或 CRA 核实' },
    { label: '逾期 Finding', value: due, note: due ? '需要优先跟进' : '暂无逾期' }
  ]
})

function statusType(value) {
  if (value === '已完成') return 'success'
  if (value === '执行中') return 'primary'
  if (value === '待跟进' || value === '报告审核') return 'warning'
  return 'info'
}
function riskType(value) { return value === '高' ? 'danger' : value === '中' ? 'warning' : 'success' }
function openVisit(row) {
  if (!validScope.value || row.projectNo !== workspaceProjectNo.value) return
  router.push({ query: { ...route.query, detail: 'remote-visit', record: row.visitNo } })
}
async function createVisit(payload) {
  if (!createCurrent.value || payload.projectNo !== workspaceProjectNo.value) return ElMessage.warning('项目或角色已变化，请恢复原上下文')
  const dateCompact = payload.plannedDate.replaceAll('-', '')
  const baseNo = `RMV-${payload.siteNo}-${dateCompact}`
  let visitNo = baseNo, suffix = 2
  while (visits.value.some(item => item.visitNo === visitNo)) visitNo = `${baseNo}-${suffix++}`
  let id = Date.now()
  while (visits.value.some(item => item.id === id)) id++
  const next = {
    id, visitNo,
    requestNo: payload.requestNo || '',
    projectNo: payload.projectNo, projectName: payload.projectName,
    siteNo: payload.siteNo, siteName: payload.siteName, cra: payload.cra,
    plannedDate: payload.plannedDate, actualDate: '', mode: payload.mode,
    trigger: payload.trigger, riskLevel: payload.riskLevel,
    accessStart: payload.accessStart, accessEnd: payload.accessEnd,
    status: '待执行', reportStatus: '未生成', lastUpdated: DEMO_NOW,
    scopes: payload.scopes, findings: []
  }
  visits.value.unshift(next)
  createForm.value?.markBaseline()
  await nextTick()
  openVisit(next)
  ElMessage.success(`${next.visitNo} 已创建（仅当前演示会话）`)
}
function updateVisit(updated, done) {
  const matches = visits.value.filter(item => item.id === updated.id && item.visitNo === updated.visitNo && item.projectNo === workspaceProjectNo.value)
  if (!canEdit.value || !visitCurrent.value || matches.length !== 1 || updated.projectNo !== workspaceProjectNo.value || route.query.record !== String(updated.visitNo)) {
    ElMessage.warning('访视或项目已变化，未保存更新')
    done?.(false)
    return
  }
  visits.value[visits.value.indexOf(matches[0])] = clone(updated)
  done?.(true)
}
function addAccessLog(item) { if (visitCurrent.value) logs.value.unshift(item) }
function exportVisits() {
  const data = rows.value
  if (!data.length) return ElMessage.warning('当前筛选范围没有可导出的远程访视')
  const header = ['访视编号', '项目编号', '中心', 'CRA', '计划日期', '状态', '报告状态']
  downloadCsv(`远程访视_${workspaceProjectNo.value}.csv`, header, data.map(row => [row.visitNo, row.projectNo, row.siteName, row.cra, row.plannedDate, row.status, row.reportStatus]))
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, status, risk })
</script>

<template>
  <div class="remote-monitoring-page">
    <div v-show="!detailOpen && !createVisible" class="ctms-view-content remote-visit-list">
    <el-alert v-if="!validScope" title="当前项目不存在或编号不唯一，远程访视已暂停。" type="warning" :closable="false" show-icon />
    <PageHeader title="远程监查工作台">
      <template #description>基于风险发起 RMV，统一管理远程访问授权、Monitoring Scope、Finding、Follow-up、MVR 与操作留痕。</template>
      <template #actions><el-button :icon="Document" @click="exportVisits">导出监查台账</el-button><el-button v-if="canEdit" type="primary" :icon="Plus" @click="openCreate">新建 RMV</el-button></template>
    </PageHeader>

    <div class="remote-stats-row">
      <div v-for="item in stats" :key="item.label" class="remote-stat-card">
        <div><span>{{ item.label }}</span><b>{{ item.value }}</b><small>{{ item.note }}</small></div>
        <el-icon><CircleCheck v-if="item.label === '活跃 RMV'" /><Lock v-else-if="item.label === '正在远程监查'" /><Warning v-else-if="item.label === '逾期 Finding'" /><Document v-else /></el-icon>
      </div>
    </div>

    <div v-if="showRiskSignals" class="remote-risk-panel">
      <div class="remote-risk-title"><el-icon><Warning /></el-icon><div><b>风险信号已联动监查计划</b><span>{{ projectRiskSignals.length }} 个 KRI/文件风险信号，其中 {{ projectRiskSignals.filter(item => item.level === '高').length }} 个高风险；可作为 RMV 触发依据。</span></div></div>
      <div class="remote-risk-items"><div v-for="item in projectRiskSignals" :key="item.id"><el-tag :type="riskType(item.level)" effect="plain" size="small">{{ item.level }}</el-tag><b>{{ item.siteNo }} {{ item.siteName }}</b><span>{{ item.metric }}：{{ item.value }}（阈值 {{ item.threshold }}）</span><small>{{ item.status }}</small></div></div>
      <el-button link type="primary" @click="showRiskSignals = false">收起</el-button>
    </div>

    <div class="management-table-wrap remote-table-wrap">
      <div class="project-table-toolbar remote-toolbar">
        <div class="project-table-toolbar-left"><strong>Remote Monitoring Visit</strong><span>共 {{ rows.length }} 条</span></div>
        <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
          <el-input v-model="tableFilterDraft.keyword" clearable placeholder="RMV编号 / 中心 / CRA" class="management-search remote-search" :prefix-icon="Search" />
          <el-select v-model="tableFilterDraft.status" clearable placeholder="RMV状态" class="management-select"><el-option v-for="item in ['待执行','执行中','待跟进','报告审核','已完成']" :key="item" :label="item" :value="item" /></el-select>
          <el-select v-model="tableFilterDraft.risk" clearable placeholder="风险等级" class="management-select"><el-option v-for="item in ['高','中','低']" :key="item" :label="`${item}风险`" :value="item" /></el-select>
          <el-button type="primary" @click="confirmTableFilters">确定</el-button>
          <el-button v-if="!showRiskSignals" :icon="Warning" @click="showRiskSignals = true">风险信号</el-button>
          <el-button type="primary" :icon="Plus" @click="openCreate">新建 RMV</el-button>
        </div>
      </div>

      <TableScrollRegion class="list-table-scroll" label="远程访视列表">
        <el-table data-ctms-table-id="77bdc932-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table remote-main-table" @row-dblclick="openVisit">
          <el-table-column type="index" label="#" width="48" align="center" fixed="left" />
          <el-table-column prop="visitNo" label="RMV 编号" width="136" fixed="left" />
          <el-table-column label="监查申请" width="150" show-overflow-tooltip>
            <template #default="scope">
              <span v-if="scope.row.requestNo">{{ scope.row.requestNo }}</span>
              <el-tag v-else type="danger" effect="plain" size="small">未关联</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="研究中心" min-width="160" show-overflow-tooltip><template #default="scope">{{ scope.row.siteNo }} / {{ scope.row.siteName }}</template></el-table-column>
          <el-table-column prop="cra" label="CRA" width="80" />
          <el-table-column prop="plannedDate" label="计划日期" width="96" />
          <el-table-column prop="mode" label="方式" width="80" />
          <el-table-column prop="trigger" label="触发原因" width="104" />
          <el-table-column prop="reportStatus" label="报告" width="82" />
          <el-table-column prop="riskLevel" label="风险" width="68" fixed="right"><template #default="scope"><el-tag :type="riskType(scope.row.riskLevel)" effect="plain" size="small">{{ scope.row.riskLevel }}</el-tag></template></el-table-column>
          <el-table-column label="Scope" width="82" align="center" fixed="right"><template #default="scope">{{ scope.row.scopes.filter(item => item.status === '已完成').length }}/{{ scope.row.scopes.length }}</template></el-table-column>
          <el-table-column label="Open Finding" width="92" align="center" fixed="right"><template #default="scope"><span :class="{ 'text-danger': scope.row.findings.some(item => item.status !== '已关闭') }">{{ scope.row.findings.filter(item => item.status !== '已关闭').length }}</span></template></el-table-column>
          <el-table-column prop="status" label="状态" width="86" fixed="right"><template #default="scope"><el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="140" fixed="right"><template #default="scope"><el-button type="primary" text   @click="openVisit(scope.row)">{{ canEdit && scope.row.status === '待执行' ? '开始监查' : '进入工作台' }}</el-button><el-button type="primary" text   @click="openVisit(scope.row)">详情</el-button></template></el-table-column>
        </el-table>
      </TableScrollRegion>

      <PaginationScrollRegion label="远程监查工作台">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
    </div>

    </div>
    <PageFrame v-if="detailOpen" kind="workspace" class="remote-visit-detail">
      <PageHeader title="远程访视详情">
        <template #back><PageBackButton @click="closeDetail">返回远程访视列表</PageBackButton></template>
      </PageHeader>
      <RemoteVisitDetailDrawer v-if="selectedVisit" v-show="visitCurrent" :inert="!visitCurrent || undefined" :visit="selectedVisit" :access-logs="logs" :active-role="activeRole" :global-role="role" :editable="canEdit && visitCurrent" :applications="applications" @close="closeDetail" @update-visit="updateVisit" @add-access-log="addAccessLog" />
      <el-empty v-if="!visitCurrent" description="远程访视不存在、项目不唯一或不属于当前项目；已有草稿会保留" />
    </PageFrame>
    <NewRemoteVisitDialog v-if="createVisible && createContext" v-show="createCurrent" :inert="!createCurrent || undefined" ref="createForm" :model-value="true" :project="currentProject" @update:model-value="closeCreate" @save="createVisit" />
    <PageFrame v-if="createVisible && !createCurrent" kind="workspace" class="remote-visit-detail">
      <PageHeader title="远程访视不可用">
        <template #back><PageBackButton @click="closeCreate">返回远程访视列表</PageBackButton></template>
      </PageHeader>
      <el-empty :description="createContext ? '项目或角色已变化，草稿会保留；恢复原上下文后可继续' : '当前项目或角色无权新建远程访视'" />
    </PageFrame>
  </div>
</template>
