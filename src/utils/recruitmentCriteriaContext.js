/** Validate a delayed operation against the same project, group and source. */
export function criteriaContextUnchanged({ allowed, projectNo, openedProject, group, openedGroup, groupSnapshot, source, sourceSnapshot }) {
  return Boolean(allowed && projectNo === openedProject && group && group === openedGroup && JSON.stringify(group) === groupSnapshot && JSON.stringify(source) === sourceSnapshot)
}
