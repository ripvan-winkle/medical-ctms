/** Do not apply a draft after the editor's role or source record has changed. */
export function platformEditorContextValid(context, { allowed, role, key, creating, source }) {
  if (!context || !allowed || context.key !== key || context.role !== role || context.creating !== creating) return false
  return creating ? !context.source : !!source && source === context.source && JSON.stringify(source) === context.snapshot
}
