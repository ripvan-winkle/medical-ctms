import { canExecuteAction, executionContextAllowed, executionPageAllowed } from './interviewExecution.js'
import { executionCaseMatches, executionIdentity as x, executionPath } from './interviewExecutionRoutes.js'
import { HANDOFF, handoffAccess, handoffRevision } from './recruitmentHandoff.js'
import { roleChangeDestination } from './roleTransition.js'

export function candidateContinuation(context, state, role, view) {
  if (context.day === 'closing' || !executionContextAllowed(context) || !handoffAccess({ ...context, scoped: true, role, view })) return null
  return { role, destination: {
    path: `/workspace/${x.projectId}/recruitment`,
    query: { view, detail: HANDOFF.detail, record: HANDOFF.candidate, rev: handoffRevision(state) }
  } }
}

export function canFollowInterviewContinuation(context, next) {
  return !!next && executionContextAllowed(context) && executionContextAllowed({ ...context, role: next.role }) &&
    typeof next.destination?.path === 'string' && next.destination.path.startsWith(`/workspace/${x.projectId}/`) &&
    !roleChangeDestination(next.destination, next.role)
}

export function closingProofDraft(context, state, currentRoute, previousRoute) {
  if (!previousRoute || !executionCaseMatches('dispense', currentRoute) || !executionCaseMatches('closing', previousRoute) ||
      previousRoute.query.check !== 'drugs' || !executionPageAllowed(context, 'dispense') ||
      !canExecuteAction({ ...context, page: 'closing' }, 'drugProof') || state.day !== 'closing' || state.decision) return null
  const { dispense } = state
  if (dispense?.id !== x.dispense || dispense.projectNo !== x.projectNo || dispense.centerId !== x.centerId ||
      dispense.participant !== x.participant || dispense.visit !== x.visit || dispense.batch !== x.batch || dispense.unit !== x.unit) return null
  return { proof: dispense.id, unit: dispense.unit, revision: state.revision, account: context.account, role: context.role }
}

export function readClosingProofDraft(draft, context, state, route) {
  if (!draft || draft.proof !== x.dispense || draft.unit !== x.unit || draft.account !== context.account || draft.role !== context.role || draft.revision !== state.revision ||
      !executionCaseMatches('closing', route) || route.query.check !== 'drugs') return null
  return { proof: draft.proof, unit: draft.unit }
}

export function executionContinuation(context, page, role) {
  return executionPageAllowed(context, context.page) && executionPageAllowed({ ...context, role }, page)
    ? { role, destination: executionPath(page) } : null
}
