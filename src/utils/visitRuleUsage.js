/** Count only visits governed by the displayed project, version, group and rule. */
export function visitRuleUsage(visits, rule) {
  return visits.filter(visit => !visit.unplanned && visit.projectNo === rule.projectNo && visit.version === rule.version && visit.visitGroup === rule.group && visit.visitName === rule.visit).length
}
