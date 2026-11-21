<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
/**
 * 试验参与者详情
 *
 * 两个页签：详情（基本信息 / 状态流转 / 变更记录）+ **试验参与者文件**。
 *
 * 「试验参与者文件」是试验参与者级**源文件**（已签署 ICF、检验报告、病程记录…）的
 * **唯一维护入口**（需求 2.1.8 的「增删改」对象是目录，文件本体归这里管）：
 *  · 远程监查 → 试验参与者文件夹：只读阅览（脱敏 / 水印 / 留痕）
 *  · 本页签：上传文件 / 上传新版本 / 作废；目录维护 —— 一级目录由系统预置不可动，
 *    **二级及以下可新建 / 重命名 / 删除**（2026-10-26 甲方口径）
 *  · 数据单一来源 `data/subjectFiles.js`，两边读同一份
 *
 * 受控约束（源文件是核查第一现场）：
 *  · 上传即**受控**，**不提供物理删除**，只能作废（记录与版本全部保留）
 *  · 含文件的目录不可删除
 *  · 知情同意书必须填签署日期，且不得晚于台账登记的知情同意日期（GCP 2020 第二十三条）
 */
import { computed, ref, watch, resolveComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Document, Folder, FolderAdd } from '@element-plus/icons-vue'
import ApprovalFlowDiagram from '../../project-management/dialogs/ApprovalFlowDiagram.vue'
import SubjectFileFormDialog from './SubjectFileFormDialog.vue'
import { SUBJECT_LIFECYCLE } from '../../../data/subjectManagement.js'
import { isBlindedProject } from '../../../data/projectManagement.js'
import {
  subjectFoldersOf, countSubjectFiles, renameSubjectFolder, removeSubjectFolder, addSubjectFolder,
  addSubjectFile, addSubjectFileVersion, voidSubjectFile, ensureSubjectFileBook, subjectFolders
} from '../../../data/subjectFiles.js'
import { logSubjectAudit } from '../../../data/subjectAudit.js'
import { currentAccount, userRows } from '../../../data/platformManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { uniqueSubjectFileNode, subjectFileContextError } from '../../../utils/subjectFileContext.js'

const props = defineProps({ modelValue: Boolean, page: Boolean, subject: { type: Object, default: null } })
const drawerComponent = resolveComponent('el-drawer')
const route = useRoute()
const router = useRouter()
defineEmits(['update:modelValue'])

const { role } = useRoleManagement()
const { projectId, projectNo } = useWorkspaceProject()
const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '当前用户'

/** 可维护试验参与者源文件的角色（其余角色只读查阅） */
const WRITE_ROLES = ['CRC', 'PI', '系统管理员', '业务管理员']
const canEdit = computed(() => WRITE_ROLES.includes(role.value) && hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && props.subject?.projectNo === projectNo.value)
const groupLabel = computed(() => isBlindedProject(props.subject?.projectNo) ? '盲态保护' : (props.subject?.group || '未分组'))

const activeTab = ref('detail')
const selectedFolderId = ref('')
const formVisible = computed(() => ['subject-file-new', 'subject-file-version'].includes(route.query.mode))
const formMode = computed(() => route.query.mode === 'subject-file-version' ? 'version' : 'new')
const formFile = ref(null)
const historyVisible = computed(() => props.page && route.query.mode === 'subject-file-history')
const historyFile = computed(() => {
  const id = route.query.fileTarget
  if (!historyVisible.value || typeof id !== 'string' || !hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) || props.subject?.projectNo !== projectNo.value) return null
  const match = uniqueSubjectFileNode(subjectFolders, id)
  return match && match.subject === props.subject?.screenNo && match.node.nodeType === 'file' ? match.node : null
})

const fileForm = ref(null)
let openedSubject = null, subjectSnapshot = '', openedTarget = null, targetSnapshot = '', targetId = '', openedRole = ''
function captureFileContext(node) {
  const match = uniqueSubjectFileNode(subjectFolders, node?.id)
  if (!canEdit.value || !match || match.node !== node || match.subject !== props.subject?.screenNo) return false
  openedSubject = props.subject; openedTarget = match.node; targetId = match.node.id
  openedRole = role.value
  subjectSnapshot = JSON.stringify({ projectNo: openedSubject.projectNo, screenNo: openedSubject.screenNo, name: openedSubject.name, icfDate: openedSubject.icfDate })
  targetSnapshot = JSON.stringify(openedTarget)
  return true
}
function filePreflight() {
  if (!openedRole || openedRole !== role.value) return '角色已变化，请重新打开'
  return subjectFileContextError({ allowed: canEdit.value, projectNo: projectNo.value, subject: props.subject, openedSubject, subjectSnapshot, target: uniqueSubjectFileNode(subjectFolders, targetId), openedTarget, targetSnapshot, mode: formMode.value })
}
function captureOperation(node) {
  const match = uniqueSubjectFileNode(subjectFolders, node?.id)
  if (!canEdit.value || !match || match.node !== node || match.subject !== props.subject?.screenNo) return null
  return { project: projectNo.value, subject: props.subject, subjectNo: props.subject.screenNo, target: node, snapshot: JSON.stringify(node) }
}
function operationStillValid(context) {
  const match = context && uniqueSubjectFileNode(subjectFolders, context.target.id)
  return Boolean(context && canEdit.value && projectNo.value === context.project && props.subject === context.subject && props.subject?.screenNo === context.subjectNo && match?.subject === context.subjectNo && match.node === context.target && JSON.stringify(match.node) === context.snapshot)
}

watch(() => props.subject, () => {
  activeTab.value = props.page && route.query.tab === 'files' ? 'files' : 'detail'
  selectedFolderId.value = ''
  // 一级目录由系统预置：老参与者首次打开详情时补齐标准目录（幂等，已有目录不动）
  if (props.subject?.screenNo) ensureSubjectFileBook(props.subject.screenNo)
}, { immediate: true })

let initializedFileRoute = ''
watch([formVisible, () => route.query.fileTarget, () => route.query.mode, () => props.subject], ([open, id]) => {
  if (!open) { initializedFileRoute = ''; openedSubject = null; openedTarget = null; openedRole = ''; return }
  const key = `${route.query.mode}:${String(id || '')}`
  if (initializedFileRoute === key) return
  initializedFileRoute = ''; openedSubject = null; openedTarget = null; openedRole = ''
  if (typeof id !== 'string') return
  const match = uniqueSubjectFileNode(subjectFolders, id)
  if (!match || !captureFileContext(match.node)) return
  if (formMode.value === 'version' && (match.node.nodeType !== 'file' || match.node.voided)) return
  if (formMode.value === 'new' && match.node.nodeType !== 'folder') return
  initializedFileRoute = key
  formFile.value = formMode.value === 'version' ? match.node : null
}, { immediate: true, flush: 'sync' })
function closeFileForm() { const { mode, fileTarget, ...query } = route.query; router.replace({ query }) }

watch(() => route.query.tab, tab => { if (props.page) activeTab.value = tab === 'files' ? 'files' : 'detail' })
watch(activeTab, tab => {
  if (props.page && route.query.detail === 'subject' && (route.query.tab || 'detail') !== tab) {
    router.replace({ query: { ...route.query, tab } })
  }
})

/**
 * 试验参与者状态流转
 * 筛选登记 → 签署知情同意 → 随机入组 → 给药治疗 → 随访 → 研究结束
 * 筛败在「随机入组」标记驳回；退出在「研究结束」标记驳回。
 */
const flowSteps = computed(() => {
  const s = props.subject
  if (!s) return []
  const state = {
    '筛选登记': 'passed',
    '签署知情同意': s.icfDate ? 'passed' : 'current',
    '随机入组': s.randomNo ? 'passed' : (s.status === '筛选失败' ? 'rejected' : 'pending'),
    '给药治疗': ['给药中', '随访', '结束', '退出'].includes(s.status) ? 'passed' : 'pending',
    '随访': ['随访', '结束', '退出'].includes(s.status) ? 'passed' : 'pending',
    '研究结束': s.status === '结束' ? 'passed' : (s.status === '退出' ? 'rejected' : 'pending')
  }
  const hist = s.history || []
  const timeOf = keyword => {
    const hit = [...hist].reverse().find(h => h.reason && h.reason.includes(keyword))
    return hit ? hit.time : ''
  }
  return SUBJECT_LIFECYCLE.map((name, i) => ({
    id: 'S' + i,
    name,
    status: state[name] || 'pending',
    role: i === 0 ? 'CRC' : (i <= 2 ? '研究者 / CRC' : '研究者'),
    mode: i === 2 ? '系统随机' : (i === 0 ? '串行' : '串行'),
    approver: state[name] === 'passed' ? '已完成' : '',
    time: i === 0 ? (hist[0]?.time || '') : timeOf(i === 2 ? '入组' : (i === 3 ? '给药' : (i === 4 ? '随访' : '结束')))
  }))
})

/* ---------- 试验参与者文件 ---------- */
const fileTree = computed(() => subjectFoldersOf(props.subject?.screenNo || ''))
const fileTotal = computed(() => countSubjectFiles(fileTree.value))
const folderTotal = computed(() => {
  let n = 0
  const walk = nodes => (nodes || []).forEach(node => { if (node.nodeType !== 'file') { n += 1; walk(node.children) } })
  walk(fileTree.value)
  return n
})
const selectedFolder = computed(() => {
  const id = selectedFolderId.value
  if (!id) return null
  let hit = null
  const walk = nodes => (nodes || []).forEach(n => { if (n.nodeType !== 'file') { if (n.id === id) hit = n; else walk(n.children) } })
  walk(fileTree.value)
  return hit
})
/** 默认选中第一个顶层目录，避免上传时没有目标 */
watch(fileTree, (list) => {
  if (list.length && !selectedFolder.value) selectedFolderId.value = list[0].id
}, { immediate: true })

function rowClass({ row }) {
  return row.nodeType === 'folder' && row.id === selectedFolderId.value ? 'sf-row-current' : ''
}
function onRowClick(row) {
  if (row.nodeType === 'folder') selectedFolderId.value = row.id
}

function audit(action, target, detail) {
  logSubjectAudit({
    projectNo: props.subject?.projectNo || '',
    action,
    target,
    detail,
    operator: OPERATOR,
    role: role.value || 'CRC'
  })
}

/**
 * 一级目录（文件册根节点）由系统预置、不可编辑。
 * ⚠️ 2026-10-22 需求：去掉「新建文件夹」功能，一级文件目录不可编辑；
 *    只保留子目录的重命名 / 删除（已有子结构仍可维护）。
 */
const topLevelIds = computed(() => new Set(fileTree.value.map(n => n.id)))
function isTopLevelFolder(row) {
  return row?.nodeType === 'folder' && topLevelIds.value.has(row.id)
}

async function renameFolder(row) {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  const context = captureOperation(row)
  if (!context || isTopLevelFolder(row)) return ElMessage.warning('目录不可修改或标识不唯一')
  const old = row.name
  let name = ''
  try {
    const r = await ElMessageBox.prompt('修改目录名称', '重命名目录', {
      inputValue: old,
      confirmButtonText: '保存',
      cancelButtonText: '取消',
      inputValidator: v => (String(v || '').trim() ? true : '目录名称不能为空')
    })
    name = String(r.value).trim()
  } catch { return }
  if (!operationStillValid(context)) return ElMessage.warning('项目、权限或目录已变化，请重新检查')
  if (name === old) return
  renameSubjectFolder(row.id, name)
  audit('试验参与者文件目录变更', `${props.subject.screenNo} / ${name}`, `目录重命名：${old} → ${name}`)
  ElMessage.success('已重命名')
}

async function removeFolder(row) {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  if (!captureOperation(row) || isTopLevelFolder(row)) return ElMessage.warning('目录不可删除或标识不唯一')
  const result = removeSubjectFolder(row.id)
  if (!result.ok) return ElMessage.warning(result.why)
  audit('试验参与者文件目录变更', `${props.subject.screenNo} / ${row.name}`, '删除空的试验参与者文件目录')
  ElMessage.success('目录已删除')
}

/**
 * 在**选中目录**下新建子目录（2026-10-26 甲方口径）
 *
 * 一级目录由系统预置、不可新建/重命名/删除；**二级及以下可维护** ⇒
 * 新建必须落在某个目录里（一级或二级都可作父目录），不在最外层新建 ✗
 */
async function createSubFolder() {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  const parent = selectedFolder.value
  if (!parent) return ElMessage.warning('请先在左侧选择一个目录，作为新目录的上级')
  const context = captureOperation(parent)
  if (!context) return ElMessage.warning('目标目录不存在或标识不唯一')
  let name = ''
  try {
    const r = await ElMessageBox.prompt(`在「${parent.name}」下新建子目录`, '新建子目录', {
      inputPlaceholder: '如：2026 年度检验报告',
      confirmButtonText: '创建',
      cancelButtonText: '取消',
      inputValidator: v => {
        const t = String(v || '').trim()
        if (!t) return '目录名称不能为空'
        if ((parent.children || []).some(c => c.nodeType === 'folder' && c.name === t)) return '同级目录下已存在同名目录'
        return true
      }
    })
    name = String(r.value).trim()
  } catch { return }
  if (!operationStillValid(context)) return ElMessage.warning('项目、权限或目录已变化，请重新检查')
  addSubjectFolder(props.subject.screenNo, parent.id, name)
  audit('试验参与者文件目录变更', `${props.subject.screenNo} / ${name}`, `在「${parent.name}」下新建子目录`)
  ElMessage.success('子目录已创建')
}

function uploadFile() {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  if (!selectedFolder.value) return ElMessage.warning('请先在左侧选择一个目录作为上传目标')
  if (!captureFileContext(selectedFolder.value)) return ElMessage.warning('目标目录不存在或标识不唯一')
  router.push({ query: { ...route.query, tab: 'files', mode: 'subject-file-new', fileTarget: selectedFolder.value.id } })
}
function openVersion(row) {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  if (!captureFileContext(row) || row.voided) return ElMessage.warning('目标文件不存在、已作废或标识不唯一')
  router.push({ query: { ...route.query, tab: 'files', mode: 'subject-file-version', fileTarget: row.id } })
}

function saveFile(payload) {
  const error = filePreflight()
  if (error) return ElMessage.warning(error)
  if (payload.mode !== formMode.value) return ElMessage.warning('文件操作已变化，请重新打开')
  const subjectNo = props.subject.screenNo
  const owner = OPERATOR
  if (payload.mode === 'version') {
    const f = addSubjectFileVersion(targetId, { ...payload, owner })
    if (!f) return ElMessage.warning('目标文件不存在')
    audit('试验参与者文件新版本', `${subjectNo} / ${f.name}`, `上传新版本 ${payload.version}${payload.signedDate ? `，签署日期 ${payload.signedDate}` : ''}；旧版本保留`)
    ElMessage.success('新版本已保存')
  } else {
    const target = openedTarget
    if (!target) return ElMessage.warning('请先选择目标目录')
    const f = addSubjectFile(target.id, { ...payload, owner })
    if (!f) return ElMessage.warning('目标目录不存在')
    audit('试验参与者文件上传', `${subjectNo} / ${target.name} / ${f.name}`, `上传试验参与者源文件（${payload.category}，${payload.version}）；上传即受控，不可删除`)
    ElMessage.success('文件已上传（受控）')
  }
  fileForm.value?.markBaseline()
  closeFileForm()
}

async function voidFile(row) {
  if (!canEdit.value) return ElMessage.warning(`当前角色（${role.value || '未选择'}）只可查阅试验参与者文件`)
  const context = captureOperation(row)
  if (!context || row.voided) return ElMessage.warning('目标文件不存在、已作废或标识不唯一')
  let reason = ''
  try {
    const r = await ElMessageBox.prompt(
      `确认作废「${row.name}」？作废后记录与版本全部保留，不会从文件册中删除。`,
      '作废文件',
      {
        confirmButtonText: '确认作废',
        cancelButtonText: '取消',
        inputPlaceholder: '作废原因（必填，将写入文件历史与审计留痕）',
        inputValidator: v => (String(v || '').trim() ? true : '请填写作废原因')
      }
    )
    reason = String(r.value).trim()
  } catch { return }
  if (!operationStillValid(context)) return ElMessage.warning('项目、权限或文件已变化，请重新检查')
  const f = voidSubjectFile(row.id, reason, OPERATOR)
  if (!f) return ElMessage.warning('目标文件不存在')
  audit('试验参与者文件作废', `${props.subject.screenNo} / ${f.name}`, `作废原因：${reason}；记录与版本保留，未删除`)
  ElMessage.success('已作废（记录保留）')
}

function openHistory(row) {
  const match = uniqueSubjectFileNode(subjectFolders, row?.id)
  if (!props.page || !hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) || props.subject?.projectNo !== projectNo.value || !match || match.subject !== props.subject?.screenNo || match.node !== row || row.nodeType !== 'file') return ElMessage.warning('文件不存在、编号不唯一或不属于当前参与者')
  router.push({ query: { ...route.query, tab: 'files', mode: 'subject-file-history', fileTarget: row.id } })
}
function closeHistory() { const { mode, fileTarget, ...query } = route.query; router.replace({ query: { ...query, tab: 'files' } }) }
const historyVersions = computed(() => (historyFile.value?.versions || []))
const historyEvents = computed(() => (historyFile.value?.history || []))

function statusType(v) {
  if (['入组', '给药中', '随访'].includes(v)) return 'success'
  if (v === '筛选中') return 'warning'
  if (v === '筛选失败' || v === '退出') return 'danger'
  return 'info'
}
</script>

<template>
  <component :is="page ? 'section' : drawerComponent" :model-value="page ? undefined : modelValue" :title="page ? undefined : '试验参与者详情'" :size="page ? undefined : '900px'" :class="{ 'subject-detail-page': page }" @close="$emit('update:modelValue', false)">
    <div v-if="subject" v-show="!formVisible && !historyVisible">
      <div class="sd-head">
        <div>
          <strong>{{ subject.screenNo }} {{ subject.name }}</strong>
          <span>{{ groupLabel }} · {{ subject.currentVisit }}</span>
        </div>
        <el-tag :type="statusType(subject.status)" effect="plain" size="small">{{ subject.status }}</el-tag>
      </div>

      <el-tabs v-model="activeTab" class="sd-tabs">
        <el-tab-pane label="详情" name="detail">
          <div class="detail-grid">
            <div><span>筛选号</span><b>{{ subject.screenNo }}</b></div>
            <div><span>姓名</span><b>{{ subject.name }}</b></div>
            <div><span>住院号</span><b>{{ subject.hospitalNo }}</b></div>
            <div><span>身份证号</span><b>{{ subject.idCard }}</b></div>
            <div><span>分组</span><b>{{ groupLabel }}</b></div>
            <div><span>状态</span><b>{{ subject.status }}</b></div>
            <div><span>知情同意日期</span><b>{{ subject.icfDate || '未签署' }}</b></div>
            <div><span>随机号</span><b>{{ subject.randomNo || '未随机' }}</b></div>
            <div><span>当前访视</span><b>{{ subject.currentVisit }}</b></div>
            <div><span>入组日期</span><b>{{ subject.enrolledAt || '-' }}</b></div>
          </div>

          <div v-if="subject.exitReason" class="sd-exit">
            <b>筛败 / 退出原因：{{ subject.exitReason }}</b>
            <span v-if="subject.exitDetail">{{ subject.exitDetail }}</span>
          </div>

          <div class="drawer-subtitle">试验参与者状态流转</div>
          <ApprovalFlowDiagram :steps="flowSteps" />

          <div class="drawer-subtitle">状态变更记录</div>
          <el-timeline>
            <el-timeline-item v-for="(item, index) in [...(subject.history || [])].reverse()" :key="index" :timestamp="item.time" :type="index === 0 ? 'primary' : ''">
              <b>{{ item.status }}</b>
              <div class="timeline-note">{{ item.reason }}</div>
            </el-timeline-item>
          </el-timeline>

          <el-alert type="info" :closable="false" show-icon class="sd-note">
            <template #title>GCP 要求</template>
            <span>知情同意书须在<b>任何试验相关操作之前</b>签署（GCP 2020 第二十三条）；试验参与者退出或筛败须记录原因并随访至安全（第二十六条）。</span>
          </el-alert>
        </el-tab-pane>

        <el-tab-pane :label="`试验参与者文件（${fileTotal}）`" name="files">
          <div class="sd-file-head">
            <div>
              <b>{{ subject.screenNo }} 试验参与者文件册</b>
              <span>{{ folderTotal }} 个目录 · {{ fileTotal }} 份文件{{ canEdit ? '' : ` · 当前角色（${role || '未选择'}）只读` }}</span>
            </div>
            <span class="sd-file-src">源文件唯一维护入口 · 远程监查侧为只读阅览</span>
          </div>

          <div v-if="canEdit" class="sd-file-actions">
            <el-button size="small" type="primary" @click="uploadFile">上传文件</el-button>
            <el-button size="small" :icon="FolderAdd" :disabled="!selectedFolder" @click="createSubFolder">新建子目录</el-button>
            <span class="sd-file-target">
              目标目录：<b>{{ selectedFolder?.name || '未选择' }}</b>
              <em>新建 / 上传都落在该目录下（一级目录由系统预置，不可新建）</em>
            </span>
          </div>

          <TableScrollRegion v-if="fileTree.length" label="试验参与者文件册">
          <el-table data-ctms-table-id="c7add7de-1"
            :data="fileTree"
            row-key="id"
            :tree-props="{ children: 'children' }"
            size="small"
            border
            default-expand-all
            :row-class-name="rowClass"
            class="sd-file-table"
            @row-click="onRowClick"
          >
            <el-table-column label="文件 / 目录" min-width="230">
              <template #default="{ row }">
                <span class="sd-file-name" :class="{ folder: row.nodeType === 'folder', voided: row.voided }">
                  <el-icon><Folder v-if="row.nodeType === 'folder'" /><Document v-else /></el-icon>
                  <span>{{ row.name }}</span>
                </span>
              </template>
            </el-table-column>
            <el-table-column label="类别" width="95">
              <template #default="{ row }">{{ row.nodeType === 'folder' ? '目录' : (row.category || '—') }}</template>
            </el-table-column>
            <el-table-column label="版本" width="60">
              <template #default="{ row }">{{ row.nodeType === 'folder' ? '—' : row.version }}</template>
            </el-table-column>
            <el-table-column label="维护人" width="78">
              <template #default="{ row }">{{ row.nodeType === 'folder' ? '—' : row.owner }}</template>
            </el-table-column>
            <el-table-column label="更新时间" width="128">
              <template #default="{ row }">{{ row.nodeType === 'folder' ? '—' : row.updatedAt }}</template>
            </el-table-column>
            <el-table-column label="状态" width="66">
              <template #default="{ row }">
                <el-tag v-if="row.nodeType === 'file'" :type="row.voided ? 'danger' : 'success'" effect="plain" size="small">{{ row.voided ? '作废' : '受控' }}</el-tag>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="176" fixed="right">
              <template #default="{ row }">
                <TableRowActions><template v-if="row.nodeType === 'folder'">
                  <span v-if="isTopLevelFolder(row)" class="sd-folder-fixed">系统目录</span>
                  <template v-else>
                    <el-button type="primary" text   @click.stop="renameFolder(row)">重命名</el-button>
                    <el-button type="primary" text   @click.stop="removeFolder(row)">删除</el-button>
                  </template>
                </template>
                <template v-else>
                  <el-button type="primary" text   :disabled="row.voided" @click.stop="openVersion(row)">新版本</el-button>
                  <el-button type="primary" text   @click.stop="openHistory(row)">历史</el-button>
                  <el-button type="primary" text v-if="!row.voided"   @click.stop="voidFile(row)">作废</el-button>
                </template></TableRowActions>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>

          <el-empty v-else description="该试验参与者暂无文件册（一级目录由系统预置）" />

          <div class="sd-file-note">
            源文件是核查第一现场：上传即<b>受控</b>，不提供物理删除（只能作废，记录与版本全部保留）；
            <b>一级目录由系统预置，不可新建 / 重命名 / 删除</b>，<b>二级及以下目录可新建 / 重命名 / 删除</b>；
            含文件的目录不可删除；知情同意书的签署日期不得晚于台账登记的知情同意日期。
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <SubjectFileFormDialog
      v-if="formVisible && initializedFileRoute"
      :key="`${route.query.mode}:${route.query.fileTarget}`"
      ref="fileForm"
      :model-value="true"
      :preflight="filePreflight"
      :mode="formMode"
      :file="formFile"
      :folder-name="openedTarget?.name || ''"
      :subject="subject"
      @update:model-value="closeFileForm"
      @save="saveFile"
    />
    <el-empty v-else-if="formVisible" description="文件或目录不存在、不唯一或当前角色无权操作" />

    <section v-if="historyVisible" class="sd-history-page">
      <header><el-button link type="primary" @click="closeHistory">← 返回参与者文件</el-button><h2>版本与历史 · {{ historyFile?.name || '文件' }}</h2></header>
      <template v-if="historyFile">
      <div class="sd-hist-block">
        <b>版本（{{ historyVersions.length }}）</b>
        <TableScrollRegion label="参与者文件版本">
        <el-table data-ctms-table-id="c7add7de-2" :data-ctms-table-variant="String(route.query.fileTarget || '')" :data="historyVersions" size="small" border>
          <el-table-column prop="version" label="版本" width="70" />
          <el-table-column prop="date" label="日期" width="105" />
          <el-table-column prop="owner" label="上传人" width="80" />
          <el-table-column prop="remark" label="说明" min-width="150" />
          <el-table-column label="当前" width="60">
            <template #default="{ row }"><span>{{ row.current ? '是' : '' }}</span></template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
      <div class="sd-hist-block">
        <b>操作历史（{{ historyEvents.length }}）</b>
        <el-timeline>
          <el-timeline-item v-for="(h, i) in historyEvents" :key="i" :timestamp="h.time" placement="top">
            {{ h.user }} · {{ h.action }}
          </el-timeline-item>
        </el-timeline>
        <div v-if="historyFile?.voided" class="sd-hist-void">
          已作废：{{ historyFile.voidReason }}（{{ historyFile.voidedAt }} · {{ historyFile.voidedBy }}）
        </div>
      </div>
      </template>
      <el-empty v-else description="文件不存在、编号不唯一或不属于当前参与者" />
    </section>
  </component>
</template>

<style scoped>
.sd-history-page { min-width: 0; }
.sd-history-page h2 { margin: 8px 0 18px; font-size: var(--ctms-fs-page-title); color: var(--ctms-text-1); }
.sd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; margin-bottom: 6px; }
.sd-head strong { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; display: block; }
.sd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }
.sd-exit { padding: 10px 12px; border-radius: 6px; background: #f4e4e8; color: #b33438; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); margin-bottom: 4px; }
.sd-exit span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); opacity: 0.9; margin-top: 3px; }
.sd-note { margin-top: 16px; }
.sd-note span { font-size: 12px; line-height: 1.7; }

.sd-tabs { margin-top: 4px; }
.sd-file-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.sd-file-head b { display: block; color: #323a42; font-size: 13px; }
.sd-file-head span { display: block; margin-top: 3px; color: #8c8c8c; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.sd-file-src { flex: 0 0 auto; text-align: right; }
.sd-file-actions { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.sd-menu-item { display: flex; flex-direction: column; padding: 2px 0; line-height: 1.4; }
.sd-menu-item b { color: #323a42; font-size: 12px; font-weight: 500; }
.sd-menu-item span { color: #8c8c8c; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.sd-file-target { color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.sd-file-target b { color: #24242d; font-weight: 500; }
.sd-file-target em { margin-left: 8px; font-style: normal; color: #8a6d1f; }
.sd-file-name { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.sd-file-name .el-icon { flex: 0 0 auto; color: #7e8993; font-size: var(--ctms-fs-section-title); }
.sd-file-name.folder .el-icon { color: #d29a29; }
.sd-file-name.voided { color: #a8b0b8; text-decoration: line-through; }
.sd-folder-fixed { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #a8abb2; }
.sd-file-table :deep(.sf-row-current > td) { background: #eef5fd; }
.sd-file-note { margin-top: 10px; padding: 8px 10px; border: 1px solid #d9e6f5; background: #f0f6ff; color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.sd-file-note b { color: #1a5fb4; }
.sd-hist-block { margin-bottom: 14px; }
.sd-hist-block > b { display: block; margin-bottom: 8px; color: #323a42; font-size: 13px; }
.sd-hist-void { padding: 8px 10px; background: #fdf1f1; color: #a01838; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
