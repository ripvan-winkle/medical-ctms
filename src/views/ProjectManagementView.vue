<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { projectMenuItems as projectMenus } from '../data/sidebarMenus.js'
import { computed, reactive, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { nowTextSec } from '../utils/datetime.js'
import { useInitialView } from '../composables/useInitialView.js'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getProjectDocumentChecklist } from '../data/projectTypeConfig.js'
import { intentionRows, projectRows } from '../data/projectManagement.js'
import flowableApi from '../api/flowableApi.js'
import { useProjectManagement, resetApplicationForm } from '../composables/useProjectManagement.js'
import { copyApplicationForm, saveApplicationDraft, updateApplicationFromForm, findUniqueApplication, isApplicationSourceCurrent, resolveApplicationProject, uniqueSessionId } from '../utils/applicationDrafts.js'
import { canEditProjectMenu } from '../utils/returnedInstance.js'
import { approvedIntentionOptions, findApprovedIntention } from '../utils/intentionSource.js'

import ProjectSecondaryMenu from '../components/project-management/ProjectSecondaryMenu.vue'
import IntentionDisplayTable from '../components/project-management/IntentionDisplayTable.vue'
import ProjectDisplayTable from '../components/project-management/ProjectDisplayTable.vue'

import ProjectOverviewSection from '../components/project-management/sections/ProjectOverviewSection.vue'
import ApplicationSection from '../components/project-management/sections/ApplicationSection.vue'
import ApprovalSection from '../components/project-management/sections/ApprovalSection.vue'
import ReturnedSection from '../components/project-management/sections/ReturnedSection.vue'
import DocumentsSection from '../components/project-management/sections/DocumentsSection.vue'
import CertificateSection from '../components/project-management/sections/CertificateSection.vue'
import WorkflowSection from '../components/project-management/sections/WorkflowSection.vue'
import FormDesignSection from '../components/project-management/sections/FormDesignSection.vue'
import ReportSection from '../components/project-management/sections/ReportSection.vue'

import IntentionDialog from '../components/project-management/dialogs/IntentionDialog.vue'
import ApplicationDialog from '../components/project-management/dialogs/ApplicationDialog.vue'
import ApplicationDetailDrawer from '../components/project-management/dialogs/ApplicationDetailDrawer.vue'
import UploadDialog from '../components/project-management/dialogs/UploadDialog.vue'
import ChecklistTemplatePanel from '../components/project-management/views/ChecklistTemplatePanel.vue'
import ExportDialog from '../components/project-management/dialogs/ExportDialog.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible } from '../composables/useMenuAccess.js'

const router = useRouter()
const route = useRoute()

/**
 * 立项流程相关的状态与处理器统一来自 useProjectManagement
 * （材料评审与项目列表各自维护状态，历史实现，保持不变）
 */
const {
  filters,
  projectStats,
  filteredProjects,
  projectAuditRows,
  resetFilter,
  approvalDocuments,
  documents,
  documentsOf,
  persistDocumentChange,
  documentCompletion,
  editingApplicationId,
  editApplication,
  docProjectNo,
  docProjects,
  switchDocProject,
  filteredApplications,
  reportRows,
  reportFilter,
  exportDialog,
  mockUpload,
  downloadMockCertificate,
  exportReport,
  scrollToSection,
  applications,
  nextProjectNo,
  pushLog,
  applicationForm,
  orgSop
} = useProjectManagement()

/** 菜单按立项链路排列：材料评审 → 申请 → 审批 → 退回 → 项目 → 阶段 → 资料 → 批件 → 流程 → 报表 */



const activeKey = useInitialView('overview', ['overview','intention','application','approval','returned','project','documents','checklist','certificate','workflow','formDesign','report'])
/** 子菜单可见性 —— 由权限矩阵派生；原型保留角色不限制 */
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'project', projectMenus, {}, activeKey)
watch([() => route.query.detail, visibleMenus], ([detail, menus]) => {
  const isEvidence = detail === 'returned-evidence-demo' || (Array.isArray(detail) && detail.includes('returned-evidence-demo'))
  if (isEvidence && !menus.some(item => item.key === 'returned')) {
    const { detail: ignoredDetail, record, demoFrom, ...query } = route.query
    router.replace({ path: '/project', query })
  }
}, { immediate: true })
const menuAccessible = computed(() => isMenuViewAccessible(activeKey.value, projectMenus, visibleMenus))
const intentionVisible = computed(() => route.path === '/project' && route.query.detail === 'intention-create')
const intentionAllowed = computed(() => activeKey.value === 'intention' && visibleMenus.value.some(item => item.key === 'intention') && canEditProjectMenu(role.value, 'intention'))
const intentionEditor = ref(null)
const uploadVisible = computed(() => route.path === '/project' && route.query.detail === 'project-doc-upload')
const uploadProject = computed(() => {
  const matches = docProjects.value.filter(item => item.projectNo && item.projectNo === String(route.query.record || ''))
  return matches.length === 1 ? matches[0] : null
})
const uploadAccess = computed(() => activeKey.value === 'documents' && visibleMenus.value.some(item => item.key === 'documents') && canEditProjectMenu(role.value, 'documents') && !!uploadProject.value && uploadProject.value.projectNo === docProjectNo.value)
const uploadContext = ref(null)
const uploadAllowed = computed(() => uploadAccess.value && uploadContext.value?.role === role.value)
const uploadForm = computed(() => ({ project: uploadProject.value?.name || '', projectType: uploadProject.value?.type || '', projectSubType: uploadProject.value?.subType || '' }))
const uploadEditor = ref(null)
watch([() => route.query.detail, () => route.query.fileTarget, activeKey, visibleMenus], ([detail, target]) => {
  if (!['project-document-versions', 'project-document'].includes(detail) || activeKey.value !== 'documents' || !visibleMenus.value.some(item => item.key === 'documents') || typeof target !== 'string' || !target) return
  const matches = docProjects.value.filter(project => project.projectNo === target)
  if (matches.length === 1 && docProjectNo.value !== target) switchDocProject(target)
}, { immediate: true })
watch([uploadVisible, () => route.query.record, uploadAccess], ([open, record], previous) => {
  if (!open || (previous && record !== previous[1])) uploadContext.value = null
  if (open && uploadProject.value && uploadProject.value.projectNo !== docProjectNo.value && activeKey.value === 'documents' && visibleMenus.value.some(item => item.key === 'documents')) switchDocProject(uploadProject.value.projectNo)
  if (open && !uploadContext.value && uploadAccess.value) uploadContext.value = { role: role.value, projectNo: docProjectNo.value, projectSnapshot: JSON.stringify(uploadProject.value), documentsSnapshot: JSON.stringify(documents.value) }
}, { immediate: true })
function openUpload() { if (docProjectNo.value && visibleMenus.value.some(item => item.key === 'documents') && canEditProjectMenu(role.value, 'documents')) { const { fileTarget, ...query } = route.query; router.push({ query: { ...query, detail: 'project-doc-upload', record: docProjectNo.value } }) } }
function closeUpload() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function saveUpload(payload) {
  if (!mockUpload(payload, { ...uploadContext.value, allowed: uploadAllowed.value })) return ElMessage.warning('项目、权限、清单或资料已变化，请返回后重新打开')
  uploadEditor.value?.markBaseline()
  closeUpload()
  ElMessage.success('已登记所选文件的模拟元数据')
}
function openIntention() { if (intentionAllowed.value) router.push({ query: { ...route.query, detail: 'intention-create' } }) }
function closeIntention() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const applicationVisible = computed(() => route.path === '/project' && route.query.detail === 'application-form')
const applicationReady = ref(false)
const applicationRole = ref('')
const applicationSourceRow = ref(null)
const applicationSourceSnapshot = ref('')
const applicationBaseline = ref('')
const applicationDrafts = new Map()
const submittedApplicationForms = new Map()
const applicationBusy = ref(false)
/** 详情通过申请 ID 定位，不依赖当前筛选结果。 */
const applicationDetailOpen = computed(() => route.path === '/project' && route.query.detail === 'application-detail')
const applicationDetailAllowed = computed(() => activeKey.value === 'application' && visibleMenus.value.some(item => item.key === 'application'))
const applicationDetailRow = computed(() => applicationDetailAllowed.value && route.query.record
  ? findUniqueApplication(applications.value, route.query.record)
  : null)
/**
 * 「修改」：composable 负责预填与编辑态，视图负责开自己持有的对话框
 * —— 两边的 dialog ref 不是同一个，必须在这里桥接。
 */
function editReturnedApplication(row) {
  if (!row || !visibleMenus.value.some(item => item.key === 'application') || !canEditProjectMenu(role.value, 'application')) return
  router.push({ path: '/project', query: { view: 'application', detail: 'application-form', mode: 'edit', record: String(row.id) } })
}
function handleEditApplication(row) {
  if (!canEditProjectMenu(role.value, 'application')) return
  if (!row || !['草稿', '待受理', '已退回'].includes(row.status)) {
    ElMessage.warning('当前状态不可修改；如需修改请等待退回或联系机构办')
    return
  }
  openApplication({ mode: 'edit', record: String(row.id) })
}

function openApplicationDetail(row) {
  if (row?.id == null) return
  router.push({ query: { ...route.query, detail: 'application-detail', record: String(row.id) } })
}
function closeApplicationDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
const projectTableRef = ref(null)

/**
 * 机构办受理立项申请
 *
 * 受理时**分配项目编号** —— 后续伦理送审、合同起草、经费立项都要引用它，
 * 不能等到全部审批结束。同时把状态从「待受理」推进到「审批中」。
 */
function handleAccept(app) {
  if (!canEditProjectMenu(role.value, 'application') || !app || app.status !== '待受理' || findUniqueApplication(applications.value, app.id) !== app) return
  const link = resolveApplicationProject(projectRows, app, applications.value)
  if (link.status === 'invalid') return ElMessage.warning('关联项目不存在、标识重复或已有项目编号，请核对后再受理')
  const no = nextProjectNo()
  app.projectNo = no
  app.status = '审批中'
  app.acceptedAt = nowTextSec()
  if (link.project) link.project.projectNo = no
  pushLog?.(`受理立项申请 ${app.id}，分配项目编号 ${no}`)
  ElMessage.success(`已受理「${app.projectName}」，分配项目编号 ${no}`)
  if (link.status === 'unlinked') ElMessage.warning('该历史申请没有可核实的项目台账关联，未同步项目列表，请人工核对。')
}
/** 资料清单模板维护抽屉（立项资料页） */

const intentions = ref(intentionRows.map((item) => ({ ...item })))

/** 已通过意向洽谈的记录 —— 立项申请可关联的范围 */
const approvedIntentions = computed(() => approvedIntentionOptions(intentions.value))

const newIntentionForm = () => ({
  projectName: '',
  sponsor: '',
  projectType: '药物临床试验',
  projectSubType: '注册类药物临床试验',
  source: '申办方直投',
  contact: '',
  pi: '',
  department: '',
  plannedEnrollment: 60,
  durationMonths: 18,
  budget: '',
  gcpCertified: true,
  remark: ''
})
const intentionForm = reactive(newIntentionForm())
const intentionEditorRole = ref('')
const intentionAvailable = computed(() => intentionAllowed.value && intentionEditorRole.value === role.value)
watch([intentionVisible, intentionAllowed], ([open, allowed]) => {
  if (!open) { intentionEditorRole.value = ''; return }
  if (allowed && !intentionEditorRole.value) {
    intentionEditorRole.value = role.value
    Object.assign(intentionForm, newIntentionForm())
  }
}, { immediate: true, flush: 'sync' })

/**
 * 注意：applicationForm 由 useProjectManagement() 提供（模块级单例）。
 * 视图里**不要**再定义一份 —— 否则弹窗绑的是视图这份、composable 里
 * editApplication 改的是另一份，「修改」时基本信息就带不出来。
 */

function changeMenu(key) {
  const { detail, record, tab, mode, applicationSource, scenario, ...query } = router.currentRoute.value.query
  router.push({ path: '/project', query: { ...query, view: key } })
}

function openOverviewProject(_title, row) {
  if (!visibleMenus.value.some(item => item.key === 'project')) return ElMessage.warning('当前角色无权查看项目详情')
  if (row?.id == null) return ElMessage.warning('项目编号无效')
  const { detail, record, tab, mode, applicationSource, ...query } = route.query
  router.push({ path: '/project', query: { ...query, view: 'project', detail: 'project', record: String(row.id) } })
}

function openOverviewApproval(task) {
  if (!visibleMenus.value.some(item => item.key === 'approval')) return ElMessage.warning('当前角色无权查看立项审批')
  if (task?.id == null) return ElMessage.warning('审批任务编号无效')
  const { detail, record, tab, mode, applicationSource, ...query } = route.query
  router.push({ path: '/project', query: { ...query, view: 'approval', detail: 'approval-task', record: String(task.id) } })
}

/** 「项目列表 → 去审批」：切到立项审批页并聚焦该项目的待办任务 */
const approvalFocusNo = ref('')
function gotoApproval(row) {
  approvalFocusNo.value = row?.projectNo || ''
  changeMenu('approval')
  ElMessage.info(
    approvalFocusNo.value
      ? `已切换到「立项审批」，定位项目 ${approvalFocusNo.value} 的待办任务`
      : '已切换到「立项审批」'
  )
}

function submitIntention() {
  if (!intentionVisible.value || !intentionAvailable.value) return ElMessage.warning('角色或权限已变化，无法提交材料评审')
  let index = 1
  let nextId = `INT-260903-${String(index).padStart(2, '0')}`
  while (intentions.value.some(item => item.id === nextId)) nextId = `INT-260903-${String(++index).padStart(2, '0')}`
  intentions.value.unshift({
    id: nextId,
    projectName: intentionForm.projectName || '新建临床试验项目',
    sponsor: intentionForm.sponsor || '待填写申办方',
    projectType: intentionForm.projectType,
    projectSubType: intentionForm.projectSubType,
    source: intentionForm.source,
    contact: intentionForm.contact || '待补充',
    pi: intentionForm.pi || '待确认',
    department: intentionForm.department || '待确认',
    plannedEnrollment: Number(intentionForm.plannedEnrollment) || 0,
    durationMonths: Number(intentionForm.durationMonths) || 0,
    budget: intentionForm.budget || '—',
    gcpCertified: intentionForm.gcpCertified,
    submittedAt: nowTextSec(),
    status: '待机构评估',
    opinion: '',
    evaluator: '',
    evaluatedAt: ''
  })
  intentionEditor.value?.markBaseline()
  closeIntention()
  ElMessage.success('材料评审已提交（Mock）')
}



/**
 * 把意向洽谈记录的信息带进立项申请表单
 * —— 项目基本信息 + 材料评审阶段上传的材料（两者 key 是同一套）
 */
function applyIntention(row) {
  if (!row) return
  applicationForm.intentionId = row.id
  applicationForm.projectName = row.projectName
  applicationForm.sponsor = row.sponsor
  applicationForm.projectType = row.projectType
  applicationForm.projectSubType = row.projectSubType || '注册类药物临床试验'
  applicationForm.pi = row.pi
  applicationForm.department = row.department

  // 材料评审阶段上传的材料 = 立项资料清单里的条目（同一套 key），直接带入
  const carried = {}
  for (const m of (row.materials || [])) {
    if (!m.key || carried[m.key]) continue
    const vs = Array.isArray(m.versions) ? m.versions : []
    const last = vs.length ? vs[vs.length - 1] : {}
    carried[m.key] = {
      name: last.fileName || m.name,
      size: last.size || '—',
      uploadedAt: last.uploadedAt || '',
      version: last.version || '',
      fromReview: true
    }
  }
  applicationForm.uploadedDocuments = carried
  return Object.keys(carried).length
}

/** 从「材料评审」页对已通过的记录发起立项 */
function startApplication(row) {
  if (!row || findApprovedIntention(intentions.value, row.id) !== row) return ElMessage.warning('意向不存在、编号不唯一或尚未通过评审')
  openApplication({ mode: 'new', source: String(row.id) })
}

/** 在立项申请弹窗里切换「关联意向」时，重新带出该项目的信息与材料 */
function onPickIntention(id) {
  if (!id) return
  const row = findApprovedIntention(intentions.value, id)
  if (!row) {
    applicationForm.intentionId = ''
    return ElMessage.warning('意向不存在、编号不唯一或尚未通过评审，请重新选择')
  }
  const n = applyIntention(row)
  ElMessage.success(`已带出「${row.projectName}」的项目信息${n ? `与 ${n} 份材料` : ''}`)
}

function applicationSnapshot() {
  return JSON.stringify(applicationForm, (_key, value) => {
    if (typeof File !== 'undefined' && value instanceof File) return { name: value.name, size: value.size, type: value.type, lastModified: value.lastModified }
    return value
  })
}
const applicationAccess = computed(() => ['application', 'project', 'intention'].includes(activeKey.value) && visibleMenus.value.some(item => item.key === activeKey.value) && canEditProjectMenu(role.value, 'application'))
const applicationSourceValid = computed(() => isApplicationSourceCurrent(applications.value, route.query.record, applicationSourceRow.value, applicationSourceSnapshot.value))
const canOpenApplication = computed(() => applicationAccess.value && (!applicationReady.value || (applicationRole.value === role.value && applicationSourceValid.value)))
function openApplication({ mode = 'new', record = '', source = '' } = {}) {
  if (!applicationAccess.value) return ElMessage.warning('当前角色无权维护立项申请')
  const { detail, record: oldRecord, tab, mode: oldMode, applicationSource, ...query } = route.query
  router.push({ query: { ...query, detail: 'application-form', mode, ...(record ? { record } : {}), ...(source ? { applicationSource: source } : {}) } })
}
function closeApplication() {
  const { detail, record, tab, mode, applicationSource, ...query } = route.query
  router.replace({ query })
}
let formGeneration = 0
watch(() => [route.path, route.query.detail, route.query.record, route.query.mode, route.query.applicationSource, applicationAccess.value], async (current, previous) => {
  if (applicationVisible.value && applicationReady.value && previous && current.slice(0, 5).every((value, i) => value === previous[i])) return
  const generation = ++formGeneration
  applicationReady.value = false
  applicationBaseline.value = ''
  applicationSourceRow.value = null
  applicationSourceSnapshot.value = ''
  if (!applicationVisible.value || !applicationAccess.value) return
  applicationRole.value = role.value
  const mode = String(route.query.mode || 'new')
  if (!['new', 'edit'].includes(mode)) return
  resetApplicationForm()
  editingApplicationId.value = ''
  if (mode === 'edit') {
    const row = findUniqueApplication(applications.value, route.query.record)
    if (!row || !editApplication(row)) return
    applicationSourceRow.value = row
    applicationSourceSnapshot.value = JSON.stringify(row)
    const draft = applicationDrafts.get(String(row.id)) || submittedApplicationForms.get(String(row.id))
    if (draft) Object.assign(applicationForm, copyApplicationForm(draft))
  } else if (route.query.applicationSource) {
    const source = findApprovedIntention(intentions.value, route.query.applicationSource)
    if (!source) return
    applyIntention(source)
  }
  applicationReady.value = true
  await nextTick()
  if (generation === formGeneration) applicationBaseline.value = applicationSnapshot()
}, { immediate: true })
const applicationDirty = computed(() => applicationReady.value && !!applicationBaseline.value && applicationSnapshot() !== applicationBaseline.value)
const removeApplicationGuard = router.beforeEach(async (to, from) => {
  if (from.path !== '/project' || from.query.detail !== 'application-form') return true
  const leaving = to.path !== from.path || to.query.detail !== from.query.detail || to.query.view !== from.query.view || to.query.record !== from.query.record || to.query.mode !== from.query.mode || to.query.applicationSource !== from.query.applicationSource
  if (!leaving) return true
  if (applicationBusy.value) { ElMessage.warning('申请正在提交，请稍候'); return false }
  if (!applicationDirty.value) return true
  try {
    await ElMessageBox.confirm('立项申请尚未保存，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
})
function warnApplicationUnload(event) {
  if (!applicationVisible.value || (!applicationDirty.value && !applicationBusy.value)) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnApplicationUnload))
onBeforeUnmount(() => { removeApplicationGuard(); window.removeEventListener('beforeunload', warnApplicationUnload) })
function saveDraft() {
  if (!applicationReady.value || !canOpenApplication.value || applicationBusy.value) return
  const row = saveApplicationDraft(applications.value, applicationDrafts, editingApplicationId.value, applicationForm, nowTextSec())
  if (!row) { ElMessage.error('原申请不存在，无法保存草稿'); return }
  applicationBaseline.value = applicationSnapshot()
  ElMessage.success('草稿已保存在本次页面会话中，刷新后不会保留')
  closeApplication()
}

/**
 * 进入项目工作区
 *
 * 统一落到**工作台**：工作台会按当前角色聚合该项目的指标 / 待办 / 风险 / 快捷入口，
 * 是进入项目后最合理的落脚点。（之前跳的是「启动管理」，等于替用户预先做了选择。）
 */
function enterProject(row) {
  router.push({
    path: `/workspace/${row.id}/workbench`,
    query: {
      projectNo: row.projectNo,
      projectName: row.shortName || row.name
    }
  })
}

async function submitApplication() {
  if (!applicationReady.value || !canOpenApplication.value || applicationBusy.value) return
  // 机构 SOP：立项前必须完成意向洽谈 —— 必须关联一条已通过的意向记录
  if (orgSop.requireIntentionBeforeApplication && !applicationForm.intentionId) {
    ElMessage.warning('机构 SOP 要求立项前完成意向洽谈：请在「关联意向」中选择一条已通过的记录（或到「材料评审」页发起立项）')
    return
  }
  if (applicationForm.intentionId && !findApprovedIntention(intentions.value, applicationForm.intentionId)) {
    ElMessage.warning('关联意向不存在、编号不唯一或不再处于已通过状态，请重新选择后提交')
    return
  }
  const checklist = getProjectDocumentChecklist(applicationForm.projectType, applicationForm.projectSubType)
  const required = checklist.filter((item) => item.required)

  /**
   * 必传资料硬校验（2026-10-27）
   * 原来只算一个「完整度」百分比写进成功提示，**缺件也能提交** ⇒ 机构收到不齐的材料再退回，
   * 白白走一轮。这里改成提交前拦截，并逐项列出缺什么。
   */
  const missing = required.filter((item) => !applicationForm.uploadedDocuments?.[item.key])
  if (missing.length) {
    ElMessage.warning(`必传资料未齐全，无法提交：${missing.map(m => m.name).join('、')}（共缺 ${missing.length} 项，可在弹窗内补齐后重试）`)
    return
  }

  const uploadedRequired = required.filter((item) => applicationForm.uploadedDocuments?.[item.key]).length
  const completeness = required.length ? Math.round(uploadedRequired / required.length * 100) : 100
  const now = nowTextSec()
  const applicationDocuments = checklist.map((item) => {
    const file = applicationForm.uploadedDocuments?.[item.key]
    return {
      key: item.key,
      category: item.category,
      name: item.name,
      required: item.required,
      fileName: file?.name || '',
      size: file?.size || 0,
      type: file?.type || '',
      raw: file?.raw || null,
      updatedAt: file?.updatedAt || '',
      uploader: file ? '当前申请人' : '',
      // 立项资料由申办方提供、申请人上传 ⇒ 记来源/上传人/上传时间
      source: '申办方',
      uploadedBy: file ? '当前申请人' : '',
      uploadedAt: file?.updatedAt || '',
      status: file ? '已上传' : '未上传'
    }
  })

  const editingRow = editingApplicationId.value ? findUniqueApplication(applications.value, editingApplicationId.value) : null
  if (editingApplicationId.value && (!editingRow || !['草稿', '待受理', '已退回'].includes(editingRow.status))) {
    ElMessage.error('原申请不存在或当前状态不可修改')
    return
  }
  if (editingRow && editingRow.status !== '草稿') {
    updateApplicationFromForm(editingRow, applicationForm, applicationDocuments, completeness, now)
    applicationDrafts.delete(String(editingRow.id))
    submittedApplicationForms.set(String(editingRow.id), copyApplicationForm(applicationForm))
    applicationBaseline.value = applicationSnapshot()
    ElMessage.success('立项申请已更新（Mock）')
    closeApplication()
    return
  }
  applicationBusy.value = true
  const newProject = {
    id: uniqueSessionId(projectRows, `application-${Date.now()}`),
    projectNo: '待生成',
    shortName: applicationForm.projectName || '新建立项申请',
    name: applicationForm.projectName || '新建立项申请',
    sponsor: applicationForm.sponsor || '待填写',
    cro: applicationForm.cro || '—',
    type: applicationForm.projectType,
    subType: applicationForm.projectSubType,
    phase: '立项阶段',
    clinicalPhase: applicationForm.phase,
    pi: applicationForm.pi || '待确认',
    department: applicationForm.department || '待确认',
    startupDate: new Date().toISOString().slice(0, 10),
    progress: 20,
    status: '待审批',
    applicationCompleteness: completeness,
    applicationSubmittedAt: now,
    applicationDocuments,
    approvalFlow: [
      { id: 'submit', name: '申请人提交', role: '申办方 / CRO', mode: '串行', status: 'passed', approver: '当前申请人', time: now, opinion: '立项申请及资料已在线提交。' },
      { id: 'formal', name: '机构办公室形式审查', role: '机构办秘书', mode: '串行', status: 'current', approver: '', time: '', opinion: '' },
      { id: 'professional', name: '专业组审核', role: '专业组长 + 专业管理员', mode: '并行', status: 'pending', approver: '', time: '', opinion: '' },
      { id: 'director', name: '机构主任审批', role: '机构主任', mode: '串行', status: 'pending', approver: '', time: '', opinion: '' },
      { id: 'certificate', name: '生成立项批件', role: '系统自动', mode: '系统', status: 'pending', approver: '', time: '', opinion: '' }
    ]
  }

  /**
   * 直接写入项目主数据（projectRows 是模块级响应式单例）
   *
   * 之前走 `projectTableRef.value?.addProject(...)` —— 依赖「项目列表」组件已挂载，
   * 而提交申请时通常不在那个页签，ref 为 null 会被 `?.` **静默跳过**，
   * 项目根本没进主数据：列表页看不到、点「进入项目」也进不去。
   */
  projectRows.unshift({
    ...newProject,
    approvalFlow: (newProject.approvalFlow || []).map(s => ({ ...s })),
    applicationDocuments: (newProject.applicationDocuments || []).map(x => ({ ...x }))
  })

  // 同步进「立项申请」列表，保证两个视图数据一致
  const submittedApplication = {
    id: editingRow?.id || uniqueSessionId(applications.value, `APP-260918-${String(applications.value.length + 1).padStart(2, '0')}`),
    projectId: newProject.id,
    projectNo: '待生成',
    projectName: newProject.name,
    sponsor: newProject.sponsor,
    projectType: newProject.type,
    projectSubType: newProject.subType,
    phase: applicationForm.phase,
    pi: newProject.pi,
    department: newProject.department,
    source: '材料评审转入',
    submittedAt: now,
    status: '待受理',
    completeness,
    applicationDocuments
  }
  if (editingRow) {
    Object.assign(editingRow, submittedApplication)
    applicationDrafts.delete(String(editingRow.id))
  } else applications.value.unshift(submittedApplication)
  submittedApplicationForms.set(String(submittedApplication.id), copyApplicationForm(applicationForm))

  // 启动 Flowable 流程实例（POST /runtime/process-instances）
  // 按申请的项目类型自动匹配流程定义；若申请人在弹窗里手动指定了流程/版本则按指定走。
  // 引擎据此创建首个任务，可在「立项审批」页处理
  let engineTip = ''
  try {
    const instance = await flowableApi.startProcess({
      // 流程由申请弹窗按「项目大类 + 研究类型」自动匹配（可用「指定流程」覆盖），
      // 并把结果写回 applicationForm.flowKey / flowDefinitionId
      processDefinitionKey: applicationForm.flowKey || 'CTMS_ProjectApproval',
      processDefinitionId: applicationForm.flowDefinitionId || undefined,
      businessKey: submittedApplication.id,
      businessName: newProject.name,
      variables: {
        initiator: '当前申请人',
        projectType: newProject.type,
        subType: newProject.subType,
        completeness
      }
    })
    engineTip = `，已启动流程实例 ${instance.id}（当前节点：${instance.currentActivityName}）`
  } catch (e) {
    engineTip = `，流程启动失败：${e.message}`
  }

  applicationBusy.value = false
  applicationBaseline.value = applicationSnapshot()
  closeApplication()
  ElMessage.success(`立项申请已提交（${applicationForm.projectType} / ${applicationForm.projectSubType}，必传资料完整度 ${completeness}%）${engineTip}`)
}

/**
 * 引擎审批完成 → 流程节点触发质控
 *
 * 立项审批**通过**后，按项目的质控计划（checkStage = '立项审批'）自动生成立项阶段质控任务。
 * 退回不触发 —— 退回是回到申请人，不算流程走完。
 */
</script>

<template>
  <div class="project-management-page">
    <div class="platform-settings-shell project-management-shell">
      <ProjectSecondaryMenu
        :items="visibleMenus"
        :active-key="activeKey"
        @change="changeMenu"
      />

      <div class="project-secondary-content">
        <div v-show="!applicationVisible && !applicationDetailOpen && !intentionVisible && !uploadVisible" class="ctms-project-underlay">
        <!-- 保持列表实例，切换菜单或进入详情后保留筛选和分页。 -->
        <div v-show="activeKey === 'project' && visibleMenus.some(item => item.key === 'project')" class="ctms-project-list-cache">
          <ProjectDisplayTable
            ref="projectTableRef"
            :allowed="visibleMenus.some(item => item.key === 'project')"
            :can-create-application="canEditProjectMenu(role, 'application')"
            @create-application="openApplication()"
            @enter-project="enterProject"
            @open-approval="gotoApproval"
          />
        </div>
        <el-empty v-if="!menuAccessible" description="当前角色无权访问此页面" />
        <template v-else>
        <!-- 项目概览 -->
        <ProjectOverviewSection
          v-if="activeKey === 'overview'"
          :stats="projectStats"
          :projects="filteredProjects"
          :keyword="filters.overview.keyword"
          :audits="projectAuditRows"
          :can-view-application="visibleMenus.some(item => item.key === 'application')"
          @open-interview-evidence="router.push({ path: '/project', query: { view: 'application', detail: 'interview-case', record: 'DEMO-APP-001' } })"
          @update:keyword="filters.overview.keyword = $event"
          @reset="resetFilter('overview')"
          @show-detail="openOverviewProject"
          @open-approval="openOverviewApproval"
          @goto-approval="changeMenu('approval')"
        />

        <!-- 材料评审 -->
        <IntentionDisplayTable
          v-else-if="activeKey === 'intention'"
          :rows="intentions"
          :allowed="visibleMenus.some(item => item.key === 'intention')"
          :can-edit="canEditProjectMenu(role, 'intention')"
          :can-start-application="canEditProjectMenu(role, 'application')"
          @create="openIntention"
          @start-application="startApplication"
        />

        <!-- 立项申请 -->
        <ApplicationSection
          v-else-if="activeKey === 'application'"
          :rows="filteredApplications"
          :returned-allowed="visibleMenus.some(item => item.key === 'returned')"
          :keyword="filters.application.keyword"
          :status="filters.application.status"
          :can-edit="canEditProjectMenu(role, 'application')"
          @update:keyword="filters.application.keyword = $event"
          @update:status="filters.application.status = $event"
          @reset="filters.application.keyword = ''; filters.application.status = ''"
          @create="openApplication()"
          @view="openApplicationDetail"
          @edit="handleEditApplication"
          @accept="handleAccept"
        />

        <!-- 立项审批（数据来自 Flowable 引擎，自包含） -->
        <ApprovalSection v-else-if="activeKey === 'approval'" :focus-no="approvalFocusNo" :applications="applications" :allowed="visibleMenus.some(item => item.key === 'approval')" />

        <!-- 退回修改（数据来自 Flowable 引擎，自包含） -->
        <ReturnedSection v-else-if="activeKey === 'returned'" :demo-application-visible="visibleMenus.some(item => item.key === 'application')" :allowed="visibleMenus.some(item => item.key === 'returned')" :can-edit="canEditProjectMenu(role, 'returned')" :application-allowed="visibleMenus.some(item => item.key === 'application') && canEditProjectMenu(role, 'application')" :applications="applications" @edit-application="editReturnedApplication" />

        <!-- 立项资料 -->
        <DocumentsSection
          v-else-if="activeKey === 'documents'"
          :rows="documents"
          :completion="documentCompletion"
          :projects="docProjects"
          :project-no="docProjectNo"
          :allowed="visibleMenus.some(item => item.key === 'documents')"
          :can-edit="canEditProjectMenu(role, 'documents')"
          :can-view-checklist="visibleMenus.some(item => item.key === 'checklist')"
          @upload="openUpload"
          @open-checklist="changeMenu('checklist')"
          @change-project="switchDocProject"
          @version-changed="({ projectNo, row }) => persistDocumentChange(projectNo, row)"
        />

        <!-- 资料清单模板（独立菜单） -->
        <ChecklistTemplatePanel v-else-if="activeKey === 'checklist'" :can-edit="canEditProjectMenu(role, 'checklist')" :role="role" />

        <!-- 立项批件 -->
        <CertificateSection
          v-else-if="activeKey === 'certificate'"
          :rows="approvalDocuments"
          :documents-of="documentsOf"
          :projects="docProjects"
          :allowed="visibleMenus.some(item => item.key === 'certificate')"
          @download="downloadMockCertificate"
        />

        <!-- 流程配置（Flowable 7.0.x+，数据自带，无需外部 props） -->
        <WorkflowSection v-else-if="activeKey === 'workflow'" :can-edit="canEditProjectMenu(role, 'workflow')" :role="role" />
        <FormDesignSection v-else-if="activeKey === 'formDesign'" :role="role" />

        <!-- 统计报表 -->
        <ReportSection
          v-else-if="activeKey === 'report'"
          :rows="reportRows"
          :filter="reportFilter"
          @export="exportDialog = true"
        />
        </template>
        </div>
        <IntentionDialog v-if="intentionVisible" ref="intentionEditor" :model-value="true" :available="intentionAvailable" :form="intentionForm" @update:model-value="closeIntention" @submit="submitIntention" />
        <UploadDialog v-if="uploadVisible" :key="String(route.query.record || '')" ref="uploadEditor" :model-value="true" :available="uploadAllowed" :form="uploadForm" @update:model-value="closeUpload" @submit="saveUpload" />
        <PageFrame v-if="applicationDetailOpen" kind="workspace" class="ctms-application-detail">
          <PageHeader :title="applicationDetailRow ? `立项申请详情 · ${applicationDetailRow.id}` : '立项申请详情'">
            <template #back><PageBackButton @click="closeApplicationDetail">返回立项申请</PageBackButton></template>
          </PageHeader>
          <ApplicationDetailDrawer v-if="applicationDetailRow" :row="applicationDetailRow" />
          <el-empty v-else description="申请不存在、编号不唯一或当前页面不可访问" />
        </PageFrame>
        <template v-if="applicationVisible">
          <ApplicationDialog v-if="applicationReady && canOpenApplication" :form="applicationForm" :intention-options="approvedIntentions"
            :require-intention="orgSop.requireIntentionBeforeApplication" :busy="applicationBusy"
            @close="closeApplication" @submit="submitApplication" @save-draft="saveDraft" @pick-intention="onPickIntention" />
          <PageFrame v-else kind="workspace">
            <PageHeader title="立项申请">
              <template #back><PageBackButton @click="closeApplication">返回</PageBackButton></template>
            </PageHeader>
            <el-empty :description="applicationReady ? '角色、权限或原申请已变化，草稿已保留；恢复原上下文后可继续。' : '申请或来源意向不存在、编号不唯一、状态不允许或当前角色无权维护'" />
          </PageFrame>
        </template>
      </div>
    </div>

    <ExportDialog
      v-model="exportDialog"
      @export="exportReport"
    />
  </div>
</template>

<style scoped>
.ctms-project-list-cache, .ctms-project-underlay { height: 100%; min-height: 0; }
.ctms-application-detail { height: 100%; min-height: 0; overflow: auto; }
</style>
