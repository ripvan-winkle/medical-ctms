export function sampleExportPageContextValid({ available, mode, projectNo, role, context, reviewTarget }) {
  return Boolean(available && context && context.mode === mode && context.projectNo === projectNo && context.role === role &&
    (mode !== 'review' || JSON.stringify(reviewTarget) === context.snapshot))
}

export function nextSampleExportPageContext(previous, { mode, record, available, projectNo, role, reviewTarget }) {
  const identity = mode ? JSON.stringify([mode, record]) : ''
  let context = previous?.identity === identity ? previous.context : null
  if (identity && available && !context) {
    context = { mode, projectNo, role, snapshot: reviewTarget ? JSON.stringify(reviewTarget) : '' }
  }
  return { identity, context }
}
