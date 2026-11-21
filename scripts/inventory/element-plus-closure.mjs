import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../../', import.meta.url)
const path = name => fileURLToPath(new URL(name, root))
const read = name => JSON.parse(readFileSync(path(name), 'utf8'))
const docs = 'docs/ctms-element-plus-'
const acceptance = docs + 'acceptance.md'
const ledger = read(docs + 'page-ledger.json')
const frozen = read(docs + 's0-source-counts.json')
const baselineBrowser = read(docs + 'baseline-browser.json')
const byId = new Map(ledger.rows.map(row => [row.id, row]))

// S1 replacements were recovered from the original Styleguide template and
// cross-checked against its frozen S0 template counts.
const styleguide = [
  ['styleguide.auxiliary.host', 'styleguide.auxiliary.host'],
  ['styleguide.overlay.7fed85958dd8', 'styleguide.overlay.94eaac9ef670'],
  ['styleguide.overlay.7898bb9414a5', 'styleguide.overlay.01d0532f6f4f'],
  ['styleguide.exception.d81a3d67fdc7', null],
]

const browserGroups = {
  's1-主题组件与预览': [
    'styleguide.auxiliary.host', 'styleguide.overlay.94eaac9ef670', 'styleguide.overlay.01d0532f6f4f',
    'styleguide.overlay.ce18cb5311fd',
  ],
  's2-三条样板链': [
    'login.route.default', 'hospital-project.view.project', 'hospital-project.detail.project',
    'hospital-project.overlay.table-columns', 'hospital-recruitment.view.screening',
    'hospital-recruitment.detail.recruitment-prescreen', 'hospital-recruitment.detail.prescreen-record-facts',
    'hospital-recruitment.view.prescreen-replay', 'workspace-workbench.route.default',
  ],
  's3-b-项目管理与准备': [
    'hospital-project.view.intention', 'hospital-project.view.application', 'hospital-project.view.approval',
    'hospital-project.view.certificate', 'hospital-project.view.workflow', 'hospital-project.view.formDesign',
    'hospital-project.view.report', 'workspace-startup.view.institution-review', 'workspace-startup.view.ethics-review',
    'workspace-startup.view.contract-budget', 'workspace-startup.view.startup-prep', 'workspace-startup.view.audit',
    'workspace-meeting.route.default',
  ],
  's3-c-招募与试验执行': [
    'workspace-recruitment.view.overview', 'workspace-recruitment.detail.recruitment-handoff',
    'workspace-subject.detail.subject', 'workspace-visit.detail.visit-record', 'workspace-visit.detail.visit-unplanned',
    'workspace-followup.detail.followup-task-create', 'workspace-followup.detail.followup-plan-edit',
  ],
  's3-e-监督与收尾': ['hospital-my.detail.quality'],
  's3-f-独立入口与横向能力': [
    'activate.route.default', 'shell.overlay.table-columns', 'shell.overlay.6f1e19027cea',
    'shell.overlay.99d2afc825a8', 'shell.exception.denied', 'shell.exception.unknown',
  ],
}
const evidenceById = new Map()
function addBrowser(id, evidence) {
  assert.ok(byId.has(id), id)
  const entries = evidenceById.get(id) || []
  entries.push(evidence)
  evidenceById.set(id, entries)
}
for (const [anchor, ids] of Object.entries(browserGroups)) {
  for (const id of ids) addBrowser(id, { source: acceptance, anchor, scope: '阶段正式记录的原入口或指定操作' })
}

const verifyGroups = {
  'project-record.mjs': ['hospital-project.detail.project', 'hospital-project.exception.project-detail-missing'],
  'table-config-identity.mjs': ['hospital-project.overlay.table-columns', 'shell.overlay.table-columns'],
  'recruitment-prescreen.mjs': ['hospital-recruitment.detail.recruitment-prescreen'],
  'prescreen-draft.mjs': ['hospital-recruitment.detail.recruitment-prescreen', 'hospital-recruitment.view.prescreen-replay'],
  'prescreen-facts.mjs': ['hospital-recruitment.detail.prescreen-record-facts'],
  'recruitment-handoff.mjs': ['workspace-recruitment.detail.recruitment-handoff'],
  'hospital-inventory-warning-demo.mjs': ['hospital-drug-batch.view.warning', 'hospital-drug-batch.local.dafa0bfa33f8'],
  'dispensing-strategy-demo.mjs': ['hospital-drug-batch.detail.strategy-demo', 'workspace-drug.detail.strategy-demo'],
  'finance-overview-drilldown.mjs': ['hospital-finance-overview.route.default'],
  'quality-task-editor-render.mjs': ['workspace-quality.detail.quality-task-edit'],
  'remote-access.mjs': ['workspace-remote.view.medical'],
  'remote-finding-render.mjs': ['workspace-remote.detail.remote-visit'],
  'remote-review-render.mjs': ['workspace-remote.detail.remote-visit'],
  'sample-import-render.mjs': ['workspace-sample.detail.sample-import', 'workspace-sample.detail.sample-operation'],
  'document-single-upload-render.mjs': ['workspace-document.detail.document-upload', 'workspace-document.detail.document-versions'],
  'closing-drug-evidence.mjs': ['workspace-closing.view.stage'],
  'notification-navigation.mjs': ['shell.overlay.99d2afc825a8'],
  'role-transition.mjs': ['shell.exception.denied', 'shell.overlay.6f1e19027cea'],
}
const autoById = new Map()
for (const [file, ids] of Object.entries(verifyGroups)) {
  const source = 'scripts/verify/' + file
  assert.ok(existsSync(path(source)), source)
  for (const id of ids) {
    assert.ok(byId.has(id), id)
    autoById.set(id, [...(autoById.get(id) || []), source])
  }
}

const stageLinks = {
  A: 's3-a-全院工作区', B: 's3-b-项目管理与准备', C: 's3-c-招募与试验执行',
  D: 's3-d-药品样本与财务', E: 's3-e-监督与收尾', F: 's3-f-独立入口与横向能力',
}
const mappings = []
for (const [baselineId, currentId] of styleguide) mappings.push({
  phase: 'S1', baselineId, currentId,
  disposition: currentId ? 'retained-or-replaced' : 'retired-example',
  note: currentId ? '预览入口或原浮层页型由现行 Styleguide 承接。' : '旧 Styleguide 的固定空态小样已退出，实际业务空态与无数据状态在应用内验收。',
})
for (const row of ledger.rows.filter(row => row.package === 'S2')) mappings.push({
  phase: 'S2', baselineId: row.id, currentId: row.id, disposition: 'retained',
})
for (const [letter, anchor] of Object.entries(stageLinks)) {
  const phase = 'S3-' + letter
  const stage = read(docs + phase.toLowerCase() + '-coverage.json')
  assert.equal(stage.rows.length, frozen.totals.byPackage[phase], phase)
  for (const row of stage.rows) {
    if (/^实际复验|^Lead 独立实测|^Ego Lite 1440/.test(row.browser)) {
      addBrowser(row.currentId, { source: acceptance, anchor, scope: row.browser, from: row.baselineId })
    }
    mappings.push({
      phase, baselineId: row.baselineId, currentId: row.currentId, disposition: row.currentId === row.baselineId ? 'retained' : 'replaced-or-merged',
      note: row.classification,
    })
  }
}

const finalEvidencePath = docs + 's4-owner-browser.json'
const finalById = new Map()
function addFinal(id, scope, note) {
  assert.ok(byId.has(id), id)
  finalById.set(id, [...(finalById.get(id) || []), { scope, source: finalEvidencePath, note }])
}
let redirectEvidence = []
if (existsSync(path(finalEvidencePath))) {
  const browser = read(finalEvidencePath)
  const exact = browser.rows.filter(row => row.requested === row.resolved).length
  assert.equal(browser.rows.length, browser.outcome.openingKeys)
  assert.equal(browser.rows.length, browser.outcome.visible)
  assert.equal(browser.rows.length, browser.outcome.noOuterOverflow)
  assert.equal(exact, browser.outcome.exactHashes)
  assert.equal(browser.rows.length - exact, browser.outcome.originalFallback)
  assert.equal(new Set(browser.rows.map(row => row.id)).size, browser.rows.length)
  for (const row of browser.rows) {
    addFinal(row.id, row.requested === row.resolved ? 'entry' : 'fallback', `${row.requested} → ${row.resolved}，1440／390 px`)
  }
  for (const id of browser.accountRows) addFinal(id, 'entry', '独立浏览器核对认证入口或子状态。')
  redirectEvidence = browser.aliasKeys
  const exercisedRedirects = redirectEvidence.map(row => row.path.replace(/^\/workspace\/[^/]+$/, '/workspace/:projectId'))
  assert.deepEqual(exercisedRedirects.sort(), ledger.redirects.map(row => row.path).sort())
  const interview = {
    'workspace-startup.view.institution-review': '001 立项与伦理链中的院内立项证据。',
    'workspace-startup.view.ethics-review': '001 伦理证据与进入启动的回程。',
    'workspace-startup.view.contract-budget': '001 财务主合同进入启动的证据路径。',
    'workspace-startup.view.startup-prep': '001 启动快照从同一项目证据打开。',
    'hospital-recruitment.detail.recruitment-prescreen': '规则确认后 5／8／7，调整年龄后 6／6／8。',
    'hospital-recruitment.detail.prescreen-record-facts': '固定来源错误，保留病例原文和人工证据。',
    'workspace-recruitment.detail.recruitment-handoff': '001 的 CRC 到 PI 交接。',
    'workspace-closing.view.stage': '001 关中心阻断依然生效。',
  }
  for (const [id, note] of Object.entries(interview)) addFinal(id, 'interaction', note)
}

const mappedCurrent = new Set()
for (const row of mappings) {
  if (!row.currentId) continue
  assert.ok(byId.has(row.currentId), row.currentId)
  mappedCurrent.add(row.currentId)
}
assert.equal(new Set(mappings.map(row => row.baselineId)).size, frozen.totals.rows)
assert.equal(mappings.length, frozen.totals.rows)
for (const [phase, total] of Object.entries(frozen.totals.byPackage)) {
  assert.equal(mappings.filter(row => row.phase === phase).length, total, phase)
}

const entries = ledger.rows.map(row => ({
  id: row.id,
  package: row.package,
  kind: row.kind,
  route: row.route,
  type: row.coverageType,
  entry: row.entry,
  currentDisposition: mappedCurrent.has(row.id) ? 'baseline-mapping' : 'added-anchor',
  stageBrowser: evidenceById.get(row.id) || [],
  finalBrowser: finalById.get(row.id) || [],
  automated: autoById.get(row.id) || [],
}))
const s0Independent = mappings.filter(row => (baselineBrowser[row.baselineId] || [])
  .some(item => item.type.startsWith('independent-')))
const totals = {
  baselineContexts: mappings.length,
  baselineWithCurrentMapping: mappings.filter(row => row.currentId).length,
  baselineRetired: mappings.filter(row => !row.currentId).length,
  distinctCurrentIdsMappedFromBaseline: mappedCurrent.size,
  currentContexts: entries.length,
  sourceSurfaceKeys: ledger.totals.sourceSurfaceKeys,
  currentAdditionalAnchors: entries.filter(row => row.currentDisposition === 'added-anchor').length,
  s0IndependentLinked: s0Independent.length,
  stageBrowserLinked: entries.filter(row => row.stageBrowser.length).length,
  finalBrowserEntryLinked: entries.filter(row => row.finalBrowser.some(item => item.scope === 'entry')).length,
  finalBrowserFallbackLinked: entries.filter(row => row.finalBrowser.some(item => item.scope === 'fallback')).length,
  redirectBrowserLinked: redirectEvidence.length,
  finalBrowserInteractionLinked: entries.filter(row => row.finalBrowser.some(item => item.scope === 'interaction')).length,
  automatedLinked: entries.filter(row => row.automated.length).length,
  strongestEvidence: {
    finalBrowser: entries.filter(row => row.finalBrowser.length).length,
    stageBrowserOnly: entries.filter(row => !row.finalBrowser.length && row.stageBrowser.length).length,
    automatedOnly: entries.filter(row => !row.finalBrowser.length && !row.stageBrowser.length && row.automated.length).length,
    sourceOnly: entries.filter(row => !row.finalBrowser.length && !row.stageBrowser.length && !row.automated.length).length,
  },
}
assert.equal(Object.values(totals.strongestEvidence).reduce((sum, count) => sum + count, 0), entries.length)
const nativeReason = file => {
  if (/MainLayout\.vue$|AppTopBar\.vue$|Menu\.vue$|RemoteMonitoringAccessPlatform\.vue$/.test(file)) {
    return '路由导航、抽屉焦点与展开状态由共享外壳和各业务菜单维护。'
  }
  if (/Designer(Dialog)?\.vue$/.test(file)) return '设计画布工具、拖放和选中状态保留原组件及键盘输入。'
  if (/Visit(Calendar|Timeline)View\.vue$/.test(file)) return '日历、时间线的网格选择、行展开与访视定位属于图形交互。'
  if (/ReportChart\.vue$/.test(file)) return '报告图块内的只读数据表保留原生表格语义及键盘滚动。'
  throw new Error('Native controls without disposition: ' + file)
}
const retainedNative = ledger.templateSources.filter(row => Object.keys(row.native).length)
  .map(row => ({ source: row.file, counts: row.native, reason: nativeReason(row.file) }))
const residualStyles = ledger.cssSources.map(row => ({
  source: row.file, block: row.block, scope: row.scope, rules: row.rules,
  halfPixelFontSizes: row.halfPixelFontSizes, skins: row.skins, important: row.important,
}))
const output = JSON.stringify({ totals, baseline: mappings, current: entries, redirectEvidence, retainedNative, residualStyles }, null, 2) + '\n'
const file = path(docs + 's4-coverage.json')
if (process.argv.includes('--check')) assert.equal(readFileSync(file, 'utf8'), output, 'S4 coverage needs regeneration')
else writeFileSync(file, output)
console.log(JSON.stringify(totals, null, 2))
