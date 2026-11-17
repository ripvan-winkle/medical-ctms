import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: key => key === 'ctms_current_role' ? '系统管理员' : null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: PlatformSettings } = await server.ssrLoadModule('/src/components/platform-management/PlatformSettings.vue')
  async function render(url) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/platform', component: {} }] })
    await router.push(url)
    await router.isReady()
    const app = createSSRApp(PlatformSettings)
    app.config.warnHandler = () => {}
    // Table slots expect real row scope; this check concerns the surrounding page and editor.
    app.component('ElTable', { render: () => h('div') })
    app.component('ElTree', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  for (const [view, detail, title] of [['role', 'platform-role', '角色设置'], ['user', 'platform-user', '用户设置']]) {
    const existing = await render(`/platform?view=${view}&detail=${detail}&record=1`)
    assert.match(existing, new RegExp(title), `${view} direct link renders editor`)
    assert.match(existing, /platform-list-panel" style="display:none/, `${view} list stays mounted`)
    const missing = await render(`/platform?view=${view}&detail=${detail}&record=999999`)
    assert.match(missing, /不存在或编号不唯一/, `${view} missing record renders a clear state`)
    const create = await render(`/platform?view=${view}&detail=${detail}&record=new`)
    assert.match(create, new RegExp(view === 'role' ? '新建角色' : '新建用户'))
  }
  for (const [view, title, createTitle] of [['company', '公司设置', '新建公司'], ['dictionary', '字典项设置', '新建字典项'], ['message', '提醒规则设置', '新建提醒规则']]) {
    const base = `/platform?view=${view}&detail=platform-${view}&record=`
    const existing = await render(`${base}1`)
    assert.match(existing, new RegExp(title))
    assert.match(existing, /platform-list-panel" style="display:none/)
    assert.match(await render(`${base}new`), new RegExp(createTitle))
    assert.match(await render(`${base}999999`), /记录不存在或编号不唯一/)
  }
  const log = await render('/platform?view=log&detail=platform-log&record=PL-001')
  assert.match(log, /操作日志详情/)
  assert.match(log, /applicationId&quot;:1024/)
  assert.match(log, /plv-list" style="display:none/)
  assert.match(await render('/platform?view=log&detail=platform-log&record=missing'), /日志不存在或编号不唯一/)
  console.log('Platform editor routes render existing, new and missing states while retaining the list')
} finally {
  await server.close()
}
