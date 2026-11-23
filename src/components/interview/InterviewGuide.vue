<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { executionState, useExecutionContext } from '../../composables/useInterviewExecution.js'
import { handoffState } from '../../composables/useRecruitmentHandoff.js'
import { executionContextAllowed, executionPageAllowed, reviewedCandidate } from '../../utils/interviewExecution.js'
import { executionDate, executionIdentity, executionPath } from '../../utils/interviewExecutionRoutes.js'
import { projectPrescreenAccess } from '../../utils/projectPrescreen.js'
import { getUserProjectRoles } from '../../data/platformManagement.js'
import { serverAuth } from '../../utils/publicAuth.js'

const context = useExecutionContext()
const router = useRouter()
const visible = computed(() => executionContextAllowed(context.value))
const needsDemoAccount = computed(() => visible.value && !serverAuth &&
  !['CRC', 'PI', '药品管理员'].every(role => getUserProjectRoles(context.value.account, executionIdentity.projectId).includes(role)))
const canOpen = page => executionPageAllowed(context.value, page)
const closing = computed(() => canOpen('closing') ? executionPath('closing') : null)
const execution = computed(() => {
  const state = executionState.value.day === 'execution' ? executionState.value : null
  if (state?.enrollment && canOpen('visit')) return {
    label: '继续同一参与者访视', destination: executionPath('visit')
  }
  if ((state?.candidateReview || reviewedCandidate(handoffState.value)) && canOpen('participant')) return {
    label: '打开参与者筛选任务', destination: executionPath('participant')
  }
  return projectPrescreenAccess(context.value) ? {
    label: '打开项目 AI 预筛',
    destination: { path: `/workspace/${executionIdentity.projectId}/recruitment`, query: { view: 'screening' } }
  } : null
})

function go(target) { if (target) router.push(target) }
</script>

<template>
  <section v-if="visible && (execution || closing)" class="ctms-surface interview-guide" aria-label="001 双时间点演示">
    <div class="interview-guide-head">
      <h2>001 双时间点演示</h2>
      <span>当前角色 · {{ context.role }}</span>
    </div>
    <div class="interview-guide-paths">
      <div v-if="execution">
        <p><strong>执行日</strong> · {{ executionDate.execution }}<br>从候选证据追到同一参与者的访视与用药。</p>
        <el-button type="primary" @click="go(execution.destination)">{{ execution.label }}</el-button>
      </div>
      <div v-if="closing">
        <p><strong>关中心核对日</strong> · {{ executionDate.closing }}<br>在全中心六项核对中处理最后一笔用药凭证。</p>
        <el-button @click="go(closing)">打开关中心核对</el-button>
      </div>
    </div>
    <p v-if="needsDemoAccount" class="interview-guide-note">完整角色交接使用本机演示账号 user01。</p>
  </section>
</template>

<style scoped>
.interview-guide { padding: var(--space-4); margin-block: 12px; min-width: 0; }
.interview-guide-head { display: flex; align-items: baseline; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
.interview-guide h2 { margin: 0; font-size: 16px; }
.interview-guide-head span, .interview-guide-note { color: var(--ctms-text-2); }
.interview-guide-paths { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.interview-guide p { margin: 8px 0; line-height: 1.55; }
@media (max-width: 640px) { .interview-guide-paths { grid-template-columns: minmax(0, 1fr); } }
</style>
