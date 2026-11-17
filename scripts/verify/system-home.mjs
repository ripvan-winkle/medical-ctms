import assert from 'node:assert/strict'
import { summarizeSystemSamples } from '../../src/data/systemHomeSummary.js'
import { getFilteredPlatformNav } from '../../src/data/modules.js'
import { resolveGuard } from '../../src/router/permissionGuard.js'
import { roleChangeDestination } from '../../src/utils/roleTransition.js'
import { projectRows } from '../../src/data/projectManagement.js'
import { userRows, roleRows, companyRows, logRows } from '../../src/data/platformManagement.js'
const summary = summarizeSystemSamples({ projects: projectRows, users: userRows, roles: roleRows, companies: companyRows, logs: logRows })
assert.deepEqual([summary.projects, summary.users, summary.roles, summary.companies, summary.logs], [projectRows.length, userRows.length, roleRows.length, companyRows.length, logRows.length])
assert.deepEqual(summarizeSystemSamples(), { projects: 0, users: 0, roles: 0, companies: 0, logs: 0, missingProjectNumbers: 0, duplicateProjectRows: 0 })
const duplicate = summarizeSystemSamples({ projects: [{projectNo:'P1'}, {projectNo:'P1'}, {projectNo:''}], users: [{status:'启用'}, {status:'停用'}], roles: [{enabled:false}] })
assert.deepEqual([duplicate.projects, duplicate.duplicateProjectRows, duplicate.missingProjectNumbers, duplicate.users, duplicate.roles], [3, 2, 1, 2, 1])
for (const role of ['CRA','PI','业务管理员','',null]) {
  assert.equal(getFilteredPlatformNav(role).some(x => x.key === 'system-home'), false)
  assert.notEqual(resolveGuard({path:'/system-home'}, {role}), true)
}
assert.equal(getFilteredPlatformNav('系统管理员').some(x => x.key === 'system-home'), true)
assert.equal(resolveGuard({path:'/system-home'}, {role:'系统管理员'}), true)
assert.equal(roleChangeDestination({path:'/system-home',query:{view:'projects'}},'CRA').path, '/project')
console.log('System home totals count all rows and restrict navigation and deep links to administrators')
