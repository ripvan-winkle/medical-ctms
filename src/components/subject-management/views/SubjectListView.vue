<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import PageHeader from '../../../components/common/PageHeader.vue'
import PageFrame from '../../../components/common/PageFrame.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { subjectMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { subjectForEdit, subjectDraftError } from '../../../utils/subjectEditScope.js'
import { ElMessage } from 'element-plus'
import { Plus, Search, UploadFilled, Download } from '@element-plus/icons-vue'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { subjectStatusOptions } from '../../../data/subjectManagement.js'
import { centerRows } from '../../../data/centerManagement.js'
import SubjectFormDialog from '../dialogs/SubjectFormDialog.vue'
import SubjectStatusDialog from '../dialogs/SubjectStatusDialog.vue'
import SubjectImportDialog from '../dialogs/SubjectImportDialog.vue'
import ConsentVersionDemo from './ConsentVersionDemo.vue'
import ParticipantEvidenceDemo from './ParticipantEvidenceDemo.vue'

const {
  subjects, projectSubjects, blinded, blindType, statusType, workspaceProjectNo, currentProject,
  statusVisible, importVisible, editing, selected,
  saveSubject, saveStatus, importSubjects
} = useSubjectManagement()

const emit = defineEmits(['view-detail'])
const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const ownerProjectId = projectId.value
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'subject', { key: 'subjects' }, subjectMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('subject.subjects.edit'))
const evidenceVisible = computed(() => route.query.evidence === 'overview' && route.query.view === 'subjects')
function openEvidence() { if (allowed.value) router.push({ query: { ...route.query, evidence: 'overview' } }) }
const consentVisible = computed(() => route.query.consent === 'review' && route.query.view === 'subjects')
function openConsent() { if (allowed.value) router.push({ query: { ...route.query, consent: 'review' } }) }
const formVisible = computed(() => projectId.value === ownerProjectId && route.query.view === 'subjects' && route.query.detail === 'subject-edit')
const recordKey = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const source = computed(() => recordKey.value === 'new' ? null : subjectForEdit(subjects.value, workspaceProjectNo.value, recordKey.value))
const baseAvailable = computed(() => canEdit.value && (recordKey.value === 'new' || !!source.value))
const openedProject = ref(''), openedRole = ref(''), sourceSnapshot = ref(''), formRef = ref(null)
const editorMounted = ref(false)
let editorKey = ''
watch([formVisible, recordKey, baseAvailable], ([open, record, permitted]) => {
  if (!open) { editorMounted.value = false; editorKey = ''; return }
  const key = JSON.stringify([ownerProjectId, record])
  if (editorKey !== key) { editorKey = key; editorMounted.value = false }
  if (permitted) editorMounted.value = true
}, { immediate: true, flush: 'sync' })
const available = computed(() => baseAvailable.value && openedProject.value === workspaceProjectNo.value && openedRole.value === role.value && (recordKey.value === 'new' || JSON.stringify(source.value) === sourceSnapshot.value))
let initializedKey = ''
watch([formVisible, recordKey, baseAvailable], ([open]) => {
  if (!open) { initializedKey = ''; return }
  if (!baseAvailable.value) return
  const key = JSON.stringify([ownerProjectId, recordKey.value])
  if (initializedKey === key) return
  initializedKey = key; openedProject.value = workspaceProjectNo.value
  openedRole.value = role.value
  sourceSnapshot.value = source.value ? JSON.stringify(source.value) : ''
}, { immediate: true })
function openAdd() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'subject-edit', record: 'new' } }) }
function openEdit(row) { if (canEdit.value && subjectForEdit(subjects.value, workspaceProjectNo.value, row.screenNo) === row) router.push({ query: { ...route.query, detail: 'subject-edit', record: row.screenNo } }) }
function closeForm() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function preflight(draft) { return subjectDraftError({ allowed: canEdit.value && role.value === openedRole.value, projectNo: workspaceProjectNo.value, openedProject: openedProject.value, source: source.value, snapshot: sourceSnapshot.value, creating: recordKey.value === 'new', draft, rows: subjects.value }) }
function handleSave(payload) {
  const error = preflight(payload)
  if (error) return ElMessage.warning(error)
  editing.value = recordKey.value === 'new' ? null : source.value
  saveSubject(payload)
  formRef.value?.markBaseline(); closeForm()
}


const statusRef = ref(null), importRef = ref(null)
let statusProject = '', statusRole = '', statusSnapshot = '', importProject = '', importRole = ''
const statusAllowed = computed(() => statusVisible.value && canEdit.value && workspaceProjectNo.value === statusProject && role.value === statusRole && !!selected.value && subjectForEdit(subjects.value, statusProject, selected.value.screenNo) === selected.value && JSON.stringify(selected.value) === statusSnapshot)
const importAllowed = computed(() => importVisible.value && canEdit.value && workspaceProjectNo.value === importProject && role.value === importRole)
function openStatus(row) {
  if (!canEdit.value || subjectForEdit(subjects.value, workspaceProjectNo.value, row.screenNo) !== row) return
  selected.value = row; statusProject = workspaceProjectNo.value; statusRole = role.value; statusSnapshot = JSON.stringify(row); statusVisible.value = true
}
function handleStatus(payload) {
  if (!statusAllowed.value) return ElMessage.warning('项目、角色或参与者状态已变化，请重新打开')
  if (!subjectStatusOptions.includes(payload.status) || payload.status === selected.value.status || !String(payload.reason || '').trim()) return ElMessage.warning('请选择新状态并填写变更原因')
  statusRef.value?.markBaseline(); saveStatus(payload)
}
function openImport() { if (!canEdit.value) return; importProject = workspaceProjectNo.value; importRole = role.value; importVisible.value = true }
function handleImport() {
  if (!importAllowed.value) return ElMessage.warning('项目或角色已变化，请重新打开')
  if (importSubjects(importProject)) importRef.value?.markBaseline()
}

const keyword = ref('')
const statusFilter = ref('')

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return projectSubjects.value.filter(item => {
    const matchKey = !key || [item.screenNo, item.name, item.hospitalNo].some(v => String(v || '').toLowerCase().includes(key))
    return matchKey
      && (!statusFilter.value || item.status === statusFilter.value)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, ownerProjectId, 'subject', 'subjects']), { keyword, statusFilter, currentPage, pageSize }, total)

function reset() { keyword.value = ''; statusFilter.value = '' }

/** 打开详情时记一次隐私访问留痕 */
function viewDetail(row) { emit('view-detail', row) }
const centerNameOf = row => centerRows.find(center => center.id === row.centerId)?.centerName || '—'

/** 外部目标尚未配置，保留入口并说明当前状态。 */
function jumpTo() { ElMessage.info('该跳转目标尚未配置') }

function exportList() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的试验参与者')
  const header = ['筛选号', '姓名', '住院号', '研究中心', '分组', '知情同意日期', '随机号', '当前访视', '入组日期', '状态', '最近更新']
  const data = rows.value.map(s => [
    s.screenNo, s.name, s.hospitalNo, centerNameOf(s),
    blinded.value ? '已盲态保护' : (s.group || '—'),
    s.icfDate || '—', s.randomNo || '—', s.currentVisit || '—', s.enrolledAt || '—', s.status, s.updatedAt || '—'
  ])
  downloadCsv(`试验参与者档案_${workspaceProjectNo.value || '项目'}.csv`, header, data)
  ElMessage.success(`已导出 ${rows.value.length} 条试验参与者记录（CSV）`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters, sync: syncTableFilters } = useFilterDraft({ keyword, statusFilter })
</script>

<template>
  <div class="subject-list-root">
  <PageFrame v-show="!formVisible && !consentVisible && !evidenceVisible" class="management-table-wrap">
    <PageHeader title="试验参与者档案">
      <template #description>
        <span>共 {{ rows.length }} 例</span>
        <el-tag v-if="blinded" type="warning" effect="plain" size="small">{{ blindType || '盲法' }}·分组已保护</el-tag>
      </template>
    </PageHeader>
    <div class="ctms-surface ctms-managed-list">
    <div class="project-table-toolbar">
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="筛选号 / 姓名 / 住院号" class="management-search" :prefix-icon="Search" />
        <el-select v-model="tableFilterDraft.statusFilter" clearable placeholder="状态" class="management-select">
          <el-option v-for="i in subjectStatusOptions" :key="i" :label="i" :value="i" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button @click="reset(); syncTableFilters()">重置</el-button>
        <el-button @click="openConsent">知情同意版本查验</el-button>
        <el-button @click="openEvidence">关联证据概览</el-button>
        <el-button :icon="Download" @click="exportList">导出</el-button>
        <el-button v-if="canEdit" :icon="UploadFilled" @click="openImport">数据导入</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openAdd">新增试验参与者</el-button>
        <span data-ctms-tools-slot></span>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="试验参与者档案">
      <el-table data-ctms-table-id="subject-list"  :data="pagedRows" height="100%" size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="52" align="center" />
        <el-table-column prop="screenNo" label="筛选号" width="106" fixed="left" />
        <el-table-column prop="name" label="姓名" width="76" />
        <el-table-column prop="hospitalNo" label="住院号" min-width="120" show-overflow-tooltip />
        <el-table-column label="研究中心" min-width="130" show-overflow-tooltip>
          <template #default="s">{{ centerNameOf(s.row) }}</template>
        </el-table-column>
        <el-table-column label="分组" min-width="92">
          <template #default="s">
            <span v-if="blinded" class="subj-blind-mask">已保护</span>
            <span v-else>{{ s.row.group || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="随机号" width="104">
          <template #default="s">{{ s.row.randomNo || '—' }}</template>
        </el-table-column>
        <el-table-column prop="enrolledAt" label="入组日期" width="100">
          <template #default="s">{{ s.row.enrolledAt || '—' }}</template>
        </el-table-column>
        <el-table-column prop="currentVisit" label="当前访视" width="120" fixed="right" show-overflow-tooltip />
        <el-table-column label="知情同意" width="104" fixed="right">
          <template #default="s">{{ s.row.icfDate || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="s">
            <div class="subject-action-identity">{{ s.row.screenNo }}</div>
            <TableRowActions><el-button type="primary" text   :aria-label="`查看试验参与者 ${s.row.screenNo}`" @click="viewDetail(s.row)">查看</el-button>
            <el-button type="primary" text v-if="canEdit"   :aria-label="`修改试验参与者 ${s.row.screenNo}`" @click="openEdit(s.row)">修改</el-button>
            <el-button type="primary" text v-if="canEdit"   :aria-label="`状态变更 ${s.row.screenNo}`" @click="openStatus(s.row)">状态变更</el-button>
            <el-button type="primary" text   :aria-label="`跳转试验参与者 ${s.row.screenNo}`" @click="jumpTo(s.row)">跳转</el-button></TableRowActions>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="试验参与者档案">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>


    <SubjectStatusDialog ref="statusRef" v-model="statusVisible" :available="statusAllowed" :subject="selected" @save="handleStatus" />
    <SubjectImportDialog ref="importRef" v-model="importVisible" :available="importAllowed" :project-no="workspaceProjectNo" @import="handleImport" />
    </div>
  </PageFrame>
  <ConsentVersionDemo v-if="consentVisible && allowed" />
  <ParticipantEvidenceDemo v-if="evidenceVisible && allowed" />
  <SubjectFormDialog v-if="formVisible && editorMounted" :key="JSON.stringify([ownerProjectId, recordKey])" ref="formRef" :model-value="true" :available="available" :subject="source" :project="currentProject" :preflight="preflight" @update:model-value="closeForm" @save="handleSave" />
  <section v-else-if="formVisible" class="subject-edit-unavailable"><el-button link type="primary" @click="closeForm">← 返回试验参与者档案</el-button><el-empty description="试验参与者不存在、项目无法确认或无权访问" /></section>
  </div>

</template>

<style scoped>
.subject-list-root { height: 100%; min-height: 0; }
.subject-list-root .project-table-toolbar { flex: 0 0 auto; height: auto; }
.subject-edit-unavailable { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.subj-blind-mask { color: #b9a06a; font-size: 12px; }
.subject-action-identity { display: none; }
@media (max-width: 767px) {
  .subject-list-root .project-table-toolbar-left,
  .subject-list-root .project-table-toolbar-right { flex: 0 0 100%; }
  .subject-list-root .project-table-toolbar-right { justify-content: flex-start; }
  .subject-action-identity { display: block; color: var(--ctms-text-2); font-size: 12px; }
}
</style>
