import assert from 'node:assert/strict'
import { countVisitsDueOn, resolveTodoCount } from '../../src/data/workbench.js'

const visits = [
  { plannedDate: '2026-09-03', status: '待访视', windowStatus: '正常' },
  { plannedDate: '2026-09-03', status: '进行中', windowStatus: '正常' },
  { plannedDate: '2026-09-03', status: '待完成', windowStatus: '即将超窗' },
  { plannedDate: '2026-09-03', status: '已完成', windowStatus: '正常' },
  { plannedDate: '2026-09-03', status: '未完成', windowStatus: '已超窗' },
  { plannedDate: '2026-09-04', status: '待访视', windowStatus: '即将超窗' }
]
const count = countVisitsDueOn(visits, '2026-09-03')
assert.equal(count, 3)
for (const label of ['今日待访视', '今日待执行的访视']) {
  assert.equal(resolveTodoCount(label, 99, { visitToday: count }), 3)
  assert.equal(resolveTodoCount(label, 99, { visitToday: 0 }), 0)
}
assert.equal(countVisitsDueOn([], '2026-09-03'), 0)
console.log('Workbench today visits use planned date and actionable status')
