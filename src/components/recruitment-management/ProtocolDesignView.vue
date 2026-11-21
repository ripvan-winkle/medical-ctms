<script setup>
import TableRowActions from '../common/TableRowActions.js'
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { useFormLeaveGuard } from '../../composables/useFormLeaveGuard.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { protocolDesignEditError } from '../../utils/protocolDesignScope.js'
import { useRoute } from 'vue-router'
import { startupProtocolDocuments, startupProtocolChanges } from '../../data/startupProtocolDocuments.js'
import { nowText } from '../../utils/datetime.js'
import { downloadCsv } from '../../utils/csvExport.js'

/** 下一个设计版本号：在现有最大版本号上 +0.1（V1.0 → V1.1 ✓） */
function nextDesignVersion(projectNo) {
  const list = designVersionsOf(projectNo)
  const nums = [...list.map(v => parseFloat(String(v.version).replace(/^v/i, '')) || 0),
    parseFloat(String(groupDesignOf(projectNo)?.designVersion || '1').replace(/^v/i, '')) || 1]
  const max = Math.max(...nums, 1)
  return 'V' + (Math.floor(max * 10) + 1) / 10
}
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Download, Search, Document } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'
import DocumentPreviewDialog from '../common/DocumentPreviewDialog.vue'
import VersionDiffDialog from '../common/VersionDiffDialog.vue'
import { exportVersionDiffCsv } from '../../utils/exportVersionDiff.js'
import { ElMessage as Msg } from 'element-plus'
import { groupDesignOf, armSummary, saveGroupDesign, ARM_TYPES, BLINDING_TYPES, RANDOMIZATION_TYPES } from '../../data/groupDesign.js'
import {
  docVersionsOf,
  designVersionsOf,
  pushDocVersion,
  documentVersionChoices,
  matchingDocumentSnapshotContent,
  sameDocumentVersion,
  retainCurrentDocumentVersion,
  pushDesignVersion,
  diffDesigns
} from '../../data/designVersions.js'
import { useRouter } from 'vue-router'
import ProtocolChangeDialog from './dialogs/ProtocolChangeDialog.vue'
import { impactSummary } from '../../data/protocolAmendment.js'

/* ---------------- 分组与随机化设计 ---------------- */
const { projectId: wsProjectId, projectNo: wsProjectNo, validScope } = useStartupScope()
const { role } = useRoleManagement()
const designAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'protocol-design' }))
const writeAllowed = computed(() => designAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.protocol-design.edit'))
const route = useRoute()
const designEditOpen = computed(() => route.query.detail === 'startup-design-edit')
const design = computed(() => designAllowed.value ? groupDesignOf(wsProjectNo.value) : null)
const arms = computed(() => (design.value ? design.value.arms : []))
const summary = computed(() => designAllowed.value ? armSummary(wsProjectNo.value) : null)

/* ---------------- 版本历史 / 对比（jack 2026-10-21） ---------------- */
const docVerVisible = computed(() => route.query.detail === 'startup-document-versions')
const docVerDoc = computed(() => {
  const id = route.query.record
  if (!docVerVisible.value || !designAllowed.value || id == null || Array.isArray(id) || String(id) === '') return null
  const matches = projectFiles.value.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
const designVerVisible = computed(() => route.query.detail === 'startup-design-versions')
/** 对比弹窗 */
const diffVisible = ref(false)
const diffOld = ref(null)
const diffNew = ref(null)
const diffOldLabel = ref('')
const diffNewLabel = ref('')
/** 文档对比（rows 模式） */
const diffRows = ref([])
/** 文档对比：文件正文（旧/新两份快照） */
const diffContent = ref(null)
/* ---- 任意两版对比：版本选择器状态 ---- */
/** 当前对比的文档行 */
const diffDoc = ref(null)
/** 可选版本 [{ id, label, ver }]（新→旧） */
const diffVersions = ref([])
const diffAId = ref('')
const diffBId = ref('')

function openDocVersions(row) {
  if (!designAllowed.value || !projectFiles.value.includes(row) || row.id == null || String(row.id) === '' || projectFiles.value.filter(item => String(item.id) === String(row.id)).length !== 1) return Msg.warning('文档不存在或编号不唯一')
  router.push({ query: { ...route.query, detail: 'startup-document-versions', record: String(row.id) } })
}
function closeVersions() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 仅从唯一匹配的版本快照恢复旧演示数据正文。 */
function resolveDocContent(row) {
  return matchingDocumentSnapshotContent(row, docVersionsOf(row?.id))
}

/** 文档版本 → 对比行（口径与 diffDesigns 一致：old/next + dirty） */
function docDiffRows(oldV, newV) {
  const keys = [
    ['version', '版本'],
    ['status', '状态'],
    ['stage', '当前环节'],
    ['owner', '维护人'],
    ['updated', '更新时间'],
    ['changed', '本次变更']
  ]
  const fmt = (v, k) => {
    if (k === 'changed') return Array.isArray(v) && v.length ? v.join('；') : (v || '—')
    return String(v || '—')
  }
  return keys.map(([k, label]) => {
    const a = fmt(oldV?.[k], k)
    const b = fmt(newV?.[k], k)
    return { key: k, label, old: a, next: b, dirty: a !== b }
  })
}

/** 版本唯一键：版本号 + 更新时间（同名版本可能重复上传） */
const verKey = v => `${v?.version || ''}@${v?.updated || ''}`

/** 版本 → 下拉文案 */
function verLabel(v, i) {
  const latest = i === 0 ? '（最新）' : ''
  return `${v.version}${latest} · ${v.size || ''} ${v.updated || ''}`.replace(/\s+/g, ' ').trim()
}

/** 按 A/B 两个版本重算字段 diff + 正文对照 */
function applyDocDiff(aId, bId) {
  const a = (diffVersions.value.find(x => x.id === aId) || {}).ver || null
  const b = (diffVersions.value.find(x => x.id === bId) || {}).ver || null
  diffRows.value = docDiffRows(a, b)
  diffContent.value = { old: a?.content ?? null, next: b?.content ?? null }
  diffOldLabel.value = a ? `${a.version}（${a.updated || ''}）` : '—'
  diffNewLabel.value = b ? `${b.version}（${b.updated || ''}）` : '—'
}

/**
 * 打开文档版本对比
 *
 * 改造点（2026-10-26）：以前只能「被点的那版 vs 它上一版」✗
 * 现在把该文档**全部版本**塞进弹窗的 A/B 下拉，任意两版都能比 ✓
 * 默认仍是「最新 vs 被点的那版」，与原来的默认口径一致。
 */
function openDocDiff(row, item, idx) {
  const list = docVersionsOf(row.id)
  const all = documentVersionChoices({ ...row, content: resolveDocContent(row) }, list)
  const current = all[0]
  diffVersions.value = all.map((v, i) => ({ id: `${verKey(v)}#${i}`, label: verLabel(v, i), ver: v }))
  diffDoc.value = row

  // 默认：A = 较新的一侧（点的那版的上一版），B = 被点的那版
  // （与原来的「被点版 vs 它上一版」口径一致，只是现在可以再改 ✓）
  const cur = list[idx - 1] || list[0] || current
  const optionFor = version => diffVersions.value.find(option => option.ver === version) || diffVersions.value.find(option => verKey(option.ver) === verKey(version))
  let aId = optionFor(cur)?.id || diffVersions.value[0]?.id || ''
  let bId = optionFor(item)?.id || ''
  if (!bId || bId === aId) bId = diffVersions.value.find(option => option.id !== aId)?.id || ''
  diffAId.value = aId
  diffBId.value = bId
  applyDocDiff(aId, bId)

  diffMode.value = 'fields'
  diffTitle.value = `文档版本对比 · ${row.name}`
  diffVisible.value = true
}

/** 弹窗里切换 A/B 版本 */
function onDiffChange({ aId, bId }) {
  diffAId.value = aId
  diffBId.value = bId
  applyDocDiff(aId, bId)
}

/** 某历史版本是否就是当前生效版本（抽屉「当前」标记 + 回滚按钮显隐） */
function isCurrentVer(v) {
  const d = docVerDoc.value
  return !!(v && d && sameDocumentVersion(v, d))
}

/** 文档版本回滚（与设计回滚同口径：先留痕、再恢复、标回滚目标） */
function rollbackDoc(v) {
  const doc = docVerDoc.value
  if (!writeAllowed.value || !v || !doc || !projectFiles.value.includes(doc) || isCurrentVer(v)) return
  const openedProject = wsProjectNo.value
  const openedPath = route.fullPath
  const openedRole = role.value
  const openedSnapshot = JSON.stringify({ version: doc.version, updated: doc.updated, content: doc.content, status: doc.status, stage: doc.stage, owner: doc.owner, size: doc.size })
  ElMessageBox.confirm(
    `确认回滚到 ${v.version}（${v.updated}）？\n\n回滚前会先把当前版本存入历史，可随时再回滚回来。`,
    '版本回滚',
    { type: 'warning', confirmButtonText: '确认回滚', cancelButtonText: '取消' }
  ).then(() => {
    if (!writeAllowed.value || openedRole !== role.value || openedPath !== route.fullPath || openedProject !== wsProjectNo.value || !projectFiles.value.includes(doc) || !docVersionsOf(doc.id).includes(v) || openedSnapshot !== JSON.stringify({ version: doc.version, updated: doc.updated, content: doc.content, status: doc.status, stage: doc.stage, owner: doc.owner, size: doc.size })) return Msg.warning('页面、角色、项目或文档版本已变化，请重新选择')
    retainCurrentDocumentVersion(doc.id, doc)
    // 恢复所选版本（含正文）
    doc.version = v.version
    doc.size = v.size
    doc.owner = v.owner
    doc.updated = v.updated
    doc.status = v.status
    doc.stage = v.stage
    doc.content = v.content || ''
    // ③ 该历史版本补「已回滚至此」标记（不改写其正文 ✓）；连续回滚只保留最后一次 ✗
    docVersionsOf(doc.id).forEach(x => { x.rollbackTo = false })
    v.rollbackTo = true
    Msg.success(`已回滚到 ${v.version}；回滚前版本已存入历史`)
  }).catch(() => {})
}

function openDesignVersions() {
  if (!designAllowed.value) return Msg.warning('当前项目无法确认或无权访问')
  router.push({ query: { ...route.query, detail: 'startup-design-versions' } })
}

/** 选两个历史版本做对比（也可与「当前设计」比 ✓） */
const designPick = ref([])
watch(() => route.fullPath, () => { diffVisible.value = false; designPick.value = [] })

/** 历史版本表格数据：当前设计排最上（key 为 __cur__ 标记），其后按版本倒序 */
const designPickTable = computed(() => {
  const list = designAllowed.value ? designVersionsOf(wsProjectNo.value) : []
  const rows = [...list]
  if (design.value) rows.unshift({ key: '__cur__', version: '当前', by: design.value.updatedBy || '—', changed: '当前生效的设计' })
  return rows
})

function toggleDesignPick(row, checked) {
  const i = designPick.value.indexOf(row)
  if (checked && i < 0) {
    // 最多选两个（第三个挤掉最早选的 ✓）
    if (designPick.value.length >= 2) designPick.value.shift()
    designPick.value.push(row)
  } else if (!checked && i >= 0) {
    designPick.value.splice(i, 1)
  }
}

function doDesignCompare() {
  if (designPick.value.length !== 2) {
    return ElMessage.warning('请勾选两个版本进行对比')
  }
  openDesignDiff(designPick.value[0], designPick.value[1])
}

/** 某历史版本 与 当前设计 对比 */
function compareWithCurrent(row) {
  openDesignDiff(row, '当前')
}

/**
 * 把「对比的一侧」解析成设计快照
 * 🔴 抽屉表格的行有两种：`{ key:'__cur__' }`（当前设计，**没有 design 字段** ✗）
 *    和历史行 `{ version, design }` ✓ ⇒ 必须在这里归一，不能把行对象直接喂给 diff ✗
 *    （2026-10-21 踩过：行对象传进去 ⇒ arms 全空 ⇒ 组别行消失 ✗）
 */
function resolveDesignSide(v) {
  if (!v) return null
  if (v === '当前') return currentDesignSnapshot()
  if (v.key === '__cur__') return currentDesignSnapshot()
  return v.design ? v.design : v
}
function sideLabel(v, isNew) {
  if (!v) return ''
  if (v === '当前' || v.key === '__cur__') return '当前版本'
  return `${v.version}（${v.savedAt}）`
}

function openDesignDiff(a, b) {
  const oldD = resolveDesignSide(a)
  const newD = resolveDesignSide(b)
  if (!oldD || !newD) return
  diffOld.value = oldD
  diffNew.value = newD
  diffRows.value = []
  diffVersions.value = []; diffAId.value = ''; diffBId.value = ''
  /** 🔴 必须清空文件正文：弹窗是同一实例复用，否则上次文档对比的 diffContent 会残留 ✓ */
  diffContent.value = null
  diffOldLabel.value = sideLabel(a)
  diffNewLabel.value = sideLabel(b)
  diffMode.value = 'design'
  diffTitle.value = '分组与随机化设计版本对比'
  diffVisible.value = true
}

/** 当前设计的快照（用于「当前 vs 历史」） */
function currentDesignSnapshot() {
  if (!design.value) return null
  return JSON.parse(JSON.stringify({
    designType: design.value.designType,
    randomization: design.value.randomization,
    blinding: design.value.blinding,
    unblinding: design.value.unblinding,
    note: design.value.note,
    arms: design.value.arms || []
  }))
}

const diffMode = ref('design')
const diffTitle = ref('版本对比')
const designForm = ref({ designType: '', arms: [], randomization: '', blinding: '', unblinding: '', note: '' })

const designProject = ref('')
const designSourceSnapshot = ref('')
const designRole = ref('')
const designEditorMounted = ref(false)
const designCurrent = computed(() => designEditorMounted.value && writeAllowed.value && designRole.value === role.value && designProject.value === wsProjectNo.value && designSourceSnapshot.value === JSON.stringify(design.value))
const { markBaseline: markDesignBaseline } = useFormLeaveGuard(() => designForm.value, () => designEditOpen.value, () => {})
let initializedDesignProject = ''
function closeDesignEdit() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function openDesignEdit() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-design-edit' } }) }
watch([designEditOpen, wsProjectNo, writeAllowed], ([open]) => {
  if (!open) { initializedDesignProject = ''; designEditorMounted.value = false; return }
  if (!writeAllowed.value || initializedDesignProject) return
  initializedDesignProject = wsProjectNo.value
  const d0 = design.value
  designProject.value = wsProjectNo.value
  designRole.value = role.value
  designEditorMounted.value = true
  designSourceSnapshot.value = JSON.stringify(d0)
  designForm.value = d0
    ? { ...d0, arms: d0.arms.map(a => ({ ...a })) }
    : { designType: '', arms: [{ name: '', type: '试验组', planned: 0, ratio: 1, note: '' }], randomization: RANDOMIZATION_TYPES[0], blinding: '开放', unblinding: '', note: '' }
  markDesignBaseline()
}, { immediate: true })
function addArm() { if (!designCurrent.value) return; designForm.value.arms.push({ name: '', type: '试验组', planned: 0, ratio: 1, note: '' }) }
function removeArm(i) { if (!designCurrent.value) return; designForm.value.arms.splice(i, 1) }
/**
 * 保存设计前把**改动前的那份**压栈成历史版本 ✓
 * （历史版本是"当时的样子"，不是"和现在的差" ✓）
 */
function saveDesign() {
  const f = designForm.value
  const error = protocolDesignEditError({ allowed: designCurrent.value, openedProject: designProject.value, currentProject: wsProjectNo.value, originalSnapshot: designSourceSnapshot.value, currentDesign: design.value, draft: f })
  if (error) return Msg.warning(error)
  const before = currentDesignSnapshot()
  if (before && design.value) {
    pushDesignVersion(wsProjectNo.value, {
      version: nextDesignVersion(wsProjectNo.value),
      savedAt: design.value.updatedAt || nowText(),
      by: design.value.updatedBy || '未记录',
      changed: '保存前的版本快照',
      design: before
    })
  }
  saveGroupDesign(wsProjectNo.value, { ...f, arms: f.arms.map(a => ({ ...a })) })
  markDesignBaseline()
  closeDesignEdit()
  Msg.success('分组与随机化设计已保存')
}

/**
 * 版本回滚（jack 2026-10-21）
 *
 * 🔴 **不是静默覆盖** ✓ —— 回滚必须先留痕：
 *    ① 把「当前版本」压栈进历史（否则历史里查不到回滚前的样子 ✗）
 *    ② 再把选中版本恢复为当前
 *    ③ 历史里补一条「回滚自 Vx」的说明（版本号续编，不改写旧版本 ✗）
 * ⇒ 审计链完整：谁在什么时候回滚到哪个版本，都能从历史里读出来 ✓
 */
function rollbackDesign(v) {
  if (!writeAllowed.value || !v || !v.design || !designVersionsOf(wsProjectNo.value).includes(v)) return
  const openedProject = wsProjectNo.value
  const openedPath = route.fullPath
  const openedRole = role.value
  const cur = currentDesignSnapshot()
  if (!cur) return

  ElMessageBox.confirm(
    `确认回滚到 ${v.version}（${v.savedAt}）？\n\n回滚前会先把当前版本存入历史，可随时再回滚回来。`,
    '版本回滚',
    { type: 'warning', confirmButtonText: '确认回滚', cancelButtonText: '取消' }
  ).then(() => {
    if (!writeAllowed.value || openedRole !== role.value || openedPath !== route.fullPath || openedProject !== wsProjectNo.value || !designVersionsOf(openedProject).includes(v) || JSON.stringify(cur) !== JSON.stringify(currentDesignSnapshot())) return Msg.warning('页面、角色、项目或设计已变化，请重新选择版本')
    // ① 当前压栈
    pushDesignVersion(wsProjectNo.value, {
      version: nextDesignVersion(wsProjectNo.value),
      savedAt: design.value?.updatedAt || nowText(),
      by: design.value?.updatedBy || '未记录',
      changed: `回滚前快照（回滚目标 ${v.version}）`,
      design: cur
    })
    // ② 恢复选中版本为当前
    saveGroupDesign(wsProjectNo.value, JSON.parse(JSON.stringify(v.design)))
    // ③ 该历史版本补一条回滚标记（不改写它的 design ✓）
    const list = designVersionsOf(wsProjectNo.value)
    // 🔴 连续回滚只保留最后一次的「已回滚至此」✗
    list.forEach(x => { x.rollbackTo = false })
    const hit = list.find(x => x.version === v.version && x.savedAt === v.savedAt)
    if (hit) hit.rollbackTo = true
    Msg.success(`已回滚到 ${v.version}；回滚前版本已存入历史`)
  }).catch(() => {})
}

/**
 * 导出对比结果为 CSV（jack 2026-10-21）
 * 导出的就是弹窗里那份 diff 行 ✓（字段/旧值/新值/是否变化）
 */
function exportDiff() {
  const rows = diffMode.value === 'design' ? designRowsForExport.value : diffRows.value
  const content = diffMode.value === 'fields' ? diffContent.value : null
  exportVersionDiffCsv({ title: diffTitle.value, rows, content })
}

/** design 模式导出行（复用 VersionDiffDialog 的 diff 逻辑） */
const designRowsForExport = computed(() => {
  if (diffMode.value !== 'design' || !diffOld.value || !diffNew.value) return []
  return diffDesigns(diffOld.value, diffNew.value)
})

const keyword = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, wsProjectNo.value, 'startup', 'protocol-design'])), { keyword })
const createVisible = computed(() => route.query.detail === 'startup-protocol-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, permitted]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && permitted) createContext.value = { projectNo: wsProjectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createAllowed = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === wsProjectNo.value && createContext.value.role === role.value)
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-protocol-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const previewVisible = ref(false)
const previewRow = ref(null)

/** 预览方案文件 */
function openPreview(row) {
  if (!designAllowed.value || !projectFiles.value.includes(row)) return
  previewRow.value = row
  previewVisible.value = true
}

/** 下载方案文件 */
function downloadFile(row) {
  ElMessage.info('演示功能尚未连接文件下载服务')
}

/** 导出方案清单（CSV） */
function exportList() {
  if (!designAllowed.value) return ElMessage.warning('当前项目无法确认或无权访问')
  const header = ['方案名称', '版本', '文件大小', '负责人', '更新时间', '状态', '阶段']
  const rows = filtered.value.map(r => [r.name, r.version, r.size, r.owner, r.updated, r.status, r.stage])
  downloadCsv('临床试验方案清单.csv', header, rows)
  ElMessage.success(`已导出 ${filtered.value.length} 条方案记录`)
}

/** 上传方案表单字段 */
const createFields = [
  { key: 'name', label: '方案文件名称', required: true, placeholder: '如：临床试验方案_V3.3.pdf' },
  { key: 'version', label: '版本号', required: true, placeholder: '如：V3.3' },
  { key: 'size', label: '文件大小', placeholder: '如：4.9 MB' },
  { key: 'owner', label: '负责人', required: true },
  { key: 'stage', label: '当前阶段', type: 'select', options: ['起草中', '申办方已确认', '伦理已提交', '生效'] },
  { key: 'remark', label: '版本说明', type: 'textarea', span: 24, placeholder: '说明本次修订的主要内容' }
]

/** 上传方案：进入「审核中」，待确认后生效 */
function saveProtocol(payload) {
  if (!createVisible.value || !createAllowed.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  let id = Date.now()
  while (mockFiles.value.some(row => row.id === id)) id++
  const newDoc = {
    id,
    projectNo: wsProjectNo.value,
    name: payload.name,
    version: payload.version,
    size: payload.size || '—',
    owner: payload.owner,
    updated: nowText(),
    status: '审核中',
    stage: payload.stage || '起草中',
    remark: payload.remark || ''
  }
  mockFiles.value.push(newDoc)
  // 🔴 新上传的文档也要有版本历史第一条 ✓（否则它的历史抽屉是空的 ✗）
  //    changed 用「版本说明」✗（没有则标为新建上传 ✓）
  pushDocVersion(newDoc.id, {
    version: newDoc.version,
    size: newDoc.size,
    owner: newDoc.owner,
    updated: newDoc.updated,
    status: newDoc.status,
    stage: newDoc.stage,
    changed: payload.remark ? [payload.remark] : ['新建上传'],
    by: payload.owner
  })
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`方案「${payload.name}」已登记，状态为「审核中」`)
}

const mockFiles = startupProtocolDocuments
const projectFiles = computed(() => designAllowed.value ? mockFiles.value.filter(row => row.projectNo === wsProjectNo.value) : [])
const { open: protocolDetailOpen, active, show: openDetail, close: closeProtocolDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-protocol-doc', projectFiles, designAllowed)

// 旧演示文档仅在版本和时间唯一匹配时恢复快照正文。
mockFiles.value.forEach(r => { if (!r.content) { const content = resolveDocContent(r); if (content !== null) r.content = content } })

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return projectFiles.value
  return projectFiles.value.filter(f => [f.name, f.version, f.owner, f.status].some(v => String(v || '').toLowerCase().includes(k)))
})

/* ---------------- 方案变更（2026-10-26） ---------------- */
const router = useRouter()
/** 发起变更的文档：固定取「方案」这一份（列表第一行） */
const changeDoc = computed(() => projectFiles.value[0] || null)
const changeVisible = computed(() => route.query.detail === 'startup-protocol-change')
/** 本次变更记录（含待办清单） */
const changeRecord = computed({ get: () => designAllowed.value ? startupProtocolChanges.get(wsProjectNo.value) || null : null, set: value => { if (writeAllowed.value) startupProtocolChanges.set(wsProjectNo.value, value) } })
const changeContext = ref(null)
const changeForm = ref(null)
const changeTarget = computed(() => {
  const id = route.query.record
  if (id == null || Array.isArray(id) || String(id) === '') return null
  const matches = projectFiles.value.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
const changeAllowed = computed(() => !!changeContext.value && writeAllowed.value && changeContext.value.role === role.value && changeContext.value.projectNo === wsProjectNo.value && changeTarget.value?.id === changeContext.value.id && changeTarget.value?.version === changeContext.value.version)
let changeRouteIdentity = ''
watch([changeVisible, writeAllowed, changeTarget, () => route.fullPath], ([open, allowed, target, fullPath]) => {
  if (!open) { changeContext.value = null; changeRouteIdentity = '' }
  else if (changeRouteIdentity !== fullPath) { changeContext.value = null; changeRouteIdentity = fullPath }
  if (!open) return
  if (!changeContext.value && allowed && target) changeContext.value = { projectNo: wsProjectNo.value, role: role.value, id: target.id, version: target.version }
}, { immediate: true, flush: 'sync' })
watch([wsProjectNo, validScope], () => {
  designPick.value = []
  diffVisible.value = false; diffDoc.value = null; diffVersions.value = []; diffContent.value = null; diffOld.value = null; diffNew.value = null
  previewVisible.value = false; previewRow.value = null
})
watch(designAllowed, allowed => { if (!allowed) { diffVisible.value = false; designPick.value = [] } })

function openChange() {
  if (!writeAllowed.value || !changeDoc.value) return ElMessage.warning('当前项目没有可操作的方案文档或角色无权编辑')
  if (changeDoc.value.id == null || String(changeDoc.value.id) === '' || projectFiles.value.filter(row => String(row.id) === String(changeDoc.value.id)).length !== 1) return ElMessage.warning('方案文档编号无效或不唯一，无法登记变更')
  router.push({ query: { ...route.query, detail: 'startup-protocol-change', record: String(changeDoc.value.id) } })
}
function closeChange() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

function onChangeSaved(payload) {
  const ctx = changeContext.value
  const doc = projectFiles.value.find(row => row.id === ctx?.id)
  if (!changeAllowed.value || !ctx || !doc || payload.docId !== ctx.id) return ElMessage.warning('项目或方案版本已变化，请重新打开')
  const n = parseFloat(String(payload.fromVersion || '').replace(/^v/i, '')) || 0
  const to = 'V' + (Math.round(n * 10) + 1) / 10
  changeRecord.value = { ...payload, toVersion: to, createdAt: nowText(), by: '当前用户' }
  changeForm.value?.markSaved()
  closeChange()
  ElMessage.success(`方案变更已登记（${payload.fromVersion} → ${to}）：生成 ${payload.impacts.length} 项待办`)
}

const changeSummary = computed(() => impactSummary(changeRecord.value?.impacts || []))

function toggleImpact(it) {
  if (!writeAllowed.value || !changeRecord.value?.impacts?.includes(it)) return
  it.status = it.status === '已完成' ? '待办' : '已完成'
}

function jumpImpact(it) {
  if (!designAllowed.value || !wsProjectId.value || !it?.jump) return
  const { detail, record, tab, mode, view, ...query } = route.query
  const project = encodeURIComponent(wsProjectId.value)
  return router.push(it.jump.kind === 'startup'
    ? { path: `/workspace/${project}/startup`, query: { ...query, view: it.jump.view } }
    : { path: `/workspace/${project}/${it.jump.view}`, query })
}

/** 待办按组展示 */
const changeGroups = computed(() => {
  const list = changeRecord.value?.impacts || []
  const names = [...new Set(list.map(i => i.group))]
  return names.map(name => ({ name, items: list.filter(i => i.group === name) }))
})

function statusType(s) {
  return s === '生效' ? 'success' : (s === '待审核' ? 'warning' : 'info')
}



const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword })
</script>

<template>
  <div class="protocol-root">
  <PageFrame v-show="!designEditOpen && !protocolDetailOpen && !createVisible && !changeVisible && !docVerVisible && !designVerVisible" class="startup-page">
    <el-alert :type="designAllowed ? 'info' : 'warning'" :title="designAllowed ? '仅显示明确归属当前项目的会话方案文档；历史未归属演示文档不显示。' : '当前项目无法确认或无权访问。'" :closable="false" show-icon />
    <PageHeader title="方案与研究设计">
      <template #description>管理临床试验方案、研究者手册、CRF 表等核心研究设计文档；方案版本须经审核与申办方确认后生效</template>
      <template #actions>
        <el-button @click="exportList"><el-icon><Download /></el-icon>导出</el-button>
        <el-button v-if="writeAllowed" type="warning" plain @click="openChange">方案变更</el-button>
        <el-button v-if="writeAllowed" type="primary" @click="openCreate"><el-icon><Plus /></el-icon>登记方案</el-button>
      </template>
    </PageHeader>
    <!-- 方案变更待办：登记变更后出现，按「阻断项优先」提示该做什么 -->
    <div v-if="changeRecord" class="file-section pc-panel">
      <div class="pc-panel-head">
        <div class="pc-panel-title">
          <b>方案变更待办</b>
          <span class="pc-panel-meta">
            {{ changeRecord.fromVersion }} → {{ changeRecord.toVersion }} · {{ changeRecord.type }} ·
            {{ changeRecord.createdAt }} 登记 · 共 {{ changeSummary.total }} 项，已完成 {{ changeSummary.done }} 项
            <template v-if="changeSummary.blocking">，<b class="pc-block">阻断 {{ changeSummary.blocking }} 项</b></template>
          </span>
        </div>
        <div class="pc-panel-right">
          <el-progress :percentage="changeSummary.pct" :stroke-width="8" :show-text="false" style="width: 140px" />
          <span class="pc-pct">{{ changeSummary.pct }}%</span>
          <el-button v-if="writeAllowed" link type="primary" size="small" @click="changeRecord = null">收起</el-button>
        </div>
      </div>

      <el-alert
        v-if="changeSummary.blocking"
        type="warning"
        :closable="false"
        show-icon
        :title="`还有 ${changeSummary.blocking} 项阻断待办未完成：伦理批准、研究者培训、重知情等未闭环前，新版本不得实施`"
        class="pc-alert"
      />

      <div v-for="g in changeGroups" :key="g.name" class="pc-group">
        <div class="pc-group-name">{{ g.name }}</div>
        <div v-for="it in g.items" :key="it.key" class="pc-item" :class="{ done: it.status === '已完成' }">
          <el-checkbox :disabled="!writeAllowed" :model-value="it.status === '已完成'" @change="toggleImpact(it)" />
          <span class="pc-item-name">{{ it.name }}</span>
          <el-tag v-if="it.blocking" type="danger" effect="plain" size="small">阻断</el-tag>
          <span class="pc-item-owner">{{ it.owner }}</span>
          <span class="pc-item-why">{{ it.why }}</span>
          <el-button v-if="it.jump" link type="primary" size="small" @click="jumpImpact(it)">去{{ it.jump.label }}</el-button>
        </div>
      </div>
    </div>

    <div class="file-section">
      <div class="section-header ctms-filter-strip">
        <span class="section-title">方案文档列表</span>
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="搜索文档" :prefix-icon="Search" style="width:200px" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
      </div>
      <TableScrollRegion label="方案文档列表">
      <el-table data-ctms-table-id="b967b872-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="name" label="文档名称" width="260" fixed="left" />
        <el-table-column prop="version" label="版本" width="80" />
        <el-table-column prop="size" label="大小" width="90" />
        <el-table-column prop="owner" label="维护人" width="100" />
        <el-table-column prop="updated" label="更新时间" width="150" />
        <el-table-column prop="stage" label="当前环节" width="150" fixed="right" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100" fixed="right">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <TableRowActions><el-button type="primary" text   @click="openPreview(row)">预览</el-button>
            <el-button type="primary" text   @click="downloadFile(row)">下载</el-button>
            <el-button type="primary" text   @click="openDetail(row)">审批流程</el-button>
            <el-button type="primary" text   @click="openDocVersions(row)">版本历史</el-button></TableRowActions>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    <!-- 分组与随机化设计：分组设计属于方案的一部分 -->
    <div class="file-section">
      <div class="section-header">
        <span class="section-title">分组与随机化设计</span>
        <div class="gd-head-right">
          <el-tag v-if="design && design.blinding && design.blinding !== '开放'" type="warning" effect="plain" size="small">
            {{ design.blinding }} · 分组信息受盲态保护
          </el-tag>
          <el-button size="small" @click="openDesignVersions">版本历史</el-button>
          <el-button v-if="writeAllowed" size="small" @click="openDesignEdit">{{ design ? '编辑设计' : '新增设计' }}</el-button>
        </div>
      </div>

      <el-empty v-if="!design" description="尚未维护分组与随机化设计" :image-size="60" />
      <template v-else>
        <div class="gd-kv">
          <span class="k">设计类型</span><span class="v">{{ design.designType || '—' }}</span>
          <span class="k">随机化方式</span><span class="v">{{ design.randomization || '—' }}</span>
          <span class="k">盲态类型</span><span class="v">{{ design.blinding || '—' }}</span>
          <span class="k">揭盲规则</span><span class="v">{{ design.unblinding || '—' }}</span>
          <span class="k">计划总例数</span><span class="v">{{ summary.total }} 例<template v-if="summary.ratioText"> · 随机比例 {{ summary.ratioText }}</template></span>
          <span class="k">最近更新</span><span class="v">{{ design.updatedAt || '—' }}</span>
        </div>

        <TableScrollRegion label="研究分组">
        <el-table data-ctms-table-id="b967b872-2" :data="arms" border stripe size="small" class="project-display-table">
          <el-table-column prop="name" label="组名" min-width="240" show-overflow-tooltip />
          <el-table-column prop="type" label="组别类型" width="110" align="center" />
          <el-table-column prop="planned" label="计划例数" width="100" align="center" />
          <el-table-column label="随机比例" width="100" align="center">
            <template #default="s">{{ s.row.ratio || 1 }}</template>
          </el-table-column>
          <el-table-column prop="note" label="备注" min-width="160" show-overflow-tooltip />
        </el-table>
        </TableScrollRegion>

        <div v-if="design.note" class="gd-note">{{ design.note }}</div>
      </template>
    </div>





    <DocumentPreviewDialog
      v-model="previewVisible"
      :file-name="previewRow?.name || ''"
      :meta="previewRow ? { 版本: previewRow.version, 文件大小: previewRow.size, 负责人: previewRow.owner, 更新时间: previewRow.updated, 当前状态: previewRow.status, 所处阶段: previewRow.stage } : {}"
    />

    <!-- 方案变更登记：登记后生成影响待办 -->
  </PageFrame>
    <!-- ============ 文档版本历史（jack 2026-10-21） ============ -->
    <PageFrame kind="workspace" v-if="docVerVisible" class="design-edit-page">
      <PageHeader title="文档版本历史"><template #back><PageBackButton @click="closeVersions">返回方案与研究设计</PageBackButton></template></PageHeader>
      <template v-if="docVerDoc">
        <div class="vh-doc-head">
          <div>
            <strong>{{ docVerDoc.name }}</strong>
            <span>当前版本 {{ docVerDoc.version }} · {{ docVerDoc.updated }} · {{ docVerDoc.owner }}</span>
          </div>
          <el-tag :type="statusType(docVerDoc.status)" effect="plain" size="small">{{ docVerDoc.status }}</el-tag>
        </div>

        <el-timeline class="vh-timeline">
          <el-timeline-item
            v-for="(v, i) in docVersionsOf(docVerDoc.id)"
            :key="i"
            :type="isCurrentVer(v) ? 'primary' : 'info'"
            :hollow="!isCurrentVer(v)"
            size="normal"
          >
            <div class="vh-item" :class="{ 'is-current': isCurrentVer(v) }">
              <div class="vh-item-head">
                <span class="vh-ver">{{ v.version }}</span>
                <el-tag v-if="isCurrentVer(v)" type="success" effect="plain" size="small">当前</el-tag>
                <el-tag v-else type="info" effect="plain" size="small">历史</el-tag>
                <el-tag v-if="v.rollbackTo" type="warning" effect="plain" size="small">已回滚至此</el-tag>
                <span class="vh-time">{{ v.updated }} · {{ v.owner }}</span>
                <el-button
                  v-if="i < docVersionsOf(docVerDoc.id).length - 1"
                  link
                  type="primary"
                  size="small"
                  :aria-label="`将文档 ${v.version} 与下一版本对比`"
                  @click="openDocDiff(docVerDoc, docVersionsOf(docVerDoc.id)[i + 1], i + 1)"
                >与下一版本对比</el-button>
                <el-button
                  v-if="writeAllowed && !isCurrentVer(v)"
                  link
                  type="warning"
                  size="small"
                  :aria-label="`回滚文档至 ${v.version}`"
                  @click="rollbackDoc(v)"
                >回滚到此版本</el-button>
              </div>
              <div class="vh-item-meta">
                <span>{{ v.status }}</span><span class="vh-dot">·</span><span>{{ v.stage }}</span>
                <template v-if="v.size"><span class="vh-dot">·</span><span>{{ v.size }}</span></template>
              </div>
              <div v-if="v.changed && v.changed.length" class="vh-item-changed">
                <span class="vh-changed-label">本次变更</span>
                <span>{{ Array.isArray(v.changed) ? v.changed.join('；') : v.changed }}</span>
              </div>
            </div>
          </el-timeline-item>
        </el-timeline>

        <el-empty v-if="!docVersionsOf(docVerDoc.id).length" description="该文档暂无历史版本" :image-size="70" />
        <div class="vh-note">
          版本历史来自上传与修订记录；方案修订（Amendment）后须重新走审核，并同步伦理备案与人类遗传资源申报。
        </div>
      </template>
      <el-empty v-else description="文档不存在、编号不唯一或当前角色无权访问" />
    </PageFrame>

    <!-- ============ 分组与随机化设计版本历史（jack 2026-10-21） ============ -->
    <PageFrame kind="workspace" v-if="designVerVisible" class="design-edit-page">
      <PageHeader title="分组与随机化设计 · 版本历史"><template #back><PageBackButton @click="closeVersions">返回方案与研究设计</PageBackButton></template></PageHeader>
      <template v-if="designAllowed">
      <div class="vh-toolbar">
        <span class="vh-toolbar-tip">勾选两个版本进行对比；「当前设计」会参与对比</span>
        <el-button size="small" type="primary" :disabled="designPick.length !== 2" @click="doDesignCompare">
          对比所选
        </el-button>
      </div>

      <TableScrollRegion label="研究设计版本">
      <el-table data-ctms-table-id="b967b872-3" :data="designPickTable" size="small" border>
        <el-table-column width="46" align="center">
          <template #default="{ row }">
            <el-checkbox
              :model-value="designPick.indexOf(row) >= 0"
              @change="v => toggleDesignPick(row, v)"
            ><span class="visually-hidden">选择研究设计 {{ row.version }} 进行对比</span></el-checkbox>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="80" />
        <el-table-column label="保存时间" width="150">
          <template #default="{ row }">{{ row.key === '__cur__' ? (design?.updatedAt || '当前') : row.savedAt }}</template>
        </el-table-column>
        <el-table-column prop="by" label="操作人" width="90" />
        <el-table-column prop="changed" label="变更说明" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.changed }}</span>
            <el-tag v-if="row.rollbackTo" type="warning" effect="plain" size="small" style="margin-left:6px">已回滚至此</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" align="center">
          <template #default="{ row }">
            <el-button type="primary" text v-if="row.key !== '__cur__'"   size="small" :aria-label="`将研究设计 ${row.version} 与当前对比`" @click="compareWithCurrent(row)">与当前比</el-button>
            <el-button type="primary" text v-if="writeAllowed && row.key !== '__cur__'"   size="small" :aria-label="`回滚研究设计至 ${row.version}`" @click="rollbackDesign(row)">回滚到此版本</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="vh-note">
        每次保存设计，改动前的那份会压栈成历史版本；历史版本是「当时的样子」，对比时逐字段 diff。
      </div>
      </template>
      <el-empty v-else description="当前项目无法确认或当前角色无权访问" />
    </PageFrame>

    <!-- ============ 版本对比（jack 2026-10-21） ============ -->
    <VersionDiffDialog
      v-model="diffVisible"
      :title="diffTitle"
      :mode="diffMode"
      :old-design="diffOld"
      :new-design="diffNew"
      :rows="diffRows"
      :content="diffContent"
      :old-label="diffOldLabel"
      :new-label="diffNewLabel"
      :versions="diffVersions"
      :a-id="diffAId"
      :b-id="diffBId"
      @change="onDiffChange"
      @export="exportDiff"
    />




    <ProtocolChangeDialog v-if="changeVisible && changeContext" :key="route.fullPath" ref="changeForm" :model-value="true" :allowed="changeAllowed" :doc="changeTarget" @update:model-value="closeChange" @save="onChangeSaved" />
    <PageFrame kind="workspace" v-else-if="changeVisible" class="design-edit-page"><PageHeader title="方案变更登记"><template #back><PageBackButton @click="closeChange">返回方案与研究设计</PageBackButton></template></PageHeader><el-empty description="方案不存在、编号不唯一或当前角色无权访问" /></PageFrame>
    <CreateRecordPage v-if="createVisible" :key="wsProjectNo" ref="createForm" :model-value="true" :available="createAllowed" :unavailable-text="createContext ? '项目或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="登记方案文档" intro="仅登记文档信息，不上传实际文件；登记后进入审核中状态。" :fields="createFields" confirm-text="登记方案" @update:model-value="closeCreate" @save="saveProtocol" />
    <PageFrame kind="workspace" v-if="protocolDetailOpen" class="design-edit-page">
      <PageHeader title="方案文档审批流程"><template #back><PageBackButton @click="closeProtocolDetail">返回方案列表</PageBackButton></template></PageHeader>
      <template v-if="active">
        <div class="pd-head">
          <el-icon class="pd-ic"><Document /></el-icon>
          <div>
            <strong>{{ active.name }}</strong>
            <span>版本 {{ active.version }} · 维护人 {{ active.owner }} · {{ active.size }}</span>
          </div>
          <el-tag :type="statusType(active.status)" effect="plain" size="small">{{ active.status }}</el-tag>
        </div>
        <div class="pd-kv">
          <span class="k">文档名称</span><span class="v">{{ active.name }}</span>
          <span class="k">版本</span><span class="v">{{ active.version }}</span>
          <span class="k">维护人</span><span class="v">{{ active.owner }}</span>
          <span class="k">更新时间</span><span class="v">{{ active.updated }}</span>
          <span class="k">当前环节</span><span class="v">{{ active.stage }}</span>
        </div>
        <div class="pd-block-title">审批流程</div>
        <EngineApprovalPanel ref="approvalPanel" :actionable="writeAllowed" :validate-action="() => writeAllowed && !!active && projectFiles.filter(item => String(item.id) === String(active.id)).length === 1"
          process-definition-key="CTMS_ProtocolApproval"
          :business-key="`${wsProjectNo}:${active.no || active.id}`"
          :business-name="active.name || ''"
          :record="active"
          :summary-fields="['version', 'size', 'owner', 'updated', 'status', 'stage']"
        />
        <div class="pd-note">
          方案修订（Amendment）后须重新走审核流程，并同步更新<b>伦理备案</b>与<b>人类遗传资源申报</b>（如涉及样本量或检测项目变化）。
        </div>
      </template>
      <el-empty v-if="!active" description="文档不存在、所属项目不匹配或无权访问" />
    </PageFrame>
    <PageFrame kind="workspace" v-if="designEditOpen" class="design-edit-page">
      <PageHeader title="分组与随机化设计"><template #back><PageBackButton @click="closeDesignEdit">返回方案与研究设计</PageBackButton></template></PageHeader>
      <div v-if="designEditorMounted" v-show="designCurrent" :inert="!designCurrent || undefined">
      <el-form label-width="110px" class="management-form">
        <el-form-item label="设计类型">
          <el-input v-model="designForm.designType" placeholder="如：随机双盲安慰剂对照 / 单臂剂量爬坡" />
        </el-form-item>
        <el-form-item label="组别">
          <div class="gd-arms">
            <div v-for="(a, i) in designForm.arms" :key="i" class="gd-arm-row">
              <el-input v-model="a.name" :aria-label="`第 ${i + 1} 组名称`" placeholder="组名（如 试验组 / 安慰剂组）" style="flex:1" />
              <el-select v-model="a.type" :aria-label="`第 ${i + 1} 组类型`" style="width:120px">
                <el-option v-for="t in ARM_TYPES" :key="t" :label="t" :value="t" />
              </el-select>
              <el-input-number v-model="a.planned" :aria-label="`第 ${i + 1} 组计划例数`" :min="0" :controls="false" placeholder="例数" style="width:96px" />
              <el-input-number v-model="a.ratio" :aria-label="`第 ${i + 1} 组随机比例`" :min="1" :controls="false" placeholder="比例" style="width:86px" />
              <el-input v-model="a.note" :aria-label="`第 ${i + 1} 组备注`" placeholder="备注" style="width:130px" />
              <el-button link type="danger" :aria-label="`删除第 ${i + 1} 组 ${a.name || '未命名'}`" @click="removeArm(i)">删除</el-button>
            </div>
            <el-button size="small" @click="addArm">+ 增加组别</el-button>
          </div>
        </el-form-item>
        <el-form-item label="随机化方式">
          <el-select v-model="designForm.randomization" style="width:100%">
            <el-option v-for="t in RANDOMIZATION_TYPES" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="盲态类型">
          <el-select v-model="designForm.blinding" style="width:100%">
            <el-option v-for="t in BLINDING_TYPES" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="揭盲规则">
          <el-input v-model="designForm.unblinding" placeholder="如：仅紧急揭盲 / 锁库后按流程揭盲" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="designForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <div class="design-edit-actions">
        <el-button @click="closeDesignEdit">取消</el-button>
        <el-button type="primary" @click="saveDesign">保存</el-button>
      </div>
      </div>
      <el-empty v-if="!designCurrent" :description="designEditorMounted ? '项目、角色或设计已变化，草稿已保留；恢复原上下文后可继续' : '当前项目无法确认或当前角色无权编辑'" />
    </PageFrame>
  </div>
</template>

<style scoped>
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.protocol-root { height: 100%; min-height: 0; }
.design-edit-page { height: 100%; overflow: auto; background: var(--ctms-page-bg); }
.design-edit-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
@media (max-width: 767px) { .gd-arm-row { flex-wrap: wrap; } }
/* ---- 方案变更待办 ---- */
.pc-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; }
.pc-panel-title b { font-size: 14px; color: #24242d; }
.pc-panel-meta { margin-left: 10px; font-size: 12px; color: var(--ctms-text-2); }
.pc-panel-right { display: flex; align-items: center; gap: 8px; }
.pc-pct { font-size: 12px; color: #50505b; }
.pc-block { color: #c45656; }
.pc-alert { margin-bottom: 10px; }
.pc-group { margin-bottom: 8px; }
.pc-group-name { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin: 6px 0 5px; }
.pc-item { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; padding: 5px 8px; border-radius: 4px; font-size: 12px; background: #fafbfc; margin-bottom: 4px; }
.pc-item.done { opacity: .6; }
.pc-item.done .pc-item-name { text-decoration: line-through; }
.pc-item-name { font-weight: 500; color: #24242d; }
.pc-item-owner { color: #50505b; }
.pc-item-why { flex: 1; min-width: 220px; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.startup-page { display: flex; flex-direction: column; background: transparent; min-height: 100%; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.gd-head-right { display: flex; align-items: center; gap: 10px; }
.gd-kv { display: grid; grid-template-columns: 100px 1fr 100px 1fr; gap: 9px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin-bottom: 12px; }
.gd-kv .k { color: var(--ctms-text-2); }
.gd-kv .v { color: #24242d; }
.gd-note { margin-top: 10px; padding: 10px 12px; border-radius: 6px; background: #f7f7f8; color: #50505b; font-size: 12px; line-height: 1.7; }
.gd-arms { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.gd-arm-row { display: flex; align-items: center; gap: 8px; }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }

.pd-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.pd-ic { font-size: 26px; color: #0066f2; }
.pd-head strong { font-size: 14px; color: #24242d; display: block; }
.pd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 3px; }
.pd-head .el-tag { margin-left: auto; }
.pd-kv { display: grid; grid-template-columns: 90px 1fr; gap: 8px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin: 14px 0; }
.pd-kv .k { color: var(--ctms-text-2); }
.pd-kv .v { color: #24242d; }
.pd-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.pd-note { margin-top: 16px; padding: 10px 12px; border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7; }

/* ---- 版本历史 / 对比（jack 2026-10-21） ---- */
.vh-doc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.vh-doc-head strong { display: block; font-size: 14px; color: #24242d; }
.vh-doc-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 3px; }
.vh-timeline { padding: 6px 0 0 4px; }
.vh-item-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.vh-item-head .vh-ver { font-size: 13px; font-weight: 600; color: #24242d; }
.vh-item-head .vh-time { font-size: 12px; color: var(--ctms-text-2); }
.vh-item-head .el-button { margin-left: auto; }
.vh-item-meta { margin-top: 3px; font-size: 12px; color: #6b7280; }
.vh-dot { margin: 0 5px; color: #b4b7be; }
.vh-item-changed {
  margin-top: 5px; padding: 5px 9px; border-radius: 4px;
  background: #f7f7f8; font-size: var(--ctms-fs-aux); color: #50505b; line-height: var(--ctms-lh-aux);
}
.vh-changed-label { margin-right: 6px; color: #0066f2; font-weight: 500; }
.vh-item.is-current .vh-item-changed { background: #f0f6ff; color: #0066f2; }
.vh-note { margin-top: 14px; padding: 10px 12px; border-radius: 6px; background: #f7f7f8; color: #50505b; font-size: 12px; line-height: 1.7; }
.vh-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.vh-toolbar-tip { font-size: 12px; color: var(--ctms-text-2); }
</style>
