import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/MeetingManagementView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { defaultRolePermissionKeys } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  for (const name of ROLE_LIST) assert.equal((defaultRolePermissionKeys[name] || []).includes('meeting.list.edit'), canEdit('meeting.list', name), name)
  const { role } = useRoleManagement()
  async function render(projectId, name = '系统管理员') {
    role.value = name
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/meeting', component: {} }] })
    await router.push(`/workspace/${projectId}/meeting?view=list&detail=meeting-create`)
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1')
  assert.match(valid, /create-record-page/)
  assert.match(valid, /meeting-page" style="display:none/)
  assert.doesNotMatch(valid, /当前项目不存在、编号不唯一或无权操作/)
  assert.match(await render('99999'), /当前项目不存在、编号不唯一或无权操作/)
  assert.match(await render('1', 'Sub-I'), /当前项目不存在、编号不唯一或无权操作/)
  assert.doesNotMatch(await render('1', 'CRC'), /当前项目不存在、编号不唯一或无权操作/)
  assert.doesNotMatch(await render('1', 'PM'), /当前项目不存在、编号不唯一或无权操作/)
  console.log('Meeting creation retains the list and rejects an invalid project')
} finally { await server.close() }
