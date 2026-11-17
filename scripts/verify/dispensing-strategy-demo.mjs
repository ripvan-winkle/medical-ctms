import assert from 'node:assert/strict'
import { strategyDemo, resolveStrategyDemo, isProjectStrategyView } from '../../src/data/dispensingStrategyDemo.js'
const [a,b] = strategyDemo
const resolve = (rows, p = a.projectNo, s = a.spec, scope = '') => resolveStrategyDemo(rows, p, s, scope)
assert.equal(resolve(strategyDemo).differences.length, 2)
assert.match(resolve(strategyDemo,b.projectNo,b.spec).missing, /来源缺失/)
for (const [p,s,scope] of [['',a.spec,''],[a.projectNo,'',''],[[a.projectNo],a.spec,''],[a.projectNo,b.spec,''],[a.projectNo,a.spec,b.projectNo]]) assert.ok(resolve(strategyDemo,p,s,scope).error)
assert.match(resolve([...strategyDemo, {...a}]).error,/重复/)
const conflict = structuredClone(strategyDemo); conflict[0].project.reference = 'other'
assert.match(resolve(conflict).error,/冲突/)
const duplicate = structuredClone(strategyDemo); duplicate[0].project.fields.push({...duplicate[0].project.fields[0]})
assert.match(resolve(duplicate).error,/冲突/)
assert.ok(!JSON.stringify(strategyDemo).includes('PKG-2026-003'))
assert.equal(isProjectStrategyView('overview', 'strategy-demo'), true)
assert.equal(isProjectStrategyView('overview', ['strategy-demo', 'strategy-demo']), true)
for (const menu of ['inventory', 'receive', 'warning', 'trialdrugs']) assert.equal(isProjectStrategyView(menu, 'strategy-demo'), false)
assert.equal(isProjectStrategyView('overview', 'drug'), false)
console.log('Synthetic strategies reject mismatched scopes and ambiguous or missing references')
