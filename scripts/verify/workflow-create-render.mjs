import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/WorkflowSection.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=workflow&detail=workflow-create')
  await router.isReady()
  const app = createSSRApp(View)
  app.config.warnHandler = () => {}
  app.component('ElTable', { render: () => h('div') })
  app.use(router)
  const html = await renderToString(app)
  assert.match(html, /workflow-create-page/)
  assert.match(html, /wf-section" style="display:none/, 'the workflow remains mounted while creating')
  console.log('Workflow creation renders as a page while retaining the workflow')
} finally { await server.close() }
