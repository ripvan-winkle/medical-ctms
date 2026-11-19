<script setup>
import TableScrollRegion from '../../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { nowText } from '../../../../utils/datetime.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, CircleCheck, Timer } from '@element-plus/icons-vue'
import { flowableProcessInstances, flowableTasks, flowableGroups } from '../../../../data/flowableWorkflow.js'

/**
 * 流程运行态（Flowable Runtime / History）
 * 对应接口：
 *   GET /runtime/process-instances、GET /history/historic-process-instances
 *   GET /runtime/tasks、POST /runtime/tasks/{id}（claim / complete）
 */
const props = defineProps({
  definitionKey: { type: String, default: '' },
  canEdit: { type: Boolean, default: true },
  role: { type: String, default: '' },
  /** instances | tasks */
  tab: { type: String, default: 'instances' }
})

const instances = ref(flowableProcessInstances.map(x => ({ ...x })))
const tasks = ref(flowableTasks.map(x => ({ ...x })))

const stateFilter = ref('')
const instanceRows = computed(() => instances.value.filter(x => {
  if (props.definitionKey && x.processDefinitionKey !== props.definitionKey) return false
  if (stateFilter.value && x.state !== stateFilter.value) return false
  return true
}))

const taskRows = computed(() => tasks.value.filter(x => {
  if (!props.definitionKey) return true
  return x.processDefinitionId.startsWith(props.definitionKey + ':')
}))

const instanceKpis = computed(() => {
  const list = instanceRows.value
  return {
    running: list.filter(x => x.state === 'RUNNING').length,
    completed: list.filter(x => x.state === 'COMPLETED').length,
    suspended: list.filter(x => x.suspended).length
  }
})

const taskKpis = computed(() => {
  const list = taskRows.value
  return {
    total: list.length,
    unclaimed: list.filter(x => x.status === '待认领').length,
    claimed: list.filter(x => x.status === '已认领').length,
    done: list.filter(x => x.status === '已完成').length
  }
})

function stateType(s) {
  if (s === 'RUNNING') return 'primary'
  if (s === 'COMPLETED') return 'success'
  if (s === 'SUSPENDED') return 'info'
  return 'warning'
}
function stateText(s) {
  return { RUNNING: '运行中', COMPLETED: '已完成', SUSPENDED: '已挂起' }[s] || s
}
function taskStatusType(s) {
  if (s === '已完成') return 'success'
  if (s === '已认领') return 'primary'
  return 'warning'
}
function groupName(id) {
  const g = flowableGroups.find(x => x.id === id)
  return g ? g.name : id
}
function fmtDuration(ms) {
  if (!ms) return '—'
  const h = ms / 3600000
  return h >= 24 ? (h / 24).toFixed(1) + ' 天' : h.toFixed(1) + ' 小时'
}

/** 演示基准时间（与演示数据同期，保证"剩余/超期"提示稳定可复现） */
const DEMO_NOW = new Date('2026/09/18 11:30:00')

/**
 * 到期提示：由引擎按 flowable:dueDate 算出的到期时刻与当前时间比较
 * 已完成任务不再提示
 */
function dueInfo(row) {
  if (!row.dueDate || row.status === '已完成') return null
  const d = new Date(String(row.dueDate).replace(/-/g, '/'))
  if (isNaN(d.getTime())) return null
  const diff = d.getTime() - DEMO_NOW.getTime()
  const days = Math.ceil(Math.abs(diff) / 86400000)
  if (diff < 0) return { text: `已超期 ${days} 天`, level: 'danger' }
  if (days <= 1) return { text: '今日到期', level: 'warning' }
  return { text: `剩余 ${days} 天`, level: 'ok' }
}
/** 到期时间短显示（MM-DD HH:mm） */
function dueShort(v) {
  return v ? String(v).slice(5, 16) : ''
}

/** 挂起 / 激活流程实例 */
function toggleInstance(row) {
  if (!props.canEdit) return
  row.suspended = !row.suspended
  row.state = row.suspended ? 'SUSPENDED' : 'RUNNING'
  ElMessage.success(`模拟实例 ${row.id} 已${row.suspended ? '挂起' : '激活'}`)
}

/** 认领任务 */
function claimTask(row) {
  if (!props.canEdit) return
  const initialRole = props.role
  if (row.status !== '待认领') return ElMessage.info('该任务已被认领或已完成')
  ElMessageBox.prompt('请输入模拟认领人', '认领任务', {
    inputValue: '当前用户',
    confirmButtonText: '确认认领',
    cancelButtonText: '取消'
  }).then(({ value }) => {
    if (!props.canEdit || props.role !== initialRole || row.status !== '待认领') return
    row.assignee = value || '当前用户'
    row.status = '已认领'
    row.claimTime = nowText()
    ElMessage.success(`已认领模拟任务 ${row.id}`)
  }).catch(() => {})
}

/** 完成任务（审批通过） */
function completeTask(row) {
  if (!props.canEdit) return
  const initialRole = props.role
  if (row.status === '已完成') return ElMessage.info('该任务已完成')
  ElMessageBox.confirm(
    `确认将模拟任务「${row.name}」标记为完成？此操作不会推动真实流程。`,
    '完成任务',
    { type: 'info', confirmButtonText: '确认完成', cancelButtonText: '取消' }
  ).then(() => {
    if (!props.canEdit || props.role !== initialRole || row.status === '已完成') return
    row.status = '已完成'
    row.assignee = row.assignee || '当前用户'
    ElMessage.success(`模拟任务 ${row.id} 已标记完成`)
  }).catch(() => {})
}
</script>

<template>
  <div class="wfr">
    <!-- 运行实例 -->
    <template v-if="tab === 'instances'">
      <div class="wfr-bar">
        <div class="wfr-kpis">
          <span class="wfr-kpi"><b>{{ instanceKpis.running }}</b> 运行中</span>
          <span class="wfr-kpi"><b>{{ instanceKpis.completed }}</b> 已完成</span>
          <span class="wfr-kpi danger"><b>{{ instanceKpis.suspended }}</b> 已挂起</span>
        </div>
        <div class="wfr-actions">
          <el-select v-model="stateFilter" size="small" clearable placeholder="状态" style="width: 120px">
            <el-option label="运行中" value="RUNNING" />
            <el-option label="已完成" value="COMPLETED" />
          </el-select>
          <el-button size="small" :icon="Refresh" @click="ElMessage.info('当前显示本页面的模拟数据')">数据状态</el-button>
        </div>
      </div>

      <TableScrollRegion label="流程运行实例">
      <el-table data-ctms-table-id="f9caa72f-1" :data="instanceRows" border stripe size="small" class="project-display-table" empty-text="该流程定义暂无运行实例">
        <el-table-column prop="id" label="实例ID" width="90" fixed="left" />
        <el-table-column label="项目 / 业务编号" width="180">
          <template #default="scope">
            <div>{{ scope.row.businessName }}</div>
            <div class="wfr-sub">{{ scope.row.businessKey }}</div>
          </template>
        </el-table-column>
        <el-table-column label="流程定义" width="200">
          <template #default="scope">
            <div class="wfr-mono">{{ scope.row.processDefinitionKey }}</div>
            <div class="wfr-sub">v{{ scope.row.processDefinitionVersion }}</div>
          </template>
        </el-table-column>
        <el-table-column label="当前节点" width="180">
          <template #default="scope">
            <template v-if="scope.row.currentActivityId">
              <div>{{ scope.row.currentActivityName }}</div>
              <div class="wfr-sub wfr-mono">{{ scope.row.currentActivityId }}</div>
            </template>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="startUserId" label="发起人" width="100" />
        <el-table-column prop="startTime" label="开始时间" width="160" />
        <el-table-column label="耗时" width="110" align="right">
          <template #default="scope">
            <span v-if="scope.row.endTime">{{ fmtDuration(scope.row.durationInMillis) }}</span>
            <span v-else class="wfr-running"><el-icon><Timer /></el-icon>进行中</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.suspended ? 'info' : stateType(scope.row.state)" effect="plain" size="small">
              {{ scope.row.suspended ? '已挂起' : stateText(scope.row.state) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text v-if="canEdit"   size="small" :disabled="scope.row.state === 'COMPLETED'" @click="toggleInstance(scope.row)">
              {{ scope.row.suspended ? '激活' : '挂起' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </template>

    <!-- 待办任务 -->
    <template v-else>
      <div class="wfr-bar">
        <div class="wfr-kpis">
          <span class="wfr-kpi"><b>{{ taskKpis.total }}</b> 任务总数</span>
          <span class="wfr-kpi"><b>{{ taskKpis.unclaimed }}</b> 待认领</span>
          <span class="wfr-kpi"><b>{{ taskKpis.claimed }}</b> 已认领</span>
          <span class="wfr-kpi"><b>{{ taskKpis.done }}</b> 已完成</span>
        </div>
        <div class="wfr-actions">
          <el-button size="small" :icon="Refresh" @click="ElMessage.info('当前显示本页面的模拟数据')">数据状态</el-button>
        </div>
      </div>

      <TableScrollRegion label="流程待办任务">
      <el-table data-ctms-table-id="f9caa72f-2" :data="taskRows" border stripe size="small" class="project-display-table" empty-text="该流程定义暂无任务">
        <el-table-column prop="id" label="任务ID" width="86" fixed="left" />
        <el-table-column label="任务节点" min-width="200">
          <template #default="scope">
            <div>{{ scope.row.name }}</div>
            <div class="wfr-sub wfr-mono">{{ scope.row.taskDefinitionKey }}</div>
          </template>
        </el-table-column>
        <el-table-column label="项目 / 业务编号" width="180">
          <template #default="scope">
            <div>{{ scope.row.businessName }}</div>
            <div class="wfr-sub">{{ scope.row.businessKey }}</div>
          </template>
        </el-table-column>
        <el-table-column label="处理人 / 候选角色" min-width="190">
          <template #default="scope">
            <div v-if="scope.row.assignee" class="wfr-assignee">{{ scope.row.assignee }}</div>
            <template v-else-if="scope.row.candidateGroups?.length">
              <el-tag v-for="g in scope.row.candidateGroups" :key="g" size="small" effect="plain" class="wfr-group">{{ groupName(g) }}</el-tag>
            </template>
            <span v-else>—</span>
            <el-tag v-if="scope.row.multiInstance" size="small" type="warning" effect="plain" class="wfr-group">会签</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="创建时间" width="155" />
        <el-table-column label="处理时限" width="150" fixed="right">
          <template #default="scope">
            <template v-if="scope.row.dueDate">
              <div>{{ dueShort(scope.row.dueDate) }}</div>
              <div v-if="dueInfo(scope.row)" class="wfr-sub" :class="'wfr-due-' + dueInfo(scope.row).level">
                {{ dueInfo(scope.row).text }}
              </div>
              <div v-else class="wfr-sub">已完成</div>
            </template>
            <span v-else class="wfr-none">不限</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="94" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="taskStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text v-if="canEdit"   size="small" :disabled="scope.row.status !== '待认领'" @click="claimTask(scope.row)">认领</el-button>
            <el-button type="primary" text v-if="canEdit"   size="small" :disabled="scope.row.status === '已完成'" @click="completeTask(scope.row)">完成</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </template>

    <div class="wfr-note">
      <el-icon><CircleCheck /></el-icon>
      <span>本列表为页面内演示数据，操作不会修改真实流程或任务；切换页面或刷新后可能重置。</span>
    </div>
  </div>
</template>

<style scoped>
.wfr { display: flex; flex-direction: column; gap: 10px; }
.wfr-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.wfr-kpis { display: flex; gap: 16px; font-size: 12px; color: #50505b; }
.wfr-kpi b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; margin-right: 3px; }
.wfr-kpi.danger b { color: #a01838; }
.wfr-actions { display: flex; gap: 8px; align-items: center; }
.wfr-mono { font-family: Menlo, Consolas, monospace; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #5b3fd0; }
.wfr-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 2px; }
.wfr-running { display: inline-flex; align-items: center; gap: 4px; color: #0066f2; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.wfr-due-danger { color: #a01838 !important; }
.wfr-due-warning { color: #d99a29 !important; }
.wfr-due-ok { color: var(--ctms-text-2) !important; }
.wfr-none { color: #b9c2cc; }
.wfr-assignee { font-size: 12px; color: #24242d; }
.wfr-group { margin: 1px 4px 1px 0; }
.wfr-note {
  display: flex; gap: 8px; padding: 10px 12px; border-radius: 6px;
  background: #f0f6ff; color: #0066f2; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.wfr-note .el-icon { margin-top: 3px; flex: 0 0 auto; }
.wfr-note code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
