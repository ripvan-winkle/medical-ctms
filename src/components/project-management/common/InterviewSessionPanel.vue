<script setup>
import InterviewScenarioSummary from '../../interview/InterviewScenarioSummary.vue'
import { interviewScenario } from '../../../composables/useInterviewExecution.js'
import { isInterviewReplay, replayLocation } from '../../../utils/interviewScenario.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { downloadCsv } from '../../../utils/csvExport.js'
import { roleChangeDestination } from '../../../utils/roleTransition.js'
import {
  INTERVIEW_APPLICATION, INTERVIEW_HISTORICAL_START, currentInterviewProject, getInterviewChecks,
  interviewActionPermissions, interviewApplicationRoute, interviewApprovalRoute,
  interviewProgress, interviewSessionForRoute, sampleVariants, updateInterviewSession
} from '../../../data/interviewStartupSession.js'

const props = defineProps({
  mode: { type: String, default: 'summary' },
  history: Boolean
})
const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const replay = computed(() => isInterviewReplay(route))
const session = computed(() => interviewSessionForRoute(route))
const progress = computed(() => interviewProgress(session.value))
const displayPhase = computed(() => replay.value ? progress.value.phase : interviewScenario.value.projectPhase)
const workbenchRoute = { path: '/workspace/1/workbench' }
const replayEntry = computed(() => {
  if (props.mode === 'approval') return replayLocation(interviewApprovalRoute)
  if (props.mode === 'application') return replayLocation(interviewApplicationRoute)
  if (canOpen(interviewApprovalRoute)) return replayLocation(interviewApprovalRoute)
  return startupRoute.value && replayLocation(startupRoute.value)
})
const permissions = computed(() => interviewActionPermissions(role.value))
const canOpen = destination => !!destination && !roleChangeDestination(router.resolve(destination), role.value)
const startupRoute = computed(() => {
  const project = currentInterviewProject()
  if (!project) return null
  const target = { path: `/workspace/${project.id}/startup`, query: { view: 'startup-prep' } }
  return replay.value ? replayLocation(target) : target
})
const canSeeReview = computed(() => canOpen(interviewApplicationRoute) || canOpen(interviewApprovalRoute))
const checks = computed(() => getInterviewChecks(route, replay.value ? undefined : interviewScenario.value.date))
const scenarioLink = target => replay.value ? replayLocation(target) : target
const heading = computed(() => replay.value ? '001 立项回放' : props.mode === 'startup' ? '001 已启动快照' : '001 立项与启动依据')
const blockers = computed(() => checks.value.filter(check => !check.ok))
const evidenceViews = {
  approval: ['startup', 'institution-review'],
  ethics: ['startup', 'ethics-review'],
  contract: ['finance', 'contract']
}
function checkDescription(check) {
  const source = evidenceViews[check.key]
  if (check.ok && source && !canOpen({ path: `/workspace/${route.params.projectId}/${source[0]}`, query: { view: source[1] } })) {
    return '相关依据已核对'
  }
  return check.reason
}
function exportChecks() {
  if (props.mode !== 'startup' || !canOpen(startupRoute.value)) return
  downloadCsv('CTMS-2026-001_本次模拟启动清单.csv', ['核对项', '状态', '说明'],
    checks.value.map(check => [check.label, check.ok ? '通过' : '待处理', checkDescription(check)]))
}

const note = ref('')
const pending = ref(false)
watch([session, role], () => { note.value = '' })
const visibleEvents = computed(() => session.value.events.filter(event =>
  ['returned', 'revised', 'approved'].includes(event.kind) ? canSeeReview.value : canOpen(startupRoute.value)))
const isWritable = computed(() => {
  const project = currentInterviewProject()
  if (!project || !replay.value) return false
  if (props.mode === 'startup') return route.params.projectId === String(project.id) &&
    route.query.view === 'startup-prep' && permissions.value.canStart
  if (route.path !== '/project' || route.query.record !== INTERVIEW_APPLICATION) return false
  if (props.mode === 'application') return route.query.view === 'application' && route.query.detail === 'interview-case' && permissions.value.canRevise
  return props.mode === 'approval' && route.query.view === 'approval' &&
    route.query.detail === 'interview-approval' && permissions.value.canApprove
})

function run(kind, key, expected = session.value) {
  if (!isWritable.value || !updateInterviewSession(expected, { kind, key, note: note.value }, role.value, currentAccount, route)) {
    ElMessage.warning('操作未记录，请核对当前角色、申请版本或启动条件。')
  }
}
async function confirm(kind) {
  const expected = session.value
  const location = route.fullPath
  const actor = role.value
  pending.value = true
  try {
    const launch = kind === 'launched'
    await ElMessageBox.confirm(
      launch ? '确认按当前方案及核对记录模拟中心启动？' : '确认清除本轮模拟动作并回到首版待审批？',
      launch ? '模拟中心启动' : '重置立项回放',
      { confirmButtonText: launch ? '确认模拟启动' : '确认重置', cancelButtonText: '取消', type: 'warning' }
    )
    if (route.fullPath === location && role.value === actor) run(kind, undefined, expected)
  } catch { /* User cancelled. */ } finally { pending.value = false }
}
</script>

<template>
  <section v-if="currentInterviewProject()" class="ctms-surface interview-session" :aria-label="heading">
    <header class="interview-session-head">
      <div>
        <h2>{{ heading }}</h2>
        <p>{{ canSeeReview ? INTERVIEW_APPLICATION + ' · ' : '' }}第 {{ progress.revision }} 版 · 方案 {{ progress.protocolVersion }}</p>
      </div>
      <div class="interview-session-actions">
        <el-tag effect="plain">{{ displayPhase }}</el-tag>
        <el-button v-if="mode === 'startup'" @click="exportChecks">导出启动清单</el-button>
      </div>
    </header>
    <template v-if="replay">
      <p>独立回放 · 回放申请与启动结果单独记录。研究操作须返回已启动的演示场景。</p>
      <p>下一步 {{ progress.next }}</p>
    </template>
    <template v-else>
      <InterviewScenarioSummary v-if="mode !== 'summary'" />
      <p class="interview-history-note">合成历史启动 {{ INTERVIEW_HISTORICAL_START }} · 已按 V2.0 启动</p>
    </template>
    <div class="interview-session-actions">
      <el-button v-if="replay && canOpen(workbenchRoute)" @click="router.push(workbenchRoute)">返回已启动场景</el-button>
      <el-button v-else-if="!replay && canOpen(replayEntry)" @click="router.push(replayEntry)">进入独立立项回放</el-button>
    </div>

    <div v-if="mode === 'summary'" class="interview-session-actions">
      <el-button v-if="canOpen(interviewApplicationRoute)" @click="router.push(scenarioLink(interviewApplicationRoute))">打开同一立项申请</el-button>
      <el-button v-if="canOpen(interviewApprovalRoute)" @click="router.push(scenarioLink(interviewApprovalRoute))">打开同一立项审批</el-button>
      <el-button v-if="canOpen(startupRoute)" @click="router.push(startupRoute)">打开启动核对</el-button>
    </div>

    <div v-if="mode === 'application' || mode === 'approval'" class="interview-session-actions">
      <el-input v-if="isWritable && ((mode === 'application' && session.status === 'returned') ||
        (mode === 'approval' && ['submitted', 'revised'].includes(session.status)))"
        v-model="note" aria-label="补件或审批说明" placeholder="填写补件说明或退回原因" maxlength="300" show-word-limit />
      <el-button v-if="isWritable && mode === 'application' && session.status === 'returned'"
        type="primary" :disabled="!note.trim()" @click="run('revised')">补件并重新提交</el-button>
      <el-button v-if="isWritable && mode === 'approval' && ['submitted', 'revised'].includes(session.status)"
        :disabled="!note.trim()" @click="run('returned')">退回补件</el-button>
      <el-button v-if="isWritable && mode === 'approval' && ['submitted', 'revised'].includes(session.status)"
        type="primary" :disabled="session.status !== 'revised'" @click="run('approved')">批准立项</el-button>
      <el-button v-if="mode === 'approval' && canOpen(interviewApplicationRoute)" @click="router.push(scenarioLink(interviewApplicationRoute))">打开同一立项申请</el-button>
      <el-button v-if="mode === 'application' && canOpen(interviewApprovalRoute)" @click="router.push(scenarioLink(interviewApprovalRoute))">打开同一立项审批</el-button>
      <el-button v-if="isWritable && mode === 'application' && permissions.canApprove"
        :loading="pending" @click="confirm('reset')">重置立项回放</el-button>
    </div>

    <template v-if="mode === 'startup'">
      <p>{{ replay ? '院内批准、伦理、主合同和三项中心准备通过后可记录回放启动。' : '按当前演示日期查看已启动场景的审批与准备依据。' }}</p>
      <el-form v-if="isWritable && session.status === 'approved'" :inline="true">
        <el-form-item label="合成验证样本">
          <el-select :model-value="session.sample" aria-label="合成验证样本" class="interview-sample" @update:model-value="run('sample', $event)">
            <el-option v-for="sample in sampleVariants" :key="sample.key" :label="sample.label" :value="sample.key" />
          </el-select>
        </el-form-item>
      </el-form>
      <ul class="interview-checks" aria-label="启动门槛">
        <li v-for="check in checks" :key="check.key" :data-check="check.key">
          <div><strong>{{ check.label }}</strong>
            <span> · {{ checkDescription(check) }}</span>
          </div>
          <el-tag :type="check.ok ? 'success' : 'warning'" effect="plain">{{ check.ok ? '通过' : '待处理' }}</el-tag>
          <el-button v-if="check.detail && isWritable && session.status === 'approved'" size="small"
            :aria-label="`${check.ok ? '撤销核对' : '标记已核对'} ${check.label}`" @click="run('center', check.key)">{{ check.ok ? '撤销核对' : '标记已核对' }}</el-button>
        </li>
      </ul>
      <p v-if="blockers.length" role="status">启动阻断 {{ blockers.map(check => check.label).join('、') }}</p>
      <el-button v-if="isWritable && session.status !== 'launched'" type="primary" :disabled="blockers.length > 0" :loading="pending" @click="confirm('launched')">模拟中心启动</el-button>
    </template>

    <section v-if="replay && (history || mode !== 'summary')" aria-label="本轮回放事件">
      <h3>本轮回放事件</h3>
      <p v-if="!visibleEvents.length">当前会话暂无可见的已记录操作。</p>
      <ol v-else class="interview-events">
        <li v-for="(event, index) in visibleEvents" :key="index">
          {{ event.label }} · 第 {{ event.revision }} 版 · {{ event.role }}（{{ event.account }}） · {{ event.time }}
          <span v-if="event.detail"> · {{ event.detail }}</span>
        </li>
      </ol>
    </section>
  </section>
</template>

<style scoped>
.interview-session { display: grid; gap: 10px; padding: 16px; margin-block: 12px; min-width: 0; overflow-wrap: anywhere; }
.interview-session-head, .interview-session-actions { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.interview-session-head { justify-content: space-between; }
.interview-session-actions :deep(.el-button) { margin-left: 0; }
.interview-session-actions :deep(.el-input) { width: min(100%, 340px); }
.interview-session h2, .interview-session h3, .interview-session p { margin: 0; }
.interview-session h2 { font-size: 16px; }.interview-session h3 { font-size: 14px; }
.interview-history-note { color: var(--ctms-text-2); }
.interview-checks { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.interview-checks li { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; border-top: 1px solid var(--ctms-border); padding-top: 8px; }
.interview-checks li > div { flex: 1 1 240px; }
.interview-events { margin: 8px 0 0; padding-left: 24px; }
.interview-events li { padding-block: 4px; }
.interview-sample { width: min(240px, 100%); }
.interview-session > .el-button { justify-self: start; }
</style>
