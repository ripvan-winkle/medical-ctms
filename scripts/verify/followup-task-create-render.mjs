import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/followup-management/FollowUpTaskList.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { defaultRolePermissionKeys } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  for (const name of ROLE_LIST) for (const page of ['followup.planned', 'followup.unplanned']) assert.equal((defaultRolePermissionKeys[name] || []).includes(`${page}.edit`), canEdit(page, name), `${name}: ${page}`)
  const { role } = useRoleManagement()
  async function render(projectId, type, view, allowed = true, name = '系统管理员') {
    role.value = name
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/followup', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/followup`, query: { view, detail: 'followup-task-create' } }); await router.isReady()
    const app = createSSRApp(View, { type, allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  for (const [type, view] of [['计划内', 'planned'], ['计划外', 'unplanned']]) {
    const valid = await render('1', type, view)
    assert.match(valid, /followup-task-page/)
    assert.match(valid, /followup-view" style="display:none/)
    assert.match(await render('99999', type, view), /当前项目不存在或无权新建随访任务/)
    assert.match(await render('1', type, view, false), /当前项目不存在或无权新建随访任务/)
    assert.match(await render('1', type, view, true, 'CRA'), /当前项目不存在或无权新建随访任务/)
    assert.doesNotMatch(await render('1', type, view, true, 'CRC'), /当前项目不存在或无权新建随访任务/)
    assert.doesNotMatch(await render('1', type, view, true, 'PM'), /当前项目不存在或无权新建随访任务/)
  }
  assert.match(await render('1', '计划内', undefined), /followup-task-page/, 'default view accepts the planned creation link')
  assert.doesNotMatch(await render('1', '计划内', 'unplanned'), /followup-task-page/)
  console.log('Follow-up task creation retains its list and checks project, access and view')
} finally { await server.close() }
