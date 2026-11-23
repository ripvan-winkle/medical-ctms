<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import PageBackButton from '../common/PageBackButton.vue'
import ExecutionParticipantPanel from './ExecutionParticipantPanel.vue'
import ExecutionMovementPanel from './ExecutionMovementPanel.vue'
import ExecutionCenterPanel from './ExecutionCenterPanel.vue'
import { applyExecution, executionState, useExecutionContext } from '../../composables/useInterviewExecution.js'
import { handoffState } from '../../composables/useRecruitmentHandoff.js'
import { canExecuteAction, canResetExecution, executionPageAllowed, reviewedCandidate } from '../../utils/interviewExecution.js'
import { executionArchiveLocation, executionCaseMatches, executionDate, executionDetail, executionIdentity as x, executionPath } from '../../utils/interviewExecutionRoutes.js'
import { HANDOFF, handoffAccess, handoffRevision, lookupHandoff } from '../../utils/recruitmentHandoff.js'
import { roleChangeDestination } from '../../utils/roleTransition.js'

const props = defineProps({
  page: { type: String, required: true },
  embedded: Boolean,
  active: { type: Boolean, default: true }
})
const titles = { participant: '001 合成筛选与参与者档案', visit: '001 同一参与者访视', dispense: '001 同一访视发放',
  recover: '001 同一发放单回收', closing: '001 中心结题核对', projectArchive: '001 关中心决定与归档' }
const route = useRoute(), router = useRouter()
const context = useExecutionContext(() => props.page)
const available = computed(() => props.active && executionPageAllowed(context.value, props.page) &&
  (props.embedded && route.query.detail === undefined || executionCaseMatches(props.page, route)))
const canReset = computed(() => available.value && canResetExecution(context.value))
const candidate = computed(() => reviewedCandidate(handoffState.value))
const error = ref('')
const inlineError = computed(() => props.page === 'recover' || (props.page === 'closing' && route.query.check === 'drugs'))
const busy = ref(false)
watch([() => route.fullPath, () => context.value.role], () => { error.value = '' }, { flush: 'sync' })
const canOpen = page => executionPageAllowed(context.value, page)
const allowed = action => available.value && canExecuteAction(context.value, action)
const canOpenArchive = computed(() => canOpen('closing') && !roleChangeDestination(router.resolve(executionArchiveLocation), context.value.role))

function go(page, query = {}) {
  if (!available.value || !canOpen(page)) return
  const location = executionPath(page)
  router.push({ ...location, query: { ...location.query, ...query }, state: { ctmsM3Source: props.page } })
}
function gotoArchive() {
  if (available.value && canOpenArchive.value) router.push({ ...executionArchiveLocation, state: { ctmsM3Source: 'closing' } })
}
function goCandidate() {
  if (!available.value || !canOpenCandidate.value) return
  const view = context.value.role === 'CRC' ? 'screening' : 'review'
  const origin = { ...context.value, view, scoped: true }
  if (!handoffAccess(origin)) return
  router.push({ path: `/workspace/${x.projectId}/recruitment`, query: {
    view, detail: HANDOFF.detail, record: HANDOFF.candidate, rev: handoffRevision(handoffState.value)
  }, state: { ctmsM3Source: 'participant' } })
}
const canOpenCandidate = computed(() => !!candidate.value &&
  (!executionState.value.candidateReview || executionState.value.candidateReview.revision === candidate.value.revision) &&
  handoffAccess({ ...context.value, view: context.value.role === 'CRC' ? 'screening' : 'review', scoped: true }))
const candidateSourceChanged = computed(() => executionState.value.day === 'execution' &&
  !!executionState.value.candidateReview && executionState.value.candidateReview.revision !== candidate.value?.revision)
function back() {
  const { detail, record, check, ...query } = route.query
  const dest = { path: route.path, query }
  const history = globalThis.window?.history?.state
  const previous = history?.ctmsM3Source
  const previousRoute = history?.back?.startsWith('/') ? router.resolve(history.back) : null
  if (available.value && previousRoute) {
    if (canOpen(previous) && executionCaseMatches(previous, previousRoute)) return router.back()
    if (previous === 'candidate' && previousRoute.path === `/workspace/${x.projectId}/recruitment` &&
        lookupHandoff(handoffState.value, { ...context.value, scoped: true, view: previousRoute.query.view }, previousRoute.query) === 'current') return router.back()
  }
  if (previousRoute?.fullPath === router.resolve(dest).fullPath) router.back()
  else router.replace(dest)
}

function perform(action, args = {}, expected = executionState.value) {
  if (!available.value) return
  error.value = applyExecution(expected, context.value, action, { ...args, ...(action === 'create' ? { handoff: handoffState.value } : {}) })
}

async function confirm(action, args) {
  if (!available.value || (action === 'reset' ? !canReset.value : !allowed(action))) return
  const expected = executionState.value
  const location = route.fullPath, actor = context.value.role
  const reset = action === 'reset'
  busy.value = true
  try {
    await ElMessageBox.confirm(
      reset ? `切换至 ${args.day === 'execution' ? '执行日' : '关中心核对日'}将重置本轮执行与关中心记录。` : '确认记录这次合成关中心决定？请先核对六项来源。',
      reset ? '重置 001 演示' : '确认模拟关中心',
      { type: 'warning', confirmButtonText: reset ? '确认重置场景' : '确认记录关中心', cancelButtonText: '取消' }
    )
    if (route.fullPath === location && context.value.role === actor) perform(action, args, expected)
  } catch { /* User cancelled. */ } finally { busy.value = false }
}
</script>

<template>
  <PageFrame kind="workspace" class="execution-page">
    <PageHeader :title="titles[page]">
      <template v-if="!embedded || route.query.detail === executionDetail" #back><PageBackButton @click="back">返回来源或列表</PageBackButton></template>
      <template #description>CTMS-2026-001 · {{ x.center }} · 合成会话</template>
    </PageHeader>
    <el-empty v-if="!available" description="合成记录无法定位或当前角色无权查看。" />
    <template v-else>
      <section class="ctms-surface execution-box execution-top" aria-label="演示时间点">
        <div>
          <strong>{{ executionState.day === 'execution' ? '执行日' : '关中心核对日' }} · {{ executionDate[executionState.day] }}</strong>
          <p v-if="executionState.day === 'closing'">既有执行记录为该时间点的合成快照。补证和关中心决定记录本轮操作者与时间。</p>
        </div>
        <div v-if="canReset" class="execution-actions">
          <el-button :disabled="busy" @click="confirm('reset', { day: 'execution' })">重置执行日</el-button>
          <el-button :disabled="busy" @click="confirm('reset', { day: 'closing' })">重置关中心核对日</el-button>
        </div>
      </section>
      <el-alert v-if="error && !inlineError" :title="error" type="warning" :closable="false" show-icon />
      <ExecutionParticipantPanel v-if="page === 'participant'" :key="context.role" :state="executionState" :allowed="allowed" :candidate="candidate"
        :can-open-candidate="canOpenCandidate" :candidate-source-changed="candidateSourceChanged" :visit-visible="canOpen('visit')" @perform="perform" @candidate="goCandidate" @visit="go('visit')" />
      <ExecutionMovementPanel v-else-if="['visit','dispense','recover'].includes(page)" :key="page + context.role" :page="page" :state="executionState"
        :allowed="allowed" :can-open="canOpen" :error="inlineError ? error : ''" @perform="perform" @go="go" />
      <ExecutionCenterPanel v-else :key="page + context.role" :page="page" :state="executionState" :allowed="allowed" :can-open="canOpen" :can-open-archive="canOpenArchive"
        :busy="busy" :error="inlineError ? error : ''" @perform="perform" @go="go" @archive="gotoArchive" @close="confirm('close', {})" />
    </template>
  </PageFrame>
</template>

<style>
.execution-page { max-width: 1100px; margin-inline: auto; min-width: 0; }
.execution-box { padding: 16px; margin-block: 12px; min-width: 0; overflow-wrap: anywhere; }
.execution-box h2 { margin: 0 0 8px; font-size: 16px; }
.execution-box h3 { margin: 0 0 8px; font-size: 14px; }
.execution-box p { margin: 6px 0; line-height: 1.5; }
.execution-actions, .execution-top, .execution-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.execution-top, .execution-row { justify-content: space-between; }
.execution-actions .el-button { margin-left: 0; }
.execution-box .el-select { width: min(100%, 230px); }
.execution-list { padding-inline-start: 20px; line-height: 1.6; }
.execution-field { max-width: 540px; }
.execution-evidence-row { padding: 10px 0; border-top: 1px solid var(--ctms-border); }
</style>
