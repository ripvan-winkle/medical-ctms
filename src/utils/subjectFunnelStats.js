/** Classify every participant once without treating withdrawal as study completion. */
export function subjectLifecycleStage(subject) {
  if (subject.status === '筛选失败') return '筛选失败'
  if (subject.status === '退出') return '退出'
  if (subject.status === '结束') return '研究结束'
  if (!subject.icfDate) return '未记录知情同意'
  if (!subject.randomNo) return '筛选登记'
  if (subject.status === '入组') return '随机入组'
  if (subject.status === '给药中') return '给药治疗'
  if (subject.status === '随访') return '随访'
  return '未分类'
}

export function subjectLifecycleStats(subjects) {
  const names = ['未记录知情同意', '筛选登记', '筛选失败', '随机入组', '给药治疗', '随访', '退出', '研究结束', '未分类']
  const counts = new Map()
  subjects.forEach(subject => {
    const stage = subjectLifecycleStage(subject)
    counts.set(stage, (counts.get(stage) || 0) + 1)
  })
  return names.map(name => ({ name, count: counts.get(name) || 0 }))
}

export function subjectCenterQuality(subjects, centers) {
  const groups = new Map()
  subjects.forEach(subject => {
    const id = String(subject.centerId || '')
    if (!groups.has(id)) {
      const matches = id ? centers.filter(center => String(center.id) === id) : []
      const centerName = matches.length === 1 && matches[0].centerName ? matches[0].centerName : (id ? `未知中心（${id}）` : '未登记中心')
      groups.set(id, { centerId: id, centerName, screened: 0, icf: 0, randomized: 0, screenFail: 0 })
    }
    const row = groups.get(id)
    row.screened++
    if (subject.icfDate) row.icf++
    if (subject.randomNo) row.randomized++
    if (subject.status === '筛选失败') row.screenFail++
  })
  return [...groups.values()].map(row => ({
    ...row,
    enrollRate: row.screened ? Math.round(row.randomized / row.screened * 100) : 0,
    failRate: row.screened ? Math.round(row.screenFail / row.screened * 100) : 0
  })).sort((a, b) => b.screened - a.screened)
}
