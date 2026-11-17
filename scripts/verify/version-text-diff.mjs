import assert from 'node:assert/strict'
import { compareVersionLines } from '../../src/utils/versionTextDiff.js'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'

for (const [oldText, newText] of [['相同', '相同\n新增'], ['相同\n删除', '相同'], ['原文', '修改']]) {
  const { left, right } = compareVersionLines(oldText, newText)
  assert.equal(left.filter(line => line.dirty).length, 1)
  assert.deepEqual(left.map(line => line.dirty), right.map(line => line.dirty))
}
assert.equal(compareVersionLines('相同\n', '相同').left[1].dirty, true)
assert.equal(compareVersionLines('', '').left[0].dirty, false)
assert.equal(compareVersionLines('A', 'A\nB').left[1].empty, true)
assert.equal(compareVersionLines('A\nB', 'A').right[1].empty, true)
const { exportVersionDiffCsv } = await import('../../src/utils/exportVersionDiff.js')
globalThis.document = { createElement: () => ({ click() {} }) }
const previousCreate = URL.createObjectURL, previousRevoke = URL.revokeObjectURL
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => {}
try {
  const csv = exportVersionDiffCsv({ content: { old: '相同', next: '相同\n' } })
  assert.match(csv, /"2","","","是"/)
  const missing = exportVersionDiffCsv({ rows: [{ label: '版本', old: 'V1', next: 'V2', dirty: true }], content: { old: null, next: '有内容' } })
  assert.match(missing, /缺少正文快照/)
  assert.match(missing, /无法比较/)
  assert.doesNotMatch(missing, /"1","","有内容","是"/)
  const guarded = exportVersionDiffCsv({ rows: [{ label: '字段', old: '=SUM(1,2)', next: '@值', dirty: true }] })
  assert.match(guarded, /"'=SUM\(1,2\)","'@值"/)
} finally {
  URL.createObjectURL = previousCreate
  URL.revokeObjectURL = previousRevoke
}
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: VersionDiff } = await server.ssrLoadModule('/src/components/common/VersionDiffDialog.vue')
  const app = createSSRApp(VersionDiff, { modelValue: true, mode: 'text', text: { old: '相同', next: '相同\n新增' } })
  app.config.warnHandler = () => {}
  app.component('ElDialog', { setup(_, { slots }) { return () => h('div', slots.default?.()) } })
  app.component('ElSwitch', { render: () => h('span') })
  const html = await renderToString(app)
  assert.match(html, /正文 1 行不同/, 'text-only comparison reports line changes rather than empty field counts')
  assert.doesNotMatch(html, /共 0 项/)
  assert.match(html, /变化 1 行/)
  assert.match(html, /is-dirty[^>]*>新增/)
  const missingApp = createSSRApp(VersionDiff, { modelValue: true, mode: 'text', text: { old: null, next: '有内容' } })
  missingApp.config.warnHandler = () => {}
  missingApp.component('ElDialog', { setup(_, { slots }) { return () => h('div', slots.default?.()) } })
  missingApp.component('ElSwitch', { render: () => h('span') })
  const missingHtml = await renderToString(missingApp)
  assert.match(missingHtml, /正文无法比较/)
  assert.match(missingHtml, /缺少正文快照，无法比较正文/)
  assert.doesNotMatch(missingHtml, /变化 1 行|两份文件内容无差异/)
} finally {
  await server.close()
}
console.log('Version text diff detects changed, added and removed lines')
