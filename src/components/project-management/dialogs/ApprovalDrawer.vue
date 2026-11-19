<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, ElDrawer } from 'element-plus'
import { CircleCheck, WarningFilled, Close, Check, Refresh } from '@element-plus/icons-vue'
import flowableApi from '../../../api/flowableApi.js'
import { holdRoleSwitch } from '../../../utils/roleSwitchLock.js'
import { flowableNodeConfigs, flowableGroups, flowableProcessDefinitions } from '../../../data/flowableWorkflow.js'
import ApprovalFlowDiagram from './ApprovalFlowDiagram.vue'
import BpmnDiagram from '../bpmn/BpmnDiagram.vue'
import FormRenderer from '../../common/FormRenderer.vue'
import { getFormSchema } from '../../../data/formSchema.js'
import { isApprovalTaskActionable } from '../../../utils/approvalTask.js'

/**
 * 在线立项审批 —— 由 Flowable 引擎驱动
 * 审批动作调用 POST /runtime/tasks/{id}?action=complete，
 * 携带变量 outcome=approve|reject 与 comment，引擎据此流转至下一节点。
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  page: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: true },
  task: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'processed'])

const visible = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })

const instance = ref(null)
const history = ref([])
const diagram = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
let detailRequest = 0
const opinion = ref('')
const assignee = ref('当前用户')
const submitting = ref(false)
/** 流程进度展示方式：diagram=BPMN 流程图（引擎图） / detail=节点详情 */
const flowView = ref('diagram')

/** 当前节点绑定的业务表单（task.formKey → 表单定义），字段由「表单设计」维护 */
const nodeFormSchema = computed(() => getFormSchema(props.task?.formKey || ''))
const formData = ref({})
const router = useRouter()
const pageActive = ref(true)
const baseline = ref('')
const snapshot = () => JSON.stringify({ opinion: opinion.value, assignee: assignee.value, formData: formData.value })
const isDirty = computed(() => !!baseline.value && snapshot() !== baseline.value)
watch(() => [props.modelValue, props.task?.id, props.task?.processInstanceId, props.task?.processDefinitionId, props.page], async () => {
  detailRequest++
  instance.value = null
  history.value = []
  diagram.value = null
  detailError.value = ''
  detailLoading.value = false
  if (!(props.page || props.modelValue) || !props.task) return
  opinion.value = ''
  formData.value = {}
  assignee.value = props.task.assignee || '当前用户'
  baseline.value = snapshot()
  await loadDetail()
}, { immediate: true, flush: 'sync' })
const removeLeaveGuard = router.beforeEach(async (to, from) => {
  if (!props.page || !pageActive.value || from.query.detail !== 'approval-task') return true
  const leaving = to.path !== from.path || to.query.view !== from.query.view || to.query.detail !== from.query.detail || to.query.record !== from.query.record
  if (!leaving) return true
  if (submitting.value) { ElMessage.warning('审批正在提交，请稍候'); return false }
  if (!isDirty.value) return true
  try {
    await ElMessageBox.confirm('审批意见或表单尚未提交，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续审批', type: 'warning' })
    return true
  } catch { return false }
})
function warnBeforeUnload(event) {
  if (!props.page || !pageActive.value || (!isDirty.value && !submitting.value)) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onActivated(() => { pageActive.value = true; if ((props.page || props.modelValue) && props.task && !instance.value && !detailLoading.value) loadDetail() })
onDeactivated(() => { pageActive.value = false; detailRequest++; detailLoading.value = false })
onBeforeUnmount(() => { pageActive.value = false; detailRequest++; removeLeaveGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

async function loadDetail() {
  const t = props.task
  if (!t || !pageActive.value || !(props.page || props.modelValue)) return
  const request = ++detailRequest
  const identity = [t.id, t.processInstanceId, t.processDefinitionId]
  const isCurrent = () => request === detailRequest && pageActive.value && (props.page || props.modelValue) && props.task === t && identity.every((value, index) => value === [t.id, t.processInstanceId, t.processDefinitionId][index])
  detailLoading.value = true
  detailError.value = ''
  try {
    const [insRes, hisRes, dgRes] = await Promise.all([
      flowableApi.listHistoricProcessInstances({ processDefinitionKey: t.processDefinitionId.split(':')[0] }),
      flowableApi.listHistoricTasks({ processInstanceId: t.processInstanceId }),
      // GET /runtime/process-instances/{id}/diagram —— 引擎返回的流程图（含当前节点高亮）
      flowableApi.getProcessInstanceDiagram(t.processInstanceId)
    ])
    if (!isCurrent()) return
    instance.value = insRes.data.find(i => i.id === t.processInstanceId) || null
    history.value = hisRes.data
    diagram.value = dgRes
  } catch (e) {
    if (isCurrent()) detailError.value = '加载流程详情失败，请重试。'
  } finally {
    if (isCurrent()) detailLoading.value = false
  }
}

/** 由流程定义的节点顺序 + 实例当前节点，推导流程图各节点状态 */
const flowSteps = computed(() => {
  const t = props.task
  if (!t) return []
  const key = String(t.processDefinitionId).split(':')[0]
  const nodes = (flowableNodeConfigs[key] || []).filter(n => n.type !== 'startEvent' && n.type !== 'endEvent')
  const currentId = instance.value?.currentActivityId
  const idx = nodes.findIndex(n => n.id === currentId)
  const cur = idx >= 0 ? idx : nodes.findIndex(n => n.id === t.taskDefinitionKey)
  const doneKeys = new Set(history.value.map(h => h.taskDefinitionKey))

  return nodes.map((n, i) => {
    let status = 'pending'
    if (n.id === t.taskDefinitionKey) status = 'current'
    else if (doneKeys.has(n.id) || (cur >= 0 && i < cur)) status = 'passed'
    else if (n.type === 'serviceTask' && cur >= 0 && i < cur) status = 'passed'
    const his = history.value.find(h => h.taskDefinitionKey === n.id)
    return {
      id: n.id,
      name: n.name,
      status,
      role: n.candidateGroups?.length ? n.candidateGroups.map(groupName).join(' + ') : (n.assignee || '系统'),
      mode: n.multiInstance ? (n.multiInstance.type === 'parallel' ? '并行会签' : '串行会签') : (n.type === 'serviceTask' ? '系统' : '串行'),
      approver: his ? his.assignee : '',
      time: his ? his.endTime : ''
    }
  })
})

function groupName(id) {
  const g = flowableGroups.find(x => x.id === id)
  return g ? g.name : id
}

/** 当前节点的中文名称（技术标识 taskDefinitionKey 放 tooltip） */
const currentNodeName = computed(() => {
  const t = props.task
  if (!t) return '—'
  const key = String(t.processDefinitionId || '').split(':')[0]
  const node = (flowableNodeConfigs[key] || []).find(n => n.id === t.taskDefinitionKey)
  return node ? node.name : (t.name || t.taskDefinitionKey)
})

/** 流程版本展示：流程名称 V版本号 */
const definitionLabel = computed(() => {
  const t = props.task
  if (!t) return '—'
  const key = String(t.processDefinitionId || '').split(':')[0]
  const ver = String(t.processDefinitionId || '').split(':')[1]
  const def = flowableProcessDefinitions.find(d => d.key === key && String(d.version) === ver)
  const name = def ? def.name : key
  return ver ? `${name} V${ver}` : name
})

/** 处理时限提示：已超期 / 剩余 / 今日到期 */
const dueHint = computed(() => {
  const d = props.task?.dueDate
  if (!d) return ''
  const due = new Date(String(d).replace(/-/g, '/'))
  if (isNaN(due.getTime())) return ''
  const now = new Date()
  const days = Math.floor((due - now) / 86400000)
  if (due < now) return `（已超期 ${Math.abs(days)} 天）`
  if (days === 0) return '（今日到期）'
  return `（剩余 ${days} 天）`
})
function historyOutcomeText(o) {
  return { approve: '通过', reject: '退回', supplement: '补充资料', submit: '提交' }[o] || o
}
function historyTagType(o) {
  if (o === 'approve' || o === 'submit') return 'success'
  if (o === 'reject') return 'danger'
  return 'warning'
}

/** 完成审批任务（引擎流转） */
async function process(outcome) {
  const t = props.task
  if (!props.canEdit || !isApprovalTaskActionable(t) || submitting.value) return
  if (outcome === 'reject' && !opinion.value.trim()) {
    ElMessage.warning('退回时必须填写原因')
    return
  }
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
    ElMessage.success(outcome === 'approve' ? '审批通过，流程已流转至下一节点' : '已退回申请人，流程回到提交节点')
    // 带上结果：调用方据此决定要不要触发下游（如「立项审批通过 → 自动生成质控任务」）
    baseline.value = snapshot()
    submitting.value = false
    emit('processed', { outcome })
    visible.value = false
  } catch (e) {
    ElMessage.error('审批失败：' + e.message)
  } finally {
    submitting.value = false
    releaseRoleSwitch()
  }
}
</script>

<template>
  <component :is="page ? 'section' : ElDrawer" v-model="visible" title="在线立项审批" size="760px" :class="{ 'approval-page-panel': page }">
    <template v-if="task">
      <div class="apd-head">
        <div>
          <h3>{{ task.businessName || task.businessKey }}</h3>
          <span>{{ task.name }} · 任务 {{ task.id }}</span>
        </div>
        <el-tag :type="task.status === '已完成' ? 'success' : 'warning'" effect="plain" size="small">{{ task.status }}</el-tag>
      </div>

      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="任务编号">
          <el-tooltip :content="`引擎任务 ID：${task.id}`" placement="top">
            <span class="apd-tech">{{ task.id }}</span>
          </el-tooltip>
        </el-descriptions-item>
        <el-descriptions-item label="当前节点">
          <el-tooltip :content="`节点标识：${task.taskDefinitionKey}`" placement="top">
            <span class="apd-tech">{{ currentNodeName }}</span>
          </el-tooltip>
        </el-descriptions-item>
        <el-descriptions-item label="流程流水号">
          <el-tooltip :content="`流程实例 ID：${task.processInstanceId}`" placement="top">
            <span class="apd-tech">{{ task.processInstanceId }}</span>
          </el-tooltip>
        </el-descriptions-item>
        <el-descriptions-item label="流程版本">
          <el-tooltip :content="`流程定义标识：${task.processDefinitionId}`" placement="top">
            <span class="apd-tech">{{ definitionLabel }}</span>
          </el-tooltip>
        </el-descriptions-item>
        <el-descriptions-item label="项目编号">{{ task.projectNo || '待生成 / 未关联' }}</el-descriptions-item>
        <el-descriptions-item label="任务创建时间">{{ task.createTime }}</el-descriptions-item>
        <el-descriptions-item label="审批角色">
          <template v-if="task.candidateGroups?.length">
            <el-tag v-for="g in task.candidateGroups" :key="g" size="small" effect="plain" class="apd-group">{{ groupName(g) }}</el-tag>
          </template>
          <span v-else>—</span>
        </el-descriptions-item>
        <el-descriptions-item label="处理时限">
          <span v-if="task.dueDate">{{ task.dueDate }}<em v-if="dueHint" class="apd-due">{{ dueHint }}</em></span>
          <span v-else>不限</span>
        </el-descriptions-item>
      </el-descriptions>

      <el-alert class="apd-load-alert" v-if="detailLoading" title="正在加载流程进度和审批历史" type="info" :closable="false" />
      <el-alert class="apd-load-alert" v-else-if="detailError" :title="detailError" type="warning" :closable="false">
        <el-button link type="primary" @click="loadDetail">重试</el-button>
      </el-alert>
      <template v-else>
      <div v-if="instance" class="apd-instance">
        <el-icon><Refresh /></el-icon>
        <span>
          实例 <b>{{ instance.id }}</b> 当前节点：
          <b>{{ instance.currentActivityName || '—' }}</b>
          （<code>{{ instance.currentActivityId || '—' }}</code>） ·
          状态 <b>{{ instance.state }}</b>
        </span>
      </div>

      <div class="drawer-section-title">
        流程进度
        <el-radio-group v-model="flowView" size="small" class="apd-toggle">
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

      <div class="drawer-section-title">审批历史</div>
      <el-timeline v-if="history.length">
        <el-timeline-item
          v-for="h in history"
          :key="h.id"
          :timestamp="h.endTime"
          :type="h.outcome === 'reject' ? 'danger' : 'primary'"
        >
          <div class="apd-his">
            <b>{{ h.name }}</b>
            <el-tag size="small" effect="plain" :type="historyTagType(h.outcome)">{{ historyOutcomeText(h.outcome) }}</el-tag>
            <span class="apd-his-user">{{ h.assignee }}</span>
          </div>
          <div v-if="h.comment" class="apd-his-comment">{{ h.comment }}</div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无审批历史" :image-size="60" />
      </template>

      <!-- 节点绑定的业务表单（formKey → 表单定义），字段由「表单设计」维护 -->
      <template v-if="nodeFormSchema && canEdit && isApprovalTaskActionable(task)">
        <div class="drawer-section-title">业务表单：{{ nodeFormSchema.name }}</div>
        <div class="apd-form">
          <FormRenderer :schema="nodeFormSchema" v-model="formData" />
        </div>
      </template>

      <template v-if="canEdit && isApprovalTaskActionable(task)">
      <div class="drawer-section-title">审查意见</div>
      <el-input v-model="opinion" type="textarea" :rows="4" placeholder="审批通过可填写备注；退回时请填写明确的退回原因（必填）。" />
      <div class="apd-assignee">
        <span>审批人（assignee）</span>
        <el-input v-model="assignee" size="small" style="width: 200px" />
      </div>

      <el-collapse class="apd-dev">
        <el-collapse-item name="dev">
          <template #title><span class="apd-dev-title">开发对接说明（后端联调用，业务人员可忽略）</span></template>
          <div class="apd-dev-body">
            <p>流程图为引擎实时返回：<code>GET /runtime/process-instances/{{ task.processInstanceId }}/diagram</code>，生产环境返回带当前节点高亮的 PNG。</p>
            <p>审批提交调用：<code>POST /runtime/tasks/{{ task.id }}</code>，body <code>{{ '{' }} action: 'complete', variables: {{ '{' }} outcome, comment, assignee {{ '}' }} {{ '}' }}</code>；退回时 outcome=reject，流程回到申请人节点。</p>
          </div>
        </el-collapse-item>
      </el-collapse>

      <div class="apd-actions">
        <el-button type="danger" plain :icon="Close" :loading="submitting" @click="process('reject')">退回申请人</el-button>
        <el-button type="success" :icon="Check" :loading="submitting" @click="process('approve')">审批通过</el-button>
      </div>
      </template>
      <el-alert v-else :title="!isApprovalTaskActionable(task) ? '该任务已完成，可查看流程和审批历史。' : '当前角色仅可查看；如有未提交内容，恢复原权限后可继续。'" type="info" :closable="false" show-icon />
    </template>
  </component>
</template>

<style scoped>
.approval-page-panel { min-width: 0; padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
@media (max-width: 767px) {
  .approval-page-panel { padding: 12px; }
  .drawer-section-title, .apd-actions { flex-wrap: wrap; }
  :deep(.el-descriptions__table tr) { display: grid; grid-template-columns: 92px minmax(0, 1fr); }
  :deep(.el-descriptions__cell) { min-width: 0; overflow-wrap: anywhere; }
}

.apd-load-alert :deep(.el-alert__content) { min-width: 0; }
.apd-load-alert :deep(.el-alert__title) { overflow-wrap: anywhere; }
.apd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; margin-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.apd-form { margin-bottom: 12px; padding: 12px; border: 1px solid var(--ctms-border-light); border-radius: 6px; background: #fafbfc; }
.apd-head h3 { margin: 0; font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.apd-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }
.apd-group { margin: 1px 4px 1px 0; }
.apd-instance {
  display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; padding: 10px 12px;
  border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7;
}
.apd-instance code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.drawer-section-title { display: flex; align-items: center; gap: 8px; margin: 16px 0 10px; font-size: 13px; font-weight: 600; color: #24242d; }
.apd-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-2); }
.apd-toggle { margin-left: auto; }
.apd-diagram-api { margin-top: 8px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.apd-diagram-api code { background: #f4f6fa; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; font-family: Menlo, Consolas, monospace; }
.apd-his { display: flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.apd-his-user { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.apd-his-comment { margin-top: 4px; font-size: 12px; color: #50505b; background: #f7f7f8; padding: 6px 9px; border-radius: 4px; border-left: 2px solid #cacdd3; }
.apd-assignee { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: 12px; color: #50505b; }
.apd-tech { border-bottom: 1px dashed #c8cdd6; cursor: help; }
.apd-due { font-style: normal; margin-left: 6px; color: #d69e00; }
.apd-dev { margin-top: 14px; border-top: 1px solid #e6e6e7; }
.apd-dev-title { font-size: 12px; color: var(--ctms-text-2); }
.apd-dev-body { font-size: 12px; color: #50505b; line-height: 1.9; }
.apd-dev-body p { margin: 0 0 6px; }
.apd-dev-body code { background: #f4f6fa; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.apd-api { margin-top: 14px; }
.apd-api span { font-size: 12px; line-height: 1.7; }
.apd-api code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.apd-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
</style>
