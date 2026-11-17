import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { calcFromGross, calcBudget } from '../../src/data/financeBudget.js'

assert.deepEqual(calcFromGross(103000), { E: 103000, vat: 3000, surcharge: 360, tax: 3360, F: 99640 })
assert.equal(calcBudget(80000, 19640).F, 99640)
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Budget } = await server.ssrLoadModule('/src/components/finance-management/dialogs/FinanceBudgetDialog.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=contract&detail=finance-budget'); await router.isReady()
  const app = createSSRApp(Budget, { modelValue: true, contractAmount: 103000 }); app.config.warnHandler = () => {}; app.use(router)
  const html = await renderToString(app)
  assert.match(html, /含税总额无法确定研究者经费与机构管理费的分配/)
  assert.match(html, /研究者经费<\/span><b[^>]*>—<\/b>/)
  assert.match(html, /机构管理费<\/span><b[^>]*>—<\/b>/)
  assert.match(html, /99,640\.00/)
  console.log('Finance budget gross calculation keeps unspecified allocations unknown')
} finally { await server.close() }
