import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/IntentionDisplayTable.vue')
  const row = { id: 'I-1', projectName: '评审项目', materials: [{ key: 'm-1', name: '方案文件', version: 'V1.0', fileName: 'protocol.pdf' }] }
  async function render(fileTarget, rows = [row], allowed = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
    await router.push({ path: '/project', query: { view: 'intention', detail: 'intention-review', record: 'I-1', mode: 'material-history', tab: 'history-materials', fileTarget } })
    await router.isReady()
    const app = createSSRApp(View, { rows, allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render('m-1'), /材料版本历史 · 方案文件/)
  assert.match(await render('missing'), /评审或材料不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render('m-1', [{ ...row, materials: [...row.materials, { ...row.materials[0] }] }]), /评审或材料不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render('m-1', [row], false), /评审或材料不存在、编号不唯一或当前角色无权访问/)
  console.log('Intention material history resolves a unique permitted item')
} finally { await server.close() }
