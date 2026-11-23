<script setup>
import InterviewSessionPanel from '../common/InterviewSessionPanel.vue'
import { currentInterviewProject, INTERVIEW_APPLICATION, interviewApprovalRoute, interviewSession } from '../../../data/interviewStartupSession.js'
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Connection, Refresh, Search } from '@element-plus/icons-vue'
import flowableApi from '../../../api/flowableApi.js'
import { flowableGroups } from '../../../data/flowableWorkflow.js'
import ApprovalDrawer from '../dialogs/ApprovalDrawer.vue'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import SignatureDialog from '../../common/SignatureDialog.vue'
import PmStatusTag from '../common/PmStatusTag.vue'
import { triggerFromFlow } from '../../../composables/useQualityManagement.js'
import { findApprovalTask, findApprovalTasksForProject, canEditProjectApproval, approvalProjectNo } from '../../../utils/approvalTask.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { updateApplicationFlowStatus } from '../../../utils/applicationDrafts.js'

/**
 * 立项审批 —— 数据来自 Flowable 引擎
 * 调用 GET /runtime/tasks?processDefinitionKey=CTMS_ProjectApproval
 */
const PROCESS_KEY = 'CTMS_ProjectApproval'

/** 由「项目列表 → 去审批」传入的项目编号，用于定位并高亮该项目待办 */
const props = defineProps({
  focusNo: { type: String, default: '' },
  applications: { type: Array, default: () => [] },
  allowed: { type: Boolean, default: true }
})

const loading = ref(false)
const rawTasks = ref([])
const ordinaryTasks = computed(() => rawTasks.value.map(task => ({ ...task, projectNo: approvalProjectNo(task, props.applications) })))
const interviewTask = computed(() => {
  const project = currentInterviewProject()
  if (!project || !props.allowed) return null
  const { status, revision } = interviewSession.value
  const taskStatus = { submitted: '待审批', revised: '待审批', returned: '已退回', approved: '已完成', launched: '已完成' }
  return {
    id: INTERVIEW_APPLICATION, businessKey: INTERVIEW_APPLICATION, businessName: project.shortName,
    projectNo: project.projectNo, name: `001 立项复核 · 第 ${revision} 版`,
    taskDefinitionKey: '001 合成演示', status: taskStatus[status], createTime: '—', candidateGroups: []
  }
})
const tasks = computed(() => interviewTask.value ? [interviewTask.value, ...ordinaryTasks.value] : ordinaryTasks.value)
const keyword = ref('')
const status = ref('')
const { draft: filterDraft, apply: applyFilters } = useFilterDraft({ keyword, status })
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital', 'project', 'approval']), { keyword, status })
const route = useRoute()
const router = useRouter()
const interviewDetail = computed(() => route.query.detail === 'interview-approval')
const detailOpen = computed(() => route.path === '/project' && route.query.view === 'approval' && (interviewDetail.value || route.query.detail === 'approval-task'))
const activeTask = computed(() => detailOpen.value && !interviewDetail.value ? findApprovalTask(ordinaryTasks.value, route.query.record, props.allowed) : null)
let handledFocus = ''
function focusTask() {
  if (!props.focusNo || handledFocus === props.focusNo || detailOpen.value) return
  // Project navigation must not leave the requested tasks hidden by an older list filter.
  keyword.value = props.focusNo
  status.value = ''
  const matches = focusedTasks.value
  handledFocus = props.focusNo
  if (matches.length === 1) openApproval(matches[0])
}
watch(() => props.focusNo, () => { handledFocus = ''; if (!loading.value) focusTask() })

async function load() {
  loading.value = true
  try {
    const res = await flowableApi.listTasks({ processDefinitionKey: PROCESS_KEY })
    rawTasks.value = res.data
    // 定位只执行一次；返回列表或刷新任务不会再次强制打开。
    focusTask()
  } catch (e) {
    ElMessage.error('获取任务失败：' + e.message)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const rows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return tasks.value.filter(t => {
    if (status.value && t.status !== status.value) return false
    if (k && ![t.projectNo, t.businessKey, t.businessName, t.name, t.taskDefinitionKey].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})

const pendingCount = computed(() => tasks.value.filter(t => t.status !== '已完成' && t.status !== '已退回').length)

/** 被定位到的任务（来自项目列表的「去审批」） */
const focusedTasks = computed(() => findApprovalTasksForProject(tasks.value, props.focusNo).filter(task => task.status !== '已退回'))

/** 行高亮：定位到的任务加底色 */
function rowClass({ row }) {
  return focusedTasks.value.includes(row) ? 'ap-focus-row' : ''
}



function groupName(id) {
  const g = flowableGroups.find(x => x.id === id)
  return g ? g.name : id
}
function taskStatusType(s) {
  if (s === '已完成') return 'success'
  if (s === '已认领') return 'primary'
  return 'warning'
}
function openApproval(row) {
  if (!findApprovalTask(tasks.value, row?.id, props.allowed)) return ElMessage.warning('任务编号缺失或不唯一，无法打开审批详情')
  const query = row.id === INTERVIEW_APPLICATION ? interviewApprovalRoute.query : { detail: 'approval-task', record: String(row.id) }
  router.push({ query: { ...route.query, ...query } })
}
function closeApproval() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
/**
 * 引擎审批完成
 *
 * 通过 ⇒ 按项目的质控计划（checkStage = '立项审批'）自动生成立项阶段质控任务；
 * 退回 ⇒ 只刷新列表，不触发（退回不是流程走完）。
 */
const sigVisible = ref(false)
const pendingApprove = ref(null)
const signedTask = ref(null)

/**
 * 引擎审批完成
 *
 * 通过 ⇒ **先电子签名**（立项批准是 GCP 关键动作），签完才触发生效逻辑；
 * 退回 ⇒ 只刷新列表，不触发（退回不是流程走完）。
 */
function onProcessed(payload) {
  const task = activeTask.value
  load()
  if (payload?.outcome === 'reject' && task?.businessKey?.startsWith('APP-')) {
    updateApplicationFlowStatus(props.applications, task.businessKey, 'reject')
  }
  if (payload?.outcome !== 'approve') return
  signedTask.value = task ? { businessKey: task.projectNo, name: task.name } : null
  pendingApprove.value = task?.projectNo || ''
  sigVisible.value = true
}

function onSigned() {
  sigVisible.value = false
  const projectNo = pendingApprove.value
  pendingApprove.value = null
  if (!projectNo) return
  const created = triggerFromFlow(projectNo, '立项审批', `流程节点「立项审批」通过，自动生成立项阶段质控（${projectNo}）`)
  if (created.length) {
    ElMessage.success(`立项审批通过：已自动生成 ${created.length} 条质控任务（${created.map(t => t.taskNo).join('、')}）`)
  }
}
</script>

<template>
  <PageFrame v-show="!detailOpen" id="approval" class="pm-block">
    <el-alert v-if="focusNo" type="info" :closable="false" show-icon class="ap-focus-tip">
      <template #title>已定位到项目 {{ focusNo }} 的待办任务</template>
      <span v-if="focusedTasks.length > 1">该项目有 {{ focusedTasks.length }} 项待办，请在高亮行中选择具体任务。</span>
      <span v-else-if="focusedTasks.length === 1">任务「{{ focusedTasks[0].name }}」已定位；请核对任务编号后进入审批。</span>
      <span v-else>该项目当前没有待处理的审批任务（可能已办结或尚未发起）。</span>
    </el-alert>

    <PmSectionHeader title="立项审批" description="立项审批使用本地模拟流程，任务和节点变化仅用于演示。">
      <template #actions>
        <el-button :icon="Refresh" :loading="loading" @click="load">刷新任务</el-button>
      </template>
    </PmSectionHeader>

    <div class="approval-layout">
      <div class="panel approval-queue-panel">
        <div class="panel-head">
          <strong>我的待审批</strong>
          <span class="panel-note">{{ pendingCount }} 项待处理 · 共 {{ tasks.length }} 条</span>
        </div>

        <div class="approval-filters ctms-filter-strip">
          <el-input v-model="filterDraft.keyword" clearable size="small" placeholder="项目编号 / 项目名称 / 任务名称" :prefix-icon="Search" style="width: 240px" />
          <el-select v-model="filterDraft.status" clearable size="small" placeholder="任务状态" style="width: 120px">
            <el-option label="待审批" value="待审批" />
            <el-option label="待认领" value="待认领" />
            <el-option label="已认领" value="已认领" />
            <el-option label="已退回" value="已退回" />
            <el-option label="已完成" value="已完成" />
          </el-select>
          <el-button type="primary" @click="applyFilters">确定</el-button>
        </div>

        <TableScrollRegion label="立项审批任务">
        <el-table data-ctms-table-id="2622d043-1"
          v-loading="loading"
          :data="rows"
          border
          size="small"
          max-height="360"
          highlight-current-row
          :row-class-name="rowClass"
          class="project-display-table"
          @row-click="openApproval"
        >
          <el-table-column prop="id" label="任务编号" width="138" />
          <el-table-column label="项目编号" width="150">
            <template #default="scope">
              <div>{{ scope.row.projectNo || '待生成 / 未关联' }}</div>
              <div class="ap-sub">{{ scope.row.businessName }}</div>
            </template>
          </el-table-column>
          <el-table-column label="任务节点" min-width="170">
            <template #default="scope">
              <!-- 节点技术标识（taskDefinitionKey）属引擎内部信息，
                   业务审批页不需要常驻展示，收进 tooltip 供排查时查看 -->
              <el-tooltip :content="`引擎节点标识：${scope.row.taskDefinitionKey}`" placement="top">
                <div class="ap-node-name">{{ scope.row.name }}</div>
              </el-tooltip>
            </template>
          </el-table-column>
          <el-table-column label="候选组 / 认领人" min-width="170">
            <template #default="scope">
              <div v-if="scope.row.assignee" class="ap-assignee">{{ scope.row.assignee }}</div>
              <template v-else>
                <el-tag v-for="g in scope.row.candidateGroups" :key="g" size="small" effect="plain" class="ap-group">{{ groupName(g) }}</el-tag>
              </template>
              <el-tag v-if="scope.row.multiInstance" size="small" type="warning" effect="plain" class="ap-group">会签</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="createTime" label="创建时间" width="160" />
          <el-table-column label="状态" width="94" align="center" fixed="right">
            <template #default="scope">
              <el-tag :type="taskStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right" align="center">
            <template #default="scope">
              <el-button type="primary" text   size="small" @click.stop="openApproval(scope.row)">{{ ['已完成', '已退回'].includes(scope.row.status) || !canEditProjectApproval(role) ? '查看' : '审批' }}</el-button>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel approval-guide">
        <div class="panel-head"><strong>审批规则</strong></div>
        <div class="rule-block"><span>适用流程</span><strong>注册类药物临床试验标准立项流程</strong></div>
        <div class="rule-block"><span>绑定 SOP</span><strong>SOP-CTMS-01 V3.2</strong></div>
        <div class="rule-block"><span>超时规则</span><strong>节点到期前 4 小时提醒</strong></div>
        <div class="rule-block"><span>意见要求</span><strong>退回时必须填写原因</strong></div>

        <div class="mini-flow">
          <div>申请人提交</div><i>↓</i><div>形式审查</div><i>↓</i>
          <div>专业组并行审核</div><i>↓</i><div>机构主任审批</div><i>↓</i>
          <div class="flow-end">生成批件</div>
        </div>

        <el-collapse class="ap-dev">
          <el-collapse-item name="dev">
            <template #title><span class="ap-dev-title">开发对接说明（业务人员可忽略）</span></template>
            <div class="ap-dev-body">
              <div class="rule-block"><span>工作流引擎</span><strong>本地模拟（未来接入 Flowable）</strong></div>
              <div class="rule-block"><span>流程定义标识</span><strong class="ap-mono">CTMS_ProjectApproval</strong></div>
              <div class="rule-block"><span>未来接入参考端点</span><strong>—</strong></div>
              <div class="ap-api">
                <div><el-tag size="small" effect="plain" type="success">GET</el-tag><code>/runtime/tasks</code></div>
                <div><el-tag size="small" effect="plain" type="primary">POST</el-tag><code>/runtime/tasks/{id}</code></div>
                <div><el-tag size="small" effect="plain" type="success">GET</el-tag><code>/history/historic-task-instances</code></div>
              </div>
            </div>
          </el-collapse-item>
        </el-collapse>
      </div>
    </div>

  </PageFrame>
  <PageFrame kind="workspace" v-if="detailOpen" class="approval-detail-page">
    <PageHeader title="立项审批">
      <template #description>{{ interviewDetail ? '复核同一份合成立项申请及补件记录。' : '模拟审批和电子签名，仅记录演示操作。' }}</template>
      <template #back><PageBackButton @click="closeApproval">返回审批列表</PageBackButton></template>
    </PageHeader>
    <InterviewSessionPanel v-if="interviewDetail && interviewTask && route.query.record === INTERVIEW_APPLICATION" mode="approval" />
    <el-skeleton v-else-if="!interviewDetail && loading && !activeTask" :rows="6" animated />
    <ApprovalDrawer v-else-if="activeTask" :key="activeTask.id" page :model-value="true" :task="activeTask" :can-edit="canEditProjectApproval(role)" @update:model-value="closeApproval" @processed="onProcessed" />
    <el-empty v-else description="审批任务不存在、编号不唯一、已处理或当前页面不可访问" />
  </PageFrame>
      <!-- 立项批准电子签名 -->
    <SignatureDialog
      v-model="sigVisible"
      target="立项"
      :target-id="signedTask?.businessKey || ''"
      meaning="批准立项"
      :content="{ projectNo: signedTask?.businessKey, task: signedTask?.name }"
      signer="当前审批人"
      signer-role="审批人"
      @signed="onSigned"
    />
</template>

<style scoped>
.approval-detail-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) { .approval-detail-page { padding: 12px; } .approval-filters { flex-wrap: wrap; } }

.approval-filters { display: flex; gap: 8px; padding: 0 0 10px; }
.ap-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
.ap-node-name { cursor: help; }
.ap-mono { font-family: Menlo, Consolas, monospace; color: #5b3fd0; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.ap-assignee { font-size: 12px; color: #24242d; }
.ap-group { margin: 1px 4px 1px 0; }
.panel-head.sub { margin-top: 14px; }
.ap-api { display: flex; flex-direction: column; gap: 6px; }
.ap-api > div { display: flex; align-items: center; gap: 8px; }
.ap-api code { font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.ap-dev { margin-top: 14px; border-top: 1px solid #e6e6e7; }
.ap-dev-title { font-size: 12px; color: var(--ctms-text-2); }
.ap-dev-body { padding-top: 4px; }
.ap-focus-row { background: #fff8e6 !important; }
.ap-focus-row td { background: transparent !important; }
.ap-focus-tip { margin-bottom: 12px; }
.ap-focus-tip span { font-size: 12px; }
</style>
