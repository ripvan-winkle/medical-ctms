<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import ReturnedEvidenceDemo from '../common/ReturnedEvidenceDemo.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, onMounted, onBeforeUnmount, reactive, ref, toRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Search, InfoFilled } from '@element-plus/icons-vue'
import flowableApi from '../../../api/flowableApi.js'
import { holdRoleSwitch } from '../../../utils/roleSwitchLock.js'
import PmSectionHeader from '../common/PmSectionHeader.vue'
import PmStatusTag from '../common/PmStatusTag.vue'
import { findReturnedInstance, findEditableReturnedApplication } from '../../../utils/returnedInstance.js'
import { updateApplicationFlowStatus } from '../../../utils/applicationDrafts.js'
import SearchPanel from '../../common/SearchPanel.vue'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'

/**
 * 审批退回处理 —— 由 Flowable 引擎驱动
 * 审批节点 outcome=reject|supplement 时，引擎把流程退回到申请人节点并重新生成待办任务；
 * 本页查询这些实例，申请人查看意见后重新提交（completeTask outcome=approve）。
 */
const props = defineProps({
  allowed: { type: Boolean, default: true },
  canEdit: { type: Boolean, default: true },
  applicationAllowed: { type: Boolean, default: false },
  demoApplicationVisible: { type: Boolean, default: false },
  applications: { type: Array, default: () => [] }
})
const emit = defineEmits(['edit-application'])
const route = useRoute()
const router = useRouter()
const loading = ref(false)
const rows = ref([])
/**
 * 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied
 */
const EMPTY_FILTER = { keyword: '', status: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital', 'project', 'returned']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
})

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}
const detailVisible = computed(() => route.path === '/project' && route.query.view === 'returned' && route.query.detail === 'returned-instance')
const detailData = computed(() => detailVisible.value ? findReturnedInstance(rows.value, route.query.record, props.allowed) : null)
const editableApplication = computed(() => detailData.value ? findEditableReturnedApplication(props.applications, detailData.value.applicationId, props.applicationAllowed) : null)
const resubmitting = ref(false)
const removeSubmitGuard = router.beforeEach((to, from) => {
  if (!resubmitting.value || from.path !== '/project' || from.query.view !== 'returned') return true
  if (to.fullPath === from.fullPath) return true
  ElMessage.warning('请先完成或取消重新提交')
  return false
})
function warnBeforeUnload(event) {
  if (!resubmitting.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { removeSubmitGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

async function load() {
  loading.value = true
  try {
    const res = await flowableApi.listProcessInstances({})
    const list = []
    for (const ins of res.data) {
      // 仅保留被退回 / 待补充的实例（引擎在节点名上标注了状态）
      if (!ins.currentActivityName || !/已退回|待补充/.test(ins.currentActivityName)) continue
      const [taskRes, hisRes] = await Promise.all([
        flowableApi.listTasks({ processInstanceId: ins.id }),
        flowableApi.listHistoricTasks({ processInstanceId: ins.id })
      ])
      const reject = [...hisRes.data].reverse().find(h => h.outcome === 'reject' || h.outcome === 'supplement')
      list.push({
        instanceId: ins.id,
        taskId: taskRes.data[0]?.id || '',
        applicationId: ins.businessKey,
        projectName: ins.businessName,
        processDefinitionKey: ins.processDefinitionKey,
        returnedBy: reject ? `${reject.name} / ${reject.assignee}` : '—',
        returnedAt: reject?.endTime || '',
        reason: reject?.comment || '—',
        outcome: reject?.outcome || '',
        status: String(ins.currentActivityName).includes('待补充') ? '待补充资料' : '待修改'
      })
    }
    rows.value = list
  } catch (e) {
    ElMessage.error('获取退回任务失败：' + e.message)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const filtered = computed(() => {
  const k = applied.keyword.trim().toLowerCase()
  return rows.value.filter(r => {
    if (applied.status && r.status !== applied.status) return false
    if (k && ![r.applicationId, r.projectName, r.reason, r.returnedBy].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})

function showDetail(row) {
  if (!findReturnedInstance(rows.value, row?.instanceId, props.allowed)) return ElMessage.warning('流程编号缺失或不唯一，无法打开退回详情')
  router.push({ query: { ...route.query, detail: 'returned-instance', record: String(row.instanceId) } })
}
function closeDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}

/** 重新提交：完成申请人节点任务，按当前流程继续流转。 */
async function resubmit(row) {
  if (resubmitting.value || !props.allowed || !props.canEdit) return
  if (findReturnedInstance(rows.value, row?.instanceId, props.allowed) !== row) return ElMessage.warning('流程编号缺失或不唯一，无法重新提交')
  if (!row.taskId) return ElMessage.warning('未找到该实例的待处理任务')
  resubmitting.value = true
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    await ElMessageBox.confirm(`确认已完成修改并重新提交「${row.projectName}」？`, '确认重提', { type: 'info', confirmButtonText: '确认重提', cancelButtonText: '取消' })
    if (!props.canEdit || findReturnedInstance(rows.value, row.instanceId, props.allowed) !== row || !row.taskId) {
      ElMessage.warning('退回记录或权限已变化，请刷新后重试')
      return
    }
    await flowableApi.completeTask(row.taskId, { outcome: 'approve', comment: '已按要求修改并重新提交', assignee: '当前申请人' })
    updateApplicationFlowStatus(props.applications, row.applicationId, 'resubmit')
    ElMessage.success('已重新提交，流程将按配置继续流转')
    resubmitting.value = false
    if (detailVisible.value && detailData.value?.instanceId === row.instanceId) closeDetail()
    await load()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error('重新提交失败：' + (e?.message || e))
  } finally { resubmitting.value = false; releaseRoleSwitch() }
}
</script>

<template>
  <ReturnedEvidenceDemo :allowed="allowed" :application-allowed="demoApplicationVisible" origin="returned" />
  <PageFrame v-show="!detailVisible && !(route.query.detail === 'returned-evidence-demo' || (Array.isArray(route.query.detail) && route.query.detail.includes('returned-evidence-demo')))" id="returned" class="pm-block">
    <PmSectionHeader title="审批退回处理" description="审批退回后流程回到申请人节点；查看意见并修改资料后，可重新提交并按流程继续处理。">
      <template #actions>
        <el-button :icon="Refresh" :loading="loading" @click="load">刷新</el-button>
      </template>
    </PmSectionHeader>

    <SearchPanel :collapsible="false" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable size="small" placeholder="申请编号 / 项目名称 / 退回意见" :prefix-icon="Search" style="width: 260px" />
      <el-select v-model="draft.status" clearable size="small" placeholder="处理状态" style="width: 130px">
        <el-option label="待修改" value="待修改" />
        <el-option label="待补充资料" value="待补充资料" />
      </el-select>
    </SearchPanel>
    <div class="rt-count-bar">共 {{ filtered.length }} 条待处理</div>

    <TableScrollRegion class="panel no-top-margin returned-table-region" label="退回申请列表">
      <el-table data-ctms-table-id="8d2f4aaf-1" v-loading="loading" :data="filtered" border size="small" class="project-display-table">
        <template #empty><el-empty description="暂无退回待处理的申请" :image-size="84" /></template>
        <el-table-column prop="instanceId" label="流程流水号" width="100" />
        <el-table-column prop="applicationId" label="申请编号" width="140" />
        <el-table-column prop="projectName" label="项目名称" min-width="240" show-overflow-tooltip />
        <el-table-column prop="returnedBy" label="退回人/节点" width="190" show-overflow-tooltip />
        <el-table-column prop="returnedAt" label="退回时间" width="160" />
        <el-table-column prop="reason" label="退回意见" min-width="300" show-overflow-tooltip />
        <el-table-column label="状态" width="110" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.status === '待补充资料' ? 'warning' : 'danger'" effect="plain" size="small">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="scope">
            <span class="returned-row-name">{{ scope.row.applicationId }} · {{ scope.row.projectName }}</span>
            <el-button type="primary" text   size="small" :aria-label="`查看 ${scope.row.applicationId} 的退回意见`" @click="showDetail(scope.row)">查看意见</el-button>
            <el-button type="primary" text v-if="canEdit"   size="small" :aria-label="`确认重提 ${scope.row.applicationId}`" :disabled="resubmitting" @click="resubmit(scope.row)">确认重提</el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <div class="rt-note">
      <el-icon><InfoFilled /></el-icon>
      <span>
        本页显示待修改或待补充资料的申请。重新提交后，申请将返回原审批流程，退回意见和处理记录会保留在审批历史中。
      </span>
    </div>

  </PageFrame>
  <PageFrame kind="workspace" v-if="detailVisible" class="returned-detail-page">
    <PageHeader :title="detailData ? `退回详情 · ${detailData.applicationId}` : '退回详情'">
      <template #back><PageBackButton @click="closeDetail">返回退回列表</PageBackButton></template>
    </PageHeader>
    <el-skeleton v-if="loading && !detailData" :rows="5" animated />
    <article v-else-if="detailData" class="returned-card">
      <h2>{{ detailData.projectName || '未命名项目' }}</h2>
      <el-tag :type="detailData.status === '待补充资料' ? 'warning' : 'danger'" effect="plain">{{ detailData.status }}</el-tag>
      <dl class="returned-fields"><dt>申请编号</dt><dd>{{ detailData.applicationId || '—' }}</dd><dt>流程流水号</dt><dd>{{ detailData.instanceId }}</dd><dt>退回人 / 节点</dt><dd>{{ detailData.returnedBy }}</dd><dt>退回时间</dt><dd>{{ detailData.returnedAt || '—' }}</dd></dl>
      <h3>退回意见</h3><p class="returned-reason">{{ detailData.reason }}</p>
      <p v-if="!editableApplication" class="returned-help">关联申请不存在、编号不唯一、状态不可修改，或当前角色无权进入申请页面。</p>
      <p v-else class="returned-help">修改申请后，请返回此处确认重新提交。</p>
      <div class="returned-actions"><el-button v-if="editableApplication" @click="emit('edit-application', editableApplication)">修改关联申请</el-button><el-button v-if="canEdit" type="primary" :loading="resubmitting" :disabled="!detailData.taskId" @click="resubmit(detailData)">确认已修改并重提</el-button></div>
    </article>
    <el-empty v-else description="退回记录不存在、编号不唯一、已处理或当前页面不可访问" />
  </PageFrame>
</template>

<style scoped>
.returned-detail-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.returned-table-region:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: -2px; }
.returned-row-name { display: none; }
.returned-card { padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.returned-card h2 { margin: 0 0 12px; font-size: 18px; }
.returned-card h3 { font-size: 14px; margin-top: 24px; }
.returned-fields { display: grid; grid-template-columns: 120px minmax(0, 1fr) 120px minmax(0, 1fr); gap: 10px; margin-top: 20px; }
.returned-fields dt { color: var(--ctms-text-2); } .returned-fields dd { margin: 0; overflow-wrap: anywhere; }
.returned-reason { white-space: pre-wrap; line-height: 1.6; padding: 12px; background: var(--ctms-page-bg); }
.returned-help { color: var(--ctms-text-2); font-size: 13px; }
.returned-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 20px; }
.returned-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 767px) { .returned-detail-page, .returned-card { padding: 12px; } .returned-fields { grid-template-columns: 110px minmax(0, 1fr); } .returned-row-name { display: block; overflow-wrap: anywhere; line-height: 1.4; color: var(--ctms-text-2); font-size: 12px; } }

.rt-count-bar { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); padding: 8px 2px; }
.rt-note {
  display: flex; gap: 8px; margin-top: 10px; padding: 10px 12px; border-radius: 6px;
  background: #f0f6ff; color: #0066f2; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.rt-note .el-icon { margin-top: 3px; flex: 0 0 auto; }
.rt-note code { background: #fff; padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-family: Menlo, Consolas, monospace; }
</style>
