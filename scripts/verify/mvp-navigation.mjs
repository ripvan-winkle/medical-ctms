import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mvpHospitalLanding, mvpNavigation } from '../../src/data/mvpNavigation.js'
import { resolveLoginDestination } from '../../src/router/loginDestination.js'
import { resolveGuard } from '../../src/router/permissionGuard.js'
import { roleChangeDestination } from '../../src/utils/roleTransition.js'

const admin = '系统管理员'
assert.deepEqual(mvpNavigation(admin).map(item => item.label), ['机构总览', '项目管理', '智能招募', '归档核查'])
assert.deepEqual(mvpNavigation(admin).find(item => item.key === 'project').children.map(item => item.key), ['project', 'application', 'approval'])
assert.deepEqual(mvpNavigation(admin, '1').map(item => item.label), ['项目工作台', '研究启动', '智能招募', '试验参与者', '访视', '试验用药', '关中心'])
assert.deepEqual(mvpHospitalLanding('业务管理员'), { path: '/org-overview', query: {} })
assert.deepEqual(mvpNavigation('CRC').find(item => item.key === 'project').children.map(item => item.key), ['project'])
assert(!mvpNavigation('Sub-I', '1').some(item => item.key === 'drug'))
assert(!mvpNavigation('安全审计员').some(item => item.key === 'recruitment'))
assert.equal(resolveGuard({ path: '/workspace/1/finance' }, { role: 'CRC' }).query.denied, 'finance')
assert.equal(roleChangeDestination({ path: '/workspace/1/startup', query: { view: 'personnel-change' } }, 'CRC'), null)
assert.equal(roleChangeDestination({ path: '/project', query: { view: 'overview' } }, admin), null)

const router = createRouter({ history: createMemoryHistory(), routes: [
  { path: '/login', component: {} }, { path: '/activate', component: {} },
  { path: '/project', component: {} }, { path: '/workspace/:id/:module', component: {} }
] })
for (const next of ['/project?view=application&detail=interview-case&record=DEMO-APP-001',
  '/workspace/1/recruitment?view=screening&detail=recruitment-handoff&record=CAND-SYN-001-01&rev=C1-E1-R1']) {
  assert.equal(resolveLoginDestination(router, next), next)
}
for (const bad of [null, ['/project'], 'https://invalid.example/project', '//invalid.example', '/\\invalid.example', '/login', '/activate']) {
  assert.equal(resolveLoginDestination(router, bad), null)
}
console.log('MVP navigation order, role filtering, hidden access and login return targets verified')
