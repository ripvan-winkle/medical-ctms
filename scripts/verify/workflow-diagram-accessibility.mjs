import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Diagram } = await server.ssrLoadModule('/src/components/project-management/bpmn/BpmnDiagram.vue')
  const app = createSSRApp(Diagram, { nodes: [
    { id: 'first', name: '申请', type: 'userTask', assignee: '${initiator}' },
    { id: 'next', name: '审批', type: 'userTask' }
  ], doneKeys: ['first'], currentActivityId: 'next', state: 'RUNNING' })
  const html = await renderToString(app)
  assert.match(html, /aria-hidden="true"/)
  assert.match(html, /aria-label="流程节点及状态"/)
  assert.match(html, /申请.*申请人.*已通过/)
  assert.match(html, /审批.*用户任务.*进行中/)
  const empty = await renderToString(createSSRApp(Diagram))
  assert.match(empty, /暂无流程节点/)
  console.log('Workflow diagram exposes ordered node names and statuses, and identifies empty diagrams')
} finally { await server.close() }
