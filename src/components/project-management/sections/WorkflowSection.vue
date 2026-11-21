<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Upload, Document, Refresh, Connection, CircleCheck, Picture, Delete, QuestionFilled, Setting } from '@element-plus/icons-vue'
import {
  buildBpmnXml
} from '../../../data/flowableWorkflow.js'
import { sharedDefinitions, sharedNodeConfigs, saveNodeConfigs, cloneFlowNodes } from '../../../data/flowableStore.js'
import flowableApi from '../../../api/flowableApi.js'
import BpmnDiagram from '../bpmn/BpmnDiagram.vue'
import WorkflowRuntime from './workflow/WorkflowRuntime.vue'
import WorkflowDesigner from './workflow/WorkflowDesigner.vue'
// 「适用项目类型」与立项申请共用同一份字典，避免两处各写一份导致口径不一致
import { projectTypeOptions } from '../../../data/projectTypeConfig.js'
import WorkflowApiTable from './workflow/WorkflowApiTable.vue'
import { useProjectManagement } from '../../../composables/useProjectManagement.js'
import { holdRoleSwitch } from '../../../utils/roleSwitchLock.js'

const props = defineProps({ canEdit: { type: Boolean, default: true }, role: { type: String, default: '' } })

/** 机构 SOP 配置（模块级单例，与立项申请页共享） */
const { orgSop } = useProjectManagement()

/**
 * 流程配置 —— 基于 Flowable 7.0.x+ 引擎
 * 数据模型与 Flowable 实体一一对应（ProcessDefinition / Task / ProcessInstance）
 * 节点配置可生成 BPMN XML 预览；实际部署需要服务端验证
 */

/**
 * 直接使用共享状态（见 data/flowableStore.js）——
 * 此前这里用的是本地深拷贝，导致在流程配置里改的节点
 * 引擎与各业务页都看不到，业务审批流与配置对不上。
 */
const definitions = sharedDefinitions
const nodeConfigs = sharedNodeConfigs

const activeId = ref(definitions[0]?.id || '')
/** 流程分类展示：http://ctms/立项审批 → 立项审批（原值放 tooltip） */
function categoryLabel(c) {
  if (!c) return '—'
  return String(c).split('/').pop() || c
}

const activeDef = computed(() => definitions.find(d => d.id === activeId.value) || null)
const activeNodes = computed(() => (activeDef.value ? (nodeConfigs[activeDef.value.key] || []) : []))

const router = useRouter()
const route = useRoute()
const pageActive = ref(true)
const draftNodes = ref([])
const draftBaseline = ref('')
const draftOwner = ref(props.role)
const sourceBaseline = ref('')
function resetWorkflowDraft() {
  draftNodes.value = cloneFlowNodes(activeNodes.value)
  draftBaseline.value = JSON.stringify(draftNodes.value)
  sourceBaseline.value = JSON.stringify(activeNodes.value)
  draftOwner.value = props.role
}
watch(activeId, resetWorkflowDraft, { immediate: true })
const workflowDirty = computed(() => JSON.stringify(draftNodes.value) !== draftBaseline.value)
const canModify = computed(() => props.canEdit && props.role === draftOwner.value && JSON.stringify(activeNodes.value) === sourceBaseline.value)
watch(() => props.role, role => { if (!workflowDirty.value) draftOwner.value = role })
async function confirmWorkflowDiscard() {
  if (!workflowDirty.value) return true
  try {
    await ElMessageBox.confirm('流程节点配置尚未保存，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '放弃修改', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
}
async function selectDefinition(id) {
  if (id === activeId.value || !await confirmWorkflowDiscard()) return
  if (workflowDirty.value && !canModify.value) return ElMessage.warning('角色、权限或节点配置已变化，草稿已保留')
  activeId.value = id
}
const removeWorkflowGuard = router.beforeEach((to, from) => {
  if (!pageActive.value || (to.path === from.path && to.query.view === from.query.view)) return true
  return confirmWorkflowDiscard()
})
function warnWorkflowUnload(event) {
  if (!pageActive.value || !workflowDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnWorkflowUnload))
onActivated(() => { pageActive.value = true })
onDeactivated(() => { pageActive.value = false; resetWorkflowDraft() })
onBeforeUnmount(() => { pageActive.value = false; removeWorkflowGuard(); window.removeEventListener('beforeunload', warnWorkflowUnload) })


const defFilter = ref('')
const filteredDefs = computed(() => definitions.filter(d => {
  if (defFilter.value === 'latest') return d.latest
  if (defFilter.value === 'suspended') return d.suspended
  return true
}))

/* ---------- 业务化字典（把引擎术语翻译成业务人员能懂的说法） ---------- */

/** 业务表单字典 —— 对应 flowable:formKey */
const FORM_OPTIONS = [
  { value: 'form://intention-application', label: '材料评审申请单' },
  { value: 'form://intention-formal', label: '材料评审形式审查单' },
  { value: 'form://intention-dept', label: '专业科室评估单' },
  { value: 'form://intention-resource', label: '资源评估单' },
  { value: 'form://intention-decision', label: '意向综合结论单' },
  { value: 'form://project-application', label: '立项申请单' },
  { value: 'form://formal-review', label: '形式审查单' },
  { value: 'form://professional-review', label: '专业组审核单' },
  { value: 'form://director-approval', label: '机构主任审批单' }
]
const FORM_CUSTOM = '__custom__'

/** 处理时限字典（ISO-8601 时长 → 中文） */
const DUE_OPTIONS = [
  { value: 'P1D', label: '1 个工作日' },
  { value: 'P2D', label: '2 个工作日' },
  { value: 'P3D', label: '3 个工作日' },
  { value: 'P5D', label: '5 个工作日' },
  { value: 'P7D', label: '7 个自然日' }
]
const activeTab = ref('nodes')

/* ---------- 流程图（GET /repository/process-definitions/{id}/diagram） ---------- */
const diagramVisible = ref(false)
const diagram = ref(null)
const bpmnVisible = ref(false)
const bpmnXml = computed(() => (activeDef.value ? buildBpmnXml(activeDef.value, activeNodes.value) : ''))
let diagramRequest = 0
watch([activeId, () => props.role, pageActive, () => route.fullPath, () => JSON.stringify([activeDef.value?.key, activeDef.value?.version, activeNodes.value])], () => {
  diagramRequest++
  diagramVisible.value = false
  bpmnVisible.value = false
  diagram.value = null
}, { flush: 'sync' })

async function openDiagram() {
  const def = activeDef.value
  if (!def || !pageActive.value) return
  const request = ++diagramRequest
  const context = JSON.stringify({ id: def.id, key: def.key, version: def.version, nodes: activeNodes.value, role: props.role, path: route.fullPath })
  const isCurrent = () => request === diagramRequest && pageActive.value && activeDef.value === def && context === JSON.stringify({ id: def.id, key: def.key, version: def.version, nodes: activeNodes.value, role: props.role, path: route.fullPath })
  try {
    const result = await flowableApi.getProcessDefinitionDiagram(def.id)
    if (!isCurrent()) return
    diagram.value = result
    diagramVisible.value = true
  } catch (e) {
    if (isCurrent()) ElMessage.error('获取流程图失败：' + e.message)
  }
}

/* ---------- BPMN XML 预览 ---------- */
async function copyBpmn() {
  if (!navigator.clipboard?.writeText) return ElMessage.warning('当前环境无法自动复制，请手动选择文本复制')
  try {
    await navigator.clipboard.writeText(bpmnXml.value)
    ElMessage.success('BPMN XML 预览已复制到剪贴板')
  } catch {
    ElMessage.warning('复制失败，请手动选择文本复制')
  }
}

/* ---------- 流程定义操作 ---------- */
function toggleSuspend(def) {
  if (!canModify.value) return
  def.suspended = !def.suspended
  ElMessage.success(`${def.name}（v${def.version}）已${def.suspended ? '挂起' : '激活'}`)
}
/* ==========================================================================
 * 发布审批（2026-10-27）
 *
 * 原来点「发布新版本」直接部署生效，没有任何审批环节 —— 流程配置能改审批链，
 * 它自己却不走审批，说不过去。现在改成：提交 → 待审批 → 通过后才生效。
 * 审批人可在「审批设置」里配（默认质控管理员 + 业务管理员会签）。
 * ========================================================================== */
const APPROVER_KEY = 'ctms_flow_publish_approvers'
const publishApprovers = ref((() => {
  try { const v = JSON.parse(localStorage.getItem(APPROVER_KEY) || 'null'); if (Array.isArray(v) && v.length) return v } catch { /* ignore */ }
  return ['质控管理员-周某', '业务管理员-赵某']
})())

const approveSettingsVisible = ref(false)
const modalOwner = ref('')
const approveSettingsForm = reactive({ approvers: [...publishApprovers.value] })
const { markBaseline: markSettingsBaseline, close: closeApproveSettings } = useFormLeaveGuard(approveSettingsForm, () => approveSettingsVisible.value, () => { approveSettingsVisible.value = false })
function openApproveSettings() {
  if (!canModify.value) return
  modalOwner.value = props.role
  approveSettingsForm.approvers = [...publishApprovers.value]
  markSettingsBaseline()
  approveSettingsVisible.value = true
}
function saveApproveSettings() {
  if (!canModify.value || modalOwner.value !== props.role) return
  if (!approveSettingsForm.approvers.length) return ElMessage.warning('至少保留一位审批人')
  publishApprovers.value = [...approveSettingsForm.approvers]
  try { localStorage.setItem(APPROVER_KEY, JSON.stringify(publishApprovers.value)) } catch { /* ignore */ }
  approveSettingsVisible.value = false
  ElMessage.success('发布审批人已更新')
}

/** 提交发布审批 */
const publishVisible = ref(false)
const publishForm = reactive({ comment: '' })
const { markBaseline: markPublishBaseline, close: closePublish } = useFormLeaveGuard(publishForm, () => publishVisible.value, () => { publishVisible.value = false })
function openPublish() {
  if (!canModify.value) return
  if (!activeDef.value) return
  if (workflowDirty.value) { ElMessage.warning('请先保存节点配置，再提交发布审批'); return }
  publishForm.comment = ''
  modalOwner.value = props.role
  markPublishBaseline()
  publishVisible.value = true
}

/** 审批动作 */
const approveVisible = ref(false)
const approveForm = reactive({ decision: 'approve', comment: '' })
const { markBaseline: markApproveBaseline, close: closeApprove } = useFormLeaveGuard(approveForm, () => approveVisible.value, () => { approveVisible.value = false })
function openApprove() {
  if (!canModify.value) return
  modalOwner.value = props.role
  Object.assign(approveForm, { decision: 'approve', comment: '' })
  markApproveBaseline()
  approveVisible.value = true
}
function submitApprove() {
  if (!canModify.value || modalOwner.value !== props.role) return
  const d = activeDef.value
  if (!d || d.approvalStatus !== '待审批') return ElMessage.warning('当前版本不在待审批状态')
  if (!approveForm.comment.trim()) return ElMessage.warning('请填写审批意见')
  if (approveForm.decision === 'approve' && definitions.some(x => x.key === d.key && x.latest && Number(x.version) > Number(d.version))) return ElMessage.warning('已有更新版本生效，请重新提交发布审批')
  d.approvalStatus = approveForm.decision === 'approve' ? '已发布' : '已退回'
  d.approvedBy = publishApprovers.value[0]
  d.approvedAt = nowTextSafe()
  d.approveComment = approveForm.comment.trim()
  if (approveForm.decision === 'approve') {
    // 通过后才算真正生效：把它设为最新版
    definitions.forEach(x => { if (x.key === d.key) x.latest = false })
    d.latest = true
    if (Array.isArray(d.pendingNodes)) saveNodeConfigs(d.key, d.pendingNodes)
  }
  approveVisible.value = false
  ElMessage.success(approveForm.decision === 'approve' ? '审批通过，该版本已生效' : '已退回，请修改后重新提交')
}

/** 审批状态标签色 */
function approvalTypeOf(d) {
  const st = d?.approvalStatus || '已发布'
  if (st === '待审批') return 'warning'
  if (st === '已退回') return 'danger'
  return 'success'
}

/** 可选审批人（原型给固定候选，正式版应取用户表） */
const approverOptions = ['质控管理员-周某', '业务管理员-赵某', 'PM-钱某', 'PI-沈某', '医学部-谢某']

function nowTextSafe() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

async function deployNewVersion() {
  if (!canModify.value || modalOwner.value !== props.role) return
  const base = activeDef.value
  if (!base) return
  const sameKey = definitions.filter(d => d.key === base.key)
  const maxVer = Math.max(...sameKey.map(d => d.version))
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    // 连同当前节点配置一起部署，使引擎按新定义驱动流程
    const res = await flowableApi.deploy({
      key: base.key,
      name: base.name,
      category: base.category,
      description: base.description,
      projectType: base.projectType,
      subTypes: base.subTypes,
      sopVersion: base.sopVersion,
      nodes: JSON.parse(JSON.stringify(activeNodes.value)),
      pendingApproval: true
    })
    // 🔴 不要再 unshift：flowableApi.deploy() 内部已经往 store.definitions 插过了，
    //    这里再插一次就会出现两条一模一样的版本记录 ✗
    const def = res.deployedProcessDefinitions[0]
    // 新版本先进「待审批」，审批通过才生效（见 submitApprove）
    def.approvalStatus = '待审批'
    def.approvedBy = ''
    def.approvedAt = ''
    def.approveComment = ''
    def.publishComment = publishForm.comment
    activeId.value = def.id
    publishVisible.value = false
    ElMessage.success(`已提交 ${base.key} v${maxVer + 1} 发布审批，待审批通过后生效`)
  } catch (e) {
    ElMessage.error('发布失败：' + e.message)
  } finally { releaseRoleSwitch() }
}
function importBpmn() {
  if (!canModify.value) return
  ElMessage.success('原型演示：选择 .bpmn20.xml 后调用 POST /repository/deployments 部署')
}

/* ---------- 新建流程 ---------- */
const createVisible = computed(() => route.query.detail === 'workflow-create')
const createForm = reactive({
  key: '', name: '', category: 'http://ctms/自定义',
  projectType: '全部类型', subTypes: [], sopVersion: '', description: ''
})
const { markBaseline: markCreateBaseline } = useFormLeaveGuard(createForm, () => createVisible.value, () => {})
const creatingProcess = ref(false)
const createOwner = ref('')
const createAvailable = computed(() => canModify.value && createOwner.value === props.role)
watch([createVisible, () => props.canEdit, () => props.role], ([open, allowed, role]) => {
  if (!open) { createOwner.value = ''; return }
  if (!allowed || createOwner.value) return
  createOwner.value = role
  Object.assign(createForm, { key: '', name: '', category: 'http://ctms/自定义', projectType: '全部类型', subTypes: [], sopVersion: '', description: '' })
  markCreateBaseline()
}, { immediate: true, flush: 'sync' })
function closeCreate() {
  if (creatingProcess.value) return
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
const removeCreateBusyGuard = router.beforeEach(() => !creatingProcess.value)
onBeforeUnmount(removeCreateBusyGuard)

/** 当前所选大类下可限定的研究类型；选「全部类型」时不限定 */
const createSubTypeOptions = computed(() =>
  projectTypeOptions.find(t => t.value === createForm.projectType)?.subTypes || []
)
/** 流程标识校验：Flowable 要求 key 可作 BPMN 元素 id */
const KEY_RE = /^[A-Za-z][A-Za-z0-9_]{2,49}$/

async function openCreate() {
  if (!canModify.value || !await confirmWorkflowDiscard() || !canModify.value) return
  router.push({ query: { ...route.query, detail: 'workflow-create' } })
}

async function createProcess() {
  if (creatingProcess.value || !createVisible.value || !createAvailable.value) return
  const f = JSON.parse(JSON.stringify(createForm))
  if (!KEY_RE.test(f.key)) {
    return ElMessage.warning('流程标识需以字母开头，仅可包含字母、数字、下划线，长度 3~50')
  }
  if (!f.name.trim()) return ElMessage.warning('请填写流程名称')
  if (definitions.some(d => d.key === f.key)) {
    return ElMessage.warning(`流程标识「${f.key}」已存在，请换一个`)
  }
  // 新建流程默认含三个节点：开始 → 申请人提交 → 结束
  const nodes = [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '流程入口' },
    { id: 'submitApplication', name: '申请人提交', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://project-application', dueDate: '', note: '发起人节点，审批人取流程发起人' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '流程出口' }
  ]
  creatingProcess.value = true
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    const res = await flowableApi.deploy({
      key: f.key, name: f.name.trim(), category: f.category,
      description: f.description, nodes
    })
    const def = res.deployedProcessDefinitions[0]
    Object.assign(def, { projectType: f.projectType, subTypes: f.projectType === '全部类型' ? [] : [...f.subTypes], sopVersion: f.sopVersion || '—' })
    nodeConfigs[def.key] = nodes
    activeId.value = def.id
    markCreateBaseline()
    creatingProcess.value = false
    closeCreate()
    ElMessage.success(`流程「${def.name}」已创建并部署为 v1，可继续配置节点`)
  } catch (e) {
    ElMessage.error('创建流程失败：' + e.message)
  } finally {
    creatingProcess.value = false
    releaseRoleSwitch()
  }
}

/** 保存草稿到共享 Mock 配置；发布审批仍是独立操作。 */
function onDesignerSave() {
  if (!canModify.value) return ElMessage.warning('角色、权限或节点配置已变化，草稿已保留')
  const key = activeDef.value?.key
  if (!key) return
  saveNodeConfigs(key, draftNodes.value)
  sourceBaseline.value = JSON.stringify(activeNodes.value)
  draftBaseline.value = JSON.stringify(draftNodes.value)
  ElMessage.success(`已保存 ${draftNodes.value.length} 个节点到当前模拟配置；流程发布需另行审批`)
}

</script>

<template>
    <!-- 新建流程 -->
    <PageFrame v-if="createVisible" kind="workspace" class="workflow-create-page">
      <PageHeader title="新建流程">
        <template #back><PageBackButton :disabled="creatingProcess" @click="closeCreate">返回流程配置</PageBackButton></template>
      </PageHeader>
      <template v-if="createAvailable">
      <div class="wf-dlg-intro">
        <el-icon><QuestionFilled /></el-icon>
        <span>创建后会自动生成「开始 → 申请人提交 → 结束」三个基础节点，再按需添加审批节点。</span>
      </div>
      <el-form label-position="top" :disabled="creatingProcess">
        <div class="wf-form-row">
          <el-form-item label="流程名称" required>
            <el-input v-model="createForm.name" placeholder="如：注册类药物临床试验标准立项流程" />
          </el-form-item>
          <el-form-item label="流程标识（英文，建后不可改）" required>
            <el-input v-model="createForm.key" placeholder="如 CTMS_ProjectApproval" />
          </el-form-item>
        </div>
        <div class="wf-form-row">
          <el-form-item label="适用项目类型">
            <el-select v-model="createForm.projectType" style="width: 100%" @change="createForm.subTypes = []">
              <el-option label="全部类型" value="全部类型" />
              <el-option v-for="t in projectTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="createSubTypeOptions.length" label="限定研究类型">
            <el-select
              v-model="createForm.subTypes"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="不限（该大类下全部研究类型都走此流程）"
              style="width: 100%"
            >
              <el-option v-for="s in createSubTypeOptions" :key="s" :label="s" :value="s" />
            </el-select>
          </el-form-item>
          <el-form-item label="绑定 SOP 版本">
            <el-input v-model="createForm.sopVersion" placeholder="如 SOP-CTMS-01 V3.2" />
          </el-form-item>
        </div>
        <el-form-item label="流程分类">
          <el-input v-model="createForm.category" placeholder="如 http://ctms/立项审批" />
        </el-form-item>
        <el-form-item label="流程说明">
          <el-input v-model="createForm.description" type="textarea" :rows="3" placeholder="说明这个流程的用途与适用范围" />
        </el-form-item>
      </el-form>
      <div class="workflow-create-actions">
        <el-button :disabled="creatingProcess" @click="closeCreate">取消</el-button>
        <el-button type="primary" :loading="creatingProcess" @click="createProcess">创建并部署</el-button>
      </div>
      </template>
      <el-empty v-else description="当前角色无权维护流程；已有草稿会保留，恢复原角色后可继续。" />
    </PageFrame>

  <PageFrame v-show="!createVisible" id="workflow" class="pm-block wf-section">
    <div class="wf-head">
      <div>
        <h3>流程配置 <el-tag size="small" effect="plain" type="success">Flowable 7.0.x+</el-tag></h3>
        <p>按机构 SOP 配置和维护审批流程，并查看已保存的流程图。</p>
      </div>
      <div v-if="canModify" class="wf-head-actions">
        <el-button :icon="Upload" @click="importBpmn">导入 BPMN</el-button>
        <el-button :icon="Plus" @click="openCreate">新建流程</el-button>
        <el-button :icon="Setting" @click="openApproveSettings">审批设置</el-button>
        <el-button type="primary" :icon="Refresh" @click="openPublish">发布新版本</el-button>
      </div>
    </div>

    <!-- 机构 SOP 配置：控制立项链路上哪些阶段是必经的 -->
    <div class="wf-sop">
      <div class="wf-sop-head">
        <strong>机构 SOP 配置</strong>
        <span>控制立项链路上哪些阶段是必经环节</span>
      </div>
      <div class="wf-sop-row">
        <div class="wf-sop-row-main">
          <b>立项前须完成意向洽谈</b>
          <span>
            开启后，「新建立项申请」必须关联一条<em>已通过</em>的意向洽谈记录（也可到「材料评审」页对已通过的记录点「发起立项」）；
            关闭后可直接新建立项申请。
          </span>
        </div>
        <el-switch v-model="orgSop.requireIntentionBeforeApplication" :disabled="!canModify" />
      </div>
    </div>

    <div class="wf-layout">
      <!-- 流程定义列表 -->
      <div class="wf-defs">
        <div class="wf-defs-head">
          <strong>流程定义</strong>
          <el-select v-model="defFilter" size="small" style="width: 108px" placeholder="筛选">
            <el-option label="全部" value="" />
            <el-option label="仅最新版" value="latest" />
            <el-option label="已挂起" value="suspended" />
          </el-select>
        </div>
        <el-button
          v-for="d in filteredDefs"
          :key="d.id"
          text
          class="wf-def-item"
          :class="{ active: d.id === activeId, suspended: d.suspended }"
          :aria-pressed="d.id === activeId"
          @click="selectDefinition(d.id)"
        >
          <span class="wf-def-main">
            <b>{{ d.name }}</b>
            <span class="wf-def-key">{{ d.key }} · v{{ d.version }}</span>
          </span>
          <span class="wf-def-tags">
            <el-tag v-if="d.latest" size="small" effect="plain" type="success">最新</el-tag>
            <el-tag v-if="d.suspended" size="small" effect="plain" type="info">已挂起</el-tag>
          </span>
        </el-button>
      </div>

      <!-- 右侧详情 -->
      <div v-if="activeDef" class="wf-detail">
        <div class="wf-meta">
          <div class="wf-meta-grid">
            <div><span>流程定义标识</span><el-tooltip content="引擎字段 processDefinitionId" placement="top"><b class="wf-mono">{{ activeDef.id }}</b></el-tooltip></div>
            <div><span>流程标识</span><el-tooltip content="引擎字段 processDefinitionKey，后端按此键发起流程" placement="top"><b class="wf-mono">{{ activeDef.key }}</b></el-tooltip></div>
            <div><span>版本号</span><b>V{{ activeDef.version }}</b></div>
            <div><span>部署编号</span><el-tooltip content="引擎字段 deploymentId" placement="top"><b class="wf-mono">{{ activeDef.deploymentId }}</b></el-tooltip></div>
            <div><span>流程资源文件</span><el-tooltip content="引擎字段 resourceName，即部署的 BPMN 2.0 文件" placement="top"><b class="wf-mono">{{ activeDef.resourceName }}</b></el-tooltip></div>
            <div><span>部署时间</span><b>{{ activeDef.deploymentTime }}</b></div>
            <div><span>流程分类</span><el-tooltip :content="`引擎字段 category：${activeDef.category}`" placement="top"><b class="wf-mono">{{ categoryLabel(activeDef.category) }}</b></el-tooltip></div>
            <div>
              <span>适用项目类型</span>
              <b>
                {{ activeDef.projectType }}
                <template v-if="activeDef.subTypes && activeDef.subTypes.length">
                  · 限 {{ activeDef.subTypes.join('、') }}
                </template>
                <template v-else-if="activeDef.projectType !== '全部类型'">
                  · 该大类全部研究类型
                </template>
                · {{ activeDef.sopVersion }}
              </b>
            </div>
          </div>
          <div class="wf-meta-actions">
            <el-tag v-if="workflowDirty" size="small" type="warning">节点配置未保存</el-tag>
            <el-button size="small" :icon="Picture" @click="openDiagram">流程图</el-button>
            <el-button size="small" :icon="Document" @click="bpmnVisible = true">BPMN XML</el-button>
            <el-button v-if="canModify" size="small" :icon="Refresh" @click="toggleSuspend(activeDef)">
              {{ activeDef.suspended ? '激活' : '挂起' }}
            </el-button>
            <el-tag size="small" :type="activeDef.suspended ? 'info' : 'success'" effect="plain">
              {{ activeDef.suspended ? '已挂起' : '激活中' }}
            </el-tag>
            <el-tag size="small" effect="plain" :type="approvalTypeOf(activeDef)">{{ activeDef.approvalStatus || '已发布' }}</el-tag>
            <el-button v-if="canModify && activeDef.approvalStatus === '待审批'" size="small" type="warning" plain @click="openApprove">审批</el-button>
          </div>
        </div>

        <el-tabs v-model="activeTab" class="wf-tabs">
          <!-- 节点配置 -->
          <el-tab-pane label="节点配置" name="nodes">
            <WorkflowDesigner v-if="canModify"
              :key="activeId"
              :nodes="draftNodes"
              :form-options="FORM_OPTIONS"
              :form-custom="FORM_CUSTOM"
              :due-options="DUE_OPTIONS"
              @save="onDesignerSave"
            />
            <template v-else><el-alert :title="workflowDirty ? '角色、权限或已保存节点已变化，草稿已保留；恢复原上下文后可继续。' : '当前角色仅可查看流程配置。'" type="info" :closable="false" show-icon /><BpmnDiagram :nodes="draftNodes" /></template>
            <div v-if="canModify" class="wf-tip">
              <el-icon><Connection /></el-icon>
              <span>
                左栏节点可<b>点击添加或拖到中间画布</b>；节点可上下拖动调整顺序，点节点在右侧配属性。
                配置直接映射 BPMN 的 <b>userTask</b> 属性：<code>flowable:assignee</code> /
                <code>flowable:candidateGroups</code> / <code>flowable:formKey</code> /
                <code>flowable:dueDate</code>；「会签」生成 <code>&lt;multiInstanceLoopCharacteristics&gt;</code>。
                保存后写入当前模拟配置；流程图与 BPMN XML 显示已保存的配置，发布需另行审批。
              </span>
            </div>

          </el-tab-pane>

          <el-tab-pane label="运行实例" name="runtime">
            <WorkflowRuntime :definition-key="activeDef.key" tab="instances" :can-edit="canModify" :role="role" />
          </el-tab-pane>

          <el-tab-pane label="待办任务" name="tasks">
            <WorkflowRuntime :definition-key="activeDef.key" tab="tasks" :can-edit="canModify" :role="role" />
          </el-tab-pane>

          <el-tab-pane label="接口契约" name="api">
            <WorkflowApiTable />
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>

    <!-- 流程图（流程定义） -->
    <el-drawer
      v-model="diagramVisible"
      :title="activeDef ? `流程图 · ${activeDef.key} v${activeDef.version}` : '流程图'"
      size="720px"
    >
      <div class="wf-bpmn-note">
        <el-icon><CircleCheck /></el-icon>
        <span>
          流程图根据已保存的节点配置生成。
        </span>
      </div>
      <BpmnDiagram :nodes="diagram?.nodes || []" />
    </el-drawer>

    <!-- BPMN XML 预览 -->
    <el-drawer v-model="bpmnVisible" :title="activeDef ? `BPMN 2.0 XML · ${activeDef.key} v${activeDef.version}` : 'BPMN XML'" size="720px">
      <div class="wf-bpmn-note">
        <el-icon><CircleCheck /></el-icon>
        <span>
          以下 XML 为已保存节点配置的模拟预览；实际部署前需由流程引擎验证并补全相关配置。
        </span>
      </div>
      <pre class="wf-xml" tabindex="0" role="region" aria-label="BPMN XML 预览，使用方向键滚动">{{ bpmnXml }}</pre>
      <template #footer>
        <el-button @click="bpmnVisible = false">关闭</el-button>
        <el-button type="primary" :icon="Document" @click="copyBpmn">复制 XML</el-button>
      </template>
    </el-drawer>
    <!-- 发布审批：提交 -->
    <el-dialog v-if="canModify && modalOwner === role" v-model="publishVisible" :before-close="closePublish" title="提交发布审批" width="560px" destroy-on-close>
      <el-form label-width="96px">
        <el-form-item label="发布版本">
          <el-input :model-value="activeDef ? `${activeDef.key} v${activeDef.version + 1}` : ''" disabled />
        </el-form-item>
        <el-form-item label="审批人">
          <span>{{ publishApprovers.join('、') }}</span>
          <el-button link type="primary" size="small" style="margin-left:8px" @click="openApproveSettings">修改</el-button>
        </el-form-item>
        <el-form-item label="发布说明">
          <el-input v-model="publishForm.comment" type="textarea" :rows="3" placeholder="说明本次变更内容，便于审批人判断" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closePublish()">取消</el-button>
        <el-button type="primary" @click="deployNewVersion">提交审批</el-button>
      </template>
    </el-dialog>

    <!-- 发布审批：审批 -->
    <el-dialog v-if="canModify && modalOwner === role" v-model="approveVisible" :before-close="closeApprove" title="流程发布审批" width="560px" destroy-on-close>
      <el-form label-width="96px">
        <el-form-item label="版本">
          <el-input :model-value="activeDef ? `${activeDef.key} v${activeDef.version}` : ''" disabled />
        </el-form-item>
        <el-form-item label="发布说明">
          <span style="font-size:var(--ctms-fs-body);line-height:var(--ctms-lh-body);color:var(--ctms-text-2)">{{ activeDef?.publishComment || '—' }}</span>
        </el-form-item>
        <el-form-item label="审批结论">
          <el-radio-group v-model="approveForm.decision">
            <el-radio-button value="approve">通过</el-radio-button>
            <el-radio-button value="reject">退回</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="审批意见" required>
          <el-input v-model="approveForm.comment" type="textarea" :rows="3" placeholder="通过或退回的原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeApprove()">取消</el-button>
        <el-button type="primary" @click="submitApprove">提交审批</el-button>
      </template>
    </el-dialog>

    <!-- 审批设置：审批人可配置 -->
    <el-dialog v-if="canModify && modalOwner === role" v-model="approveSettingsVisible" :before-close="closeApproveSettings" title="发布审批设置" width="560px" destroy-on-close>
      <el-form label-width="96px">
        <el-form-item label="审批人">
          <el-select v-model="approveSettingsForm.approvers" multiple filterable allow-create default-first-option placeholder="选择或输入审批人" style="width:100%">
            <el-option v-for="u in approverOptions" :key="u" :label="u" :value="u" />
          </el-select>
          <div style="font-size:12px;color:var(--ctms-text-2);margin-top:6px;line-height:1.6">
            流程配置发布需经这些审批人通过后才生效；配置多位时会签。清空则无法提交发布。
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeApproveSettings()">取消</el-button>
        <el-button type="primary" @click="saveApproveSettings">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<style scoped>
.workflow-create-page { height: 100%; min-height: 0; overflow: auto; }
.workflow-create-page > .el-form { max-width: 960px; }
.workflow-create-actions { display: flex; gap: 8px; }
@media (max-width: 767px) { .workflow-create-page .wf-form-row { display: block; } }
.wf-sop { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; margin-bottom: 12px; }
.wf-sop-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; }
.wf-sop-head strong { font-size: 13px; color: #24242d; }
.wf-sop-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.wf-sop-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 9px 11px; background: #f7f7f8; border-radius: 6px; }
.wf-sop-row-main b { display: block; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.wf-sop-row-main span { display: block; margin-top: 3px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.wf-sop-row-main em { font-style: normal; color: #d69e00; font-weight: 600; }
.wf-section { display: flex; flex-direction: column; gap: 14px; }
.wf-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.wf-head h3 { margin: 0 0 4px; font-size: 16px; color: #24242d; display: flex; align-items: center; gap: 8px; }
.wf-head p { margin: 0; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-2); }
.wf-head-actions { display: flex; gap: 8px; }

.wf-layout { display: grid; grid-template-columns: 300px 1fr; gap: 14px; align-items: start; }
.wf-defs { background: #fff; border: 1px solid #e6e6e7; border-radius: 8px; overflow: hidden; }
.wf-defs-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #e6e6e7; }
.wf-defs-head strong { font-size: 13px; color: #24242d; }
.wf-def-item {
  width: 100%; min-height: var(--ctms-control-h); height: auto; padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--border-subtle); text-align: left; white-space: normal;
}
.wf-def-item + .wf-def-item { margin-left: 0; }
.wf-def-item :deep(> span) { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
.wf-def-item.active { background: var(--ctms-primary-light); box-shadow: inset 3px 0 0 var(--ctms-primary); }
.wf-def-item.suspended .wf-def-main b { color: var(--ctms-text-2); }
.wf-def-main { min-width: 0; }
.wf-def-main b { display: block; font-size: var(--ctms-fs-body); color: #24242d; line-height: var(--ctms-lh-body); }
.wf-def-key { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 3px; font-family: Menlo, Consolas, monospace; }
.wf-def-tags { display: flex; flex-direction: column; gap: 3px; flex: 0 0 auto; }

.wf-detail { background: #fff; border: 1px solid #e6e6e7; border-radius: 8px; padding: 14px 16px; min-width: 0; }
.wf-meta { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.wf-meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px 16px; flex: 1; min-width: 0; }
.wf-meta-grid span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.wf-meta-grid b { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #24242d; margin-top: 3px; overflow: hidden; text-overflow: ellipsis; }
.wf-mono { font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux) !important; line-height: var(--ctms-lh-aux); color: #5b3fd0 !important; }
.wf-meta-actions { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }

.wf-tabs { margin-top: 6px; }
.wf-group-tag { margin: 1px 4px 1px 0; }
.wf-tip {
  display: flex; gap: 8px; margin-top: 10px; padding: 10px 12px;
  border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7;
}
.wf-tip .el-icon { margin-top: 3px; flex: 0 0 auto; }
.wf-tip code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

.wf-form-row { display: flex; gap: 12px; }
.wf-form-row .el-form-item { flex: 1; min-width: 0; }

/* 节点配置：业务化表述 */
.wf-node-bar {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 10px; font-size: 12px; color: var(--ctms-text-2);
}
.wf-dlg-intro {
  display: flex; gap: 8px; padding: 10px 12px; margin-bottom: 14px;
  border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7;
}
.wf-dlg-intro .el-icon { margin-top: 3px; flex: 0 0 auto; }
.wf-tech {
  margin-left: 6px; padding: 1px 6px; border-radius: 3px;
  background: #f1f1f2; color: #9aa2aa; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400;
  font-family: Menlo, Consolas, monospace; text-transform: none;
}
.wf-field-hint { margin-top: 5px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.wf-field-hint code {
  background: #f4f6fa; padding: 1px 5px; border-radius: 3px;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux); color: #5b3fd0; font-family: Menlo, Consolas, monospace;
}
.wf-expr {
  padding: 7px 10px; border-radius: 5px;
  background: #e6f1e4; color: #0d7a54;
}
.wf-expr-cell { color: #0066f2; border-bottom: 1px dashed #a8bff5; cursor: help; }
.wf-none { color: #b9c2cc; }
.wf-mi-box {
  padding: 12px 14px 2px; margin-bottom: 16px;
  border: 1px solid #e6e6e7; border-radius: 8px; background: #f7f7f8;
}

.wf-bpmn-note { display: flex; gap: 8px; padding: 10px 12px; margin-bottom: 12px; border-radius: 6px; background: #e6f1e4; color: #0d7a54; font-size: 12px; line-height: 1.7; }
.wf-bpmn-note .el-icon { margin-top: 3px; flex: 0 0 auto; }
.wf-bpmn-note code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.wf-xml {
  margin: 0; padding: 14px; border-radius: 6px; background: #1f2430; color: #c8d0dc;
  font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  max-height: calc(100vh - 260px); overflow: auto; white-space: pre;
}
.wf-xml:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
@media (max-width: 1650px) {
  .wf-meta { flex-direction: column; }
  .wf-meta-grid { width: 100%; }
  .wf-meta-actions { flex-wrap: wrap; max-width: 100%; }
}
@media (max-width: 1100px) {
  .wf-layout { grid-template-columns: minmax(0, 1fr); }
  .wf-defs { max-height: 240px; overflow-y: auto; }
  .wf-head { flex-wrap: wrap; }
  .wf-head-actions, .wf-meta-actions { flex-wrap: wrap; max-width: 100%; }
}
@media (max-width: 600px) { .wf-meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .wf-form-row { flex-direction: column; gap: 0; } }
</style>
