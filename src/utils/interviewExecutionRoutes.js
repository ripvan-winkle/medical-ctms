export const executionIdentity = Object.freeze({
  projectId: '1', projectNo: 'CTMS-2026-001', centerId: 'CTR-001', center: '演示中心 A',
  candidate: 'CAND-SYN-001-01', participant: 'DEMO-SUB-M3-01', screening: 'DEMO-SCR-001', enrollment: 'DEMO-ENR-001',
  visit: 'DEMO-VIS-M3-01', dispense: 'DEMO-DSP-02', recovery: 'DEMO-REC-02',
  batch: 'DEMO-CLOSE-02', unit: '支', close: 'DEMO-CL-01', archive: 'DEMO-ARC-01'
})

const x = executionIdentity
export const executionDetail = 'm3-execution'
export const executionPages = Object.freeze({
  participant: { segment: 'subject', view: 'subjects', record: x.screening },
  visit: { segment: 'visit', view: 'schedule', record: x.visit },
  dispense: { segment: 'drug', view: 'dispense', record: x.dispense },
  recover: { segment: 'drug', view: 'recover', record: x.recovery },
  closing: { segment: 'closing', view: 'stage', stageTab: 'closing', record: x.close },
  projectArchive: { segment: 'closing', view: 'stage', stageTab: 'archive', record: x.close }
})
export const executionDate = Object.freeze({ execution: '2026-11-23', closing: '2027-03-15' })

export function executionPath(page) {
  if (!Object.hasOwn(executionPages, page)) return null
  const { segment, view, stageTab, record } = executionPages[page]
  return {
    path: `/workspace/${x.projectId}/${segment}`,
    query: { view, ...(stageTab ? { stageTab } : {}), detail: executionDetail, record }
  }
}

export function executionCaseMatches(page, route) {
  const location = executionPath(page)
  return !!location && location.path === route.path &&
    Object.entries(location.query).every(([key, value]) => route.query[key] === value)
}

export const executionArchiveLocation = {
  path: '/archive-completeness', query: { project: x.projectId, center: x.center, scope: x.projectId, batch: x.archive }
}
