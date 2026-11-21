<script setup>
import TableRowActions from '../common/TableRowActions.js'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { keepItem } from '../../composables/useMenuAccess.js'
import { documentMenuRoles } from '../../data/sidebarMenus.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Document,
  Download,
  Folder,
  FolderAdd,
  Lock,
  Refresh,
  Search,
  Upload,
  UploadFilled
} from '@element-plus/icons-vue'
import { documentLibrary } from '../../data/documentManagement.js'
import { projectFolderMatches } from '../../utils/fileUtils.js'
import { appendBatchUpload, buildUploadFileNode, documentNameConflict, findLibraryFolder, folderPathText, inspectDocumentFile, inspectUploadTarget, validUploadProject } from '../../utils/documentUploadRule.js'
import { currentAccount, userRows, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { logDocumentAudit } from '../../data/documentAudit.js'
import NewFolderDialog from './dialogs/NewFolderDialog.vue'
import UploadDocumentDialog from './dialogs/UploadDocumentDialog.vue'
import BatchUploadDialog from './dialogs/BatchUploadDialog.vue'
import DocumentPreviewDialog from './dialogs/DocumentPreviewDialog.vue'
import DocumentVersionDrawer from './dialogs/DocumentVersionDrawer.vue'
import MoveNodeDialog from './dialogs/MoveNodeDialog.vue'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'

function scrollFolderTree(event) {
  const distance = event.key === 'ArrowDown' ? 100 : event.key === 'ArrowUp' ? -100 : 0
  if (!distance) return
  event.preventDefault()
  event.currentTarget.scrollBy({ top: distance })
}

/**
 * 文档管理 —— 文件管理
 *
 * 目录口径（与需求 1.10 一致）：
 *  - **只展示当前项目的项目文件夹**。`documentLibrary` 是单根树（顶层只有
 *    「项目文件夹」+「机构公共资料」），必须按 projectNo 唯一定位
 *    定位，不能写成 `find(n => n.children.some(c => c.projectNo === no))` ——
 *    那种写法无论传哪个项目号都会命中根节点，把所有项目的数据都列出来。
 *  - **机构级公共资料**（SOP / 设备检定证书 / 正常值范围 / 人员资质）不属任何单个项目，
 *    以**只读引用**形式出现，不可新建 / 重命名 / 移动 / 删除。
 *  - **伦理资料是项目级的**，已并入项目目录 `02 伦理与监管`，不再单列一个根目录
 *    （原先「伦理文件夹」与项目下「02 伦理与监管」是同一份批件的两套数据）。
 */

/* ---------- 上下文 ---------- */
const { projectId, projectNo, currentProject } = useWorkspaceProject()
const { role } = useRoleManagement()

const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'

/**
 * 动作级权限（两个判据都必须被视图与操作函数同时读取，否则就是死字段）
 *  - READONLY_ROLES：核查视角，只允许查看 / 预览 / 下载
 *  - NO_STRUCTURE_ROLES：可在职责范围内上传与归档，但不得改动目录结构
 */
const READONLY_ROLES = ['国家局监察员']
const NO_STRUCTURE_ROLES = ['数据管理员', '药品管理员']
/**
 * 可「解除归档」的角色
 *
 * 归档 = 文档定稿受控（不可删除），是**不可逆的受控动作**；
 * 解除受控意味着文档又能被改动/删除，必须收口到管理员并留痕。
 */
const UNARCHIVE_ROLES = ['系统管理员', '业务管理员']

/** 当前项目在目录树里的项目文件夹（找不到时为空，页面给空状态） */
const matchingProjectFolders = computed(() => projectFolderMatches(documentLibrary, projectNo.value))
const projectFolderNode = computed(() => matchingProjectFolders.value.length === 1 ? matchingProjectFolders.value[0] : null)

/** 可见根目录：当前项目文件夹（可写） + 机构公共资料（只读引用） */
function buildRoots() {
  const roots = []
  if (projectFolderNode.value) roots.push(projectFolderNode.value)
  const institution = documentLibrary.find(n => n.id === 'institution-root')
  if (institution) roots.push(institution)
  return roots
}

const library = ref(buildRoots())
const hasProjectFolder = computed(() => Boolean(projectFolderNode.value))
const currentFolderId = ref(null)
const pathIds = ref([])
const keyword = ref('')
const treeRef = ref(null)
const newFolderVisible = ref(false)
const newFolderForm = ref(null)
const newFolderContext = shallowRef(null)
const route = useRoute(), router = useRouter()
const uploadVisible = computed(() => route.query.detail === 'document-upload')
const uploadForm = ref(null)
const uploadContext = shallowRef(null)
const batchVisible = computed(() => route.query.detail === 'document-batch-upload')
const batchForm = ref(null)
const fileEditAllowed = computed(() => (defaultRolePermissionKeys[role.value] || []).includes('document.files.edit') && !READONLY_ROLES.includes(role.value))
const batchAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'document', { key: 'files' }, documentMenuRoles) && fileEditAllowed.value && !!projectFolderNode.value)
const batchRole = ref(''), batchProject = ref('')
watch([batchVisible, projectId], ([open]) => { batchRole.value = open && batchAllowed.value ? role.value : ''; batchProject.value = open && batchAllowed.value ? projectNo.value : '' }, { immediate: true, flush: 'sync' })
const batchCurrent = computed(() => batchAllowed.value && !!batchRole.value && batchRole.value === role.value && batchProject.value === projectNo.value)
function openBatch() { if (batchAllowed.value && !uploadLockReason.value) router.push({ query: { ...route.query, detail: 'document-batch-upload' } }) }
function closeBatch() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const uploadTarget = computed(() => typeof route.query.record === 'string' ? inspectUploadTarget(route.query.record, library.value) : null)
watch([uploadVisible, () => route.query.record, projectId], ([open]) => {
  const target = uploadTarget.value
  uploadContext.value = open && batchAllowed.value && target && !target.locked && target.projectNo === projectNo.value
    ? { role: role.value, projectNo: projectNo.value, node: target.node, snapshot: JSON.stringify(target.node) }
    : null
}, { immediate: true, flush: 'sync' })
const uploadAllowed = computed(() => !!uploadContext.value && batchAllowed.value && role.value === uploadContext.value.role && projectNo.value === uploadContext.value.projectNo && uploadTarget.value?.node === uploadContext.value.node && !uploadTarget.value?.locked && uploadTarget.value?.projectNo === projectNo.value && JSON.stringify(uploadTarget.value.node) === uploadContext.value.snapshot)
function openUpload() {
  const target = currentFolder.value && inspectUploadTarget(currentFolder.value.id, library.value)
  if (!batchAllowed.value || !target || target.locked || target.projectNo !== projectNo.value || target.node !== currentFolder.value) return ElMessage.warning('目标目录不存在、不唯一或不可上传')
  router.push({ query: { ...route.query, detail: 'document-upload', record: target.node.id } })
}
function closeUpload() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const previewVisible = ref(false)
const versionVisible = computed(() => route.query.detail === 'document-versions')
const versionContext = shallowRef(null)
const versionTarget = computed(() => typeof route.query.record === 'string' ? inspectDocumentFile(route.query.record, library.value) : null)
const canViewVersions = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'document', { key: 'files' }, documentMenuRoles))
watch([versionVisible, () => route.query.record, projectId], ([open]) => {
  const target = versionTarget.value
  versionContext.value = open && canViewVersions.value && target && (target.institution || target.projectNo === projectNo.value)
    ? { role: role.value, projectNo: projectNo.value, node: target.node, snapshot: JSON.stringify(target.node) }
    : null
}, { immediate: true, flush: 'sync' })
const versionAllowed = computed(() => !!versionContext.value && canViewVersions.value && role.value === versionContext.value.role && projectNo.value === versionContext.value.projectNo && versionTarget.value?.node === versionContext.value.node && JSON.stringify(versionTarget.value.node) === versionContext.value.snapshot)
const versionEditable = computed(() => versionAllowed.value && !versionTarget.value?.locked && fileEditAllowed.value)
function closeVersions() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const moveVisible = ref(false)
const selectedFile = ref(null)
const movingNode = ref(null)
const moveTree = ref([])
const moveContext = shallowRef(null)
const moveAllowed = computed(() => !!moveContext.value && batchAllowed.value && canEditStructure.value && role.value === moveContext.value.role && projectNo.value === moveContext.value.projectNo && movingNode.value === moveContext.value.node && JSON.stringify(movingNode.value) === moveContext.value.snapshot)
const previewContext = shallowRef(null)
function readableFile(file) {
  const target = file?.id && inspectDocumentFile(file.id, library.value)
  return canViewVersions.value && target?.node === file && (target.institution || target.projectNo === projectNo.value)
}
watch(() => previewVisible.value && previewContext.value && (role.value !== previewContext.value.role || projectNo.value !== previewContext.value.projectNo || !readableFile(previewContext.value.file)), invalid => {
  if (invalid) { previewVisible.value = false; selectedFile.value = null; previewContext.value = null }
}, { flush: 'sync' })

function findNodeById(id, nodes = library.value, parents = []) {
  for (const node of nodes) {
    if (node.id === id) return { node, parents }
    if (node.nodeType === 'folder' && node.children?.length) {
      const found = findNodeById(id, node.children, [...parents, node])
      if (found) return found
    }
  }
  return null
}

const currentFolder = computed(() => currentFolderId.value ? findNodeById(currentFolderId.value)?.node || null : null)
const currentChildren = computed(() => currentFolder.value ? (currentFolder.value.children || []) : library.value)
const displayedItems = computed(() => {
  const term = keyword.value.trim().toLowerCase()
  const filtered = !term ? currentChildren.value : currentChildren.value.filter(item => [item.name, item.owner, item.status, item.version, item.category].some(v => String(v || '').toLowerCase().includes(term)))
  return [...filtered].sort((a, b) => {
    if (a.nodeType !== b.nodeType) return a.nodeType === 'folder' ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-CN')
  })
})

const { currentPage, pageSize, pagedRows, total } = useListPagination(displayedItems)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'document-files', currentFolderId.value])), { keyword, currentPage, pageSize }, total)

const treeData = computed(() => library.value.map(toFolderTree).filter(Boolean))
function toFolderTree(node) {
  if (node.nodeType !== 'folder') return null
  return {
    id: node.id,
    name: node.name,
    readOnly: Boolean(node.readOnly),
    children: (node.children || []).map(toFolderTree).filter(Boolean)
  }
}

const breadcrumb = computed(() => {
  const result = [{ id: null, name: '文档库' }]
  for (const id of pathIds.value) {
    const found = findNodeById(id)
    if (found?.node) result.push({ id: found.node.id, name: found.node.name })
  }
  return result
})

const folderStats = computed(() => {
  const items = currentChildren.value
  return {
    folders: items.filter(x => x.nodeType === 'folder').length,
    files: items.filter(x => x.nodeType === 'file').length,
    archived: items.filter(x => x.nodeType === 'file' && x.archived).length
  }
})

/* ---------- 只读与权限判据 ---------- */
const isInstitutionNode = node => Boolean(node && (node.readOnly || node.scope === 'institution' || node.scope === 'subject'))

/**
 * 当前所在目录所属的「只读引用区」根节点（不在只读区则 null）。
 *
 * 目前有两类只读引用区：
 *  · 机构公共资料（`readOnly` / `scope:'institution'`）—— 跨项目共享，仅引用
 *  · 试验参与者文件夹（`scope:'subject'`）—— 源文件唯一写入口在试验参与者管理，此处只读
 */
const currentReadOnlyRoot = computed(() => {
  if (!currentFolderId.value) return null
  const found = findNodeById(currentFolderId.value)
  if (!found) return null
  if (isInstitutionNode(found.node)) return found.node
  return (found.parents || []).find(isInstitutionNode) || null
})

/** 当前所在目录是否落在只读引用区内 */
const currentReadOnly = computed(() => Boolean(currentReadOnlyRoot.value))

/** 只读区名称，用于提示语（避免把试验参与者文件夹也提示成「机构公共资料」） */
const readOnlyLabel = computed(() => currentReadOnlyRoot.value?.name || '该目录')

/**
 * 指定节点所属只读区的名称（行内操作时该节点未必在当前目录下，
 * 所以不能直接用 currentReadOnlyRoot）。
 */
function readOnlyLabelOf(node) {
  if (!node) return readOnlyLabel.value
  if (isInstitutionNode(node)) return node.name
  const found = findNodeById(node.id)
  const parent = (found?.parents || []).find(isInstitutionNode)
  return parent?.name || readOnlyLabel.value
}

const canEditStructure = computed(() => fileEditAllowed.value && !NO_STRUCTURE_ROLES.includes(role.value))
const canUpload = computed(() => fileEditAllowed.value)

/** 某一行是否落在机构只读引用区内（该区域不提供改动入口；操作函数另有 guardEdit 兜底） */
function isRowLocked(row) {
  if (!row) return true
  if (isInstitutionNode(row)) return true
  const found = findNodeById(row.id)
  return (found?.parents || []).some(isInstitutionNode)
}

/**
 * 文件体系根节点（TMF 无 scope；ISF 为 `scope:'isf'`）
 * ⚠️ 这类节点**不允许重命名 / 删除**：远程监查等模块按 `scope` 定位它，
 *    删掉或改名会让那边的目录维护失效（重命名虽不影响查找，但会误导使用者）。
 */
function isScopeRoot(node) {
  return Boolean(node?.scope || node === projectFolderNode.value)
}

/** 工具栏锁定原因（禁用按钮必须说明原因，不能只是灰掉） */
const lockReason = computed(() => {
  if (!currentFolder.value) return '请先进入项目目录'
  if (currentReadOnly.value) return `${readOnlyLabel.value}为只读引用，不可修改`
  if (!canEditStructure.value) return `当前角色（${role.value || '未选择'}）只可查看与下载，不可改动目录结构`
  return ''
})
const uploadLockReason = computed(() => {
  if (!currentFolder.value) return '请先进入项目目录'
  if (currentReadOnly.value) return `${readOnlyLabel.value}为只读引用，不可上传`
  if (!canUpload.value) return `当前角色（${role.value || '未选择'}）不可上传文件`
  return ''
})

/**
 * 操作前守卫：机构只读区 / 只读角色一律拦下
 * @param {object} [node] 行内操作传入的节点；工具栏操作不传
 */
function guardEdit(node) {
  const found = node ? findNodeById(node.id) : null
  const readOnly = currentReadOnly.value
    || (node ? isInstitutionNode(node) || (found?.parents || []).some(isInstitutionNode) : false)
  if (readOnly) {
    ElMessage.warning(`${readOnlyLabelOf(node)}为只读引用，不可修改`)
    return false
  }
  if (!canEditStructure.value) {
    ElMessage.warning(`当前角色（${role.value || '未选择'}）不可改动文档目录结构`)
    return false
  }
  return true
}

/* ---------- 导航 ---------- */
function openFolder(row) {
  if (!row || row.nodeType !== 'folder') return
  const found = findNodeById(row.id)
  if (!found) return
  currentFolderId.value = row.id
  pathIds.value = [...found.parents.map(x => x.id), row.id]
  nextTick(() => treeRef.value?.setCurrentKey(row.id))
}
function openByTree(data) { openFolder(findNodeById(data.id)?.node) }
function goRoot() {
  currentFolderId.value = null
  pathIds.value = []
  treeRef.value?.setCurrentKey(null)
}
function goBreadcrumb(item) {
  if (!item.id) return goRoot()
  openFolder(findNodeById(item.id)?.node)
}
function goUp() {
  if (!pathIds.value.length) return
  if (pathIds.value.length === 1) return goRoot()
  const parentId = pathIds.value[pathIds.value.length - 2]
  openFolder(findNodeById(parentId)?.node)
}
function goBack() { goUp() }
function refresh() { keyword.value = ''; ElMessage.success('文件夹已刷新') }

function pad(n) { return String(n).padStart(2, '0') }
/** 时间戳统一为 YYYY-MM-DD HH:mm（与种子数据同格式，避免筛选/排序时字符串比较失效） */
function now() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* ---------- 新建 ---------- */
const newFolderAvailable = computed(() => {
  const context = newFolderContext.value
  if (!context || !batchAllowed.value || !canEditStructure.value || role.value !== context.role || projectNo.value !== context.projectNo) return false
  const target = inspectUploadTarget(context.id, library.value)
  return !!target && !target.locked && target.projectNo === context.projectNo && target.node === context.node && currentFolder.value === context.node && JSON.stringify(target.node) === context.snapshot
})
function openNewFolder() {
  const target = currentFolder.value && inspectUploadTarget(currentFolder.value.id, library.value)
  if (!batchAllowed.value || !canEditStructure.value || !target || target.locked || target.projectNo !== projectNo.value || target.node !== currentFolder.value) return ElMessage.warning('目标目录不存在、不唯一或不可编辑')
  newFolderContext.value = { id: target.node.id, node: target.node, snapshot: JSON.stringify(target.node), projectNo: projectNo.value, role: role.value, name: target.node.name }
  newFolderVisible.value = true
}
function addFolder(payload) {
  if (!newFolderAvailable.value || !guardEdit(currentFolder.value)) return ElMessage.warning('项目、角色或目标目录已变化，请重新选择')
  const target = currentFolder.value
  const list = target ? target.children : library.value
  let id = `folder-${Date.now()}`, suffix = 1
  while (findNodeById(id)) id = `folder-${Date.now()}-${suffix++}`
  list.push({ id, name: payload.name, nodeType: 'folder', category: '自定义目录', remark: payload.remark, children: [] })
  newFolderForm.value?.markBaseline()
  newFolderVisible.value = false
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件夹创建',
    target: `${folderPathOf(target)} / ${payload.name}`,
    detail: `在「${target?.name || '文档库'}」下创建子目录${payload.remark ? `；用途：${payload.remark}` : ''}`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success('文件夹已创建')
}

function folderPathOf(node) {
  if (!node) return '文档库'
  const found = findNodeById(node.id)
  if (!found) return node.name
  return [...found.parents.map(p => p.name), node.name].join(' / ')
}

function extensionFromName(name) {
  const part = String(name).split('.').pop()
  return part && part !== name ? part.toLowerCase() : 'file'
}

function addDocument(payload) {
  if (!uploadAllowed.value || !String(payload.name || '').trim()) return ElMessage.warning('目录、项目或角色已变化，请重新检查')
  const target = uploadTarget.value.node
  const list = target.children || (target.children = [])
  if (documentNameConflict(target, payload.name)) return ElMessage.warning('文档名称为空或同级目录已存在同名项')
  const time = now()
  const file = buildUploadFileNode({
    name: payload.name,
    version: payload.version || 'V1.0',
    versionDate: payload.versionDate,
    owner: OPERATOR,
    updatedAt: time,
    autoArchive: Boolean(payload.autoArchive),
    status: payload.status,
    remark: payload.remark,
    source: '手工上传'
  })
  list.push(file)
  uploadForm.value?.markBaseline()
  closeUpload()
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件上传',
    target: `${folderPathOf(target)} / ${payload.name}`,
    detail: `上传文档 ${payload.version || 'V1.0'}${payload.autoArchive ? '，系统自动归档' : ''}`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success(payload.autoArchive ? '上传成功，文档已自动归档' : '文档上传成功')
}

/**
 * 批量上传
 *
 * 批量上传与单文件操作共用会话目录；目标可属于其他项目。
 */
function batchUpload(payload) {
  if (!batchCurrent.value || payload.projectNo !== projectNo.value) return ElMessage.warning('项目或权限已变化，请返回后重新打开')
  const time = now()
  const done = []
  const failed = []
  for (const item of payload.files) {
    const resolved = inspectUploadTarget(item.targetFolderId)
    if (!resolved || !validUploadProject(resolved.projectNo)) { failed.push({ ...item, why: '目标目录不存在或项目归属不唯一' }); continue }
    if (resolved.locked) { failed.push({ ...item, why: '目标目录为只读引用' }); continue }
    const binding = item.targetBinding
    if (!binding || resolved.node !== binding.node || resolved.projectNo !== binding.projectNo || folderPathText(item.targetFolderId) !== binding.path) { failed.push({ ...item, why: '目标目录已变化，请重新确认' }); continue }
    if (documentNameConflict(resolved.node, item.storedName)) { failed.push({ ...item, why: '入库名称为空或同级目录已有同名项' }); continue }
    const file = buildUploadFileNode({
      name: item.storedName,
      version: payload.version,
      versionDate: payload.versionDate,
      owner: OPERATOR,
      updatedAt: time,
      autoArchive: Boolean(payload.autoArchive),
      source: '批量上传'
    })
    const applied = appendBatchUpload({ sharedLibrary: documentLibrary, localLibrary: library.value, targetId: item.targetFolderId, currentProjectNo: projectNo.value, file, updatedAt: time })
    if (!applied) { failed.push({ ...item, why: '目标目录已变化' }); continue }
    const target = applied.node
    // 留痕按**目标所在项目**记 —— 批量上传可能写进别的项目，记到当前工作区项目会对不上
    logDocumentAudit({
      projectNo: resolved.projectNo,
      action: '文件上传',
      target: `${folderPathText(target.id)} / ${item.storedName}`,
      detail: `批量上传入库${payload.autoArchive ? '，系统自动归档' : ''}（原文件名：${item.fileName}）`,
      operator: OPERATOR,
      role: role.value || 'CRC'
    })
    done.push(item)
  }
  const remaining = batchForm.value?.removeUploaded(done.map(item => item.fileName)) ?? 0
  if (!remaining) { batchForm.value?.markBaseline(); closeBatch() }
  if (failed.length) {
    ElMessage.warning(`已上传 ${done.length} 个，${failed.length} 个未上传：${failed.map(f => f.fileName).join('、')}`)
  } else if (remaining) {
    ElMessage.warning(`已上传 ${done.length} 个，仍有 ${remaining} 个文件待处理`)
  } else {
    ElMessage.success(`批量上传完成，共 ${done.length} 个文档${payload.autoArchive ? '（已自动归档）' : ''}`)
  }
}

/* ---------- 预览 / 版本 ---------- */
function preview(file) {
  if (!readableFile(file)) return ElMessage.warning('文件不存在、不唯一或当前项目无权访问')
  selectedFile.value = file
  previewContext.value = { file, role: role.value, projectNo: projectNo.value }
  previewVisible.value = true
}
function versions(file) {
  const target = file?.id && inspectDocumentFile(file.id, library.value)
  if (!canViewVersions.value || !target || target.node !== file || (!target.institution && target.projectNo !== projectNo.value)) return ElMessage.warning('文件不存在、不唯一或不属于当前项目')
  router.push({ query: { ...route.query, detail: 'document-versions', record: String(file.id) } })
}
function refreshVersionContext() { versionContext.value = { ...versionContext.value, snapshot: JSON.stringify(versionTarget.value.node) } }
function addVersion(payload, done) {
  const file = versionTarget.value?.node
  if (!versionEditable.value || !file || !String(payload.version || '').trim() || !payload.date || (file.versions || []).some(item => item.version === payload.version)) { ElMessage.warning('文件、权限或版本信息已变化，或版本号重复'); return done?.(false) }
  if (!Array.isArray(file.versions)) file.versions = []
  file.versions.forEach(v => { v.current = false; v.rolledBack = false })
  file.versions.unshift({ version: payload.version, date: payload.date, owner: OPERATOR, remark: payload.remark || '上传新版本', current: true })
  file.version = payload.version
  file.versionDate = payload.date
  file.updatedAt = now()
  file.status = file.autoArchive ? '已归档' : '生效'
  file.history = file.history || []
  file.history.unshift({ time: file.updatedAt, user: OPERATOR, action: `上传新版本 ${payload.version}${file.autoArchive ? '，系统自动归档' : ''}` })
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件版本替换',
    target: `${folderPathOf(findNodeById(file.id)?.parents.slice(-1)[0])} / ${file.name}`,
    detail: `上传新版本 ${payload.version}；旧版本保留为历史版本，未删除`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  refreshVersionContext()
  done?.(true)
  ElMessage.success('新版本已保存')
}

/** 版本回滚：恢复为所选历史版本（含版本号/日期），旧版本仍留痕 */
function rollbackVersion(v) {
  const file = versionTarget.value?.node
  if (!versionEditable.value || !file || !v || v.current || !(file.versions || []).includes(v)) return ElMessage.warning('文件、权限或版本已变化，请重新打开')
  file.versions.forEach(x => { x.current = false; x.rolledBack = false })
  v.current = true
  v.rolledBack = true
  file.version = v.version
  file.versionDate = v.date
  file.updatedAt = now()
  file.history = file.history || []
  file.history.unshift({ time: file.updatedAt, user: OPERATOR, action: `回滚到版本 ${v.version}` })
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件版本回滚',
    target: `${folderPathOf(findNodeById(file.id)?.parents.slice(-1)[0])} / ${file.name}`,
    detail: `回滚到历史版本 ${v.version}；回滚前版本仍保留于版本记录`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  refreshVersionContext()
  ElMessage.success(`已回滚到 ${v.version}`)
}

/* ---------- 归档 ---------- */
function captureArchiveContext(file) {
  if (!batchAllowed.value || !canUpload.value || !file || file.nodeType !== 'file') return null
  const found = findNodeById(file.id)
  const source = inspectDocumentFile(file.id, library.value)
  if (!found || found.node !== file || !source || source.node !== file || source.locked || source.projectNo !== projectNo.value) return null
  return { node: file, parent: found.parents.slice(-1)[0] || null, snapshot: JSON.stringify(file), role: role.value, projectNo: projectNo.value }
}
function archiveContextValid(context) {
  if (!context || context.role !== role.value || context.projectNo !== projectNo.value || context.snapshot !== JSON.stringify(context.node)) return false
  const current = captureArchiveContext(context.node)
  return !!current && current.parent === context.parent
}
async function archive(file) {
  if (currentReadOnly.value) return ElMessage.warning(`${readOnlyLabel.value}为只读引用，不可归档`)
  if (!canUpload.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）不可归档文件`)
  const context = captureArchiveContext(file)
  if (!context || file.archived) return ElMessage.warning('文件不存在、已归档或当前角色无权操作')
  try {
    await ElMessageBox.confirm(`确认将“${file.name}”归档？归档后仍可通过版本记录追溯。`, '文档归档', { type: 'warning', confirmButtonText: '确认归档', cancelButtonText: '取消' })
    if (!archiveContextValid(context) || file.archived) return ElMessage.warning('项目、角色或文件已变化，请重新操作')
    file.archived = true
    file.status = '已归档'
    file.updatedAt = now()
    file.history = file.history || []
    file.history.unshift({ time: file.updatedAt, user: OPERATOR, action: '手工归档文档' })
    logDocumentAudit({
      projectNo: projectNo.value,
      action: '文件归档',
      target: `${folderPathOf(context.parent)} / ${file.name}`,
      detail: '手工归档文档；归档后标记为受控，不可直接删除',
      operator: OPERATOR,
      role: role.value || 'CRC'
    })
    ElMessage.success('文档已归档')
  } catch {}
}

/**
 * 解除归档（撤销受控状态）
 *
 * 归档后文档不可删除，这是有意的保护；但「先取消归档再删除」这条提示
 * 必须真有入口，否则等于告诉用户一条走不通的路（原实现只有文案、没有功能）。
 */
async function unarchive(file) {
  if (currentReadOnly.value) return ElMessage.warning(`${readOnlyLabel.value}为只读引用，不可修改`)
  if (!UNARCHIVE_ROLES.includes(role.value)) {
    return ElMessage.warning(`解除归档需系统管理员 / 业务管理员权限（当前：${role.value || '未选择'}）`)
  }
  const context = captureArchiveContext(file)
  if (!context || !file.archived) return ElMessage.warning('文件不存在、未归档或当前角色无权操作')
  try {
    await ElMessageBox.confirm(
      `确认解除「${file.name}」的归档（受控）状态？解除后该文档可被修改与删除，操作会写入文档审计留痕。`,
      '解除归档',
      { type: 'warning', confirmButtonText: '确认解除', cancelButtonText: '取消' }
    )
    if (!archiveContextValid(context) || !UNARCHIVE_ROLES.includes(role.value) || !file.archived) return ElMessage.warning('项目、角色或文件已变化，请重新操作')
    file.archived = false
    file.autoArchive = false
    file.status = '生效'
    file.updatedAt = now()
    file.history = file.history || []
    file.history.unshift({ time: file.updatedAt, user: OPERATOR, action: '解除归档（受控状态撤销）' })
    logDocumentAudit({
      projectNo: projectNo.value,
      action: '解除归档',
      target: `${folderPathOf(context.parent)} / ${file.name}`,
      detail: '撤销受控归档状态，文档恢复为「生效」；撤销动作留痕',
      operator: OPERATOR,
      role: role.value || '系统管理员'
    })
    ElMessage.success('已解除归档')
  } catch {}
}

/* ---------- 重命名 ---------- */
/** 与 node 同级的兄弟节点（用于查重） */
function siblingsOf(node) {
  const found = findNodeById(node.id)
  if (!found) return []
  const parent = found.parents[found.parents.length - 1]
  return parent ? (parent.children || []) : library.value
}

function captureNodeMutation(node) {
  if (!batchAllowed.value || !canEditStructure.value || !node || isScopeRoot(node)) return null
  const found = findNodeById(node.id)
  const source = node.nodeType === 'folder' ? inspectUploadTarget(node.id, library.value) : inspectDocumentFile(node.id, library.value)
  if (!found || found.node !== node || !source || source.node !== node || source.locked || source.projectNo !== projectNo.value) return null
  return { node, parent: found.parents.slice(-1)[0] || null, snapshot: JSON.stringify(node), projectNo: projectNo.value, role: role.value }
}
function nodeMutationValid(context) {
  if (!context || context.projectNo !== projectNo.value || context.role !== role.value || context.snapshot !== JSON.stringify(context.node)) return false
  const current = captureNodeMutation(context.node)
  return !!current && current.parent === context.parent
}

async function renameNode(node) {
  if (!guardEdit(node)) return
  if (isScopeRoot(node)) return ElMessage.warning('文件体系根目录（如「研究者文件夹（ISF）」）不可重命名')
  const context = captureNodeMutation(node)
  if (!context) return ElMessage.warning('项目、角色或目标记录不可用')
  const list = siblingsOf(node)
  const isFolder = node.nodeType === 'folder'
  let value = ''
  try {
    const res = await ElMessageBox.prompt('请输入新的名称', isFolder ? '重命名文件夹' : '重命名文件', {
      inputValue: node.name,
      confirmButtonText: '保存',
      cancelButtonText: '取消',
      inputValidator: (v) => {
        const name = String(v || '').trim()
        if (!name) return '名称不能为空'
        if (name === node.name) return true
        if (list.some(x => x.id !== node.id && x.name === name)) return '同级目录下已存在同名项'
        return true
      }
    })
    value = res.value
  } catch { return }
  if (!nodeMutationValid(context)) return ElMessage.warning('项目、角色或目标记录已变化，请重新操作')
  const name = String(value).trim()
  if (!name || siblingsOf(node).some(item => item !== node && item.name === name)) return ElMessage.warning('名称为空或同级目录下已存在同名项')
  const oldName = node.name
  node.name = name
  if (!isFolder) node.ext = extensionFromName(name)
  node.updatedAt = now()
  node.history = node.history || []
  node.history.unshift({ time: node.updatedAt, user: OPERATOR, action: `重命名：${oldName} → ${name}` })
  logDocumentAudit({
    projectNo: projectNo.value,
    action: isFolder ? '文件夹重命名' : '文件重命名',
    target: `${folderPathOf(findNodeById(node.id)?.parents.slice(-1)[0])} / ${name}`,
    detail: `${isFolder ? '文件夹' : '文件'}重命名：${oldName} → ${name}；版本历史保留`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success(`已重命名为「${name}」`)
}

/* ---------- 移动 ---------- */
function descendantIds(node, out = []) {
  for (const child of node.children || []) {
    out.push(child.id)
    descendantIds(child, out)
  }
  return out
}

function openMove(node) {
  if (!batchAllowed.value || !guardEdit(node)) return
  if (isScopeRoot(node)) return ElMessage.warning('文件体系根目录不可移动')
  const found = findNodeById(node.id)
  const source = node.nodeType === 'folder' ? inspectUploadTarget(node.id, library.value) : inspectDocumentFile(node.id, library.value)
  if (!found || found.node !== node || !source || source.node !== node || source.locked || source.projectNo !== projectNo.value) return ElMessage.warning('文件或目录不存在、编号不唯一或不属于当前项目')
  const parentId = found?.parents.slice(-1)[0]?.id || null
  // 不可移动的目标：自身及其子孙、原所在目录、只读引用区（机构公共资料 / 试验参与者文件夹）
  const banned = new Set([node.id, ...descendantIds(node), parentId].filter(Boolean))
  const targets = new Map()
  // ⚠️ 只读标记要**向下传播**：试验参与者文件夹本身带 readOnly，其子目录不带，
  //    但整棵子树都不可写，所以进区之后所有子孙一并禁用。
  const map = (n, inReadOnly = false) => {
    const locked = inReadOnly || isInstitutionNode(n)
    const target = inspectUploadTarget(n.id, library.value)
    const disabled = locked || banned.has(n.id) || !target || target.locked || target.projectNo !== projectNo.value
    if (!disabled) {
      const foundTarget = findNodeById(n.id)
      targets.set(n.id, { node: n, parent: foundTarget?.parents.slice(-1)[0] || null, snapshot: JSON.stringify(n) })
    }
    return {
      id: n.id,
      name: n.name,
      disabled,
      children: (n.children || []).filter(c => c.nodeType === 'folder').map(c => map(c, locked))
    }
  }
  // 必须包一层：`.map(map)` 会把下标当第二个参数传进去（index≥1 就成 truthy，全被误判只读）
  moveTree.value = library.value.filter(n => !isInstitutionNode(n)).map(n => map(n, false))
  movingNode.value = node
  moveContext.value = { node, parent: found.parents.slice(-1)[0] || null, snapshot: JSON.stringify(node), projectNo: projectNo.value, role: role.value, targets }
  moveVisible.value = true
}

function confirmMove(targetId) {
  const node = movingNode.value
  const context = moveContext.value
  if (!node || !context || !batchAllowed.value || !canEditStructure.value || role.value !== context.role || projectNo.value !== context.projectNo || node !== context.node || JSON.stringify(node) !== context.snapshot) return ElMessage.warning('项目、角色或待移动记录已变化，请重新选择')
  const found = findNodeById(node.id)
  const parent = found?.parents.slice(-1)[0] || null
  const source = node.nodeType === 'folder' ? inspectUploadTarget(node.id, library.value) : inspectDocumentFile(node.id, library.value)
  const destination = inspectUploadTarget(targetId, library.value)
  const expected = context.targets.get(targetId)
  const targetLocation = findNodeById(targetId)
  if (!found || found.node !== node || parent !== context.parent || !source || source.node !== node || source.locked || source.projectNo !== projectNo.value || !destination || destination.locked || destination.projectNo !== projectNo.value || !expected || destination.node !== expected.node || targetLocation?.node !== expected.node || (targetLocation?.parents.slice(-1)[0] || null) !== expected.parent || JSON.stringify(destination.node) !== expected.snapshot || destination.node === parent || destination.node === node || descendantIds(node).includes(targetId)) return ElMessage.warning('源记录或目标目录已变化、不可用或不属于当前项目')
  const from = parent ? parent.name : '文档库'
  const list = parent ? (parent.children || []) : library.value
  const idx = list.findIndex(x => x.id === node.id)
  const target = destination.node
  if (idx < 0) return ElMessage.warning('待移动记录已不存在')
  list.splice(idx, 1)
  target.children = target.children || []
  target.children.push(node)
  node.updatedAt = now()
  node.history = node.history || []
  node.history.unshift({ time: node.updatedAt, user: OPERATOR, action: `移动：${from} → ${target.name}` })
  moveVisible.value = false
  movingNode.value = null
  moveContext.value = null
  logDocumentAudit({
    projectNo: projectNo.value,
    action: node.nodeType === 'folder' ? '文件夹移动' : '文件移动',
    target: `${folderPathOf(target)} / ${node.name}`,
    detail: `从「${from}」移动到「${target.name}」`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success(`已移动到「${target.name}」`)
}

/* ---------- 删除 ---------- */
/** 递归统计目录内的子目录 / 文件 / 已归档文件数 */
function countTree(node) {
  let folders = 0
  let files = 0
  let archived = 0
  const walk = list => (list || []).forEach(n => {
    if (n.nodeType === 'folder') { folders += 1; walk(n.children) } else { files += 1; if (n.archived) archived += 1 }
  })
  walk(node.children)
  return { folders, files, archived }
}

/** 从树上摘除节点；若删的正是当前所在目录（或其祖先），导航到父级 */
function detachNode(node) {
  const found = findNodeById(node.id)
  if (!found) return
  const parent = found.parents[found.parents.length - 1] || null
  const list = parent ? (parent.children || []) : library.value
  const idx = list.findIndex(x => x.id === node.id)
  if (idx >= 0) list.splice(idx, 1)
  if (pathIds.value.includes(node.id)) {
    if (parent) openFolder(parent)
    else goRoot()
  }
}

async function removeNode(node) {
  if (!guardEdit(node)) return
  if (isScopeRoot(node)) return ElMessage.warning('文件体系根目录（如「研究者文件夹（ISF）」）不可删除，请删除其中的子目录')
  const context = captureNodeMutation(node)
  if (!context) return ElMessage.warning('项目、角色或目标记录不可用')
  const isFolder = node.nodeType === 'folder'

  if (!isFolder) {
    if (node.archived) {
      ElMessage.warning('已归档文件受控，不可删除。如需下线请先由业务管理员取消归档，或联系机构档案室')
      return
    }
    try {
      await ElMessageBox.confirm(`确认删除文件“${node.name}”？删除动作会写入文档审计留痕。`, '删除文件', { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' })
    } catch { return }
    if (!nodeMutationValid(context) || node.archived) return ElMessage.warning('项目、角色或目标记录已变化，请重新操作')
    const path = folderPathOf(context.parent)
    detachNode(node)
    logDocumentAudit({
      projectNo: projectNo.value,
      action: '文件删除',
      target: `${path} / ${node.name}`,
      detail: '删除未归档文件；删除记录保留，可追溯',
      operator: OPERATOR,
      role: role.value || 'CRC'
    })
    ElMessage.success('文件已删除')
    return
  }

  const stat = countTree(node)
  if (stat.archived > 0) {
    ElMessage.warning(`「${node.name}」内含 ${stat.archived} 个已归档文件，已归档资料受控不可删除，请先移出或取消归档后再删除目录`)
    return
  }
  const scope = stat.folders + stat.files
  try {
    await ElMessageBox.confirm(
      scope
        ? `确认删除目录“${node.name}”？其下 ${stat.folders} 个子目录、${stat.files} 个文件将一并删除，且不可恢复。`
        : `确认删除空目录“${node.name}”？该操作不可恢复。`,
      '删除目录',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!nodeMutationValid(context) || countTree(node).archived > 0) return ElMessage.warning('项目、角色或目标记录已变化，请重新操作')
  detachNode(node)
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件夹删除',
    target: `${folderPathOf(context.parent)} / ${node.name}`,
    detail: `删除目录及其下 ${stat.folders} 个子目录、${stat.files} 个文件`,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success('目录已删除')
}

/* ---------- 下载 ---------- */
function download(file) {
  if (!readableFile(file)) return ElMessage.warning('文件不存在、不唯一或当前项目无权访问')
  const text = `CTMS Mock 文档\n文档名称：${file.name}\n版本：${file.version}\n版本日期：${file.versionDate}\n状态：${file.status}\n维护人：${file.owner}`
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${file.name}.txt`
  a.click()
  URL.revokeObjectURL(a.href)
  logDocumentAudit({
    projectNo: projectNo.value,
    action: '文件下载',
    target: `${folderPathOf(currentFolder.value)} / ${file.name}`,
    detail: '下载文档副本；下载行为属数据外带，已留痕',
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
  ElMessage.success('Mock 文档已下载')
}

/* ---------- 行内操作分发 ---------- */
function runFileAction(command, row) {
  if (command === 'archive') return archive(row)
  if (command === 'unarchive') return unarchive(row)
  if (command === 'rename') return renameNode(row)
  if (command === 'move') return openMove(row)
  if (command === 'remove') return removeNode(row)
}

function fileIconClass(file) {
  const ext = String(file.ext || '').toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (['xlsx', 'xls', 'csv'].includes(ext)) return 'excel'
  if (['doc', 'docx'].includes(ext)) return 'word'
  return 'generic'
}
function statusType(status) {
  if (['生效', '已归档'].includes(status)) return 'success'
  if (['待确认', '待更新'].includes(status)) return 'warning'
  if (status === '草稿') return 'info'
  return 'info'
}

/** 进入页面即展开当前项目的项目目录（机构只读区仍在左树可达） */
function enterDefaultFolder() {
  const first = library.value.find(n => !isInstitutionNode(n))
  if (first) openFolder(first)
}

onMounted(enterDefaultFolder)

/**
 * 项目切换必须重建目录
 *
 * 同一路由记录只换 :projectId 时 Vue 会**复用组件实例**，setup 只跑一次；
 * 不重建的话会一直显示上一个项目的目录（切项目后「内容没变」的静默故障）。
 */
watch([projectNo, projectFolderNode], () => {
  library.value = buildRoots()
  currentFolderId.value = null
  pathIds.value = []
  nextTick(() => {
    treeRef.value?.setCurrentKey(null)
    enterDefaultFolder()
  })
}, { flush: 'sync' })

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword })
</script>

<template>
  <div class="document-manager-root">
  <PageFrame v-show="!batchVisible && !uploadVisible && !versionVisible" class="document-list-frame document-manager-shell">
    <PageHeader title="文档管理" />
    <div class="document-manager-toolbar">
      <div class="document-toolbar-left">
        <el-button :icon="ArrowLeft" aria-label="返回上一个目录" :disabled="!pathIds.length" @click="goBack" />
        <el-button :icon="ArrowUp" aria-label="返回上级目录" :disabled="!pathIds.length" @click="goUp" />
        <el-button :icon="Refresh" aria-label="刷新文档列表" @click="refresh" />
        <div class="document-breadcrumb">
          <template v-for="(item, index) in breadcrumb" :key="item.id || 'root'">
            <el-button link :aria-current="index === breadcrumb.length - 1 ? 'location' : undefined" @click="goBreadcrumb(item)">{{ item.name }}</el-button>
            <span v-if="index < breadcrumb.length - 1">›</span>
          </template>
        </div>
        <span v-if="lockReason" class="document-lock-hint">
          <el-icon><Lock /></el-icon>{{ lockReason }}
        </span>
      </div>
      <div class="document-toolbar-right ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable :prefix-icon="Search" placeholder="搜索当前文件夹" class="document-search" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button :icon="FolderAdd" :disabled="!batchAllowed || !currentFolder || Boolean(lockReason)" @click="openNewFolder">新建文件夹</el-button>
        <el-button :icon="UploadFilled" :disabled="!batchAllowed || Boolean(uploadLockReason)" @click="openBatch">批量上传</el-button>
        <el-button type="primary" :icon="Upload" :disabled="!batchAllowed || !currentFolder || Boolean(uploadLockReason)" @click="openUpload">上传文档</el-button>
      </div>
    </div>

    <div class="document-manager-body">
      <div class="document-folder-tree" tabindex="0" role="region" aria-label="文档目录，使用上下方向键滚动" @keydown.self="scrollFolderTree">
        <div class="folder-tree-title">
          <strong>文档目录</strong>
          <span>{{ currentProject?.name || currentProject?.projectName || '当前项目' }}</span>
        </div>
        <el-tree ref="treeRef" :data="treeData" node-key="id" :props="{ label: 'name', children: 'children' }" highlight-current default-expand-all :expand-on-click-node="false" @node-click="openByTree">
          <template #default="{ data }">
            <div class="folder-tree-node">
              <el-icon><Folder /></el-icon>
              <span class="folder-tree-label">{{ data.name }}</span>
              <span v-if="data.readOnly" class="folder-tree-lock">只读</span>
            </div>
          </template>
        </el-tree>
      </div>

      <div class="document-folder-content">
        <template v-if="hasProjectFolder">
          <div class="folder-content-head">
            <div>
              <strong>{{ currentFolder?.name || '文档库' }}</strong>
              <span v-if="currentFolder?.description">{{ currentFolder.description }}</span>
              <span v-else>当前目录共 {{ folderStats.folders }} 个文件夹、{{ folderStats.files }} 个文件，已归档 {{ folderStats.archived }} 个</span>
            </div>
            <div class="folder-head-stats">
              <span v-if="currentReadOnly" class="document-ro-tag">机构级 · 只读引用</span>
              <span>文件夹 {{ folderStats.folders }}</span><span>文件 {{ folderStats.files }}</span><span>已归档 {{ folderStats.archived }}</span>
            </div>
          </div>

          <TableScrollRegion class="list-table-scroll document-list-scroll" label="文件列表">
            <el-table data-ctms-table-id="c2f15c7f-1" :data-ctms-table-variant="JSON.stringify([currentFolderId])" :data="pagedRows" height="100%" size="small" class="document-file-table" @row-dblclick="row => row.nodeType === 'folder' ? openFolder(row) : preview(row)">
              <el-table-column label="名称" min-width="300" fixed="left">
                <template #default="s">
                  <div class="document-name-cell" :class="{ folder: s.row.nodeType === 'folder' }" @dblclick.stop="s.row.nodeType === 'folder' ? openFolder(s.row) : preview(s.row)">
                    <div v-if="s.row.nodeType === 'folder'" class="document-folder-icon"><el-icon><Folder /></el-icon></div>
                    <div v-else class="document-file-icon" :class="fileIconClass(s.row)"><el-icon><Document /></el-icon><small>{{ String(s.row.ext || '').toUpperCase() }}</small></div>
                    <div class="document-name-text">
                      <strong>{{ s.row.name }}</strong>
                      <span v-if="s.row.nodeType === 'folder'">{{ s.row.category || '文件夹' }}</span>
                      <span v-else>{{ s.row.source || '文档' }}</span>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="类型" width="80"><template #default="s">{{ s.row.nodeType === 'folder' ? '文件夹' : `${String(s.row.ext || 'file').toUpperCase()}` }}</template></el-table-column>
              <el-table-column label="当前版本" width="145">
                <template #default="s">
                  <span v-if="s.row.nodeType === 'file'">{{ s.row.version }}<em class="document-version-date">{{ s.row.versionDate }}</em></span>
                  <span v-else>-</span>
                </template>
              </el-table-column>
              <el-table-column prop="owner" label="维护人" width="80"><template #default="s">{{ s.row.owner || '-' }}</template></el-table-column>
              <el-table-column prop="updatedAt" label="最后修改" width="130"><template #default="s">{{ s.row.updatedAt || '-' }}</template></el-table-column>
              <el-table-column label="归档/状态" width="95" fixed="right">
                <template #default="s"><template v-if="s.row.nodeType === 'file'"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag><span v-if="s.row.autoArchive" class="auto-archive-mark">自动</span></template><span v-else>-</span></template>
              </el-table-column>
              <el-table-column label="操作" width="285" fixed="right">
                <template #default="s">
                  <span class="document-action-name">{{ s.row.name }}</span>
                  <template v-if="s.row.nodeType === 'folder'">
                    <TableRowActions>
                    <el-button type="primary" text   :aria-label="`打开文件夹 ${s.row.name}`" @click="openFolder(s.row)">打开</el-button>
                    <template v-if="batchAllowed && canEditStructure && !isRowLocked(s.row) && !isScopeRoot(s.row)">
                      <el-button type="primary" text   :aria-label="`重命名文件夹 ${s.row.name}`" @click="renameNode(s.row)">重命名</el-button>
                      <el-button type="primary" text   :aria-label="`移动文件夹 ${s.row.name}`" @click="openMove(s.row)">移动</el-button>
                      <el-button type="primary" text   :aria-label="`删除文件夹 ${s.row.name}`" @click="removeNode(s.row)">删除</el-button>
                    </template>
                    <span v-else-if="isRowLocked(s.row)" class="document-row-locked">只读引用</span>
                    </TableRowActions>
                  </template>
                  <template v-else>
                    <el-button type="primary" text   :aria-label="`预览文件 ${s.row.name}`" @click="preview(s.row)">预览</el-button>
                    <el-button type="primary" text   :aria-label="`查看文件 ${s.row.name} 的版本`" @click="versions(s.row)">版本</el-button>
                    <el-button type="primary" text   :icon="Download" :aria-label="`下载文件 ${s.row.name}`" @click="download(s.row)">下载</el-button>
                    <el-dropdown v-if="batchAllowed && !isRowLocked(s.row) && (canEditStructure || !s.row.archived || UNARCHIVE_ROLES.includes(role))" trigger="click" @command="c => runFileAction(c, s.row)">
                      <el-button type="primary" text   :aria-label="`文件 ${s.row.name} 的更多操作`">更多<el-icon><ArrowDown /></el-icon></el-button>
                      <template #dropdown>
                        <el-dropdown-menu class="document-action-menu">
                          <el-dropdown-item v-if="!s.row.archived" command="archive">
                            <div class="document-action-item"><b>归档</b><span>置为受控归档状态（定稿）：不可删除，仍可上传新版本</span></div>
                          </el-dropdown-item>
                          <el-dropdown-item v-else-if="UNARCHIVE_ROLES.includes(role)" command="unarchive">
                            <div class="document-action-item"><b>解除归档</b><span>撤销受控状态（仅系统管理员 / 业务管理员）</span></div>
                          </el-dropdown-item>
                          <el-dropdown-item v-if="canEditStructure" command="rename">
                            <div class="document-action-item"><b>重命名</b><span>修改名称，版本历史保留</span></div>
                          </el-dropdown-item>
                          <el-dropdown-item v-if="canEditStructure" command="move">
                            <div class="document-action-item"><b>移动</b><span>移动到本项目其他目录</span></div>
                          </el-dropdown-item>
                          <el-dropdown-item v-if="canEditStructure" command="remove">
                            <div class="document-action-item"><b>删除</b><span>已归档文件受控，需先解除归档</span></div>
                          </el-dropdown-item>
                        </el-dropdown-menu>
                      </template>
                    </el-dropdown>
                    <span v-else class="document-row-locked">只读引用</span>
                  </template>
                </template>
              </el-table-column>
            </el-table>
          </TableScrollRegion>

          <PaginationScrollRegion label="文档文件">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="displayedItems.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>
        </template>

        <div v-else class="document-empty-state">
          <el-icon><Folder /></el-icon>
          <template v-if="matchingProjectFolders.length > 1">
            <strong>当前项目存在多个文档目录</strong>
            <span>项目编号 {{ projectNo }} 对应多个文件夹，无法确认应显示哪一个，请联系业务管理员核对。</span>
          </template>
          <template v-else>
            <strong>当前项目尚未创建文档目录</strong>
            <span>项目「{{ currentProject?.name || currentProject?.projectName || '—' }}」（{{ projectNo || '未取到项目编号' }}）在文档库中没有对应的项目文件夹。</span>
            <span>项目立项后由系统按 GCP 目录模板自动创建；若刚立项，请稍后刷新或联系业务管理员。</span>
          </template>
        </div>
      </div>
    </div>

    <NewFolderDialog ref="newFolderForm" v-model="newFolderVisible" :available="newFolderAvailable" :parent-name="newFolderContext?.name || '文档库'" @save="addFolder" />

    <DocumentPreviewDialog v-model="previewVisible" :file="selectedFile" />
    <MoveNodeDialog v-model="moveVisible" :available="moveAllowed" :node="movingNode" :tree="moveTree" @save="confirmMove" />
  </PageFrame>
  <DocumentVersionDrawer v-if="versionVisible" :key="`${projectId}:${route.query.record}`" :model-value="true" :available="versionAllowed" :editable="versionEditable" :file="versionTarget?.node || null" @update:model-value="closeVersions" @new-version="addVersion" @rollback="rollbackVersion" />
  <UploadDocumentDialog v-if="uploadVisible" :key="`${projectId}:${route.query.record}`" ref="uploadForm" :model-value="true" :available="uploadAllowed" :folder-name="uploadTarget?.node.name || ''" @update:model-value="closeUpload" @save="addDocument" />
  <BatchUploadDialog v-if="batchVisible" :key="projectId" ref="batchForm" :model-value="true" :available="batchCurrent" :project-no="projectNo" :fallback-folder-id="currentFolderId || ''" @update:model-value="closeBatch" @submit="batchUpload" />
  </div>
</template>

<style scoped>
.document-breadcrumb :deep(.el-button) { margin: 0; min-width: 0; }
.document-breadcrumb :deep(.el-button > span) { overflow: hidden; text-overflow: ellipsis; padding: 0; color: inherit; }
.document-manager-root { height: 100%; min-height: 0; }
.document-list-frame { gap: var(--space-3); }
.document-folder-tree:focus-visible, .document-list-scroll:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: -2px; }
.document-action-name { display: none; }
@media (max-width: 767px) {
  .document-action-name { display: block; color: var(--ctms-text-2); font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
  .document-manager-shell { overflow-y: auto; }
  .document-manager-toolbar { flex: 0 0 auto; align-items: stretch; flex-direction: column; }
  .document-toolbar-left, .document-toolbar-right { flex: 0 0 auto; flex-wrap: wrap; width: 100%; }
  .document-breadcrumb { flex: 1 1 100%; min-width: 0; max-width: 100%; margin-left: 0; }
  .document-search { flex: 1 1 100%; width: 100%; }
  .document-manager-body { display: flex; flex: 0 0 auto; flex-direction: column; }
  .document-folder-tree { flex: 0 0 auto; max-height: 220px; border-right: 0; border-bottom: 1px solid var(--ctms-border); }
  .document-folder-content { flex: 0 0 auto; }
  .folder-content-head { align-items: flex-start; flex-wrap: wrap; gap: 8px; }
  .folder-head-stats { flex-wrap: wrap; gap: 8px 14px; }
  .document-list-scroll { flex: 0 0 360px; height: 360px; }
}
</style>
