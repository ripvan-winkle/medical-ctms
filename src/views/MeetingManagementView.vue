<script setup>
import { meetingMenuItems as menuItems } from '../data/sidebarMenus.js'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus, Download, Search, Calendar, Stamp, VideoCamera, Check } from '@element-plus/icons-vue'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import CreateRecordPage from '../components/common/CreateRecordPage.vue'
import MeetingDetailDrawer from '../components/meeting-management/MeetingDetailDrawer.vue'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccessFlat } from '../composables/useMenuAccess.js'
import { useInitialView } from '../composables/useInitialView.js'
import {
  MEETING_TYPES, MEETING_MODES, MEETING_STATUS, MEETING_STATUS_TAG,
  meetingsOfProject, createMeeting, attendeeCount
} from '../data/meetingManagement.js'
import { dayText } from '../utils/datetime.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject, meetingForScope } from '../utils/meetingScope.js'
import { downloadCsv } from '../utils/csvExport.js'
import { defaultRolePermissionKeys } from '../data/platformManagement.js'

/**
 * 会议管理（主菜单）
 *
 * 原先「启动会」只是「启动管理 · 启动准备与启动会」里的一个门槛项，
 * 其他会议（伦理会、方案讨论会、数据审核会…）无处登记。
 * 这里把它独立成**所有会议的统一台账**：
 *   · 会议类型区分启动会 / 伦理会 / …
 *   · 每个会议走 `CTMS_MeetingApproval` 审批流
 *   · 会议记录（纪要、签到表等）支持批量上传
 *   · 启动准备页的「启动会」改为读取本台账（会议管理是启动会的唯一来源）
 */

const { projectId, projectNo, currentProject } = useWorkspaceProject()
const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()

const activeMenu = useInitialView('list', ['list'])

const visibleMenus = useMenuAccessFlat(role, 'meeting', menuItems, {}, activeMenu)
const menuGroups = computed(() => [{ label: '会议管理', items: visibleMenus.value }])

const keyword = ref('')
const typeFilter = ref('')
const statusFilter = ref('')
const createVisible = computed(() => route.query.detail === 'meeting-create')
const createForm = ref(null)
const createContext = shallowRef(null)
const detailVisible = computed(() => route.query.detail === 'meeting')
const projectScopeValid = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const canUseMeetings = computed(() => projectScopeValid.value && visibleMenus.value.some(item => item.key === 'list'))
const canEditMeetings = computed(() => canUseMeetings.value && (defaultRolePermissionKeys[role.value] || []).includes('meeting.list.edit'))
/** 当前项目的会议（缺少唯一项目编号时不回退到全院）。 */
const projectMeetings = computed(() => canUseMeetings.value ? meetingsOfProject(projectNo.value) : [])
const active = computed(() => detailVisible.value ? meetingForScope(projectMeetings.value, route.query.record, canUseMeetings.value) : null)
watch([createVisible, projectId], ([open]) => {
  createContext.value = open && canEditMeetings.value ? { projectId: projectId.value, projectNo: projectNo.value, role: role.value } : null
}, { immediate: true, flush: 'sync' })
const createAllowed = computed(() => !!createContext.value && canEditMeetings.value && createContext.value.projectId === projectId.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value)
function openCreate() { if (canEditMeetings.value) router.push({ query: { ...route.query, detail: 'meeting-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return projectMeetings.value.filter(m => {
    if (typeFilter.value && m.type !== typeFilter.value) return false
    if (statusFilter.value && m.status !== statusFilter.value) return false
    if (!k) return true
    return [m.meetingNo, m.title, m.type, m.host, m.location, m.status]
      .some(v => String(v || '').toLowerCase().includes(k))
  })
})

const kpis = computed(() => {
  const list = projectMeetings.value
  return [
    { key: 'total', label: '会议总数', value: list.length, note: '含全部会议类型', icon: Calendar, color: 'blue' },
    { key: 'pending', label: '待审批', value: list.filter(m => m.status === '待审批').length, note: '等待流程审批', icon: Stamp, color: 'amber' },
    { key: 'approved', label: '待召开', value: list.filter(m => m.status === '已批准').length, note: '审批通过待召开', icon: VideoCamera, color: 'blue' },
    { key: 'held', label: '已召开 / 归档', value: list.filter(m => m.status === '已召开' || m.status === '已归档').length, note: '已留痕', icon: Check, color: 'green' }
  ]
})

/** 新建会议表单 */
const createDefaults = computed(() => ({ plannedDate: dayText(), mode: '现场', organizer: '机构办' }))
const createFields = [
  { key: 'title', label: '会议名称', type: 'text', required: true, span: 24, placeholder: '如：CT-101 项目启动会（SIV）' },
  { key: 'type', label: '会议类型', type: 'select', required: true, options: MEETING_TYPES },
  { key: 'mode', label: '会议形式', type: 'select', required: true, options: MEETING_MODES },
  { key: 'plannedDate', label: '计划日期', type: 'date', required: true },
  { key: 'plannedTime', label: '计划时间', type: 'text', placeholder: '如 09:00-11:30' },
  { key: 'location', label: '会议地点', type: 'text', placeholder: '如 肿瘤科会议室 / 腾讯会议' },
  { key: 'host', label: '主持人', type: 'text', required: true },
  { key: 'organizer', label: '组织者', type: 'text' },
  { key: 'attendees', label: '参会人员', type: 'textarea', span: 24, placeholder: '用顿号或逗号分隔，如：钱某、孙老师、李某' },
  { key: 'agenda', label: '会议议题', type: 'textarea', span: 24, placeholder: '简要列出本次会议议题' },
  { key: 'files', label: '会前材料', type: 'files', span: 24, tip: '可选：会议通知 / 会前材料，支持一次选多份' }
]

function saveMeeting(payload) {
  if (!createAllowed.value) { ElMessage.warning('项目或角色已变化，不能创建会议'); return }
  if (!String(payload.title || '').trim() || !MEETING_TYPES.includes(payload.type) || !MEETING_MODES.includes(payload.mode) || !payload.plannedDate || !String(payload.host || '').trim()) return ElMessage.warning('请填写完整的会议信息')
  const row = createMeeting(payload, {
    projectNo: projectNo.value,
    projectName: currentProject.value?.shortName || currentProject.value?.name || ''
  })
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`会议已创建（${row.meetingNo}），状态为「草稿」；可在详情中发起审批`)
}

function changeMenu(key) {
  activeMenu.value = key
}

function openDetail(row) {
  if (!canUseMeetings.value || row?.id == null || meetingForScope(projectMeetings.value, row.id, true) !== row) return
  router.push({ query: { ...route.query, detail: 'meeting', record: String(row.id) } })
}
function closeDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}

function statusType(s) {
  return MEETING_STATUS_TAG[s] || 'info'
}

function resetFilters() {
  keyword.value = ''
  typeFilter.value = ''
  statusFilter.value = ''
}

/** 导出当前筛选结果为 CSV */
function exportCsvFile() {
  if (!filtered.value.length) return ElMessage.warning('没有可导出的会议记录')
  const header = ['会议编号', '会议名称', '会议类型', '会议形式', '计划日期', '计划时间', '会议地点', '主持人', '组织者', '参会人数', '状态', '会议记录数']
  const rows = filtered.value.map(m => [
    m.meetingNo, m.title, m.type, m.mode, m.plannedDate, m.plannedTime,
    m.location, m.host, m.organizer, attendeeCount(m), m.status, (m.records || []).length
  ])
  downloadCsv(`会议台账_${projectNo.value || '项目'}_${dayText()}.csv`, header, rows)
  ElMessage.success(`已导出 ${filtered.value.length} 条会议记录（CSV）`)
}
</script>

<template>
  <div class="project-management-page">
    <div class="platform-settings-shell project-management-shell">
      <ModuleSecondaryMenu
        title="会议管理"
        :groups="menuGroups"
        :active-key="activeMenu"
        menu-class="meeting-secondary-menu"
        @change="changeMenu"
      />
      <div class="project-secondary-content">
        <div v-show="!detailVisible && !createVisible" class="meeting-page">
          <!-- 页头 -->
          <div class="page-header">
            <div class="header-left">
              <div class="breadcrumb">
                <span>项目中心</span>
                <span class="sep">/</span>
                <span>{{ currentProject?.shortName || currentProject?.projectName || '项目' }}</span>
                <span class="sep">/</span>
                <span class="current">会议管理</span>
              </div>
              <h2 class="page-title">会议管理</h2>
              <p class="page-subtitle">所有会议的统一台账：会议类型、审批流、会议记录与纪要（启动会已迁移至此）</p>
            </div>
            <div class="header-actions">
              <el-button @click="exportCsvFile"><el-icon><Download /></el-icon>导出</el-button>
              <el-button v-if="canEditMeetings" type="primary" @click="openCreate"><el-icon><Plus /></el-icon>新建会议</el-button>
            </div>
          </div>

          <el-alert v-if="!projectScopeValid" title="当前项目不存在或项目编号尚未唯一确定，无法查看或创建会议。" type="warning" :closable="false" show-icon />
          <!-- KPI -->
          <div class="stats-grid">
            <div v-for="k in kpis" :key="k.key" class="stat-card">
              <div class="stat-icon" :class="k.color">
                <el-icon><component :is="k.icon" /></el-icon>
              </div>
              <div class="stat-body">
                <div class="stat-label">{{ k.label }}</div>
                <div class="stat-value">{{ k.value }}</div>
                <div class="stat-note">{{ k.note }}</div>
              </div>
            </div>
          </div>

          <!-- 台账 -->
          <div class="table-section">
            <div class="section-header">
              <span class="section-title">会议台账</span>
              <div class="filter-bar">
                <el-input v-model="keyword" clearable placeholder="搜索会议名称 / 编号" :prefix-icon="Search" style="width:200px" />
                <el-select v-model="typeFilter" clearable placeholder="会议类型" style="width:130px">
                  <el-option v-for="t in MEETING_TYPES" :key="t" :label="t" :value="t" />
                </el-select>
                <el-select v-model="statusFilter" clearable placeholder="状态" style="width:120px">
                  <el-option v-for="s in MEETING_STATUS" :key="s" :label="s" :value="s" />
                </el-select>
                <el-button @click="resetFilters">重置</el-button>
              </div>
            </div>

            <TableScrollRegion label="会议台账">
            <el-table data-ctms-table-id="9c3dd611-1" :data="filtered" border stripe size="small" class="project-display-table">
              <el-table-column prop="meetingNo" label="会议编号" width="120" fixed="left" />
              <el-table-column prop="title" label="会议名称" min-width="220" show-overflow-tooltip />
              <el-table-column label="会议类型" width="110">
                <template #default="{ row }">
                  <el-tag size="small" effect="plain">{{ row.type }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="mode" label="形式" width="80" />
              <el-table-column prop="host" label="主持人" width="100" />
              <el-table-column label="参会（估）" width="100">
                <template #default="{ row }">{{ attendeeCount(row) || '—' }}</template>
              </el-table-column>
              <el-table-column label="计划时间" width="150" fixed="right">
                <template #default="{ row }">
                  {{ row.plannedDate || '—' }}<span v-if="row.plannedTime"> · {{ row.plannedTime }}</span>
                </template>
              </el-table-column>
              <el-table-column label="会议记录" width="90" fixed="right">
                <template #default="{ row }">
                  <span :class="{ 'rec-none': !(row.records || []).length }">{{ (row.records || []).length }} 份</span>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="96" fixed="right">
                <template #default="{ row }">
                  <el-tag size="small" :type="statusType(row.status)">{{ row.status }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="110" fixed="right">
                <template #default="{ row }">
                  <el-button type="primary" text   :aria-label="`详情与审批 ${row.meetingNo}`" @click="openDetail(row)">详情 / 审批</el-button>
                </template>
              </el-table-column>
            </el-table>
            </TableScrollRegion>
            <div v-if="!filtered.length" class="empty-tip">当前项目暂无符合条件的会议</div>
          </div>

          <div class="meeting-note">
            启动会已从「启动管理 · 启动准备与启动会」迁移至本模块统一管理；
            启动准备页的「启动会」门槛会读取本台账的会议状态。会议记录支持批量上传，审批通过后方可召开与归档。
          </div>
        </div>
        <section v-if="detailVisible" class="meeting-detail-page">
          <header><el-button link type="primary" @click="closeDetail">← 返回会议台账</el-button><h1>会议详情</h1></header>
          <MeetingDetailDrawer v-if="active" :key="active.id" :meeting="active" :available="canUseMeetings" :editable="canEditMeetings" @close="closeDetail" />
          <el-empty v-else description="会议不存在、所属项目不匹配或当前页面不可访问" />
        </section>
        <CreateRecordPage v-if="createVisible" :key="projectId" ref="createForm" :model-value="true" :available="createAllowed" title="新建会议" intro="会议创建后为「草稿」；在详情中发起审批，审批通过后可标记已召开、上传会议记录并归档。" :fields="createFields" :defaults="createDefaults" confirm-text="创建会议" @update:model-value="closeCreate" @save="saveMeeting" />
      </div>
    </div>

  </div>
</template>

<style scoped>
.meeting-detail-page { height: 100%; min-height: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.meeting-detail-page h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
@media (max-width: 767px) { .meeting-detail-page { padding: 12px; } }

.meeting-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  min-height: 100%;
}

/* 页头 */
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  background: #fff;
  border-radius: 8px;
  padding: 20px 24px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.header-left { display: flex; flex-direction: column; gap: 6px; }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0; color: var(--ctms-text-1); }
.page-subtitle { font-size: 13px; color: #898C95; margin: 0; }
.header-actions { display: flex; gap: 10px; align-items: center; }

/* KPI */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}
.stat-card {
  background: #fff;
  border-radius: 8px;
  padding: 16px 18px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.stat-icon {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 20px; flex-shrink: 0;
}
.stat-icon.blue { background: #e2edfe; color: #0066f2; }
.stat-icon.amber { background: #fbf4e2; color: #d69e00; }
.stat-icon.green { background: #e6f1e4; color: #2a8018; }
.stat-body { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.stat-label { font-size: 12px; color: #898C95; }
.stat-value { font-size: 22px; font-weight: 700; color: #24242d; }
.stat-note { font-size: 11px; color: #b4b7be; }

/* 台账 */
.table-section {
  background: #fff;
  border-radius: 8px;
  padding: 16px 20px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.section-header {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-bottom: 12px; flex-wrap: wrap;
}
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.filter-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rec-none { color: #b4b7be; }
.empty-tip { padding: 18px; text-align: center; color: #b4b7be; font-size: 12.5px; }

.meeting-note {
  padding: 10px 12px;
  border-radius: 6px;
  background: #f0f6ff;
  color: #0066f2;
  font-size: 12px;
  line-height: 1.7;
}
@media (max-width: 767px) {
  .meeting-page { min-width: 0; padding: 12px; }
  .page-header { flex-direction: column; gap: 14px; padding: 16px; }
  .header-left { min-width: 0; }
  .breadcrumb, .header-actions { flex-wrap: wrap; }
  .header-actions :deep(.el-button + .el-button) { margin-left: 0; }
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .stat-card { min-width: 0; padding: 12px; gap: 8px; }
  .stat-icon { width: 36px; height: 36px; }
  .table-section { min-width: 0; padding: 12px; }
  .filter-bar { width: 100%; }
  .filter-bar :deep(.el-input), .filter-bar :deep(.el-select) { max-width: 100%; }
}
</style>
