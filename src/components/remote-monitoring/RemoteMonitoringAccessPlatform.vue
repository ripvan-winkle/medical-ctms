<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { remoteMenuItems as menus } from '../../data/sidebarMenus.js'
import { computed, reactive, ref, watch, nextTick, toRaw } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, Clock, Document, Files, Folder, Key, Lock, Monitor, Plus, Rank, Search, Setting, Tickets, View, Warning } from '@element-plus/icons-vue'
import {
  accessApplications as initialApplications,
  accessLogs as initialLogs,
  medicalRecords,
  roleProfiles,
  securityControls,
  subjectProfiles,
  DEMO_NOW,
  DEMO_TODAY,
  ROLE_SCOPES
} from '../../data/remoteMonitoring.js'
// 研究者文件夹（ISF）与试验参与者文件夹都改为**读单一数据源**，不再各存一份
// （原先这里 clone 了 investigatorFolders / subjectFolders 两份副本，
//   与文档管理里的「研究者与中心文件」是同一批文件的两套数据）
import { documentLibrary } from '../../data/documentManagement.js'
import { subjectFolders as subjectFolderStore } from '../../data/subjectFiles.js'
import RemoteMonitoringWorkbench from './RemoteMonitoringWorkbench.vue'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useInitialView } from '../../composables/useInitialView.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible, useRetainedMenu } from '../../composables/useMenuAccess.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'
import { projectRows } from '../../data/projectManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { subjectRows } from '../../data/subjectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { remoteApplicationError, remoteProjectSubjectIds } from '../../utils/remoteApplicationDraft.js'
import { canTransitionRemoteApplication, activeRemoteAuthorization } from '../../utils/remoteApplicationTransition.js'

const { currentProject, projectId, projectNo: workspaceProjectNo, projectName: workspaceProjectName } = useWorkspaceProject()
const validProjectScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
/**
 * 当前工作区项目名（用于留痕的「项目」列与申请单）。
 * ⚠️ useWorkspaceProject 返回的 projectName 只取 URL query，深链进入时是空串；
 *    必须用 currentProject（它会在 query 缺省时按 projectId 反查项目主数据）兜底。
 *    优先 shortName —— 与种子留痕、申请单里的写法保持一致，表格里也更省宽度。
 */
const projectDisplayName = computed(() =>
  currentProject.value?.shortName || currentProject.value?.name || workspaceProjectName.value || ''
)
const clone = value => JSON.parse(JSON.stringify(value))
// DEMO_NOW 已提到 data/remoteMonitoring.js —— 全模块唯一来源，别再本地重定义


const applications = ref(clone(initialApplications))
const logs = ref(clone(initialLogs))

/**
 * 研究者文件夹（ISF）—— **与文档管理同源**
 *
 * 直接读写 `documentLibrary` 里当前项目下 `scope:'isf'` 的子树，
 * 不 clone：否则文档管理里的改动在这里看不到、这里改的也回不去（这正是改造前的状态）。
 */
const isfRoot = computed(() => {
  if (!validProjectScope.value) return null
  const projects = []
  walkFolders(documentLibrary, node => { if (node.projectNo === workspaceProjectNo.value) projects.push(node) })
  if (projects.length !== 1) return null
  const roots = (projects[0].children || []).filter(node => node.nodeType === 'folder' && node.scope === 'isf')
  return roots.length === 1 ? roots[0] : null
})
const investigatorFolders = computed(() => isfRoot.value?.children || [])
/** 试验参与者文件夹 —— 同源到 `subjectFiles.js`（试验参与者管理也读它） */
const subjectFolders = computed(() => subjectFolderStore)
/**
 * 子视图 —— 7 个正好对应权限矩阵里的 7 个「远程监查」菜单：
 * overview 监查工作台 / visits 远程访视 / applications 监查申请 / medical 病历查看 /
 * investigator 研究者文件夹 / subject 试验参与者文件夹 / logs 操作留痕
 *
 * ⚠️ 菜单可见性走**全局角色**（`useRoleManagement`），与其它模块一致。
 *    本页自带的「模拟当前登录角色」切换器（`activeRole` / `roleProfiles`）只影响
 *    页面**内部**的数据脱敏与文件目录权限，不再影响子菜单 —— 两个维度各司其职。
 */
const activeMenu = useInitialView('overview', [
  'overview', 'visits', 'applications', 'medical', 'investigator', 'subject', 'logs'
])
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'remote', menus, {}, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, menus, visibleMenus))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)
const activeRole = ref('CRA')
const route = useRoute(), router = useRouter()
const applicationVisible = computed(() => route.query.detail === 'remote-application-new')
const applicationAllowed = computed(() => activeMenu.value === 'applications' && visibleMenus.value.some(item => item.key === 'applications') && hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
const applicationEditAllowed = computed(() => applicationAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('remote.applications.edit'))
const applicationSubjects = computed(() => remoteProjectSubjectIds(workspaceProjectNo.value, subjectRows, subjectProfiles))
const applicationProject = ref(''), applicationRole = ref('')
const applicationCurrent = computed(() => applicationEditAllowed.value && !!applicationProject.value && applicationProject.value === workspaceProjectNo.value && applicationRole.value === role.value)
function openApplication() { if (applicationEditAllowed.value) router.push({ query: { ...route.query, detail: 'remote-application-new' } }) }
function closeApplication() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

const previewVisible = ref(false)
const previewRecord = ref(null)
const previewSubject = ref(null)
const previewOpenedAt = ref('')
const rawMode = ref(false)
const keyword = ref('')
const applicationStatus = ref('')
const medicalKeyword = ref('')
const medicalSubject = ref('')
const medicalType = ref('')
const selectedInvestigatorFolderId = ref('')
const selectedSubject = ref('S001-018')
const selectedSubjectFolderId = ref(subjectFolderStore.find(item => item.subject === 'S001-018')?.id || '')

/**
 * 选中项兜底：ISF 树依赖当前项目，切项目 / 首次挂载时选中 id 可能不存在。
 * 不做兜底会出现「左侧树有节点、右侧列表空白」的静默状态。
 */
watch(investigatorFolders, (list) => {
  if (!list.some(n => n.id === selectedInvestigatorFolderId.value)) {
    selectedInvestigatorFolderId.value = list[0]?.id || ''
  }
}, { immediate: true })
const filePreviewVisible = ref(false)
const filePreview = ref(null)
const filePreviewKind = ref('')
const filePreviewOpenedAt = ref('')
const filePreviewProject = ref('')
const filePreviewSubject = ref('')
const historyVisible = ref(false)
const historyTitle = ref('')
const historyItems = ref([])
const historyFile = ref(null)
const historyKind = ref('')
const logKeyword = ref('')
const logAction = ref('')
const logRole = ref('')

const applicationForm = reactive({
  type: '远程监查', projectNo: workspaceProjectNo.value || '', projectName: projectDisplayName.value || '',
  siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA',
  subjects: ['S001-018', 'S001-019'], accessStart: '2026-09-04 08:00', accessEnd: '2026-09-06 20:00',
  scope: ['脱敏病历', '试验参与者文件夹'], reason: '例行远程监查。'
})
const { markBaseline: markApplicationBaseline } = useFormLeaveGuard(applicationForm, () => applicationVisible.value, () => {})
watch([applicationVisible, applicationEditAllowed], async ([open, permitted]) => {
  if (!open) { applicationProject.value = ''; applicationRole.value = ''; return }
  if (!permitted || applicationProject.value) return
  applicationProject.value = workspaceProjectNo.value
  applicationRole.value = role.value
  Object.assign(applicationForm, { type: '远程监查', projectNo: workspaceProjectNo.value, projectName: projectDisplayName.value,
    siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA',
    subjects: applicationSubjects.value.slice(0, 2), accessStart: '2026-09-04 08:00', accessEnd: '2026-09-06 20:00',
    scope: [...ROLE_SCOPES.CRA], reason: '例行远程监查。' })
  await nextTick()
  if (applicationVisible.value && applicationCurrent.value) markApplicationBaseline()
}, { immediate: true })
// 权限词汇已提到 data/remoteMonitoring.js 的 ROLE_SCOPES —— 与 SCOPE_REQUIRES 同源，
// 避免权限名在两处各写一份后漂移
const roleScopes = ROLE_SCOPES

const profile = computed(() => roleProfiles[activeRole.value])
const activeAuthorization = computed(() => validProjectScope.value ? activeRemoteAuthorization(applications.value, workspaceProjectNo.value, activeRole.value, roleProfiles[activeRole.value]?.user, DEMO_NOW) : null)
const hasRemoteAuthorization = computed(() => validProjectScope.value && (activeRole.value === 'CRC' || Boolean(activeAuthorization.value)))
const activeMenuMeta = computed(() => visibleMenus.value.find(item => item.key === activeMenu.value)
  || visibleMenus.value[0] || menus[0])
const roleRows = computed(() => Object.entries(roleProfiles).map(([role, item]) => ({ role, ...item })))
const previewMasked = computed(() => activeRole.value === 'CRA' || (!rawMode.value && activeRole.value !== '国家局监察员'))
const previewWatermark = computed(() => `${profile.value.user} · ${activeRole.value} · ${activeAuthorization.value?.requestNo || 'PROJECT'} · ${previewOpenedAt.value || DEMO_NOW} · 仅限核查`)
const filePreviewWatermark = computed(() => `${profile.value.user} · ${activeRole.value} · ${activeAuthorization.value?.requestNo || 'PROJECT'} · ${filePreviewOpenedAt.value || DEMO_NOW} · 仅限核查`)
const previewDisplayName = computed(() => previewMasked.value ? previewSubject.value?.maskedName : previewSubject.value?.name)
const previewDisplayId = computed(() => previewMasked.value ? previewSubject.value?.maskedIdNo : previewSubject.value?.idNo)
const previewDisplayMobile = computed(() => previewMasked.value ? previewSubject.value?.maskedMobile : previewSubject.value?.mobile)
const previewDisplayHospitalNo = computed(() => previewMasked.value ? previewSubject.value?.maskedHospitalNo : previewSubject.value?.hospitalNo)

watch([workspaceProjectNo, validProjectScope, role, activeRole, activeMenu, () => JSON.stringify(activeAuthorization.value)], () => {
  previewVisible.value = false; previewRecord.value = null; previewSubject.value = null
  filePreviewVisible.value = false; filePreview.value = null; historyVisible.value = false; historyFile.value = null
})
watch(activeRole, role => {
  rawMode.value = role === '国家局监察员'
  filePreviewVisible.value = false
  previewVisible.value = false
  const allowed = accessibleSubjects.value
  if (allowed.length && !allowed.some(item => item.subject === selectedSubject.value)) chooseSubject(allowed[0].subject)
})
watch(() => applicationForm.requestedRole, role => {
  applicationForm.applicant = role === 'CRA' ? '孙某' : role === '质控管理员' ? '钱老师' : '国家局监察员-郑工'
  applicationForm.scope = [...roleScopes[role]]
})
watch(() => applicationForm.type, type => {
  if (type === '国家局核查') applicationForm.requestedRole = '国家局监察员'
  else if (type === '远程稽查') applicationForm.requestedRole = '质控管理员'
  else if (applicationForm.requestedRole === '国家局监察员') applicationForm.requestedRole = 'CRA'
})

const applicationRows = computed(() => {
  if (!validProjectScope.value) return []
  const key = keyword.value.trim().toLowerCase()
  return applications.value.filter(item => {
    const matchKeyword = !key || [item.requestNo, item.siteName, item.applicant, item.requestedRole].some(value => String(value).toLowerCase().includes(key))
    return item.projectNo === workspaceProjectNo.value && matchKeyword && (!applicationStatus.value || item.status === applicationStatus.value)
  })
})

const accessibleSubjects = computed(() => {
  if (!validProjectScope.value) return []
  const projectProfiles = subjectProfiles.filter(item => applicationSubjects.value.includes(item.subject) && subjectRows.filter(row => row.screenNo === item.subject).length === 1 && subjectProfiles.filter(profile => profile.subject === item.subject).length === 1)
  if (activeRole.value === 'CRC') return projectProfiles
  const subjects = activeAuthorization.value?.subjects || []
  if (subjects.includes('全部试验参与者')) return projectProfiles
  return projectProfiles.filter(item => subjects.includes(item.subject))
})
watch(accessibleSubjects, list => {
  if (list.some(item => item.subject === selectedSubject.value)) return
  if (list.length) chooseSubject(list[0].subject)
  else { selectedSubject.value = ''; selectedSubjectFolderId.value = '' }
}, { immediate: true })
const requiredMedicalScope = computed(() => previewMasked.value ? '脱敏病历' : '非脱敏病历')
const hasMaskedMedicalScope = computed(() => Boolean(activeAuthorization.value?.scope.includes('脱敏病历')))
const hasRawMedicalScope = computed(() => Boolean(activeAuthorization.value?.scope.includes('非脱敏病历')))
const canAccessMedicalByScope = computed(() => hasMaskedMedicalScope.value || hasRawMedicalScope.value)
const canAccessInvestigator = computed(() => validProjectScope.value && (activeRole.value === 'CRC' || Boolean(activeAuthorization.value?.scope.includes('研究者文件夹'))))
const canAccessSubject = computed(() => validProjectScope.value && (activeRole.value === 'CRC' || Boolean(activeAuthorization.value?.scope.includes('试验参与者文件夹'))))
const canViewHistory = computed(() => validProjectScope.value && (activeRole.value === 'CRC' || Boolean(activeAuthorization.value?.scope.includes('文件历史记录'))))

/**
 * 就诊记录是否落在试验参与者临床试验期间（时间窗限制的唯一判据）
 *
 * ⚠️ 由 trialStart / trialEnd 派生，不再读数据里写死的 inTrialWindow ——
 *    历史上数据存一份、过滤时又算一份，两处容易失配，且表格列与过滤口径可能不一致。
 */
function inTrialWindowOf(row) {
  const matches = subjectProfiles.filter(s => s.subject === row.subject)
  if (matches.length !== 1) return false
  const subject = matches[0]
  return row.visitDate >= subject.trialStart && row.visitDate <= subject.trialEnd
}

const medicalRows = computed(() => {
  const key = medicalKeyword.value.trim().toLowerCase()
  const allowedSubjects = new Set(accessibleSubjects.value.map(item => item.subject))
  return medicalRecords.filter(item => {
    if (!subjectProfiles.some(s => s.subject === item.subject)) return false
    const canViewAllVisits = profile.value.allVisits && Boolean(activeAuthorization.value?.scope.includes('全部就诊数据'))
    const roleWindowPass = canViewAllVisits || inTrialWindowOf(item)
    const subjectScopePass = allowedSubjects.has(item.subject)
    const matchKeyword = !key || [item.title, item.recordType, item.department, item.source, item.diagnosis].some(value => String(value).toLowerCase().includes(key))
    return subjectScopePass && roleWindowPass && matchKeyword && (!medicalSubject.value || item.subject === medicalSubject.value) && (!medicalType.value || item.recordType === medicalType.value)
  })
})

const stats = computed(() => {
  const valid = validProjectScope.value ? applications.value.filter(item => item.projectNo === workspaceProjectNo.value && item.status === '有效' && item.accessStart <= DEMO_NOW && item.accessEnd >= DEMO_NOW).length : 0
  // 留痕类指标与「操作留痕」页保持同一口径：只看当前工作区项目的日志
  const scopedLogs = validProjectScope.value ? logs.value.filter(item => item.projectNo === workspaceProjectNo.value) : []
  const todayViews = scopedLogs.filter(item => item.time.startsWith(DEMO_TODAY) && item.action === '查看').length
  const fileOps = scopedLogs.filter(item => ['新增', '修改', '删除'].includes(item.action)).length
  const watermarked = scopedLogs.filter(item => item.dataMode.includes('水印')).length
  return [
    { label: '有效监查授权', value: valid, note: '含 CRA / 质控 / 国家局', icon: Key },
    { label: '今日查阅留痕', value: todayViews, note: '病历、报告及文件', icon: View },
    { label: '文件变更留痕', value: fileOps, note: '新增 / 修改 / 删除', icon: Files },
    { label: '水印访问记录', value: watermarked, note: '截图/拍照可追溯', icon: Lock }
  ]
})

/* ---------- 文件夹树工具 ----------
 * 研究者文件夹与试验参与者文件夹都是**树**，且节点形状已与文档管理统一：
 * 文件是 `children` 里 `nodeType === 'file'` 的节点（不再有独立的 `files` 数组）。
 * ⇒ 「找节点 / 数文件 / 摘节点 / 移动文件」都必须递归，且要按 nodeType 区分文件夹与文件。 */

/** 深度优先遍历（只走文件夹） */
function walkFolders(nodes, fn, parent = null) {
  for (const node of nodes || []) {
    if (node.nodeType === 'file') continue
    fn(node, parent)
    if (node.children?.length) walkFolders(node.children, fn, node)
  }
}

/** 该文件夹**直属**的文件（不含子文件夹里的） */
function filesOf(node) {
  return (node?.children || []).filter(child => child.nodeType === 'file')
}

/**
 * 只保留文件夹层级的树数据（el-tree 与「移动」下拉用；文件是叶子，不参与层级）
 *
 * ⚠️ 必须 `...node` 保留原节点的**全部字段**，只裁 `children`。
 *    只挑 id/name 会静默打断读节点字段的逻辑 —— 已踩：
 *    `canDropInto()` 读 `node.subject` 判断「只能在本试验参与者目录内移动」，
 *    裁剪后 subject 变 undefined ⇒ 校验恒 false ⇒ dragover 不 preventDefault
 *    ⇒ **真实用户根本放不下文件**（而合成 drop 仍能触发，测试反而看不出来）。
 */
function folderTreeOf(nodes) {
  return (nodes || [])
    .filter(node => node.nodeType !== 'file')
    .map(node => ({
      ...node,
      fileCount: countFiles(node),
      children: folderTreeOf(node.children)
    }))
}
/** 按 id 在树里找文件夹节点 */
function findFolder(nodes, id) {
  let hit = null
  walkFolders(nodes, node => { if (node.id === id) hit = node })
  return hit
}
/** 该文件夹（含所有子文件夹）里的文件总数 */
function countFiles(node) {
  let total = 0
  for (const child of node?.children || []) {
    total += child.nodeType === 'file' ? 1 : countFiles(child)
  }
  return total
}
/** 摘下一个文件夹节点（连同子树），返回它 —— 用于删除 */
function detachFolder(nodes, id) {
  const list = nodes || []
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list.splice(i, 1)[0]
    const hit = detachFolder(list[i].children, id)
    if (hit) return hit
  }
  return null
}
/** 摘下一个文件节点，返回它 —— 用于删除 / 拖拽移动 */
function detachFile(nodes, fileId) {
  for (const node of nodes || []) {
    const i = (node.children || []).findIndex(child => child.nodeType === 'file' && child.id === fileId)
    if (i >= 0) return node.children.splice(i, 1)[0]
    const hit = detachFile(node.children, fileId)
    if (hit) return hit
  }
  return null
}
/** 文件夹的层级路径，如「01 研究者资质 / PI 资质」—— 用于留痕与提示 */
function folderPath(nodes, id, trail = []) {
  for (const node of nodes || []) {
    const next = [...trail, node.name]
    if (node.id === id) return next
    const hit = folderPath(node.children, id, next)
    if (hit) return hit
  }
  return null
}
/** 找到某个文件**所在的文件夹节点** —— 拖拽移动时用来判断"从哪来" */
function findOwnerOfFile(nodes, fileId) {
  if (!fileId) return null
  for (const node of nodes || []) {
    if (filesOf(node).some(f => f.id === fileId)) return node
    const hit = findOwnerOfFile(node.children, fileId)
    if (hit) return hit
  }
  return null
}

const subjectFolderRows = computed(() => accessibleSubjects.value.some(item => item.subject === selectedSubject.value) ? subjectFolders.value.filter(item => item.subject === selectedSubject.value) : [])
const selectedInvestigatorFolder = computed(() =>
  findFolder(investigatorFolders.value, selectedInvestigatorFolderId.value) || investigatorFolders.value[0] || null)
const selectedSubjectFolder = computed(() =>
  findFolder(subjectFolderRows.value, selectedSubjectFolderId.value) || subjectFolderRows.value[0] || null)
const investigatorFileRows = computed(() => filesOf(selectedInvestigatorFolder.value))
const subjectFileRows = computed(() => filesOf(selectedSubjectFolder.value))

/** 左树数据（只含文件夹层级） */
const investigatorFolderTree = computed(() => folderTreeOf(investigatorFolders.value))
const subjectFolderTree = computed(() => folderTreeOf(subjectFolderRows.value))

/** 当前选中文件夹的层级路径（只在多级时展示，根目录没必要重复文件夹名） */
const investigatorBreadcrumb = computed(() => {
  const path = folderPath(investigatorFolders.value, selectedInvestigatorFolderId.value) || []
  return path.length > 1 ? path.join(' / ') : ''
})
const subjectBreadcrumb = computed(() => {
  const path = folderPath(subjectFolderRows.value, selectedSubjectFolderId.value) || []
  return path.length > 1 ? path.join(' / ') : ''
})

const subjectDataMode = computed(() => {
  if (activeRole.value === 'CRA') return '脱敏'
  if (activeRole.value === '质控管理员') return rawMode.value ? '非脱敏' : '脱敏'
  return '非脱敏'
})

/**
 * 操作留痕（需求点名「记录监查时间、项目、文件增删改查」）
 * - 按工作区项目隔离，避免跨项目日志混看
 * - 可见性：质控管理员 / 国家局监察员可看全部，其余角色只看自己的操作
 */
const visibleLogs = computed(() => {
  if (!validProjectScope.value) return []
  const canSeeAll = ['质控管理员', '国家局监察员'].includes(activeRole.value)
  const base = (canSeeAll ? logs.value : logs.value.filter(item => item.user === profile.value.user))
    .filter(item => item.projectNo === workspaceProjectNo.value)
  const key = logKeyword.value.trim().toLowerCase()
  return base.filter(item => {
    const matchKeyword = !key || [item.target, item.objectType, item.requestNo, item.user, item.project].some(value => String(value || '').toLowerCase().includes(key))
    return matchKeyword && (!logAction.value || item.action === logAction.value) && (!logRole.value || item.role === logRole.value)
  })
})

const { currentPage: applicationPage, pageSize: applicationPageSize, pagedRows: pagedApplicationRows, total: applicationTotal } = useListPagination(applicationRows, 10)
const { currentPage: medicalPage, pageSize: medicalPageSize, pagedRows: pagedMedicalRows, total: medicalTotal } = useListPagination(medicalRows, 10)
const { currentPage: investigatorFilePage, pageSize: investigatorFilePageSize, pagedRows: pagedInvestigatorFileRows, total: investigatorTotal } = useListPagination(investigatorFileRows, 10)
const { currentPage: subjectFilePage, pageSize: subjectFilePageSize, pagedRows: pagedSubjectFileRows, total: subjectTotal } = useListPagination(subjectFileRows, 10)
const { currentPage: logPage, pageSize: logPageSize, pagedRows: pagedVisibleLogs, total: logTotal } = useListPagination(visibleLogs, 10)
const stateScope = (...parts) => JSON.stringify([currentAccount, workspaceProjectNo.value, 'remote-access', activeRole.value, ...parts])
useRoleListState(role, computed(() => stateScope('applications')), { keyword, applicationStatus, currentPage: applicationPage, pageSize: applicationPageSize }, applicationTotal)
useRoleListState(role, computed(() => stateScope('medical')), { medicalKeyword, medicalSubject, medicalType, currentPage: medicalPage, pageSize: medicalPageSize }, medicalTotal)
useRoleListState(role, computed(() => stateScope('investigator', selectedInvestigatorFolderId.value)), { currentPage: investigatorFilePage, pageSize: investigatorFilePageSize }, investigatorTotal)
useRoleListState(role, computed(() => stateScope('subject', selectedSubject.value, selectedSubjectFolderId.value)), { currentPage: subjectFilePage, pageSize: subjectFilePageSize }, subjectTotal)
useRoleListState(role, computed(() => stateScope('logs')), { logKeyword, logAction, logRole, currentPage: logPage, pageSize: logPageSize }, logTotal)

function handleRawModeChange(value) {
  const required = value ? '非脱敏病历' : '脱敏病历'
  if (activeMenu.value === 'medical' && activeRole.value === '质控管理员' && !hasGrantedScope(required)) {
    rawMode.value = !value
    ElMessage.warning(`当前授权未包含“${required}”权限`)
  }
}
function statusType(value) {
  if (value === '有效') return 'success'
  if (value === '待审批') return 'warning'
  if (value === '已终止') return 'danger'
  if (value === '已撤回') return 'info'
  return 'info'
}
function permissionTag(value) {
  if (value.includes('增')) return 'primary'
  if (value.includes('非脱敏')) return 'warning'
  if (value.includes('脱敏')) return 'success'
  return 'info'
}
function nowText() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(new Date()).replace(',', '')
}
function appendLog({ action, objectType, target, dataMode = subjectDataMode.value, note = '', result = '成功', before, after }) {
  if (!validProjectScope.value) return
  logs.value.unshift({
    id: Date.now() + Math.random(), time: nowText(),
    project: projectDisplayName.value || '未指定项目', projectNo: workspaceProjectNo.value || '',
    requestNo: activeAuthorization.value?.requestNo || '-', user: profile.value.user,
    role: activeRole.value, action, objectType, target, dataMode, result,
    before: before ?? '', after: after ?? '',
    ip: '10.22.16.***', note
  })
}
async function askText(title, message, inputValue = '') {
  try {
    const result = await ElMessageBox.prompt(message, title, { inputValue })
    return String(result.value || '').trim()
  } catch {
    return ''
  }
}
async function askConfirm(message, title = '确认操作', type = 'warning', confirmButtonText = '确认') {
  try {
    await ElMessageBox.confirm(message, title, { type, confirmButtonText, cancelButtonText: '取消' })
    return true
  } catch {
    return false
  }
}
function hasGrantedScope(scope) {
  if (!scope) return true
  if (activeRole.value === 'CRC') return ['研究者文件夹', '试验参与者文件夹', '文件历史记录'].includes(scope)
  return Boolean(activeAuthorization.value?.scope.includes(scope))
}
function ensureRemoteAccess(requiredScope = '') {
  if (!validProjectScope.value) { ElMessage.warning('当前项目不存在或编号不唯一，远程访问已暂停'); return false }
  if (!hasRemoteAuthorization.value) {
    appendLog({ action: '查看', objectType: '权限校验', target: requiredScope || '远程资源', dataMode: '-', note: '授权无效、已终止或已过期', result: '拒绝' })
    ElMessage.error('当前远程授权无效、已终止或已过期，访问已被系统拒绝')
    return false
  }
  if (requiredScope && !hasGrantedScope(requiredScope)) {
    appendLog({ action: '查看', objectType: '权限校验', target: requiredScope, dataMode: '-', note: '申请未授予该访问范围', result: '拒绝' })
    ElMessage.error(`当前授权未包含“${requiredScope}”权限`)
    return false
  }
  return true
}

function submitApplication() {
  const error = remoteApplicationError({ allowed: applicationCurrent.value, projectNo: workspaceProjectNo.value, openedProject: applicationProject.value, form: applicationForm, subjectIds: applicationSubjects.value, roleScopes })
  if (error) return ElMessage.warning(error)
  saveApplication(clone(applicationForm))
  markApplicationBaseline()
  closeApplication()
}
function saveApplication(payload) {
  let index = applications.value.length + 1
  const dateCode = DEMO_NOW.slice(0, 10).replaceAll('-', '')
  const prefix = payload.type === '国家局核查' ? 'NMPA' : payload.type === '远程稽查' ? 'QA' : 'RM'
  let requestNo = `${prefix}-${dateCode}-${String(index).padStart(2, '0')}`
  while (applications.value.some(row => row.requestNo === requestNo)) requestNo = `${prefix}-${dateCode}-${String(++index).padStart(2, '0')}`
  let id = Date.now()
  while (applications.value.some(row => row.id === id)) id++
  applications.value.unshift({
    id, requestNo, ...payload,
    masking: payload.requestedRole === 'CRA' ? '强制脱敏' : payload.requestedRole === '国家局监察员' ? '非脱敏' : '可切换脱敏 / 非脱敏',
    timeWindow: payload.requestedRole === '国家局监察员' ? '国家局核查：全部就诊数据' : '仅临床试验期间',
    status: '待审批', approver: '', approvedAt: '', terminatedAt: ''
  })
  ElMessage.success('模拟申请已提交，等待演示审批；未连接真实授权系统')
}
/**
 * 申请状态机：待审批 →（审批授权）有效 →（终止）已终止
 *                    └→（撤回）已撤回
 *
 * ⚠️ 三个动作各自限定可执行的状态，**函数里也要守一道**：
 *    视图虽然按状态显隐按钮，但函数才是真正的入口。
 *    历史缺陷：已终止的授权行上仍挂着「审批授权」，点一下就把状态改回「有效」，
 *    等于把已经收回的权限又发了出去。
 */
const canApprove = row => row.status === '待审批'
const canTerminate = row => row.status === '有效'
const canWithdraw = row => row.status === '待审批'

function applicationTransitionAllowed(row, context, snapshot, status) {
  return canTransitionRemoteApplication({ allowed: applicationAllowed.value, projectNo: workspaceProjectNo.value, openedProject: context, rows: applications.value, row, snapshot, expectedStatus: status })
}
async function approveApplication(row) {
  const context = workspaceProjectNo.value, snapshot = JSON.stringify(row)
  if (!applicationTransitionAllowed(row, context, snapshot, '待审批')) return ElMessage.warning('项目、权限或申请状态已变化')
  if (!canApprove(row)) return ElMessage.warning(`「${row.status}」的申请不能再次审批；如需恢复访问请重新提交申请`)
  if (!await askConfirm(`确认批准 ${row.requestNo} 并下发 ${row.requestedRole} 权限？`, '授权审批', 'warning', '批准并授权')) return
  if (!applicationTransitionAllowed(row, context, snapshot, '待审批')) return ElMessage.warning('项目、权限或申请状态已变化，请重新检查')
  row.status = '有效'; row.approver = '机构权限管理员'; row.approvedAt = nowText()
  appendLog({ action: '修改', objectType: '监查授权', target: `${row.requestNo} / ${row.requestedRole}`, dataMode: '-', note: '批准并下发角色权限' })
  ElMessage.success('权限已生效')
}
async function terminateApplication(row) {
  const context = workspaceProjectNo.value, snapshot = JSON.stringify(row)
  if (!applicationTransitionAllowed(row, context, snapshot, '有效')) return ElMessage.warning('项目、权限或授权状态已变化')
  if (!canTerminate(row)) return ElMessage.warning(`只有「有效」的授权才能终止，当前状态为「${row.status}」`)
  if (!await askConfirm(`终止后 ${row.applicant} 将立即失去本次远程访问权限。`, '终止监查授权', 'error', '确认终止')) return
  if (!applicationTransitionAllowed(row, context, snapshot, '有效')) return ElMessage.warning('项目、权限或授权状态已变化，请重新检查')
  row.status = '已终止'; row.terminatedAt = nowText()
  appendLog({ action: '修改', objectType: '监查授权', target: `${row.requestNo} / 权限终止`, dataMode: '-', note: '授权即时失效' })
  if (row.requestedRole === activeRole.value) { previewVisible.value = false; filePreviewVisible.value = false }
  ElMessage.success('授权已终止，远程访问已立即失效')
}
/** 待审批的申请由申请人撤回，作废而非「终止」——从未下发过权限，谈不上失效 */
async function withdrawApplication(row) {
  const context = workspaceProjectNo.value, snapshot = JSON.stringify(row)
  if (!applicationTransitionAllowed(row, context, snapshot, '待审批')) return ElMessage.warning('项目、权限或申请状态已变化')
  if (!canWithdraw(row)) return ElMessage.warning(`只有「待审批」的申请才能撤回，当前状态为「${row.status}」`)
  if (!await askConfirm(`确认撤回 ${row.requestNo}？撤回后申请作废，需重新提交。`, '撤回申请', 'warning', '确认撤回')) return
  if (!applicationTransitionAllowed(row, context, snapshot, '待审批')) return ElMessage.warning('项目、权限或申请状态已变化，请重新检查')
  row.status = '已撤回'; row.terminatedAt = nowText()
  appendLog({ action: '修改', objectType: '监查授权', target: `${row.requestNo} / 申请撤回`, dataMode: '-', note: '申请人撤回，未下发任何权限' })
  ElMessage.success('申请已撤回')
}

function medicalRecordAllowed(row) {
  if (!row || row.id == null || !validProjectScope.value || activeMenu.value !== 'medical' || !visibleMenus.value.some(item => item.key === 'medical') || !profile.value?.canViewMedical) return false
  const records = medicalRecords.filter(item => String(item.id) === String(row.id))
  const subjects = subjectRows.filter(item => item.screenNo === row.subject)
  const profiles = subjectProfiles.filter(item => item.subject === row.subject)
  return records.length === 1 && toRaw(records[0]) === toRaw(row) && subjects.length === 1 && subjects[0].projectNo === workspaceProjectNo.value && profiles.length === 1 &&
    hasRemoteAuthorization.value && hasGrantedScope(requiredMedicalScope.value) && (inTrialWindowOf(row) || hasGrantedScope('全部就诊数据')) &&
    medicalRows.value.some(item => toRaw(item) === toRaw(row))
}
watch(() => previewVisible.value && !medicalRecordAllowed(previewRecord.value), invalid => {
  if (invalid) { previewVisible.value = false; previewRecord.value = null; previewSubject.value = null }
}, { flush: 'sync' })
function openMedicalRecord(row) {
  if (!medicalRecordAllowed(row)) {
    if (validProjectScope.value && activeMenu.value === 'medical') appendLog({ action: '查看', objectType: '权限校验', target: '病历', dataMode: '-', result: '拒绝', note: '病历身份、项目或授权范围不可确认' })
    return ElMessage.warning('病历不存在、所属项目或授权范围已变化')
  }
  previewRecord.value = row
  previewSubject.value = subjectProfiles.find(item => item.subject === row.subject)
  previewOpenedAt.value = nowText()
  previewVisible.value = true
  appendLog({
    action: '查看', objectType: row.recordType, target: `${row.subject} / ${row.title}`,
    dataMode: subjectDataMode.value + (row.watermarkRequired ? ' + 水印' : ''),
    note: '病历只读访问，无下载/打印入口'
  })
}

/* ================= 文件夹树：新建 / 重命名 / 删除 =================
 * 研究者文件夹与试验参与者文件夹共用这套逻辑，按当前菜单切换目标树与权限判据。
 * 全部操作都落在**树**上（递归查找 / 摘除），不再用平铺数组。 */

/** 当前可维护的树根数组（真实响应式数组，不是 filter 出来的副本 —— 否则 splice 改不到源数据） */
const editingRoots = computed(() => (activeMenu.value === 'subject' ? subjectFolders.value : investigatorFolders.value))
/** 当前选中的文件夹节点 */
const editingSelection = computed(() => (activeMenu.value === 'subject' ? selectedSubjectFolder.value : selectedInvestigatorFolder.value))
function folderWriteAllowed(kind) {
  if (!['subject', 'investigator'].includes(kind)) return false
  const subject = kind === 'subject'
  if (!validProjectScope.value || activeMenu.value !== kind || !visibleMenus.value.some(item => item.key === kind)) return false
  if (!(defaultRolePermissionKeys[role.value] || []).includes(`remote.${kind}.edit`)) return false
  if (subject) {
    const matches = subjectRows.filter(row => row.screenNo === selectedSubject.value)
    return !!profile.value?.canEditSubject && canAccessSubject.value && matches.length === 1 && matches[0].projectNo === workspaceProjectNo.value && accessibleSubjects.value.some(item => item.subject === selectedSubject.value)
  }
  return !!profile.value?.canEditInvestigator && canAccessInvestigator.value && !!isfRoot.value
}
const canEditInvestigator = computed(() => folderWriteAllowed('investigator'))
const canEditSubject = computed(() => folderWriteAllowed('subject'))
const canEditFolder = computed(() => activeMenu.value === 'subject' ? canEditSubject.value : canEditInvestigator.value)
const editingScope = computed(() => (activeMenu.value === 'subject' ? '试验参与者文件夹' : '研究者文件夹'))
const editingSubject = computed(() => (activeMenu.value === 'subject' ? selectedSubject.value : ''))
const readonlyTip = () => '当前项目、角色或授权不允许编辑此目录'

function isUniqueFolder(tree, folder) {
  if (!folder?.id) return false
  const matches = []
  walkFolders(tree, node => { if (String(node.id) === String(folder.id)) matches.push(node) })
  return matches.length === 1 && matches[0] === folder && (activeMenu.value !== 'subject' || folder.subject === selectedSubject.value)
}
function folderContext(node = null) {
  if (!folderWriteAllowed(activeMenu.value) || (node && !isUniqueFolder(editingRoots.value, node))) return null
  return { menu: activeMenu.value, project: workspaceProjectNo.value, role: role.value, simulatedRole: activeRole.value, subject: editingSubject.value,
    path: route.fullPath, roots: editingRoots.value, tree: JSON.stringify(editingRoots.value), node, authorization: JSON.stringify(activeAuthorization.value) }
}
function folderContextValid(context) {
  return !!context && folderWriteAllowed(activeMenu.value) && context.menu === activeMenu.value && context.project === workspaceProjectNo.value && context.role === role.value &&
    context.simulatedRole === activeRole.value && context.subject === editingSubject.value && context.path === route.fullPath && context.roots === editingRoots.value &&
    context.tree === JSON.stringify(editingRoots.value) && context.authorization === JSON.stringify(activeAuthorization.value) &&
    (!context.node || isUniqueFolder(editingRoots.value, context.node))
}

async function addFolder() {
  if (!folderWriteAllowed(activeMenu.value)) return ElMessage.warning(readonlyTip())
  if (!ensureRemoteAccess(editingScope.value)) return
  // 研究者文件夹的数据挂在文档管理的项目节点下；项目还没建 ISF 子树时无处可加
  if (activeMenu.value === 'investigator' && !isfRoot.value) {
    return ElMessage.warning('当前项目尚未建立研究者文件夹（ISF）目录，请在文档管理中先创建')
  }
  const parent = editingSelection.value
  const context = folderContext(parent)
  if (!context) return ElMessage.warning('目录不存在或标识不唯一')
  const value = await askText('新建子文件夹', parent ? `在「${parent.name}」下新建子文件夹` : '请输入文件夹名称')
  if (!value) return
  if (!folderContextValid(context) || editingSelection.value !== parent) return ElMessage.warning('项目、角色、授权或目录已变化，请重新操作')
  const node = {
    id: `${activeMenu.value === 'subject' ? 'SF' : 'IF'}-${Date.now()}`,
    name: value,
    nodeType: 'folder',
    category: activeMenu.value === 'subject' ? '试验参与者文件目录' : 'ISF 目录',
    updatedAt: nowText(),
    children: []
  }
  // 试验参与者文件夹的**每个节点**都要带 subject —— 拖拽移动时要靠它拦跨试验参与者
  if (activeMenu.value === 'subject') node.subject = selectedSubject.value
  if (parent) {
    parent.children = parent.children || []
    parent.children.push(node)
    parent.updatedAt = nowText()
  } else if (activeMenu.value === 'investigator') {
    isfRoot.value.children = isfRoot.value.children || []
    isfRoot.value.children.push(node)
  } else {
    editingRoots.value.push(node)
  }
  if (activeMenu.value === 'subject') selectedSubjectFolderId.value = node.id
  else selectedInvestigatorFolderId.value = node.id
  appendLog({
    action: '新增', objectType: editingScope.value,
    target: parent ? `${parent.name} / ${node.name}` : node.name,
    dataMode: '原文', note: '项目内目录维护（树形）'
  })
  ElMessage.success(`已新建文件夹「${node.name}」`)
}

async function renameFolder(node) {
  if (!folderWriteAllowed(activeMenu.value)) return ElMessage.warning(readonlyTip())
  if (!ensureRemoteAccess(editingScope.value)) return
  const context = folderContext(node)
  if (!context) return ElMessage.warning('目录不存在或标识不唯一')
  const old = node.name
  const value = await askText('重命名文件夹', '修改文件夹名称', node.name)
  if (!value || value === old) return
  if (!folderContextValid(context)) return ElMessage.warning('项目、角色、授权或目录已变化，请重新操作')
  node.name = value
  node.updatedAt = nowText()
  appendLog({
    action: '修改', objectType: editingScope.value,
    target: `${editingSubject.value ? editingSubject.value + ' / ' : ''}${old} → ${value}`,
    dataMode: '原文'
  })
}

async function deleteFolder(node) {
  if (!folderWriteAllowed(activeMenu.value)) return ElMessage.warning(readonlyTip())
  if (!ensureRemoteAccess(editingScope.value)) return
  const context = folderContext(node)
  if (!context) return ElMessage.warning('目录不存在或标识不唯一')
  const subs = (node.children || []).length
  const inner = countFiles(node)
  const detail = subs || inner ? `（连同 ${subs} 个子文件夹、${inner} 个文件）` : ''
  if (!await askConfirm(`确认删除「${node.name}」${detail}？`, '删除文件夹')) return
  if (!folderContextValid(context)) return ElMessage.warning('项目、角色、授权或目录已变化，请重新操作')
  detachFolder(editingRoots.value, node.id)
  const next = editingRoots.value[0]?.id || ''
  if (activeMenu.value === 'subject') selectedSubjectFolderId.value = next
  else selectedInvestigatorFolderId.value = next
  appendLog({ action: '删除', objectType: editingScope.value, target: node.name, dataMode: '原文', note: `连同 ${subs} 个子文件夹、${inner} 个文件` })
}

/* ⚠️ 这里**不提供「上传文件」**：2.1.8 的需求是「CRA/CRC 增删改项目内研究者文件目录」、
 *    「CRC 增删改项目内试验参与者文件目录」—— 管的是**目录（文件夹结构）**。
 *    文件本体由文档管理 / eISF / eTMF 侧产生，远程监查只做远程阅览与目录归位，
 *    不承担文件上传（原 addFile() 已删除，不要再加回来）。 */

/* ================= 拖拽：把文件移到其他文件夹 ================= */
const dragFile = ref(null)
const dragFileKind = ref('')
const dropTargetId = ref('')

/** 目标文件夹候选（按层级缩进），供「移动」下拉使用 */
function flattenOptions(nodes, depth = 0, out = []) {
  for (const node of nodes || []) {
    out.push({ id: node.id, label: `${'　'.repeat(depth)}${node.name}` })
    if (node.children?.length) flattenOptions(node.children, depth + 1, out)
  }
  return out
}
const investigatorMoveOptions = computed(() => flattenOptions(investigatorFolderTree.value))
const subjectMoveOptions = computed(() => flattenOptions(subjectFolderTree.value))

function fileCanEdit(kind) {
  if (kind === '研究者文件') return folderWriteAllowed('investigator')
  if (kind === '试验参与者文件') return folderWriteAllowed('subject')
  return false
}

/** 开始拖拽文件（行内文件名上按下即触发） */
function onFileDragStart(file, kind, event) {
  if (!fileCanEdit(kind)) {
    event?.preventDefault?.()
    return ElMessage.warning(readonlyTip())
  }
  if (!ensureRemoteAccess(kind === '研究者文件' ? '研究者文件夹' : '试验参与者文件夹')) {
    event?.preventDefault?.()
    return
  }
  dragFile.value = file
  dragFileKind.value = kind
  if (event?.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', file.id)
  }
}

function onFileDragEnd() {
  dragFile.value = null
  dragFileKind.value = ''
  dropTargetId.value = ''
}

/** 该文件夹能否接收当前拖拽的文件（试验参与者文件只允许在本试验参与者目录内移动） */
function canDropInto(node) {
  const file = dragFile.value
  if (!file || !node || !fileCanEdit(dragFileKind.value)) return false
  if (dragFileKind.value !== '试验参与者文件') return true
  return findOwnerOfFile(subjectFolderRows.value, file.id)?.subject === node.subject
}

function onFolderDragOver(node, event) {
  if (!canDropInto(node)) return
  // 原地拖回自己所在的文件夹：不给高亮、不 preventDefault，避免出现"能放但没变化"的误导
  if (findOwnerOfFile(currentDragTree(), dragFile.value?.id)?.id === node.id) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  dropTargetId.value = node.id
}

function onFolderDragLeave(node) {
  if (dropTargetId.value === node.id) dropTargetId.value = ''
}

function currentDragTree() {
  return dragFileKind.value === '试验参与者文件' ? subjectFolderRows.value : investigatorFolders.value
}

/**
 * 把文件移到目标文件夹（拖拽与「移动」下拉共用）
 * @returns {boolean} 是否真的移动了
 */
function moveFile(file, kind, target) {
  if (!file || !target) return false
  if (!fileCanEdit(kind)) { ElMessage.warning(readonlyTip()); return false }
  const tree = kind === '试验参与者文件' ? subjectFolderRows.value : investigatorFolders.value
  if (!isUniqueFolder(tree, target)) { ElMessage.warning('目标目录不存在或标识不唯一'); return false }
  const matches = []
  walkFolders(tree, folder => { for (const child of folder.children || []) if (child.nodeType === 'file' && String(child.id) === String(file.id)) matches.push(child) })
  if (!file.id || matches.length !== 1 || matches[0] !== file) { ElMessage.warning('文件不存在或标识不唯一'); return false }
  const from = findOwnerOfFile(tree, file.id)
  if (!from) return false
  if (from.id === target.id) { ElMessage.info(`「${file.name}」已经在该文件夹中`); return false }
  if (kind === '试验参与者文件' && target.subject !== from.subject) {
    ElMessage.warning('试验参与者文件只能在本试验参与者的目录内移动')
    return false
  }
  const moved = detachFile(tree, file.id)
  if (!moved) return false
  target.children = target.children || []
  target.children.push(moved)
  target.updatedAt = nowText()
  moved.updatedAt = nowText()
  moved.history = moved.history || []
  moved.history.unshift({
    time: nowText(),
    user: profile.value.user,
    action: `从「${from.name}」移动到「${target.name}」`
  })
  appendLog({
    action: '修改', objectType: kind,
    target: `${from.name} → ${target.name} / ${moved.name}`,
    dataMode: kind === '试验参与者文件' ? '原文' : '项目文件',
    note: '移动文件到其他文件夹'
  })
  ElMessage.success(`已将「${moved.name}」移动到「${target.name}」`)
  return true
}

async function onFolderDrop(node, event) {
  event?.preventDefault?.()
  const file = dragFile.value
  const kind = dragFileKind.value
  dropTargetId.value = ''
  if (!file || !node) return
  // ⚠️ `el-tree` 的 data 是 `folderTreeOf()` **裁剪过的副本**（只留文件夹层级 + fileCount），
  //    直接拿它当目标节点会把文件 push 进副本、原树不变 ⇒ 拖拽静默失效。
  //    必须按 id 回原树取真实节点。
  const tree = kind === '试验参与者文件' ? subjectFolderRows.value : investigatorFolders.value
  const target = findFolder(tree, node.id)
  if (target) moveFile(file, kind, target)
  onFileDragEnd()
}

/** 「移动」下拉：选中目标文件夹后调用 */
function moveFileVia(file, kind, targetId) {
  const tree = kind === '试验参与者文件' ? subjectFolderRows.value : investigatorFolders.value
  const target = findFolder(tree, targetId)
  if (target) moveFile(file, kind, target)
}

function fileViewAllowed(file, kind) {
  const subject = kind === '试验参与者文件'
  const menu = subject ? 'subject' : kind === '研究者文件' ? 'investigator' : ''
  if (!menu || !file || file.id == null || !validProjectScope.value || activeMenu.value !== menu || !visibleMenus.value.some(item => item.key === menu)) return false
  if (!hasRemoteAuthorization.value || !hasGrantedScope(subject ? '试验参与者文件夹' : '研究者文件夹')) return false
  if (subject) {
    const subjects = subjectRows.filter(row => row.screenNo === selectedSubject.value)
    if (!canAccessSubject.value || subjects.length !== 1 || subjects[0].projectNo !== workspaceProjectNo.value || !accessibleSubjects.value.some(item => item.subject === selectedSubject.value)) return false
  } else if (!canAccessInvestigator.value || !isfRoot.value) return false
  const tree = subject ? subjectFolderRows.value : investigatorFolders.value
  const selected = subject ? selectedSubjectFolder.value : selectedInvestigatorFolder.value
  if (!selected || !isUniqueFolder(tree, selected)) return false
  const matches = []
  walkFolders(tree, folder => { for (const child of folder.children || []) if (child.nodeType === 'file' && String(child.id) === String(file.id)) matches.push(child) })
  return matches.length === 1 && toRaw(matches[0]) === toRaw(file) && filesOf(selected).some(item => toRaw(item) === toRaw(file))
}
watch(() => filePreviewVisible.value && (filePreviewProject.value !== workspaceProjectNo.value || (filePreviewKind.value === '试验参与者文件' && filePreviewSubject.value !== selectedSubject.value) || !fileViewAllowed(filePreview.value, filePreviewKind.value)), invalid => {
  if (invalid) { filePreviewVisible.value = false; filePreview.value = null }
}, { flush: 'sync' })
watch(() => historyVisible.value && (!canViewHistory.value || !fileViewAllowed(historyFile.value, historyKind.value)), invalid => {
  if (invalid) { historyVisible.value = false; historyFile.value = null; historyItems.value = [] }
}, { flush: 'sync' })

function openFilePreview(file, kind) {
  if (!fileViewAllowed(file, kind)) {
    if (validProjectScope.value && ['investigator', 'subject'].includes(activeMenu.value)) appendLog({ action: '查看', objectType: '权限校验', target: '文件', dataMode: '-', result: '拒绝', note: '文件身份、目录或授权范围不可确认' })
    return ElMessage.warning('文件不存在、所属目录或授权范围已变化')
  }
  const requiredScope = kind === '试验参与者文件' ? '试验参与者文件夹' : '研究者文件夹'
  if (!ensureRemoteAccess(requiredScope)) return
  filePreview.value = file
  filePreviewKind.value = kind
  filePreviewProject.value = workspaceProjectNo.value
  filePreviewSubject.value = kind === '试验参与者文件' ? selectedSubject.value : ''
  filePreviewOpenedAt.value = nowText()
  filePreviewVisible.value = true
  appendLog({
    action: '查看', objectType: kind,
    target: kind === '试验参与者文件' ? `${selectedSubject.value} / ${file.name}` : file.name,
    dataMode: kind === '试验参与者文件' ? `${subjectDataMode.value} + 水印` : '项目文件 + 水印',
    note: '安全只读预览，无下载/打印入口'
  })
}
/* ⚠️ 这里**不提供文件的重命名 / 删除**（原 renameFile / deleteFile 已删除）：
 *    需求 2.1.8 的「增删改」对象是**文件目录**，文件本体由文档管理 / eISF / eTMF 侧维护。
 *    远程角色能改名或删除源文件属于控制漏洞，不要再加回来。 */
function openHistory(file, prefix = '') {
  const kind = activeMenu.value === 'subject' ? '试验参与者文件' : activeMenu.value === 'investigator' ? '研究者文件' : ''
  if (!canViewHistory.value || !fileViewAllowed(file, kind)) {
    if (validProjectScope.value && kind) appendLog({ action: '查看', objectType: '权限校验', target: '文件历史记录', dataMode: '-', result: '拒绝', note: '文件身份、目录或授权范围不可确认' })
    return ElMessage.warning('文件不存在、所属目录或授权范围已变化')
  }
  if (!ensureRemoteAccess('文件历史记录')) return
  historyFile.value = file; historyKind.value = kind
  historyTitle.value = prefix ? `${prefix} / ${file.name}` : file.name
  historyItems.value = file.history || []; historyVisible.value = true
  appendLog({ action: '查看', objectType: '文件历史记录', target: historyTitle.value, dataMode: subjectDataMode.value, note: '查看文件版本及操作历史' })
}

// 试验参与者文件夹的新建 / 重命名 / 删除 已与研究者文件夹统一到 addFolder / renameFolder / deleteFolder
// （按 activeMenu 切换目标树与权限判据），不再各写一份。
// 文件的上传 / 重命名 / 删除两边都不提供 —— 本模块只管目录，文件本体由文档管理侧维护。
function chooseSubject(subject) {
  if (!validProjectScope.value || !accessibleSubjects.value.some(item => item.subject === subject)) return
  const matches = subjectRows.filter(row => row.screenNo === subject)
  if (matches.length !== 1 || matches[0].projectNo !== workspaceProjectNo.value) return
  selectedSubject.value = subject
  selectedSubjectFolderId.value = subjectFolders.value.find(item => item.subject === subject)?.id || ''
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, applicationStatus })
const { draft: tableFilterDraft2, apply: confirmTableFilters2 } = useFilterDraft({ medicalKeyword, medicalSubject, medicalType })
const { draft: tableFilterDraft3, apply: confirmTableFilters3 } = useFilterDraft({ logKeyword, logAction, logRole })
</script>

<template>
  <div class="remote-monitoring-page remote-v218-page">
    <div class="remote-v218-shell">
      <Teleport defer to="#ctms-submenu-target">
      <aside class="remote-side-menu">
        <div class="remote-side-title">
          <div class="remote-side-mark"><el-icon><Monitor /></el-icon></div>
          <div><b>2.1.8 远程监查</b><span>Remote Monitoring</span></div>
        </div>
        <button v-for="item in visibleMenus" :key="item.key" class="remote-side-item" :class="{ active: activeMenu === item.key }" @click="activeMenu = item.key">
          <el-icon><component :is="item.icon" /></el-icon><div><b>{{ item.label }}</b><span>{{ item.desc }}</span></div>
        </button>

      </aside>
      </Teleport>

      <PageFrame v-if="!menuAccessible && !applicationVisible">
        <PageHeader title="远程监查" />
        <el-empty description="当前角色无权访问此页面" />
      </PageFrame>
      <PageFrame v-if="openedMenu === activeMenu" v-show="menuAccessible && !applicationVisible" :inert="!menuAccessible || undefined" class="remote-v218-main">
        <PageHeader :title="activeMenuMeta.label">
          <template #description>{{ activeMenuMeta.desc }}。当前为前端模拟，展示权限、脱敏、时间窗、水印和操作记录流程。</template>
          <template #actions><div class="remote-role-switch"><span>模拟当前登录角色</span><el-select v-model="activeRole" style="width:190px"><el-option v-for="item in Object.keys(roleProfiles)" :key="item" :label="`${item} · ${roleProfiles[item].user}`" :value="item" /></el-select></div></template>
        </PageHeader>
        <div class="ctms-remote-safety"><el-icon><Lock /></el-icon> 安全阅览模式：只读 · 水印 · 留痕</div>

        <div class="remote-auth-strip" :class="{ internal: validProjectScope && activeRole === 'CRC', missing: !validProjectScope || (activeRole !== 'CRC' && !activeAuthorization) }">
          <el-icon><Key /></el-icon>
          <template v-if="!validProjectScope">
            <div><b>当前项目无法确认</b><span>项目不存在或编号不唯一，远程访问已暂停。</span></div><el-tag type="danger" effect="plain">禁止访问</el-tag>
          </template>
          <template v-else-if="activeRole === 'CRC'">
            <div><b>CRC 项目内文件维护角色</b><span>可维护研究者文件夹、试验参与者文件夹；不具备远程病历查阅权限。</span></div><el-tag type="primary" effect="plain">项目角色</el-tag>
          </template>
          <template v-else-if="activeAuthorization">
            <div><b>{{ activeAuthorization.requestNo }} · {{ activeAuthorization.type }}授权有效</b><span>{{ activeAuthorization.accessStart }} ~ {{ activeAuthorization.accessEnd }} · {{ activeAuthorization.timeWindow }} · {{ activeAuthorization.masking }}</span></div><el-tag type="success" effect="plain">授权有效</el-tag>
          </template>
          <template v-else>
            <div><b>当前角色无有效远程授权</b><span>病历及远程文件访问将被拒绝，请先完成监查/稽查申请与授权。</span></div><el-tag type="danger" effect="plain">禁止访问</el-tag>
          </template>
        </div>

        <section v-if="activeMenu === 'overview'" class="remote-v218-content remote-overview-content">
          <div class="remote-stats-row">
            <div v-for="item in stats" :key="item.label" class="remote-stat-card"><div><span>{{ item.label }}</span><b>{{ item.value }}</b><small>{{ item.note }}</small></div><el-icon><component :is="item.icon" /></el-icon></div>
          </div>
          <div class="remote-overview-grid">
            <div class="remote-panel">
              <div class="remote-panel-head"><div><b>角色权限分级</b><span>试验参与者文件夹与病历权限按角色强制隔离</span></div><el-tag type="info" effect="plain">RBAC</el-tag></div>
              <TableScrollRegion label="远程监查角色权限">
              <el-table data-ctms-table-id="e61c53ed-1" :data="roleRows" border size="small" class="project-display-table">
                <el-table-column prop="role" label="角色" width="110"><template #default="scope"><b>{{ scope.row.role }}</b></template></el-table-column>
                <el-table-column prop="medicalRecord" label="病历查看" min-width="175"><template #default="scope"><el-tag :type="permissionTag(scope.row.medicalRecord)" size="small" effect="plain">{{ scope.row.medicalRecord }}</el-tag></template></el-table-column>
                <el-table-column prop="investigatorFolder" label="研究者文件夹" min-width="150" />
                <el-table-column prop="subjectFolder" label="试验参与者文件夹" min-width="210" />
                <el-table-column label="时间范围" width="150"><template #default="scope">{{ scope.row.allVisits ? '全部就诊数据' : '临床试验期间' }}</template></el-table-column>
              </el-table>
              </TableScrollRegion>
            </div>
            <div class="remote-panel">
              <div class="remote-panel-head"><div><b>安全控制</b><span>系统级强制策略</span></div><el-tag type="success" effect="plain">6 / 6 已启用</el-tag></div>
              <div class="security-control-list"><div v-for="item in securityControls" :key="item.key"><el-icon><CircleCheck /></el-icon><div><b>{{ item.name }}</b><span>{{ item.description }}</span></div><el-tag type="success" size="small" effect="plain">{{ item.status }}</el-tag></div></div>
            </div>
          </div>
          <div class="remote-panel current-role-card">
            <div class="remote-panel-head"><div><b>当前角色：{{ activeRole }} · {{ profile.user }}</b><span>{{ profile.description }}的实际系统行为</span></div><el-button type="primary" @click="activeMenu = activeRole === 'CRC' ? 'subject' : 'medical'">进入可用功能</el-button></div>
            <div class="current-role-permissions"><div><span>病历</span><b>{{ profile.medicalRecord }}</b></div><div><span>研究者文件夹</span><b>{{ profile.investigatorFolder }}</b></div><div><span>试验参与者文件夹</span><b>{{ profile.subjectFolder }}</b></div><div><span>历史记录</span><b>{{ profile.history }}</b></div></div>
          </div>
        </section>

        <!-- 远程访视监查工作台 -->
        <section v-else-if="activeMenu === 'visits'" class="remote-v218-content remote-visits-content">
          <RemoteMonitoringWorkbench :active-role="activeRole" :applications="applications" />
        </section>

        <section v-else-if="activeMenu === 'applications'" class="remote-v218-content">
          <div class="remote-panel full-height-panel">
            <div class="remote-panel-head toolbar-head"><div><b>远程监查 / 稽查申请</b><span>共 {{ applicationRows.length }} 条</span></div><div class="remote-toolbar-actions ctms-filter-strip"><el-input v-model="tableFilterDraft.keyword" clearable :prefix-icon="Search" placeholder="申请编号 / 项目 / 申请人" style="width:260px" /><el-select v-model="tableFilterDraft.applicationStatus" clearable placeholder="授权状态" style="width:120px"><el-option v-for="item in ['待审批','有效','已终止','已撤回']" :key="item" :label="item" :value="item" /></el-select><el-button type="primary" @click="confirmTableFilters">确定</el-button><el-button v-if="applicationEditAllowed" type="primary" :icon="Plus" @click="openApplication">新建申请</el-button></div></div>
            <TableScrollRegion class="list-table-scroll" label="远程监查申请"><el-table data-ctms-table-id="e61c53ed-2" :data-ctms-table-variant="activeRole" :data="pagedApplicationRows" border stripe size="small" height="100%" class="project-display-table">
              <el-table-column prop="requestNo" label="申请编号" width="150" fixed="left" /><el-table-column prop="type" label="申请类型" width="105" /><el-table-column label="研究中心" min-width="170" show-overflow-tooltip><template #default="scope">{{ scope.row.siteNo }} / {{ scope.row.siteName }}</template></el-table-column><el-table-column prop="applicant" label="申请人" width="110" /><el-table-column prop="requestedRole" label="分配角色" width="115" /><el-table-column label="试验参与者范围" min-width="170" show-overflow-tooltip><template #default="scope">{{ scope.row.subjects.join(' / ') }}</template></el-table-column><el-table-column label="授权范围" min-width="250" show-overflow-tooltip><template #default="scope">{{ scope.row.scope.join(' / ') }}</template></el-table-column><el-table-column label="数据策略" width="180"><template #default="scope"><div class="table-two-line"><b>{{ scope.row.masking }}</b><span>{{ scope.row.timeWindow }}</span></div></template></el-table-column><el-table-column label="授权期限" width="205" fixed="right"><template #default="scope"><div class="table-two-line"><b>{{ scope.row.accessStart }}</b><span>至 {{ scope.row.accessEnd }}</span></div></template></el-table-column><el-table-column prop="status" label="状态" width="90" fixed="right"><template #default="scope"><el-tag :type="statusType(scope.row.status)" size="small" effect="plain">{{ scope.row.status }}</el-tag></template></el-table-column>
              <el-table-column label="操作" width="170" fixed="right"><template #default="scope"><template v-if="canApprove(scope.row)"><el-button type="primary" text   @click="approveApplication(scope.row)">审批授权</el-button><el-button type="primary" text   @click="withdrawApplication(scope.row)">撤回</el-button></template><el-button type="primary" text v-else-if="canTerminate(scope.row)"   @click="terminateApplication(scope.row)">终止</el-button><span v-else class="op-none">—</span></template></el-table-column>
            </el-table></TableScrollRegion><PaginationScrollRegion label="授权申请">
      <el-pagination v-model:current-page="applicationPage" v-model:page-size="applicationPageSize" :page-sizes="[10, 20, 50, 100]" :total="applicationRows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
          </div>
        </section>

        <section v-else-if="activeMenu === 'medical'" class="remote-v218-content">
          <div v-if="!profile.canViewMedical" class="permission-block"><el-icon><Lock /></el-icon><b>当前角色无远程病历查看权限</b><p>CRC 负责项目内文件维护；病历远程查阅需要 CRA、质控管理员或国家局监察员授权。</p></div>
          <div v-else-if="!activeAuthorization" class="permission-block"><el-icon><Lock /></el-icon><b>远程访问授权已失效</b><p>当前角色没有处于有效期内的监查/稽查授权，病历列表和阅览功能已锁定。</p></div>
          <div v-else-if="!canAccessMedicalByScope" class="permission-block"><el-icon><Lock /></el-icon><b>当前授权未包含所选病历权限</b><p>申请审批结果会实际控制脱敏/非脱敏病历的可见范围，而不是只按角色展示。</p></div>
          <div v-else class="remote-panel full-height-panel">
            <div class="remote-panel-head toolbar-head"><div><b>试验参与者病历安全阅览</b><span>共 {{ medicalRows.length }} 条</span></div><div class="remote-toolbar-actions ctms-filter-strip"><el-input v-model="tableFilterDraft2.medicalKeyword" clearable :prefix-icon="Search" placeholder="病历标题 / 科室 / 来源" style="width:245px" /><el-select v-model="tableFilterDraft2.medicalSubject" clearable placeholder="试验参与者" style="width:120px"><el-option v-for="item in accessibleSubjects" :key="item.subject" :label="item.subject" :value="item.subject" /></el-select><el-select v-model="tableFilterDraft2.medicalType" clearable placeholder="记录类型" style="width:125px"><el-option v-for="item in [...new Set(medicalRecords.map(i => i.recordType))]" :key="item" :label="item" :value="item" /></el-select><el-button type="primary" @click="confirmTableFilters2">确定</el-button><el-switch v-if="activeRole === '质控管理员'" v-model="rawMode" inline-prompt active-text="原文" inactive-text="脱敏" @change="handleRawModeChange" /><el-tag v-else :type="activeRole === 'CRA' ? 'success' : 'warning'" effect="plain">{{ activeRole === 'CRA' ? '强制脱敏' : '非脱敏' }}</el-tag></div></div>
            <div class="medical-scope-banner"><el-icon><Clock /></el-icon><div><b>{{ profile.allVisits ? '国家局核查：显示试验参与者全部就诊数据' : '时间窗限制：仅显示临床试验期间数据' }}</b><span v-if="!profile.allVisits">试验前/试验后的普通就诊记录不会出现在 CRA / 质控管理员列表中。</span><span v-else>国家局专门授权例外，可核查试验参与者试验期外就诊数据。</span></div><el-tag :type="profile.allVisits ? 'warning' : 'success'" effect="plain">{{ medicalRows.length }} 条可见</el-tag></div>
            <TableScrollRegion class="list-table-scroll" label="病历安全阅览"><el-table data-ctms-table-id="e61c53ed-3" :data-ctms-table-variant="activeRole" :data="pagedMedicalRows" border stripe size="small" height="100%" class="project-display-table">
              <el-table-column prop="visitDate" label="就诊日期" width="108" fixed="left" /><el-table-column prop="subject" label="试验参与者" width="105" fixed="left" /><el-table-column label="姓名" width="90"><template #default="scope">{{ activeRole === 'CRA' || (!rawMode && activeRole !== '国家局监察员') ? subjectProfiles.find(i=>i.subject===scope.row.subject)?.maskedName : subjectProfiles.find(i=>i.subject===scope.row.subject)?.name }}</template></el-table-column><el-table-column prop="encounterType" label="就诊类型" width="90" /><el-table-column prop="department" label="科室" width="105" /><el-table-column prop="recordType" label="记录类型" width="120" /><el-table-column prop="title" label="病历/报告" min-width="230" show-overflow-tooltip /><el-table-column prop="source" label="来源" width="95" /><el-table-column label="数据范围" width="125" fixed="right"><template #default="scope"><el-tag :type="inTrialWindowOf(scope.row) ? 'success' : 'warning'" size="small" effect="plain">{{ inTrialWindowOf(scope.row) ? '试验期间' : '试验期外' }}</el-tag></template></el-table-column><el-table-column label="保护" width="115" fixed="right"><template #default="scope"><span class="security-badges"><el-tag size="small" effect="plain">只读</el-tag><el-tag v-if="scope.row.watermarkRequired" size="small" type="info" effect="plain">水印</el-tag></span></template></el-table-column><el-table-column label="操作" width="90" fixed="right"><template #default="scope"><el-button type="primary" text   :icon="View" :aria-label="`阅览 ${scope.row.subject} 的 ${scope.row.title}（${scope.row.visitDate}，记录 ${scope.row.id}）`" @click="openMedicalRecord(scope.row)">阅览</el-button></template></el-table-column>
            </el-table></TableScrollRegion><PaginationScrollRegion label="病历阅览">
      <el-pagination v-model:current-page="medicalPage" v-model:page-size="medicalPageSize" :page-sizes="[10, 20, 50, 100]" :total="medicalRows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
          </div>
        </section>

        <section v-else-if="activeMenu === 'investigator'" class="remote-v218-content">
          <div v-if="!canAccessInvestigator" class="permission-block"><el-icon><Lock /></el-icon><b>当前未获研究者文件夹权限</b><p>远程角色必须在有效授权中明确包含“研究者文件夹”；CRC 项目内角色可直接维护。</p></div>
          <div v-else class="remote-file-workspace">
            <div class="remote-folder-pane remote-panel">
              <div class="remote-panel-head"><div><b>研究者文件目录</b><span>目录维护同时受当前角色和模拟授权限制</span></div></div>
              <div v-if="canEditInvestigator" class="rf-tree-hint">
                <el-icon><Rank /></el-icon>把右侧「文件名」拖到左侧文件夹即可移动；也可用行内「移动」
              </div>
              <div class="folder-tree">
                <el-tree
                  :data="investigatorFolderTree"
                  node-key="id"
                  :props="{ label: 'name', children: 'children' }"
                  :expand-on-click-node="false"
                  default-expand-all
                  highlight-current
                  :current-node-key="selectedInvestigatorFolderId"
                  empty-text="本项目暂无研究者文件夹（ISF）目录"
                  @node-click="data => (selectedInvestigatorFolderId = data.id)"
                >
                  <template #default="{ data }">
                    <div
                      class="rf-node"
                      :class="{ 'rf-node-drop': dropTargetId === data.id }"
                      @dragover="onFolderDragOver(data, $event)"
                      @dragleave="onFolderDragLeave(data)"
                      @drop="onFolderDrop(data, $event)"
                    >
                      <el-icon class="rf-node-icon"><Folder /></el-icon>
                      <b>{{ data.name }}</b>
                      <span>{{ data.fileCount }} 个文件</span>
                    </div>
                  </template>
                </el-tree>
              </div>
              <div v-if="canEditInvestigator" class="remote-folder-actions">
                <el-button size="small" :icon="Plus" @click="addFolder()">新建子目录</el-button>
                <el-button size="small" :disabled="!selectedInvestigatorFolder" @click="renameFolder(selectedInvestigatorFolder)">重命名</el-button>
                <el-button size="small" type="danger" plain :disabled="!selectedInvestigatorFolder" @click="deleteFolder(selectedInvestigatorFolder)">删除</el-button>
              </div>
            </div>
            <div class="remote-panel file-list-panel">
              <div class="remote-panel-head toolbar-head">
                <div>
                  <b>{{ selectedInvestigatorFolder?.name || '请选择文件夹' }}</b>
                  <span v-if="investigatorBreadcrumb" class="rf-breadcrumb">{{ investigatorBreadcrumb }}</span>
                  <span>共 {{ investigatorFileRows.length }} 条</span>
                </div>
                <span class="rf-no-upload">文件由文档管理同步 · 此处不提供上传</span>
              </div>
              <TableScrollRegion class="list-table-scroll" label="研究者文件">
                <el-table data-ctms-table-id="e61c53ed-4" :data-ctms-table-variant="JSON.stringify([activeRole, selectedInvestigatorFolderId])" :data="pagedInvestigatorFileRows" border stripe size="small" class="project-display-table" height="100%">
                  <el-table-column label="文件名" min-width="250">
                    <template #default="scope">
                      <!-- 拖拽源：整格文件名可拖到左侧任意文件夹 -->
                      <span
                        class="rf-file-name"
                        :class="{ 'rf-draggable': canEditInvestigator }"
                        :draggable="canEditInvestigator"
                        @dragstart="onFileDragStart(scope.row, '研究者文件', $event)"
                        @dragend="onFileDragEnd"
                      >{{ scope.row.name }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column prop="version" label="版本" width="66" />
                  <el-table-column prop="owner" label="维护人" width="80" />
                  <el-table-column prop="updatedAt" label="更新时间" width="140" />
                  <el-table-column label="操作" width="190" fixed="right">
                    <template #default="scope">
                      <div class="rf-action-identity">{{ scope.row.name }} · {{ scope.row.id }}<span v-if="scope.row.voided"> · 已作废</span></div>
                      <el-button type="primary" text   :icon="View" :aria-label="`查看研究者文件 ${scope.row.name}（${scope.row.id}）`" @click="openFilePreview(scope.row,'研究者文件')">查看</el-button>
                      <el-button type="primary" text v-if="canViewHistory"   :aria-label="`查看研究者文件 ${scope.row.name} 的历史（${scope.row.id}）`" @click="openHistory(scope.row, selectedInvestigatorFolder.name)">历史</el-button>
                      <!-- 只有「移动」是目录维护动作；文件的重命名/删除属文件本体操作，本模块不提供 -->
                      <el-dropdown v-if="canEditInvestigator" trigger="click" @command="id => moveFileVia(scope.row, '研究者文件', id)">
                        <el-button type="primary" text   :aria-label="`移动研究者文件 ${scope.row.name}（${scope.row.id}）`">移动</el-button>
                        <template #dropdown>
                          <el-dropdown-menu>
                            <el-dropdown-item v-for="opt in investigatorMoveOptions" :key="opt.id" :command="opt.id">{{ opt.label }}</el-dropdown-item>
                          </el-dropdown-menu>
                        </template>
                      </el-dropdown>
                    </template>
                  </el-table-column>
                </el-table>
              </TableScrollRegion>
              <PaginationScrollRegion label="研究者文件">
      <el-pagination v-model:current-page="investigatorFilePage" v-model:page-size="investigatorFilePageSize" :page-sizes="[10, 20, 50, 100]" :total="investigatorFileRows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
            </div>
          </div>
        </section>

        <section v-else-if="activeMenu === 'subject'" class="remote-v218-content">
          <div v-if="!canAccessSubject" class="permission-block"><el-icon><Lock /></el-icon><b>当前未获试验参与者文件夹权限</b><p>远程角色必须在有效授权中明确包含“试验参与者文件夹”；CRC 项目内角色仍可维护本站点文件。</p></div>
          <template v-else>
            <div class="subject-permission-banner"><el-icon><Lock /></el-icon><div><b>{{ activeRole }}：{{ profile.subjectFolder }}</b><span>当前展示模式：{{ subjectDataMode }}。{{ canEditSubject ? '可增删改目录（原始文件阅览）。' : '仅只读查阅，不提供下载入口。' }}所有试验参与者文件查阅都会写入操作日志。</span></div><el-switch v-if="activeRole === '质控管理员'" v-model="rawMode" inline-prompt active-text="原文" inactive-text="脱敏" /></div>
            <div class="remote-subject-workspace">
              <div class="subject-list-pane remote-panel"><div class="remote-panel-head"><div><b>试验参与者</b><span>项目 {{ workspaceProjectNo || '—' }} · 按授权范围过滤</span></div></div><el-button v-for="subject in accessibleSubjects" :key="subject.subject" text class="remote-subject-select" :class="{active:selectedSubject===subject.subject}" :aria-pressed="selectedSubject === subject.subject" @click="chooseSubject(subject.subject)"><span class="remote-subject-identity"><b>{{ subject.subject }}</b><span>{{ subjectDataMode === '脱敏' ? subject.maskedName : subject.name }}</span></span><small>{{ subject.trialStart }} ~ {{ subject.trialEnd }}</small></el-button></div>
              <div class="remote-folder-pane remote-panel">
                <div class="remote-panel-head"><div><b>试验参与者文件目录</b><span>{{ selectedSubject }}</span></div></div>
                <div v-if="canEditSubject" class="rf-tree-hint">
                  <el-icon><Rank /></el-icon>拖动右侧文件名或使用行内「移动」选择目标文件夹，仅限本试验参与者目录内
                </div>
                <div class="folder-tree">
                  <el-tree
                    :data="subjectFolderTree"
                    node-key="id"
                    :props="{ label: 'name', children: 'children' }"
                    :expand-on-click-node="false"
                    default-expand-all
                    highlight-current
                    :current-node-key="selectedSubjectFolderId"
                    empty-text="该试验参与者暂无文件目录"
                    @node-click="data => (selectedSubjectFolderId = data.id)"
                  >
                    <template #default="{ data }">
                      <div
                        class="rf-node"
                        :class="{ 'rf-node-drop': dropTargetId === data.id }"
                        @dragover="onFolderDragOver(data, $event)"
                        @dragleave="onFolderDragLeave(data)"
                        @drop="onFolderDrop(data, $event)"
                      >
                        <el-icon class="rf-node-icon"><Folder /></el-icon>
                        <b>{{ data.name }}</b>
                        <span>{{ data.fileCount }} 个文件</span>
                      </div>
                    </template>
                  </el-tree>
                </div>
                <div v-if="canEditSubject" class="remote-folder-actions">
                  <el-button size="small" :icon="Plus" @click="addFolder()">新建子目录</el-button>
                  <el-button size="small" :disabled="!selectedSubjectFolder" @click="renameFolder(selectedSubjectFolder)">重命名</el-button>
                  <el-button size="small" type="danger" plain :disabled="!selectedSubjectFolder" @click="deleteFolder(selectedSubjectFolder)">删除</el-button>
                </div>
              </div>
              <div class="remote-panel file-list-panel">
                <div class="remote-panel-head toolbar-head">
                  <div>
                    <b>{{ selectedSubjectFolder?.name || '请选择文件夹' }}</b>
                    <span v-if="subjectBreadcrumb" class="rf-breadcrumb">{{ selectedSubject }} / {{ subjectBreadcrumb }}</span>
                    <span>共 {{ subjectFileRows.length }} 条</span>
                  </div>
                  <span class="rf-no-upload">文件由文档管理同步 · 此处不提供上传</span>
                </div>
                <TableScrollRegion class="list-table-scroll" label="试验参与者文件">
                  <el-table data-ctms-table-id="e61c53ed-5" :data-ctms-table-variant="JSON.stringify([activeRole, selectedSubject, selectedSubjectFolderId])" :data="pagedSubjectFileRows" border stripe size="small" class="project-display-table" height="100%">
                    <el-table-column label="文件名" width="230" fixed="left">
                      <template #default="scope">
                        <span
                          class="rf-file-name"
                          :class="{ 'rf-draggable': canEditSubject }"
                          :draggable="canEditSubject"
                        @dragstart="onFileDragStart(scope.row, '试验参与者文件', $event)"
                        @dragend="onFileDragEnd"
                      >{{ scope.row.name }}</span>
                      <!-- 作废的源文件记录仍保留（源文件不做物理删除），阅览侧显式标出 -->
                      <span v-if="scope.row.voided" class="rf-void-tag">已作废</span>
                    </template>
                    </el-table-column>
                    <el-table-column prop="category" label="类型" width="100" />
                    <el-table-column prop="version" label="版本" width="66" />
                    <el-table-column prop="owner" label="维护人" width="78" />
                    <el-table-column prop="updatedAt" label="更新时间" width="140" />
                    <el-table-column label="数据" width="76" fixed="right"><template #default><el-tag :type="subjectDataMode==='脱敏'?'success':'warning'" size="small" effect="plain">{{ subjectDataMode }}</el-tag></template></el-table-column>
                    <el-table-column label="操作" width="190" fixed="right">
                      <template #default="scope">
                        <div class="rf-action-identity">{{ scope.row.name }} · {{ scope.row.id }}<span v-if="scope.row.voided"> · 已作废</span></div>
                        <el-button type="primary" text   :icon="View" :aria-label="`查看 ${selectedSubject} 的文件 ${scope.row.name}（${scope.row.id}）`" @click="openFilePreview(scope.row,'试验参与者文件')">查看</el-button>
                        <el-button type="primary" text v-if="canViewHistory"   :aria-label="`查看 ${selectedSubject} 的文件 ${scope.row.name} 的历史（${scope.row.id}）`" @click="openHistory(scope.row, `${selectedSubject} / ${selectedSubjectFolder.name}`)">历史</el-button>
                        <!-- 同上：只有「移动」是目录维护动作 -->
                        <el-dropdown v-if="canEditSubject" trigger="click" @command="id => moveFileVia(scope.row, '试验参与者文件', id)">
                          <el-button type="primary" text   :aria-label="`移动 ${selectedSubject} 的文件 ${scope.row.name}（${scope.row.id}）`">移动</el-button>
                          <template #dropdown>
                            <el-dropdown-menu>
                              <el-dropdown-item v-for="opt in subjectMoveOptions" :key="opt.id" :command="opt.id">{{ opt.label }}</el-dropdown-item>
                            </el-dropdown-menu>
                          </template>
                        </el-dropdown>
                      </template>
                    </el-table-column>
                  </el-table>
                </TableScrollRegion>
                <PaginationScrollRegion label="参与者文件">
      <el-pagination v-model:current-page="subjectFilePage" v-model:page-size="subjectFilePageSize" :page-sizes="[10, 20, 50, 100]" :total="subjectFileRows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
              </div>
            </div>
          </template>
        </section>

        <section v-else-if="activeMenu === 'logs'" class="remote-v218-content">
          <div class="remote-panel full-height-panel"><div class="remote-panel-head toolbar-head"><div><b>操作留痕 / Audit Trail</b><span>共 {{ visibleLogs.length }} 条</span></div><div class="remote-toolbar-actions ctms-filter-strip"><el-input v-model="tableFilterDraft3.logKeyword" clearable :prefix-icon="Search" placeholder="文件 / 病历 / 授权编号" style="width:250px" /><el-select v-model="tableFilterDraft3.logAction" clearable placeholder="操作" style="width:100px"><el-option v-for="item in ['查看','新增','修改','删除']" :key="item" :label="item" :value="item" /></el-select><el-select v-if="['质控管理员','国家局监察员'].includes(activeRole)" v-model="tableFilterDraft3.logRole" clearable placeholder="角色" style="width:120px"><el-option v-for="item in Object.keys(roleProfiles)" :key="item" :label="item" :value="item" /></el-select><el-button type="primary" @click="confirmTableFilters3">确定</el-button><el-tooltip content="当前为前端会话演示记录，刷新后重置，不具备真实防篡改能力" placement="top"><el-tag type="info" effect="plain">会话模拟留痕</el-tag></el-tooltip></div></div><el-alert title="当前为前端会话演示记录，刷新后重置，不具备真实防篡改能力。" type="info" :closable="false" show-icon /><TableScrollRegion class="list-table-scroll" label="远程操作留痕"><el-table data-ctms-table-id="e61c53ed-6" :data-ctms-table-variant="activeRole" :data="pagedVisibleLogs" border stripe size="small" height="100%" class="project-display-table"><el-table-column prop="time" label="监查/操作时间" width="160" fixed="left" /><el-table-column prop="project" label="项目" min-width="170" show-overflow-tooltip /><el-table-column prop="requestNo" label="授权编号" width="150" /><el-table-column prop="user" label="用户" width="120" /><el-table-column prop="role" label="角色" width="105" /><el-table-column prop="action" label="动作" width="76"><template #default="scope"><el-tag :type="scope.row.action==='删除'?'danger':scope.row.action==='新增'?'success':scope.row.action==='修改'?'warning':'info'" size="small" effect="plain">{{ scope.row.action }}</el-tag></template></el-table-column><el-table-column prop="objectType" label="对象类型" width="135" /><el-table-column prop="target" label="对象/文件" min-width="260" show-overflow-tooltip /><el-table-column label="修改前" min-width="150" show-overflow-tooltip><template #default="scope"><span v-if="scope.row.before" class="at-before">{{ scope.row.before }}</span><span v-else class="at-empty">—</span></template></el-table-column><el-table-column label="修改后" min-width="150" show-overflow-tooltip><template #default="scope"><span v-if="scope.row.after" class="at-after">{{ scope.row.after }}</span><span v-else class="at-empty">—</span></template></el-table-column><el-table-column prop="dataMode" label="数据模式" width="135" /><el-table-column prop="ip" label="来源IP" width="120" /><el-table-column prop="result" label="结果" width="72" /><el-table-column prop="note" label="说明" min-width="210" show-overflow-tooltip /></el-table></TableScrollRegion><PaginationScrollRegion label="远程操作留痕">
      <el-pagination v-model:current-page="logPage" v-model:page-size="logPageSize" :page-sizes="[10, 20, 50, 100]" :total="visibleLogs.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion></div>
        </section>
      </PageFrame>
      <PageFrame kind="workspace" v-if="applicationVisible" class="remote-application-page">
      <PageHeader title="远程监查 / 稽查申请"><template #back><PageBackButton @click="closeApplication">返回监查申请</PageBackButton></template></PageHeader>
      <template v-if="applicationCurrent">
      <el-alert title="本申请和授权仅在前端会话中模拟，未连接真实授权系统；刷新后重置。模拟流程按角色授予范围，并支持终止。" type="info" :closable="false" show-icon class="remote-form-alert" />
      <el-form label-width="112px" class="remote-create-form">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="申请类型"><el-select v-model="applicationForm.type" style="width:100%"><el-option label="远程监查" value="远程监查" /><el-option label="远程稽查" value="远程稽查" /><el-option label="国家局核查" value="国家局核查" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="申请角色"><el-select v-model="applicationForm.requestedRole" style="width:100%"><el-option label="CRA" value="CRA" /><el-option label="质控管理员" value="质控管理员" /><el-option label="国家局监察员" value="国家局监察员" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="研究中心"><el-input v-model="applicationForm.siteName" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="申请人"><el-input v-model="applicationForm.applicant" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="试验参与者范围"><el-select v-model="applicationForm.subjects" multiple collapse-tags style="width:100%"><el-option v-for="item in [...applicationSubjects, '全部试验参与者']" :key="item" :label="item" :value="item" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="授权开始"><el-input v-model="applicationForm.accessStart" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="授权结束"><el-input v-model="applicationForm.accessEnd" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="申请权限"><el-checkbox-group v-model="applicationForm.scope"><el-checkbox v-for="item in roleScopes[applicationForm.requestedRole]" :key="item" :label="item" :value="item" /></el-checkbox-group></el-form-item>
        <el-form-item label="申请原因"><el-input v-model="applicationForm.reason" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="系统约束"><div class="application-constraint-line"><el-tag effect="plain">只读病历</el-tag><el-tag effect="plain">禁下载/打印</el-tag><el-tag effect="plain">动态水印</el-tag><el-tag effect="plain">全程留痕</el-tag><el-tag v-if="applicationForm.requestedRole !== '国家局监察员'" effect="plain">试验时间窗</el-tag></div></el-form-item>
      </el-form>
      </template>
      <div class="remote-application-actions"><el-button @click="closeApplication">返回</el-button><el-button v-if="applicationCurrent" type="primary" @click="submitApplication">提交申请</el-button></div>
      <el-empty v-if="!applicationCurrent" :description="applicationProject ? '项目或角色已变化，草稿已保留；恢复原上下文后可继续，或返回重新打开。' : '当前项目无法确认或无权申请'" />
      </PageFrame>
    </div>

    <el-dialog v-model="previewVisible" width="980px" top="5vh" append-to-body destroy-on-close class="record-preview-dialog">
      <template #header><div class="secure-review-title"><el-icon><Lock /></el-icon><div><b>试验参与者病历安全阅览</b><span>{{ previewRecord?.subject }} · {{ previewRecord?.title }} · {{ activeRole }}</span></div></div></template>
      <div v-if="previewRecord && previewSubject" class="record-preview-shell">
        <div class="secure-access-banner"><el-icon><Warning /></el-icon><div><b>只读阅览 · 禁止下载/打印 · 动态水印 · 操作留痕</b><span>水印用于在截图、拍照等情况下追溯登录用户；当前数据模式：{{ previewMasked ? '脱敏' : '非脱敏' }}。</span></div><el-tag :type="previewMasked ? 'success' : 'warning'" effect="plain">{{ previewMasked ? '脱敏' : '非脱敏' }}</el-tag></div>
        <div class="record-paper">
          <div class="record-watermarks" aria-hidden="true"><span v-for="n in 9" :key="n">{{ previewWatermark }}</span></div>
          <div class="record-paper-head"><div><h3>{{ previewRecord.title }}</h3><span>{{ previewRecord.source }} · {{ previewRecord.visitDate }} · {{ previewRecord.encounterType }} · {{ previewRecord.department }}</span></div><el-tag type="info" effect="plain">READ ONLY</el-tag></div>
          <div class="record-patient-grid"><div><span>试验参与者编号</span><b>{{ previewRecord.subject }}</b></div><div><span>姓名</span><b>{{ previewDisplayName }}</b></div><div><span>身份证号</span><b>{{ previewDisplayId }}</b></div><div><span>手机号</span><b>{{ previewDisplayMobile }}</b></div><div><span>住院号</span><b>{{ previewDisplayHospitalNo }}</b></div><div><span>数据范围</span><b>{{ inTrialWindowOf(previewRecord) ? '临床试验期间' : '试验期外就诊数据' }}</b></div></div>
          <div class="record-section-title">记录内容</div><p class="record-content">{{ previewRecord.content }}</p><div class="record-section-title">诊断 / 评估</div><p class="record-content">{{ previewRecord.diagnosis }}</p>
          <div v-if="previewRecord.recordType.includes('检验') || previewRecord.recordType.includes('检查')" class="mandatory-watermark-note">检验/检查报告强制水印：用户、角色、授权号、访问时间均已叠加在阅览页面。</div>
        </div>
      </div>
      <template #footer><el-button @click="previewVisible=false">关闭阅览</el-button></template>
    </el-dialog>

    <el-drawer v-model="historyVisible" size="430px" append-to-body>
      <template #header><div><b>文件历史记录</b><div class="history-drawer-sub">{{ historyTitle }}</div></div></template>
      <el-timeline><el-timeline-item v-for="(item, index) in historyItems" :key="index" :timestamp="item.time" placement="top"><div class="history-event">{{ item.user }} · {{ item.action }}</div></el-timeline-item></el-timeline>
      <el-empty v-if="!historyItems.length" description="暂无历史记录" />
    </el-drawer>

    <el-dialog v-model="filePreviewVisible" width="760px" top="8vh" append-to-body title="安全文件预览">
      <div v-if="filePreview" class="generic-file-preview">
        <div class="generic-file-watermark"><span v-for="n in 6" :key="n">{{ filePreviewWatermark }}</span></div>
        <div class="generic-file-head"><div><b>{{ filePreview.name }}</b><span>项目 {{ filePreviewProject }}<template v-if="filePreviewSubject"> · 试验参与者 {{ filePreviewSubject }}</template> · 文件 {{ filePreview.id }}</span><span>{{ filePreviewKind }} · {{ filePreview.version || 'V1.0' }} · {{ filePreview.updatedAt }}</span></div><div class="security-badges"><el-tag effect="plain">只读预览</el-tag><el-tag :type="filePreviewKind==='试验参与者文件' && subjectDataMode==='非脱敏'?'warning':'success'" effect="plain">{{ filePreviewKind==='试验参与者文件' ? subjectDataMode : '项目文件' }}</el-tag></div></div>
        <div class="generic-file-body"><el-icon><Document /></el-icon><b>{{ filePreview.name }}</b><p>此处模拟受控文件阅览器。实际系统应禁用下载、打印和直接文件地址，并在服务端验证授权状态。</p><p v-if="filePreviewKind==='试验参与者文件'">试验参与者数据在返回前按角色执行{{ subjectDataMode }}处理，页面动态叠加可追溯水印。</p></div>
      </div>
      <template #footer><el-button @click="filePreviewVisible=false">关闭预览</el-button></template>
    </el-dialog>
  </div>
</template>

<style scoped>
.secure-review-title { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.secure-review-title > .el-icon { flex: none; color: var(--ctms-primary); }
.secure-review-title > div { min-width: 0; overflow-wrap: anywhere; }
.secure-review-title b { display: block; font-size: var(--ctms-fs-section-title); }
.secure-review-title span { display: block; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); }

.remote-v218-main.ctms-page-frame { overflow: auto; }
.remote-v218-main > :not(.remote-v218-content) { flex-shrink: 0; }
.remote-v218-main .remote-v218-content { padding: 0; }
.remote-v218-main .remote-auth-strip { margin: 0; }
.remote-v218-main :deep(.ctms-page-frame) { width: 100%; padding: 0; }
.remote-subject-select.el-button.is-text { height: auto; min-height: 64px; margin: 0; }
.remote-subject-identity { display: flex; justify-content: space-between; gap: var(--space-2); width: 100%; }
.remote-subject-select :deep(> span) { width: 100%; display: flex; flex-direction: column; align-items: flex-start; white-space: normal; }

.remote-application-page { min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.remote-application-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .remote-application-page :deep(.el-col) { max-width: 100%; flex: 0 0 100%; } }

/* 远程访视工作台自带完整页面布局，这里让它撑满内容区 */
.remote-visits-content {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}
.remote-folder-actions { display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid #e6e6e7; flex-wrap: wrap; }

/* ---------- 文件夹树（rf- 前缀，避免与 global.css 同名类冲突） ---------- */
/* 左栏改为「头部 + 拖拽提示 + 树 + 底部操作」的纵向布局，树自己滚动 */
.remote-folder-pane { display: flex; flex-direction: column; }
.rf-tree-hint {
  display: flex; align-items: center; gap: 5px;
  padding: 6px 10px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #7293ad;
  background: #f6f9fc; border-bottom: 1px solid #e6e6e7;
}
.folder-tree { flex: 1; min-height: 0; overflow: auto; padding: 6px 4px; }
.folder-tree :deep(.el-tree) { background: transparent; --el-tree-node-hover-bg-color: #f6f9fc; }
.folder-tree :deep(.el-tree-node__content) { height: 30px; border-radius: 4px; }
.folder-tree :deep(.el-tree-node.is-current > .el-tree-node__content) { background: #edf6fd; }
.rf-node { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0; padding-right: 6px; }
.rf-node-icon { color: #7293ad; flex: 0 0 auto; }
.rf-node b {
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux); font-weight: 500; color: #3d4a55;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.rf-node span { margin-left: auto; flex: 0 0 auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #949ca4; }
/* 拖拽悬停高亮：让"能放在这里"一眼可见 */
.rf-node-drop {
  background: #e8f4ff; border-radius: 4px;
  outline: 1px dashed #4a90d9; outline-offset: -2px;
}
.rf-breadcrumb { margin-left: 8px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #949ca4; }
/* 明确「此处不提供上传」，避免工具栏空着被当成功能缺失 */
.rf-no-upload { flex: 0 0 auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #b3b8bf; }
/* 已作废的源文件：记录保留，只在阅览侧显式标出 */
.rf-void-tag {
  margin-left: 6px;
  padding: 0 5px;
  border: 1px solid #f0c4c4;
  background: #fdf1f1;
  color: #a01838;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux);
}
/* 文件名即拖拽源 */
.rf-file-name {
  display: inline-block; max-width: 100%; vertical-align: bottom;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.rf-draggable { cursor: grab; }
.rf-draggable:active { cursor: grabbing; }
.rf-action-identity { display: none; }
@media (max-width: 767px) {
  .rf-action-identity { display: block; color: var(--ctms-text-2); font-size: 12px; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; }
}
/* 已终止 / 已撤回的申请没有可用操作，用占位符避免单元格看起来像「加载失败」 */
.op-none { color: var(--el-text-color-placeholder); }
/* 审计留痕：修改前 / 修改后 占位与着色 */
.at-empty { color: #b4b7be; }
.at-before { color: var(--ctms-text-2); }
.at-after { color: #0066f2; font-weight: 600; }
</style>
