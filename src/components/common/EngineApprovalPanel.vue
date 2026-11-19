<script setup>
import { computed, ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Close, Check } from '@element-plus/icons-vue'
import flowableApi from '../../api/flowableApi.js'
import { flowableNodeConfigs, flowableGroups } from '../../data/flowableWorkflow.js'
import ApprovalFlowDiagram from '../project-management/dialogs/ApprovalFlowDiagram.vue'
import BpmnDiagram from '../project-management/bpmn/BpmnDiagram.vue'
import FormRenderer from './FormRenderer.vue'
import { getFormSchema } from '../../data/formSchema.js'
import { fieldLabel } from '../../utils/fieldLabels.js'
import { holdRoleSwitch } from '../../utils/roleSwitchLock.js'

/**
 * 引擎审批面板 —— 可嵌入任意业务抽屉/弹窗
 *
 * 替换各业务页原先写死的静态审批图：面板按 businessKey 查找该业务的流程实例
 * （不存在则可一键发起），展示引擎返回的 BPMN 流程图与审批历史，
 * 并支持在引擎上完成 / 退回当前任务。
 *
 * 审批动作统一走 POST /runtime/tasks/{id} { action:'complete', variables:{ outcome, comment } }
 */
const props = defineProps({
  /** 流程定义 key，如 CTMS_EthicsReview */
  processDefinitionKey: { type: String, required: true },
  /** 业务单号（Flowable businessKey） */
  businessKey: { type: String, default: '' },
  /** 业务名称 */
  businessName: { type: String, default: '' },
  /** 业务记录（用于自动生成业务摘要） */
  record: { type: Object, default: null },
  /** 业务摘要字段（不传则自动取前 6 个标量字段） */
  summaryFields: { type: Array, default: () => [] },
  /** 启动实例时携带的变量 */
  startVariables: { type: Object, default: () => ({}) },
  /** 是否允许在面板内直接审批 */
  actionable: { type: Boolean, default: true },
  allowProcess: { type: Boolean, default: true },
  canProcessTask: { type: Function, default: null },
  /** Optional check performed immediately before starting or completing a task. */
  validateAction: { type: Function, default: null },
  /** 是否显示业务摘要 */
  showSummary: { type: Boolean, default: true }
})
const emit = defineEmits(['processed'])

const loading = ref(false)
const loadError = ref('')
let loadRequest = 0
let contextRevision = 0
let panelMounted = true
onBeforeUnmount(() => { panelMounted = false; loadRequest++ })
const instance = ref(null)
const tasks = ref([])
const history = ref([])
const diagram = ref(null)
const opinion = ref('')
const assignee = ref('当前用户')
const submitting = ref(false)
const flowView = ref('diagram')
const notStarted = ref(false)

const currentTask = computed(() => tasks.value.find(t => t.status !== '已完成') || null)
const canHandleTask = computed(() => props.allowProcess && !!currentTask.value && (!props.canProcessTask || props.canProcessTask(currentTask.value, instance.value) === true))

/**
 * 当前节点绑定的业务表单
 * 任务对象自带 `formKey`（如 form://professional-review）⇒ 直接查表单定义，
 * 查不到就退化为只显示业务摘要（不阻断审批）。
 */
const nodeFormKey = computed(() => currentTask.value?.formKey || '')
const nodeFormSchema = computed(() => getFormSchema(nodeFormKey.value))
const formData = ref({})
const approvalSnapshot = () => JSON.stringify({ opinion: opinion.value, assignee: assignee.value, formData: formData.value })
const approvalBaseline = ref(approvalSnapshot())
const isDirty = computed(() => approvalSnapshot() !== approvalBaseline.value)
defineExpose({ isDirty, submitting })

// 切任务时清空上次填的表单值
watch(() => currentTask.value?.id, () => { formData.value = {} })

watch(() => [props.businessKey, props.processDefinitionKey, props.record], () => {
  contextRevision++
  instance.value = null
  tasks.value = []
  history.value = []
  diagram.value = null
  notStarted.value = false
  load()
}, { immediate: true, flush: 'sync' })

async function load() {
  const request = ++loadRequest
  const businessKey = props.businessKey
  const processDefinitionKey = props.processDefinitionKey
  const isCurrent = () => panelMounted && request === loadRequest && businessKey === props.businessKey && processDefinitionKey === props.processDefinitionKey
  loadError.value = ''
  if (!businessKey) { loading.value = false; notStarted.value = true; return true }
  loading.value = true
  try {
    const insRes = await flowableApi.listProcessInstances({ businessKey, processDefinitionKey })
    if (!isCurrent()) return
    let ins = (insRes.data || [])[0] || null
    if (!ins) {
      const hisIns = await flowableApi.listHistoricProcessInstances({ businessKey, processDefinitionKey })
      if (!isCurrent()) return
      ins = (hisIns.data || [])[0] || null
    }
    if (!ins) { notStarted.value = true; instance.value = null; tasks.value = []; history.value = []; diagram.value = null; return true }
    const [taskRes, hisRes, dgRes] = await Promise.all([
      flowableApi.listTasks({ processInstanceId: ins.id }),
      flowableApi.listHistoricTasks({ processInstanceId: ins.id }),
      flowableApi.getProcessInstanceDiagram(ins.id)
    ])
    if (!isCurrent()) return
    notStarted.value = false
    instance.value = ins
    tasks.value = taskRes.data || []
    history.value = hisRes.data || []
    diagram.value = dgRes
    return true
  } catch (e) {
    if (isCurrent()) loadError.value = '加载审批流程失败，请重试。'
    return false
  } finally {
    if (isCurrent()) loading.value = false
  }
}

function currentActionContext(revision) { return panelMounted && revision === contextRevision }
function notifyChangedContext() { ElMessage.warning('原业务的操作已完成；页面已切换，请返回原业务查看结果。') }

async function startFlow() {
  if (!props.actionable || submitting.value) return
  if (props.validateAction) {
    const result = props.validateAction()
    if (result !== true) return ElMessage.warning(typeof result === 'string' ? result : '业务记录已变化，请重新打开')
  }
  const revision = contextRevision
  submitting.value = true
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    await flowableApi.startProcess({
      processDefinitionKey: props.processDefinitionKey,
      businessKey: props.businessKey,
      businessName: props.businessName,
      variables: { initiator: '当前用户', ...props.startVariables }
    })
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    ElMessage.success('已发起审批，流程实例已创建')
    const loaded = await load()
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    // 带上 instance：业务侧需要据此把流程节点映射回业务状态（如 SAE 上报的业务状态）
    await nextTick()
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    approvalBaseline.value = approvalSnapshot()
    emit('processed', { outcome: 'start', instance: loaded ? instance.value : null })
  } catch (e) {
    ElMessage.error('发起审批失败：' + e.message)
  } finally {
    submitting.value = false
    releaseRoleSwitch()
  }
}

async function process(outcome) {
  if (!props.actionable || !canHandleTask.value || submitting.value) return
  const t = currentTask.value
  if (!t) return
  if (props.validateAction) {
    const result = props.validateAction()
    if (result !== true) return ElMessage.warning(typeof result === 'string' ? result : '业务记录已变化，请重新打开')
  }
  if (outcome === 'reject' && !opinion.value.trim()) {
    ElMessage.warning('退回时必须填写原因')
    return
  }
  const revision = contextRevision
  submitting.value = true
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    await flowableApi.completeTask(t.id, {
      outcome,
      comment: opinion.value,
      assignee: assignee.value,
      // 业务表单填写的值随流程变量提交（schema 定义字段、formData 存本次填写）
      formData: nodeFormSchema.value ? { ...formData.value } : undefined
    })
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    ElMessage.success(outcome === 'approve' ? '已审批通过' : '已退回')
    opinion.value = ''
    const loaded = await load()
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    await nextTick()
    if (!currentActionContext(revision)) { notifyChangedContext(); return }
    approvalBaseline.value = approvalSnapshot()
    emit('processed', { outcome, task: t, instance: loaded ? instance.value : null })
  } catch (e) {
    ElMessage.error('操作失败：' + e.message)
  } finally {
    submitting.value = false
    releaseRoleSwitch()
  }
}

function groupName(id) {
  const g = flowableGroups.find(x => x.id === id)
  return g ? g.name : id
}
function outcomeText(o) {
  return { approve: '通过', reject: '退回', supplement: '补充资料', submit: '提交' }[o] || o
}
function outcomeTagType(o) {
  if (o === 'approve' || o === 'submit') return 'success'
  if (o === 'reject') return 'danger'
  return 'warning'
}

const summary = computed(() => {
  const r = props.record
  if (!r) return []
  const keys = props.summaryFields.length
    ? props.summaryFields
    : Object.keys(r).filter(k => ['string', 'number'].includes(typeof r[k]) && r[k] !== '').slice(0, 6)
  // ⚠️ 各业务页传进来的是**原始字段名**（如 reviewer / submitDate / counterparty），
  // 必须过一遍 fieldLabels 字典转成中文，否则摘要区会直接显示英文字段名。
  // ⚠️ `fieldLabel()` 返回 `{ label, known }` **对象**，要取 `.label` ——
  //    直接把对象传给 `el-descriptions-item :label` 会渲染成**空标签**（摘要区只剩值、看不出是什么）。
  return keys.map(k => ({ key: k, label: fieldLabel(k).label, value: r[k] }))
})

const flowSteps = computed(() => {
  const nodes = (flowableNodeConfigs[props.processDefinitionKey] || []).filter(n => n.type !== 'startEvent' && n.type !== 'endEvent')
  const cur = instance.value?.currentActivityId
  const idx = nodes.findIndex(n => n.id === cur)
  const doneKeys = new Set(history.value.map(h => h.taskDefinitionKey))
  return nodes.map((n, i) => {
    const his = history.value.find(h => h.taskDefinitionKey === n.id)
    return {
      id: n.id, name: n.name,
      status: n.id === cur ? 'current' : (doneKeys.has(n.id) || (idx >= 0 && i < idx) ? 'passed' : 'pending'),
      role: n.candidateGroups?.length ? n.candidateGroups.map(groupName).join(' + ') : (n.assignee || '系统'),
      mode: n.type === 'serviceTask' ? '系统' : (n.multiInstance ? '并行会签' : '串行'),
      approver: his?.assignee || '', time: his?.endTime || ''
    }
  })
})
</script>

<template>
  <div v-loading="loading" class="eap">
    <el-descriptions v-if="showSummary && summary.length" :column="2" border size="small" class="eap-meta">
      <el-descriptions-item v-for="s in summary" :key="s.key" :label="s.label">{{ s.value == null || s.value === '' ? '—' : s.value }}</el-descriptions-item>
    </el-descriptions>

    <el-alert v-if="loadError" :title="loadError" type="warning" :closable="false" class="eap-alert">
      <el-button link type="primary" @click="load">重试</el-button>
    </el-alert>
    <!-- 未发起 -->
    <template v-else-if="!loading && notStarted">
      <el-alert type="info" :closable="false" show-icon class="eap-alert">
        <template #title>该业务尚未发起审批流程</template>
        <slot name="not-started-description"><span>发起后，首个审批任务将进入对应角色的待办。</span></slot>
      </el-alert>
      <div v-if="actionable" class="eap-start">
        <el-button type="primary" :loading="submitting" :disabled="!businessKey" @click="startFlow">发起审批流程</el-button>
      </div>
    </template>

    <!-- 已有实例 -->
    <template v-else-if="!loading && instance">
      <div class="eap-instance">
        <el-icon><Refresh /></el-icon>
        <span>
          实例 <b>{{ instance.id }}</b> 当前节点：<b>{{ instance.currentActivityName || '—' }}</b>
          · 版本 V{{ instance.processDefinitionVersion }} ·
          <b>{{ instance.state === 'RUNNING' ? '审批中' : '已结束' }}</b>
        </span>
      </div>

      <div class="eap-title">
        流程进度
        <el-radio-group v-model="flowView" size="small" class="eap-toggle">
          <el-radio-button value="diagram">BPMN 流程图</el-radio-button>
          <el-radio-button value="detail">节点详情</el-radio-button>
        </el-radio-group>
      </div>
      <BpmnDiagram
        v-if="flowView === 'diagram'"
        :nodes="diagram?.nodes || []"
        :current-activity-id="diagram?.currentActivityId || ''"
        :done-keys="diagram?.doneKeys || []"
        :state="diagram?.state || ''"
        :terminated="!!diagram?.terminated"
      />
      <ApprovalFlowDiagram v-else :steps="flowSteps" />

      <div class="eap-title">审批历史</div>
      <el-timeline v-if="history.length">
        <el-timeline-item
          v-for="h in history"
          :key="h.id"
          :timestamp="h.endTime"
          :type="h.outcome === 'reject' ? 'danger' : 'primary'"
        >
          <div class="eap-his">
            <b>{{ h.name }}</b>
            <el-tag size="small" effect="plain" :type="outcomeTagType(h.outcome)">{{ outcomeText(h.outcome) }}</el-tag>
            <span class="eap-his-user">{{ h.assignee }}</span>
          </div>
          <div v-if="h.comment" class="eap-his-comment">{{ h.comment }}</div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无审批历史" :image-size="60" />

      <template v-if="actionable && canHandleTask">
        <div class="eap-title">
          当前待办：{{ currentTask.name }}
          <span class="eap-hint">处理时限 {{ currentTask.dueDate || '不限' }}</span>
        </div>
        <!-- 节点绑定的业务表单（formKey → 表单定义），字段由「表单设计」维护 -->
        <div v-if="nodeFormSchema" class="eap-form">
          <div class="eap-form-title">业务表单：{{ nodeFormSchema.name }}</div>
          <FormRenderer :schema="nodeFormSchema" v-model="formData" />
        </div>
        <el-input v-model="opinion" type="textarea" :rows="3" placeholder="审批通过可填写备注；退回时请填写明确的退回原因（必填）。" />
        <div class="eap-assignee">
          <span>审批人</span>
          <el-input v-model="assignee" size="small" style="width: 180px" />
        </div>
        <div class="eap-actions">
          <el-button type="danger" plain :icon="Close" :loading="submitting" @click="process('reject')">退回申请人</el-button>
          <el-button type="success" :icon="Check" :loading="submitting" @click="process('approve')">审批通过</el-button>
        </div>
      </template>
      <el-alert v-else-if="actionable && currentTask" type="info" :closable="false" show-icon class="eap-alert">
        当前待办：{{ currentTask.name }}；当前角色不能处理此任务。
      </el-alert>
      <el-alert v-else-if="actionable && allowProcess && !currentTask" type="success" :closable="false" show-icon class="eap-alert">
        <template #title>该流程已办结</template>
        <span>全部节点已完成，无待办任务。</span>
      </el-alert>
    </template>

    <el-alert v-else-if="!loading" type="info" :closable="false" show-icon class="eap-alert">
      <template #title>未找到流程实例</template>
      <span>该业务单号在引擎中暂无对应流程实例。</span>
    </el-alert>
  </div>
</template>

<style scoped>
.eap-meta { margin-bottom: 12px; }
.eap-instance { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7; }
.eap-title { display: flex; align-items: center; gap: 8px; margin: 16px 0 10px; font-size: 13px; font-weight: 600; color: #24242d; }
.eap-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-2); }
.eap-toggle { margin-left: auto; }
.eap-his { display: flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.eap-his-user { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.eap-his-comment { margin-top: 4px; font-size: 12px; color: #50505b; background: #f7f7f8; padding: 6px 9px; border-radius: 4px; border-left: 2px solid #cacdd3; }
.eap-assignee { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: 12px; color: #50505b; }
.eap-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
.eap-alert { margin-top: 12px; }
.eap-alert span { font-size: 12px; line-height: 1.7; }
.eap-alert code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.eap-start { display: flex; justify-content: center; margin-top: 14px; }
.eap-form { margin-bottom: 12px; padding: 12px; border: 1px solid var(--ctms-border-light); border-radius: 6px; background: #fafbfc; }
.eap-form-title { margin-bottom: 10px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); font-weight: 600; color: var(--ctms-text-1); }
@media (max-width: 767px) {
  .eap-meta :deep(.el-descriptions__table tr) { display: grid; grid-template-columns: 92px minmax(0, 1fr); }
  .eap-meta :deep(.el-descriptions__cell) { min-width: 0; overflow-wrap: anywhere; }
  .eap-title, .eap-actions { flex-wrap: wrap; }
  .eap-alert :deep(.el-alert__content) { min-width: 0; }
  .eap-alert :deep(.el-alert__title) { overflow-wrap: anywhere; }
}
</style>
