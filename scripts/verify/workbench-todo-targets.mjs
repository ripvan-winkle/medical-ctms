import assert from 'node:assert/strict'
import { ROLE_WORKBENCH, TODO_TARGET, parseTodoTarget, resolveTodoCount } from '../../src/data/workbench.js'
import { ROLE_LIST, canView } from '../../src/data/roleMenuMatrix.js'
import { canNavigateWorkbenchTarget } from '../../src/utils/workbenchAccess.js'

for (const [role, config] of Object.entries(ROLE_WORKBENCH)) {
  for (const todo of config.todos) {
    const target = todo.to || TODO_TARGET[todo.label]
    assert.ok(target, `${role}: ${todo.label} has a destination`)
    const { segment, view } = parseTodoTarget(target)
    assert.ok(segment, `${role}: ${todo.label} has a route`)
    if (view && ROLE_LIST.includes(role)) {
      assert.ok(canView(`${segment.replace(/^\//, '')}.${view}`, role), `${role}: ${target} is visible`)
      assert.equal(canNavigateWorkbenchTarget(role, target), true, `${role}: ${target} can be opened`)
    }
  }
}
assert.equal(resolveTodoCount('待审批立项申请', 2, { subjectScreening: 99 }), 2, 'unrelated subject screening counts must not replace project approval demo data')
assert.equal(canNavigateWorkbenchTarget('安全审计员', 'subject#audit'), false)
assert.equal(canNavigateWorkbenchTarget('安全审计员', 'quality'), false)
assert.equal(canNavigateWorkbenchTarget('执行护士', 'quality'), false)
assert.equal(canNavigateWorkbenchTarget('执行护士', 'visit#schedule'), true)
assert.equal(canNavigateWorkbenchTarget('科研处', 'startup#hgrac-approval'), true)
console.log('Configured workbench todos have destinations visible to their matrix roles')
