export function protocolDesignEditError({ allowed, openedProject, currentProject, originalSnapshot, currentDesign, draft }) {
  if (!allowed || !openedProject || openedProject !== currentProject || originalSnapshot !== JSON.stringify(currentDesign)) return '项目或设计已变化，请返回后重新打开'
  if (!draft?.arms?.length || draft.arms.some(arm => !String(arm.name || '').trim())) return '请填写每个组别的组名'
  return ''
}
