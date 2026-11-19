<script setup>
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useSubjectManagement } from '../../composables/useSubjectManagement.js'
import { uniqueSubjectsForProject } from '../../utils/sampleScope.js'
import { Search, Plus } from '@element-plus/icons-vue'
import { useFollowUpManagement } from '../../composables/useFollowUpManagement.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { ROLE_LIST } from '../../data/roleMenuMatrix.js'
import { followupMenuRoles } from '../../data/sidebarMenus.js'
import { followupTaskContextValid, followupCompletionContextValid } from '../../utils/followupTaskContext.js'
import {
  FOLLOW_UP_STATUS, FOLLOW_UP_OWNERS,
  isFollowUpOverdue, followUpStatusType, followUpWindowText
} from '../../data/followUpManagement.js'
import FollowUpTaskPage from './dialogs/FollowUpTaskPage.vue'

const props = defineProps({ type: { type: String, default: '计划内' }, allowed: { type: Boolean, default: true } })

const { plannedTasks, unplannedTasks, kpis, complete, addUnplanned, addPlanned, projectNo, validScope } = useFollowUpManagement()
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const ownerPath = route.path
const { projectId } = useWorkspaceProject()

const source = computed(() => props.allowed && validScope.value ? (props.type === '计划外' ? unplannedTasks.value : plannedTasks.value) : [])
const visibleKpis = computed(() => props.allowed && validScope.value ? kpis.value : { total: 0, pending: 0, overdue: 0, done: 0 })
const isUnplanned = computed(() => props.type === '计划外')
const canEdit = computed(() => {
  const key = isUnplanned.value ? 'unplanned' : 'planned'
  const permitted = ROLE_LIST.includes(role.value)
    ? (defaultRolePermissionKeys[role.value] || []).includes(`followup.${key}.edit`)
    : (followupMenuRoles[key] || []).includes(role.value)
  return props.allowed && validScope.value && permitted
})

const keyword = ref('')
const statusFilter = ref('')
useRoleListState(role, JSON.stringify([currentAccount, String(projectId.value || ''), 'followup', props.type]), { keyword, statusFilter })

const rows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return source.value.filter(t => {
    if (statusFilter.value && t.status !== statusFilter.value) return false
    if (k && ![t.taskNo, t.screenNo, t.subjectName, t.category, t.source, t.owner]
      .some(x => String(x || '').toLowerCase().includes(k))) return false
    return true
  })
})

const { subjects } = useSubjectManagement()
const subjectOptions = computed(() => validScope.value && props.allowed ? uniqueSubjectsForProject(subjects.value, projectNo.value) : [])

const addVisible = computed(() => route.path === ownerPath && route.query.detail === 'followup-task-create' && (route.query.view === (isUnplanned.value ? 'unplanned' : 'planned') || (!route.query.view && !isUnplanned.value)))
const addForm = ref(null)
const addContext = ref(null)
watch([addVisible, projectId, canEdit], ([open, id, editable]) => {
  if (!open || (addContext.value && addContext.value.projectId !== id)) addContext.value = null
  if (open && editable && !addContext.value) addContext.value = { projectId: id, projectNo: projectNo.value, role: role.value, type: props.type }
}, { immediate: true, flush: 'sync' })
const addAllowed = computed(() => followupTaskContextValid(addContext.value, { allowed: canEdit.value, validScope: validScope.value, projectNo: projectNo.value, role: role.value, type: props.type }))
function openAdd() {
  if (!canEdit.value) return
  router.push({ query: { ...route.query, detail: 'followup-task-create' } })
}
function closeAdd() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
function handleAdd(payload) {
  if (!addAllowed.value) return ElMessage.warning('项目、角色或随访类型已变化，请重新打开')
  const result = isUnplanned.value ? addUnplanned(payload) : addPlanned(payload)
  if (!result) return ElMessage.warning('项目、参与者或随访信息已变化，请重新填写')
  addForm.value?.markBaseline()
  closeAdd()
  ElMessage.success(`已模拟新增${props.type}随访任务`)
}
async function completeTask(row) {
  const context = { row, snapshot: JSON.stringify(row), projectNo: projectNo.value, role: role.value, type: props.type, path: route.fullPath }
  const valid = () => followupCompletionContextValid(context, { allowed: canEdit.value, validScope: validScope.value, projectNo: projectNo.value, role: role.value, type: props.type, path: route.fullPath, rows: source.value })
  if (!valid()) return ElMessage.warning('任务不存在、状态已变化或无权访问')
  try {
    await ElMessageBox.confirm(`确认将任务 ${row.taskNo}（${row.screenNo}）标记为已完成？完成日期使用当天日期，仅在当前会话中模拟保存。`, '确认完成随访', { confirmButtonText: '确认完成', cancelButtonText: '取消', type: 'warning' })
  } catch { return }
  if (!valid() || !complete(row)) return ElMessage.warning('项目、角色或任务已变化，请重新确认')
  ElMessage.success('已模拟完成随访任务')
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, statusFilter })
</script>

<template>
  <div class="followup-task-root">
  <PageFrame v-show="!addVisible" class="management-table-wrap followup-view">
    <PageHeader title="随访任务" />
    <el-alert v-if="!validScope || !allowed" title="当前项目无法唯一确认或无权访问随访任务。" type="warning" :closable="false" show-icon />
    <template v-else>
    <div class="fu-kpis">
      <div class="fu-kpi"><span>全部任务</span><b>{{ visibleKpis.total }}<em>条</em></b></div>
      <div class="fu-kpi"><span>待随访</span><b>{{ visibleKpis.pending }}<em>条</em></b></div>
      <div class="fu-kpi" :class="{ warn: visibleKpis.overdue > 0 }"><span>已超窗</span><b>{{ visibleKpis.overdue }}<em>条</em></b></div>
      <div class="fu-kpi"><span>已完成</span><b>{{ visibleKpis.done }}<em>条</em></b></div>
    </div>

    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <strong>{{ type }}随访</strong>
        <span>共 {{ source.length }} 条 · 参考日 2026-09-03</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input
          v-model="tableFilterDraft.keyword"
          clearable
          placeholder="任务编号 / 筛选号 / 姓名 / 类别 / 执行人"
          class="management-search"
          :prefix-icon="Search"
        />
        <el-select v-model="tableFilterDraft.statusFilter" clearable placeholder="状态" class="management-select">
          <el-option v-for="s in FOLLOW_UP_STATUS" :key="s" :label="s" :value="s" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openAdd">{{ isUnplanned ? '新增计划外随访' : '新增计划内随访' }}</el-button>
        <!-- 列配置按钮由全局 TableColumnConfigurator 注入，避免在工具条下多出一行 -->
        <span data-ctms-tools-slot></span>
      </div>
    </div>

    <TableScrollRegion label="随访任务列表">
    <el-table data-ctms-table-id="1e6448be-1" :data-ctms-table-variant="type" :data="rows" border stripe size="small" class="project-display-table followup-table" empty-text="暂无随访任务">
      <el-table-column prop="taskNo" label="任务编号" width="130" fixed="left" />
      <el-table-column prop="screenNo" label="筛选号" width="110" fixed="left" />
      <el-table-column prop="subjectName" label="试验参与者" width="90" />
      <el-table-column prop="category" label="随访类别" min-width="160" show-overflow-tooltip />
      <el-table-column v-if="isUnplanned" prop="source" label="来源" min-width="160" show-overflow-tooltip />
      <el-table-column label="执行人 / 责任人" min-width="160">
        <template #default="scope">
          <span class="fu-owner">{{ scope.row.owner }}<em>（{{ scope.row.ownerRole }}）</em></span>
        </template>
      </el-table-column>
      <el-table-column prop="plannedDate" label="计划日期" width="108" fixed="right" class-name="followup-date-col" label-class-name="followup-date-col" />
      <el-table-column label="允许时间窗" width="200" fixed="right">
        <template #default="scope">
          <span class="fu-window">{{ followUpWindowText(scope.row) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110" fixed="right">
        <template #default="scope">
          <el-tag :type="followUpStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          <el-tag v-if="isFollowUpOverdue(scope.row)" type="danger" effect="plain" size="small" class="fu-overdue">超窗</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right" align="center">
        <template #default="scope">
          <span class="fu-action-context">{{ scope.row.taskNo }} · {{ scope.row.screenNo }}</span>
          <el-button type="primary" text
            v-if="canEdit && scope.row.status !== '已完成' && scope.row.status !== '已失访' && scope.row.status !== '已取消'"

            :aria-label="`完成随访 ${scope.row.taskNo} ${scope.row.screenNo}`"
            @click="completeTask(scope.row)"
          >完成</el-button>
          <span v-else class="fu-done">—</span>
        </template>
      </el-table-column>
    </el-table>
    </TableScrollRegion>
    </template>

  </PageFrame>
    <FollowUpTaskPage
      v-if="addVisible && addContext"
      ref="addForm"
      :available="addAllowed"
      :subjects="subjectOptions"
      :type="type"
      :project-no="projectNo"
      :owners="FOLLOW_UP_OWNERS"
      @close="closeAdd"
      @save="handleAdd"
    />
    <el-empty v-else-if="addVisible" description="当前项目不存在或无权新建随访任务" />
  </div>
</template>

<style scoped>
.followup-task-root { height: 100%; min-height: 0; }
.followup-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.fu-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.fu-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 14px; }
.fu-kpi.warn b { color: var(--ctms-warning); }
.fu-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.fu-kpi b { display: block; margin-top: 4px; font-size: 20px; color: #1f2d3d; }
.fu-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.fu-window { font-size: 12px; color: #50505b; white-space: nowrap; }
.fu-owner { font-size: 12px; color: #3c4450; white-space: nowrap; }
.fu-owner em { font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.fu-overdue { margin-left: 4px; }
.fu-done { color: #b4b7be; }
.fu-action-context { display: none; }
@media (min-width: 768px) and (max-width: 1199px) {
  .followup-view :deep(.followup-date-col.el-table-fixed-column--right) { position: static !important; }
}
@media (max-width: 767px) {
  .fu-action-context { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); white-space: normal; overflow-wrap: anywhere; }
  .followup-view :deep(.el-table__cell.el-table-fixed-column--left),
  .followup-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
  .fu-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .visit-toolbar { align-items: stretch; flex-direction: column; gap: 8px; }
  .visit-toolbar .project-table-toolbar-left { width: 100%; flex-wrap: wrap; }
  .visit-toolbar .project-table-toolbar-right { width: 100%; flex: 0 0 auto; justify-content: flex-start; }
  .visit-toolbar :deep(.management-search) { width: 100%; }
  .visit-toolbar :deep(.management-select) { width: calc(50% - 4px); }
}
</style>
