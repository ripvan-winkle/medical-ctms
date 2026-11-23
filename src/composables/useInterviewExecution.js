import { useRoute } from 'vue-router'
import { computed, shallowRef } from 'vue'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { useRoleManagement } from './useRoleManagement.js'
import { currentAccount } from '../data/platformManagement.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { interviewScenarioFor, replayRequested } from '../utils/interviewScenario.js'
import { readInterviewTabState, writeInterviewTabState } from '../utils/interviewSessionStorage.js'
import { centerChecks, changeExecution, createExecutionState } from '../utils/interviewExecution.js'

function validSnapshot(state) {
  if (!state || !['execution', 'closing'].includes(state.day) || !Number.isSafeInteger(state.revision) ||
      !Number.isSafeInteger(state.baseline) || state.baseline < 1 || state.revision < state.baseline ||
      !Array.isArray(state.events)) return false
  if (state.day === 'execution') return state.closing === null && state.decision === null
  if (!state.closing || !state.dispense || !state.recovery) return false
  if (!state.decision) return true
  const expected = interviewScenarioFor(state)
  return expected.centerA === '已关闭' && Array.isArray(state.decision.checks) &&
    state.decision.checks.length === 6 && state.decision.checks.every(check => check.ok) && centerChecks(state).every(check => check.ok)
}
export const executionState = shallowRef(readInterviewTabState(currentAccount, 'execution', validSnapshot, createExecutionState))
export const interviewScenario = computed(() => interviewScenarioFor(executionState.value))
let proofDraft = null
export function stageExecutionProof(draft) { proofDraft = draft }
export function takeExecutionProof() {
  const draft = proofDraft
  proofDraft = null
  return draft
}
export function useExecutionContext(page) {
  const route = useRoute()
  const { projectId, projectNo } = useWorkspaceProject()
  const { role } = useRoleManagement()
  return computed(() => ({
    replay: replayRequested(route), account: currentAccount, role: role.value, projectId: projectId.value, projectNo: projectNo.value,
    scopeValid: hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value),
    page: typeof page === 'function' ? page() : page
  }))
}

export function applyExecution(expected, context, action, args) {
  if (executionState.value !== expected) return '记录已经变化，请重新核对。'
  const result = changeExecution(expected, context, action, args, new Date().toISOString())
  if (result.state) {
    if (!writeInterviewTabState(context.account, 'execution', result.state)) return '当前标签页无法保存演示记录，请启用会话存储后重试。'
    executionState.value = result.state
  }
  return result.error || ''
}
