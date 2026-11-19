<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { computed, h, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, Download, Edit, Select, Close } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { ownerRoleOf, responsibleRoleOf } from '../../../data/visitManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { useVisitRecordNavigation } from '../../../composables/useVisitRecordNavigation.js'
import UnplannedVisitPage from '../dialogs/UnplannedVisitPage.vue'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { uniqueSubjectsForProject } from '../../../utils/sampleScope.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { matchingVisitWindowRules, visitBatchLabel } from '../../../utils/visitBatchPreview.js'

const {
  projectVisits, currentVersion, currentProject, workspaceProjectNo, validScope, windowRules,
  complete, completeBatch, rescheduleBatch, addUnplanned, exportCsv,
  alertType, statusType, daysText
} = useVisitManagement()
const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()
const allowed = computed(() => validScope.value && keepItem(role.value, 'visit', { key: 'schedule' }, visitMenuRoles))
const canEditSchedule = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('visit.schedule.edit'))
const { subjects } = useSubjectManagement()
const subjectOptions = computed(() => uniqueSubjectsForProject(subjects.value, workspaceProjectNo.value))

/** 由其他视图跳转过来时预置的筛选条件（如从日历点「在访视计划中筛选」） */
const props = defineProps({
  initialKeyword: { type: String, default: '' }
})

const keyword = ref(props.initialKeyword)
watch(() => props.initialKeyword, v => { if (v) keyword.value = v })

const alertFilter = ref('')
const groupFilter = ref('')
const ownerFilter = ref('')          // 执行人
const responsibleFilter = ref('')    // 责任人
const statusFilter = ref('')

const groups = computed(() => [...new Set(projectVisits.value.map(v => v.visitGroup).filter(Boolean))])
const owners = computed(() => [...new Set(projectVisits.value.map(v => v.owner).filter(Boolean))])
const responsibles = computed(() => [...new Set(projectVisits.value.map(v => v.responsible).filter(Boolean))])
const statuses = ['待访视', '待完成', '进行中', '已完成', '未完成']

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return projectVisits.value.filter(v => {
    if (key && ![v.screenNo, v.subjectName, v.visitName, v.owner].some(x => String(x || '').toLowerCase().includes(key))) return false
    if (alertFilter.value && v.windowStatus !== alertFilter.value) return false
    if (groupFilter.value && v.visitGroup !== groupFilter.value) return false
    if (responsibleFilter.value && v.responsible !== responsibleFilter.value) return false
    if (ownerFilter.value && v.owner !== ownerFilter.value) return false
    if (statusFilter.value && v.status !== statusFilter.value) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, String(route.params.projectId || ''), 'visit', 'schedule']), { keyword, alertFilter, groupFilter, ownerFilter, responsibleFilter, statusFilter, currentPage, pageSize }, total)
if (props.initialKeyword) keyword.value = props.initialKeyword

/** 时间窗只显示 MM-DD，省下列宽（年份见「计划日期」列，完整值在 tooltip 里） */
function shortDate(v) {
  return String(v || '').slice(5) || '—'
}

function resetFilters() {
  keyword.value = ''
  alertFilter.value = ''
  groupFilter.value = ''
  ownerFilter.value = ''
  responsibleFilter.value = ''
  statusFilter.value = ''
}

/* ---------------- 行选择 ---------------- */
const tableRef = ref(null)
const selected = ref([])
const selectionRole = ref('')
const selectionProject = ref('')
const batchVisible = ref(false)
/** 已完成的行不可再操作 */
const selectable = row => row.status !== '已完成'
const selectedCurrent = computed(() => selected.value.map(row => {
  const matches = projectVisits.value.filter(current => String(current.id) === String(row.id) && current.projectNo === row.projectNo)
  return matches.length === 1 ? matches[0] : null
}).filter(Boolean))
const selectedActionable = computed(() => selectedCurrent.value.filter(selectable))
const conflictingBatchRules = computed(() => selectedActionable.value.filter(row => matchingVisitWindowRules(row, windowRules.value).length > 1))

function onSelectionChange(rowsSel) {
  selected.value = rowsSel
  selectionRole.value = rowsSel.length ? (selectionRole.value || role.value) : ''
  selectionProject.value = rowsSel.length ? (selectionProject.value || workspaceProjectNo.value) : ''
}
function isSelected(row) { return selected.value.some(item => String(item.id) === String(row.id) && item.projectNo === row.projectNo) }
function toggleSelection(row, value) { tableRef.value?.toggleRowSelection(row, !!value) }
function clearSelection() {
  tableRef.value?.clearSelection()
  selected.value = []
  selectionRole.value = ''
  selectionProject.value = ''
}
watch(workspaceProjectNo, () => { if (!batchVisible.value) clearSelection() }, { flush: 'sync' })

/* ---------------- 单行操作 ---------------- */
const unplannedVisible = computed(() => route.query.detail === 'visit-unplanned')
const unplannedContext = ref(null)
const unplannedEditor = ref(null)
watch([unplannedVisible, () => route.params.projectId, canEditSchedule], ([open, id, access]) => {
  if (!open || (unplannedContext.value && unplannedContext.value.projectId !== String(id))) unplannedContext.value = null
  if (open && access && !unplannedContext.value) unplannedContext.value = { projectId: String(id), projectNo: workspaceProjectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const unplannedAllowed = computed(() => !!unplannedContext.value && canEditSchedule.value && unplannedContext.value.projectNo === workspaceProjectNo.value && unplannedContext.value.role === role.value)
function openUnplanned() {
  if (!canEditSchedule.value) return
  router.push({ query: { ...route.query, detail: 'visit-unplanned' } })
}
function closeUnplanned() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
const openRecord = useVisitRecordNavigation()
function doComplete(row) {
  if (!canEditSchedule.value || !complete(row)) return ElMessage.warning('访视不存在、已完成或不属于当前项目')
  ElMessage.success(`${row.screenNo} / ${row.visitName} 已登记完成`)
}
function handleUnplanned(payload) {
  if (!unplannedAllowed.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  if (!addUnplanned(payload)) return ElMessage.warning('项目无效或试验参与者不属于当前项目')
  unplannedEditor.value?.markSaved()
  closeUnplanned()
  ElMessage.success('计划外访视及访视任务已创建')
}

/* ---------------- 批量操作（本页重点） ---------------- */
watch(role, () => { if (!batchVisible.value) clearSelection() }, { flush: 'sync' })
watch(batchVisible, visible => { if (!visible && ((selectionRole.value && selectionRole.value !== role.value) || (selectionProject.value && selectionProject.value !== workspaceProjectNo.value))) clearSelection() }, { flush: 'sync' })
const batchDate = ref('')
const batchReason = ref('')
let batchContext = null
function captureBatch(list) { return { projectNo: workspaceProjectNo.value, role: role.value, version: currentVersion.value, rows: JSON.stringify(list), rules: JSON.stringify(windowRules.value) } }
function batchUnchanged(context, list) {
  return !!context && canEditSchedule.value && context.projectNo === workspaceProjectNo.value && context.role === role.value && context.version === currentVersion.value && context.rows === JSON.stringify(list) && context.rules === JSON.stringify(windowRules.value)
}
const batchDirty = computed(() => batchVisible.value && (!!batchDate.value || !!batchReason.value.trim()))
async function confirmBatchDiscard() {
  if (!batchDirty.value) return true
  try { await ElMessageBox.confirm('批量改期尚未保存，离开后内容将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续填写', type: 'warning' }); return true } catch { return false }
}
async function closeBatch(done) {
  if (!await confirmBatchDiscard()) return
  if (typeof done === 'function') done()
  else batchVisible.value = false
}
const removeBatchGuard = router.beforeEach((to, from) => to.fullPath === from.fullPath ? true : confirmBatchDiscard())
function warnBatchUnload(event) { if (batchDirty.value) { event.preventDefault(); event.returnValue = '' } }
watch(() => route.fullPath, () => { batchVisible.value = false })
onMounted(() => window.addEventListener('beforeunload', warnBatchUnload))
onBeforeUnmount(() => { removeBatchGuard(); window.removeEventListener('beforeunload', warnBatchUnload) })

async function batchComplete() {
  if (!canEditSchedule.value) return ElMessage.warning('当前项目或权限不可用')
  const list = selectedActionable.value
  if (!list.length) return ElMessage.warning('请先勾选需要登记完成的访视（已完成的不可再选）')
  const context = captureBatch(list)
  try {
    await ElMessageBox.confirm(
      h('div', [h('p', `将把以下 ${list.length} 条访视登记为已完成：`), h('ul', { style: 'max-height: 220px; overflow: auto; padding-left: 22px;', tabindex: 0, 'aria-label': '待登记完成的访视' }, list.map(row => h('li', { style: 'margin: 4px 0; overflow-wrap: anywhere;' }, visitBatchLabel(row))))]),
      '批量登记完成', { type: 'warning', confirmButtonText: '确认登记', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!batchUnchanged(context, selectedActionable.value)) return ElMessage.warning('项目、权限或访视已变化，请重新选择')
  const { done, skipped } = completeBatch(list)
  clearSelection()
  if (!done) return ElMessage.warning('没有可登记的当前项目访视，记录可能已变化')
  ElMessage.success(`已登记完成 ${done} 条${skipped ? `，跳过 ${skipped} 条` : ''}`)
}

function openBatchReschedule() {
  if (!canEditSchedule.value) return ElMessage.warning('当前项目或权限不可用')
  if (!selectedActionable.value.length) return ElMessage.warning('请先勾选需要改期的访视（已完成的不可再选）')
  batchDate.value = ''
  batchReason.value = ''
  batchContext = captureBatch(selectedActionable.value)
  batchVisible.value = true
}

function submitBatchReschedule() {
  if (!batchDate.value) return ElMessage.warning('请选择新的计划日期')
  if (!batchUnchanged(batchContext, selectedActionable.value)) return ElMessage.warning('项目、权限、访视或时间窗规则已变化，请重新选择')
  const n = rescheduleBatch(selectedActionable.value, batchDate.value, batchReason.value)
  if (!n) return ElMessage.warning(conflictingBatchRules.value.length ? '存在时间窗规则不唯一的访视，请核对规则和选择后重试' : '没有可改期的当前项目访视，或日期无效')
  batchVisible.value = false
  clearSelection()
  const skipped = batchContext ? JSON.parse(batchContext.rows).length - n : 0
  const message = `已为 ${n} 条访视改期至 ${batchDate.value}，时间窗已按当前版本规则重算${skipped ? `；${skipped} 条未改期，请核对时间窗规则` : ''}`
  if (skipped) ElMessage.warning(message)
  else ElMessage.success(message)
}

/** 筛选结果与勾选记录分别导出，均排除已完成访视。 */
function exportPending(scope) {
  const base = scope === 'selected' ? selectedCurrent.value : rows.value
  const list = base.filter(r => r.status !== '已完成')
  if (!list.length) return ElMessage.warning('没有可导出的待访视记录')
  exportCsv(
    `访视待办清单_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['筛选号', '试验参与者', '访视组', '访视名称', '计划日期', '允许时间窗', '责任人', '执行人', '状态', '时间窗', '剩余'],
    list.map(r => [r.screenNo, r.subjectName, r.visitGroup, r.visitName, r.plannedDate,
      `${r.windowStart} ~ ${r.windowEnd}`, `${r.responsible || '—'}（${responsibleRoleOf(r.responsible)}）`, `${r.owner}（${ownerRoleOf(r.owner)}）`, r.status, r.windowStatus, daysText(r)])
  )
  ElMessage.success(`已导出 ${list.length} 条待访视记录（CSV）`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters, sync: syncTableFilters } = useFilterDraft({ keyword, alertFilter, groupFilter, responsibleFilter, ownerFilter, statusFilter })
</script>

<template>
  <div class="visit-schedule-root">
  <PageFrame v-show="!unplannedVisible" class="management-table-wrap">
    <PageHeader title="访视计划" />
    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <span>共 {{ rows.length }} 条 · 版本 {{ currentVersion || '—' }}</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="筛选号 / 试验参与者 / 访视 / CRC" class="management-search" :prefix-icon="Search" />
        <el-select v-model="tableFilterDraft.alertFilter" clearable placeholder="时间窗" class="management-select">
          <el-option v-for="i in ['正常', '即将超窗', '已超窗']" :key="i" :label="i" :value="i" />
        </el-select>
        <el-select v-model="tableFilterDraft.groupFilter" clearable placeholder="访视组" class="management-select">
          <el-option v-for="g in groups" :key="g" :label="g" :value="g" />
        </el-select>
        <el-select v-model="tableFilterDraft.responsibleFilter" clearable placeholder="责任人" class="management-select">
          <el-option v-for="o in responsibles" :key="o" :label="`${o}（${responsibleRoleOf(o)}）`" :value="o" />
        </el-select>
        <el-select v-model="tableFilterDraft.ownerFilter" clearable placeholder="执行人" class="management-select">
          <el-option v-for="o in owners" :key="o" :label="`${o}（${ownerRoleOf(o)}）`" :value="o" />
        </el-select>
        <el-select v-model="tableFilterDraft.statusFilter" clearable placeholder="状态" class="management-select">
          <el-option v-for="s in statuses" :key="s" :label="s" :value="s" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button @click="resetFilters(); syncTableFilters()">重置</el-button>
        <el-button :icon="Download" @click="exportPending('filtered')">导出筛选待访</el-button>
        <el-button v-if="canEditSchedule" type="primary" :icon="Plus" @click="openUnplanned">计划外访视</el-button>
      </div>
    </div>

    <!-- 批量操作栏：勾选后出现 -->
    <div v-if="selected.length" class="visit-batch-bar">
      <span class="visit-batch-info">
        已选 <b>{{ selected.length }}</b> 条
        <em>（跨页及筛选保留，请在操作前核对清单）</em>
        <em v-if="selectedActionable.length !== selected.length">（其中 {{ selected.length - selectedActionable.length }} 条不可操作，将跳过）</em>
      </span>
      <div class="visit-batch-actions">
        <el-button v-if="canEditSchedule" type="primary" size="small" :icon="Select" @click="batchComplete">批量登记完成</el-button>
        <el-button v-if="canEditSchedule" size="small" :icon="Edit" @click="openBatchReschedule">批量改期</el-button>
        <el-button size="small" :icon="Download" @click="exportPending('selected')">导出已选待访</el-button>
        <el-button size="small" :icon="Close" @click="clearSelection">取消选择</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="访视计划">
      <el-table data-ctms-table-id="f659bcef-1"
        ref="tableRef"
        :data="pagedRows"
        border stripe height="100%" size="small"
        class="project-display-table"
        row-key="id"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="46" fixed="left" :selectable="selectable" reserve-selection>
          <template #default="scope">
            <el-checkbox class="visit-selection" :model-value="isSelected(scope.row)" :disabled="!selectable(scope.row)" @change="value => toggleSelection(scope.row, value)" @click.stop>选择访视 {{ scope.row.screenNo }} {{ scope.row.visitGroup }} {{ scope.row.visitName }} {{ scope.row.plannedDate }}</el-checkbox>
          </template>
        </el-table-column>
        <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
        <el-table-column prop="plannedDate" label="计划日期" width="108" fixed="left" />
        <el-table-column prop="screenNo" label="筛选号" width="110" fixed="left" />
        <el-table-column prop="subjectName" label="试验参与者" width="74" />
        <el-table-column prop="visitGroup" label="访视组" width="92" />
        <el-table-column prop="visitName" label="访视名称" min-width="118" show-overflow-tooltip />
        <el-table-column label="允许时间窗" width="132">
          <!-- 只显示 MM-DD：年份在「计划日期」列已有，完整日期悬停可见 -->
          <template #default="scope">
            <el-tooltip :content="`${scope.row.windowStart} ~ ${scope.row.windowEnd}`" placement="top">
              <span class="visit-window">{{ shortDate(scope.row.windowStart) }} ~ {{ shortDate(scope.row.windowEnd) }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="责任人" width="112">
          <template #default="scope">
            <span class="visit-owner">{{ scope.row.responsible || '—' }}<em>（{{ responsibleRoleOf(scope.row.responsible) }}）</em></span>
          </template>
        </el-table-column>
        <el-table-column label="执行人" width="112">
          <template #default="scope">
            <span class="visit-owner">{{ scope.row.owner }}<em>（{{ ownerRoleOf(scope.row.owner) }}）</em></span>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="60" align="center" />
        <el-table-column label="时间窗" width="96" fixed="right">
          <template #default="scope">
            <el-tag :type="alertType(scope.row.windowStatus)" effect="plain" size="small">{{ scope.row.windowStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="剩余" width="78" fixed="right">
          <template #default="scope">
            <span :class="['visit-days', { danger: scope.row.windowStatus === '已超窗', warn: scope.row.windowStatus === '即将超窗' }]">
              {{ daysText(scope.row) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="80" fixed="right">
          <template #default="scope">
            <el-tag :type="statusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   @click="openRecord(scope.row, 'view')">查看</el-button>
            <el-button type="primary" text v-if="canEditSchedule && scope.row.status !== '已完成'"   @click="doComplete(scope.row)">登记</el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="访视计划">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="rows.length"
        layout="total, sizes, prev, pager, next, jumper"
        small
        background
      />
    </PaginationScrollRegion>

  </PageFrame>
    <UnplannedVisitPage v-if="unplannedVisible && unplannedContext" ref="unplannedEditor" :available="unplannedAllowed" :project="currentProject" :subjects="subjectOptions" @close="closeUnplanned" @save="handleUnplanned" />
    <el-empty v-else-if="unplannedVisible" description="当前项目不存在或无权新建计划外访视" />

    <el-dialog v-model="batchVisible" title="批量改期" width="480px" :before-close="closeBatch">
      <el-alert v-if="!batchUnchanged(batchContext, selectedActionable)" title="项目、角色、访视或时间窗规则已变化；草稿已保留，恢复原上下文后可继续。" type="warning" :closable="false" show-icon />
      <div v-show="batchUnchanged(batchContext, selectedActionable)">
      <div class="visit-dlg-note">
        将为勾选的 <b>{{ selectedActionable.length }}</b> 条访视设置新的计划日期，
        并按<b>当前版本（{{ currentVersion || '—' }}）</b>的时间窗规则自动重算允许时间窗。
      </div>
      <ul class="visit-batch-preview" tabindex="0" aria-label="待改期访视清单">
        <li v-for="row in selectedActionable" :key="row.id">
          <span>{{ visitBatchLabel(row) }}</span>
          <b v-if="matchingVisitWindowRules(row, windowRules).length > 1">时间窗规则不唯一，将跳过</b>
        </li>
      </ul>
      <el-alert v-if="conflictingBatchRules.length" :title="`${conflictingBatchRules.length} 条访视的时间窗规则不唯一，将不会改期；请核对规则。`" type="warning" :closable="false" show-icon />
      <el-form label-width="92px">
        <el-form-item label="新计划日期" required>
          <el-date-picker v-model="batchDate" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" style="width: 100%" />
        </el-form-item>
        <el-form-item label="改期原因">
          <el-input v-model="batchReason" type="textarea" :rows="2" placeholder="如：试验参与者临时出差，整体顺延 3 天" />
        </el-form-item>
      </el-form>
      </div>
      <template #footer>
        <el-button @click="closeBatch()">取消</el-button>
        <el-button type="primary" :disabled="!batchUnchanged(batchContext, selectedActionable)" @click="submitBatchReschedule">确认改期</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.visit-schedule-root { height: 100%; min-height: 0; }
.visit-batch-bar {
  display: flex; align-items: center; gap: 12px;
  padding: 8px 13px; margin-bottom: 8px;
  background: #e2edfe; border: 1px solid #b3d8ff; border-radius: 4px;
}
.visit-toolbar { height: auto; flex: 0 0 auto; }
.visit-batch-info { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #3a6fa8; }
.visit-batch-info b { font-size: 14px; color: #1d64b8; }
.visit-batch-info em { font-style: normal; color: var(--ctms-text-2); }
.visit-selection :deep(.el-checkbox__label) { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.visit-batch-preview { max-height: 180px; overflow: auto; margin: 10px 0; padding: 0; list-style: none; border: 1px solid var(--ctms-border, #e6edf5); border-radius: 6px; }
.visit-batch-preview li { padding: 8px 10px; line-height: 1.5; overflow-wrap: anywhere; }
.visit-batch-preview li + li { border-top: 1px solid var(--ctms-border, #e6edf5); }
.visit-batch-preview b { display: block; color: var(--ctms-warning, #b45309); font-size: 12px; }
.visit-batch-actions { margin-left: auto; display: flex; gap: 8px; }
.visit-window { font-size: 12px; color: #50505b; white-space: nowrap; }
.visit-owner { font-size: 12px; color: #3c4450; white-space: nowrap; }
.visit-owner em { font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.visit-days { font-size: 12px; color: #50505b; }
.visit-days.warn { color: #d69e00; font-weight: 600; }
.visit-days.danger { color: #a01838; font-weight: 600; }
.visit-dlg-note {
  padding: 10px 12px; margin-bottom: 14px; border-radius: 4px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
@media (max-width: 767px) {
  .visit-toolbar { align-items: stretch; flex-direction: column; gap: 8px; }
  .visit-toolbar .project-table-toolbar-left { width: 100%; }
  .visit-toolbar .project-table-toolbar-right { width: 100%; flex: 0 0 auto; justify-content: flex-start; }
  .visit-toolbar :deep(.management-search) { width: 100%; }
  .visit-toolbar :deep(.management-select) { width: calc(50% - 4px); }
  .visit-batch-bar, .visit-batch-actions { flex-wrap: wrap; }
  .visit-batch-actions { margin-left: 0; }
}
</style>
