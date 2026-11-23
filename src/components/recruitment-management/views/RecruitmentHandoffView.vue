<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { executionState } from '../../../composables/useInterviewExecution.js'
import { canExecuteAction, executionPageAllowed, reviewedCandidate } from '../../../utils/interviewExecution.js'
import InterviewScenarioSummary from '../../interview/InterviewScenarioSummary.vue'
import InterviewRoleLink from '../../interview/InterviewRoleLink.vue'
import { candidateContinuation } from '../../../utils/interviewContinuation.js'
import { executionPath } from '../../../utils/interviewExecutionRoutes.js'
import PageHeader from '../../common/PageHeader.vue'
import {
  allowedHandoffActions, evaluateHandoff, HANDOFF, handoffActions, handoffOutcome,
  handoffRequiredValue, handoffRevision, handoffSources, handoffStatus
} from '../../../utils/recruitmentHandoff.js'

const props = defineProps({
  state: { type: Object, required: true },
  context: { type: Object, required: true }
})
const emit = defineEmits(['close', 'perform'])
const reason = ref('')
const router = useRouter()
const nextRole = computed(() => {
  if (props.context.day === 'closing') return null
  if (props.state.status === 'pending') return candidateContinuation(props.context, props.state, 'PI', 'review')
  if (props.state.status === 'needsEvidence') return candidateContinuation(props.context, props.state, 'CRC', 'screening')
  return null
})
const handoffTo = computed(() => props.state.status === 'pending' ? 'PI 复核' : props.state.status === 'needsEvidence' ? 'CRC 补证' : '')
const linkedExecution = computed(() => {
  const execution = executionState.value
  if (!executionPageAllowed(props.context, 'participant') || execution.day !== 'execution' ||
      execution.candidateReview?.revision !== handoffRevision(props.state)) return null
  return execution
})
const canContinue = computed(() => props.context.day !== 'closing' && props.context.view === 'review' && reviewedCandidate(props.state) &&
  canExecuteAction({ ...props.context, page: 'participant' }, 'create'))
function continueToScreening() {
  if (canContinue.value) router.push({ ...executionPath('participant'), state: { ctmsM3Source: 'candidate' } })
}
const available = computed(() => allowedHandoffActions(props.state, props.context))
watch(() => [props.state.revision, props.context.role, props.context.view], () => { reason.value = '' }, { flush: 'sync' })
</script>

<template>
  <PageFrame kind="workspace" class="handoff">
    <PageHeader :title="`合成候选 ${HANDOFF.candidate}`">
      <template #description>{{ HANDOFF.projectNo }} · 实体瘤试验 · 会话模拟<InterviewScenarioSummary /></template>
      <template #back><PageBackButton @click="emit('close')">{{ context.view === 'review' ? '返回候选复核' : '返回 AI 预筛' }}</PageBackButton></template>
    </PageHeader>
    <section class="ctms-surface handoff-panel" aria-label="候选当前状态">
      <h2>当前状态 <el-tag effect="plain">{{ handoffStatus[state.status] }}</el-tag></h2>
      <p>条件组 {{ state.condition }} · 证据 {{ state.evidence }} · 修订 {{ state.revision }}</p>
      <p>V2.0 演示预筛 P1／P2 · 病理支持实体瘤，分层登记为 {{ handoffRequiredValue(state) }}。</p>
      <p>本地预筛结果：{{ handoffOutcome[evaluateHandoff(state)] }}</p>
      <p>研究者复核：{{ state.confirmation ? handoffOutcome[state.confirmation] : '当前版本尚未确认' }}</p>
      <p v-if="state.evidence === 'E1'">待核对分层登记。缺少字段时保留待复核。</p>
      <p v-if="context.day === 'closing'">关中心核对日为只读回看，重置执行日后可继续交接。</p>
      <p v-else-if="handoffTo">下一步 · {{ handoffTo }}</p>
      <InterviewRoleLink v-if="nextRole && nextRole.role !== context.role" :next="nextRole"
        :label="state.status === 'pending' ? '打开同一候选复核' : '打开同一候选补证'" primary />
      <el-button v-if="canContinue" type="primary" @click="continueToScreening">打开参与者筛选任务</el-button>
    </section>
    <section class="ctms-surface handoff-panel" aria-label="合成记录来源">
      <h2>合成记录来源</h2>
      <article v-for="source in handoffSources(state)" :key="source.id" class="handoff-source">
        <strong>{{ source.id }} · {{ source.date }} · {{ source.location }}</strong>
        <p>{{ source.quote }}</p>
      </article>
    </section>
    <section v-if="available.length" class="ctms-surface handoff-panel" aria-label="交接操作">
      <h2>交接操作</h2>
      <p>填写说明后执行当前角色的模拟操作。</p>
      <label class="handoff-reason">交接说明或理由（必填）
        <el-input v-model="reason" type="textarea" :rows="2" maxlength="300" />
      </label>
      <div class="handoff-buttons">
        <el-button v-for="action in available" :key="action" :disabled="action !== 'reset' && !reason.trim()"
          :type="action === 'submit' || action === 'review' ? 'primary' : 'default'"
          @click="emit('perform', action, reason, { rev: handoffRevision(state), actor: context.account, role: context.role })">{{ handoffActions[action] }}</el-button>
      </div>
    </section>
    <section class="ctms-surface handoff-panel" aria-label="后续业务">
      <h2>后续业务</h2>
      <ul class="handoff-steps">
        <li>正式筛选 · {{ linkedExecution?.screening ? '已登记结论' : linkedExecution?.candidateReview ? '已建立任务' : '尚未发起' }}</li>
        <li>知情同意 · {{ linkedExecution?.consent?.status || '尚未登记' }}</li>
        <li>正式入组 · {{ linkedExecution?.enrollment?.id || linkedExecution?.screening?.disposition || '尚未登记' }}</li>
      </ul>
    </section>
    <section class="ctms-surface handoff-panel" aria-label="交接历史">
      <h2>交接历史</h2>
      <p v-if="!state.history.length">当前会话尚无交接记录。首次提交后可在此核对操作人和证据版本。</p>
      <ol v-else class="handoff-history">
        <li v-for="item in state.history" :key="item.revision">
          <strong>{{ handoffActions[item.action] }} · {{ item.actor }}（{{ item.role }}）</strong>
          <p>{{ item.at }} · 条件组 {{ item.condition }} · 证据 {{ item.evidence }} · 修订 {{ item.revision }}</p>
          <p>{{ item.reason }}</p>
          <p v-if="item.previousOutcome && (item.previousEvidence !== item.evidence || item.previousCondition !== item.condition)">变更前：{{ item.previousCondition }} ／ {{ item.previousEvidence }} · {{ handoffOutcome[item.previousOutcome] }}</p>
          <p>当时预筛：{{ handoffOutcome[item.outcome] }}<span v-if="item.confirmed"> · 当时复核：{{ handoffOutcome[item.confirmed] }}</span></p>
          <p v-if="item.replacedConfirmation">旧确认已失效，历史结论保留在原复核条目。</p>
        </li>
      </ol>
    </section>
  </PageFrame>
</template>

<style scoped>
.handoff { height: 100%; overflow: auto; max-width: 1080px; margin: 0 auto; }
.handoff-panel { margin: 14px 0; padding: 16px; overflow-wrap: anywhere; }
.handoff-panel h2 { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 8px; font-size: 16px; }
.handoff-panel p { margin: 6px 0; color: var(--ctms-text-2); line-height: 1.55; }
.handoff-source, .handoff-history li { padding: 10px 0; border-top: 1px solid var(--ctms-border); }
.handoff-history, .handoff-steps { padding-left: 20px; }
.handoff-reason { display: grid; gap: 6px; max-width: 520px; }
.handoff-buttons { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.handoff-buttons :deep(.el-button) { margin-left: 0; }
</style>
