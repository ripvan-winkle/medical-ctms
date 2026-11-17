import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Component } = await server.ssrLoadModule('/src/components/recruitment-management/ProjectArchiveView.vue')
  const { documentLibrary } = await server.ssrLoadModule('/src/data/documentManagement.js')
  const { projectFolderMatches } = await server.ssrLoadModule('/src/utils/fileUtils.js')
  const folder = projectFolderMatches(documentLibrary, 'CTMS-2026-001')[0]
  const findParent = nodes => {
    for (const node of nodes) {
      if (node.children?.includes(folder)) return node.children
      const found = findParent(node.children || [])
      if (found) return found
    }
    return null
  }
  const parent = findParent(documentLibrary)
  assert(parent)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
  await router.push('/workspace/1/startup?view=project-archive'); await router.isReady()
  async function render() {
    const app = createSSRApp(Component)
    app.config.warnHandler = () => {}
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.component('ElButton', { props: ['disabled'], render() { return h('button', { disabled: this.disabled }, this.$slots.default?.()) } })
    app.component('ElTable', { render: () => h('div', '表格') })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render()
  assert.match(valid, /文档总数/)
  assert.match(valid, /项目文件明细/)
  const duplicate = { ...folder, id: 'test-duplicate', children: [] }
  parent.push(duplicate)
  try {
    const invalid = await render()
    assert.match(invalid, /项目目录不唯一/)
    assert.doesNotMatch(invalid, /文档总数|项目文件明细/)
    assert.match(invalid, /<button disabled[^>]*>/)
  } finally { parent.splice(parent.indexOf(duplicate), 1) }
  const index = parent.indexOf(folder)
  parent.splice(index, 1)
  try {
    const missing = await render()
    assert.match(missing, /未找到当前项目的文件目录/)
    assert.doesNotMatch(missing, /文档总数|项目文件明细/)
    assert.match(missing, /<button disabled[^>]*>/)
  } finally { parent.splice(index, 0, folder) }
  console.log('Archive scope errors hide metrics and list and disable export')
} finally { await server.close() }
