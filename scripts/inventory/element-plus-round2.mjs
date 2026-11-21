import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const doc = name => 'docs/' + name + '.json'
const ledger = read(doc('ctms-element-plus-page-ledger'))
const closure = read(doc('ctms-element-plus-s4-coverage'))
const first = read(doc('ctms-owner-ui-dev-recheck-branches'))
const original = read(doc('ctms-element-plus-s4-owner-browser'))
const round2 = read(doc('ctms-s4-round2-lead-text'))
const actions = read(doc('ctms-owner-ui-semantic-actions'))
const rowsById = new Map(ledger.rows.map(row => [row.id, row]))
const firstIds = new Set(first.rows.map(row => row.id))
const targets = closure.current.filter(row => !row.finalBrowser.length && !row.stageBrowser.length && !row.automated.length && !firstIds.has(row.id))
assert.equal(targets.length, 572)
assert.equal(new Set(targets.map(row => row.id)).size, 572)
assert.equal(targets.filter(row => row.kind === 'overlay').length, 151)
assert.equal(firstIds.size, 87)

const leadActionsPath = doc('ctms-s4-round2-lead-overlays')
const leadActions = read(leadActionsPath)
assert.equal(leadActions.asset, round2.assets.js)
const leadOpenings = leadActions.entries.map(entry => ({
  ...entry, source: leadActionsPath, asset: leadActions.asset,
  role: entry.id === 'workspace-remote.overlay.014e0f0c6b12' ? '系统管理员进入模拟 CRA 授权视角' : leadActions.role
}))
const sampledEntriesPath = doc('ctms-s4-entry-lead-observations')
const sampledEntries = read(sampledEntriesPath)
assert.equal(sampledEntries.asset, round2.assets.js)
const normalizedMeetingOpenings = new Map([
  ['workspace-meeting.local.990057f1e055', 'workspace-meeting.detail.meeting-create'],
  ['workspace-meeting.local.f6cbc2898999', 'workspace-meeting.detail.meeting']
])
const openingProof = new Map([...leadOpenings, ...sampledEntries.normal.map(entry => ({
  ...entry, id: normalizedMeetingOpenings.get(entry.id) ?? entry.id, sourceId: entry.id,
  start: entry.source, source: sampledEntriesPath, asset: sampledEntries.asset,
  role: sampledEntries.role, widths: sampledEntries.widths
}))].map(evidence => [evidence.id, [evidence]]))
const thresholdActionsPath = doc('ctms-owner-ui-threshold-browser')
const thresholdActions = read(thresholdActionsPath)
const leadThresholdPath = doc('ctms-s4-entry-lead-threshold')
const leadThreshold = read(leadThresholdPath)
assert.deepEqual(leadThreshold.assets, thresholdActions.assets)
for (const entry of leadThreshold.entries) {
  openingProof.set(entry.id, [{
    ...entry, source: leadThresholdPath, asset: leadThreshold.assets.js,
    guards: entry.id.startsWith('workspace-') ? leadThreshold.guards : []
  }])
}
for (const entry of thresholdActions.entries.filter(row => row.ok)) {
  const items = openingProof.get(entry.id) ?? []
  items.push({ ...entry, start: entry.source, source: thresholdActionsPath, asset: thresholdActions.assets.js })
  openingProof.set(entry.id, items)
}
const leadAdditionalPath = doc('ctms-s4-entry-lead-additional')
const leadAdditional = read(leadAdditionalPath)
assert.deepEqual(leadAdditional.assets, thresholdActions.assets)
for (const entry of leadAdditional.entries.filter(row => row.ok)) {
  assert.ok(rowsById.has(entry.id), entry.id)
  const items = openingProof.get(entry.id) ?? []
  items.push({ ...entry, start: entry.source, source: leadAdditionalPath, asset: leadAdditional.assets.js })
  openingProof.set(entry.id, items)
}
const messageBoxProofPath = doc('ctms-s4-message-box-fix-browser')
const messageBoxProof = read(messageBoxProofPath)
const messageBoxAssetsPath = doc('ctms-s4-message-box-fix-assets')
const messageBoxAssets = read(messageBoxAssetsPath)
const finalLeadBuild = leadAdditional.finalAsset
assert.equal(finalLeadBuild.js, messageBoxAssets.rows.find(row => row.type === 'app.js')?.file)
assert.equal(finalLeadBuild.sharedCss, messageBoxAssets.rows.find(row => row.type === 'FormRenderer.css')?.file)
const sourceRuntime = leadAdditional.sourceRuntime
for (const [file, digest] of Object.entries(sourceRuntime.sourceSha256)) {
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), digest, file)
}
for (const [entries, asset] of [
  [leadAdditional.finalAssetEntries, finalLeadBuild.js],
  [sourceRuntime.entries, sourceRuntime.mode]
]) {
  for (const entry of entries) {
    assert.ok(entry.ok && rowsById.has(entry.id), entry.id)
    const items = openingProof.get(entry.id) ?? []
    items.push({ ...entry, start: entry.source, source: leadAdditionalPath, asset })
    openingProof.set(entry.id, items)
  }
}
assert.equal(messageBoxAssets.rows.find(row => row.type === 'app.js')?.file, messageBoxProof.asset)
assert.equal(messageBoxProof.rows.length, 4)
for (const entry of messageBoxProof.rows) {
  assert.ok(entry.ok && entry.back === entry.source && entry.measure.root === entry.width, entry.id)
  const items = openingProof.get(entry.id) ?? []
  items.push({ ...entry, start: entry.source, source: messageBoxProofPath, asset: messageBoxProof.asset })
  openingProof.set(entry.id, items)
}
const leadMessagePath = doc('ctms-s4-entry-lead-message-repair')
const leadMessage = read(leadMessagePath)
assert.equal(leadMessage.assets.js, messageBoxProof.asset)
assert.ok(leadMessage.entries.every(entry => entry.ok && entry.returnState.hash === entry.hash))
const retiredLogIds = new Set(leadAdditional.contextUnreachable.ids)
assert.equal(retiredLogIds.size, 2)
assert.ok(leadAdditional.contextUnreachable.runtime.every(row =>
  row.detail.hash.includes('detail=platform-log&record=PL-001') && row.detail.visibleModal === 0))
const errorActionsPath = doc('ctms-s4-round2-lead-errors')
const errorActions = read(errorActionsPath)
assert.equal(errorActions.asset, round2.assets.js)
const errorProof = new Map(errorActions.entries.map(entry => [entry.id, {
  ...entry, source: errorActionsPath, asset: errorActions.asset,
  role: errorActions.role, viewport: errorActions.viewport, condition: errorActions.condition
}]))
const wrappersOpenedFromUi = new Map([
  ['workspace-startup.local.614015bd7521', 'workspace-startup.detail.startup-design-versions'],
  ['workspace-startup.local.9f24a5dd95fd', 'workspace-startup.detail.startup-team-create'],
  ['workspace-startup.local.799174942615', 'workspace-startup.detail.startup-personnel-create'],
  ['workspace-startup.local.064d21c7cadd', 'workspace-startup.detail.startup-institution-approval'],
  ['workspace-startup.local.62450958a85c', 'workspace-startup.detail.startup-ethics-approval'],
  ['workspace-startup.local.1662f84f26fb', 'workspace-startup.detail.startup-hgrac-approval'],
  ['workspace-startup.local.8f00f3869e17', 'workspace-startup.detail.startup-contract'],
  ['workspace-quality.local.531a839848d0', 'workspace-quality.detail.quality-task-edit'],
  ['workspace-quality.local.2efa794202d2', 'workspace-quality.detail.quality-issue'],
  ['workspace-remote.local.b6fde7b083c4', 'workspace-remote.detail.remote-visit-create'],
  ['workspace-recruitment.local.29591083e1f8', 'workspace-recruitment.detail.recruitment-review'],
  ['workspace-sample.local.81e415ca8738', 'workspace-sample.detail.sample-new'],
  ['workspace-sample.local.61077c042b0c', 'workspace-sample.detail.sample-import'],
  ['workspace-drug.local.42bb8d910995', 'workspace-drug.detail.drug-packaging-edit'],
  ['workspace-drug.local.f6b2c6f877eb', 'workspace-drug.detail.drug-blinding-edit'],
  ['workspace-drug.local.d4bec1596a4a', 'workspace-drug.detail.project-drug-edit']
])
const observedWrappers = new Map()
for (const action of actions.filter(row => row.ok)) {
  assert.ok(rowsById.has(action.id), action.id)
  const wrapperTarget = wrappersOpenedFromUi.get(action.id)
  const detail = wrapperTarget?.split('.').at(-1)
  const query = new URLSearchParams(action.hash?.split('?')[1])
  const canonical = wrapperTarget && rowsById.has(wrapperTarget) && query.get('detail') === detail
  const id = canonical ? wrapperTarget : action.id
  assert.ok(rowsById.has(id), id)
  if (canonical) observedWrappers.set(action.id, id)
  const items = openingProof.get(id) ?? []
  items.push({ ...action, source: doc('ctms-owner-ui-semantic-actions'), start: action.source, asset: action.asset ?? round2.assets.js })
  openingProof.set(id, items)
}


const verifiedParents = [
  ['workspace-quality.detail.audit-workbench', 'workspace-quality.tab.b24c20417e98', 'detail=audit-workbench'],
  ['workspace-remote.detail.remote-visit', 'workspace-remote.tab.464d5c6721ce', 'detail=remote-visit'],
  ['workspace-subject.detail.subject-edit', 'workspace-subject.overlay.45267070c503', 'detail=subject-edit']
]
for (const [id, tab, requiredQuery] of verifiedParents) {
  const samples = (openingProof.get(tab) ?? []).filter(proof => proof.hash?.includes(requiredQuery))
  if (samples.length) openingProof.set(id, samples.map(sample => ({ ...sample, fromTab: tab })))
}

const aliases = new Map()
function sameState(destination, explanation, ...ids) {
  assert.ok(rowsById.has(destination), destination)
  for (const id of ids) aliases.set(id, { destination, explanation })
}
for (const [wrapper, target] of observedWrappers) {
  sameState(target, '正常点击命中此详情参数及实际内容。源码框架和业务详情共用同一已进入表面。', wrapper)
}
if (openingProof.has('hospital-recruitment.detail.recruitment-review')) {
  const proof = openingProof.get('hospital-recruitment.detail.recruitment-review')
  assert.ok(proof.some(entry => entry.detail?.shown?.includes('逐条入排判定')))
  sameState('hospital-recruitment.detail.recruitment-review', '全院未归属候选详情点击一次，实际渲染详情框架和逐条判定组件。',
    'hospital-recruitment.local.29591083e1f8', 'hospital-recruitment.local.5f154062d8c5')
}
sameState('hospital-project.detail.application-detail', 'applicationDetailOpen 由该详情参数打开。同一点击证据同时呈现框架和带 APP-260903-01 的详情内容。',
  'hospital-project.local.bdf30fffbd10', 'hospital-project.local.26f28a4855ad')
sameState('hospital-project.detail.intention-review', '材料与详情点击后同一页显示评审详情，且无 evaluate、materials 或 materialVersion 子状态。',
  'hospital-project.local.d8f09c01d6af')
sameState('hospital-project.detail.project-document', '详情点击证据含资料详情及「项目立项申请表」，同时命中 detailVisible 与有效 detailRow。',
  'hospital-project.local.0ed74bbeeae0', 'hospital-project.local.8a08160f3bac')
sameState('hospital-project.detail.workflow-create', '新建流程后的主区标题与表单证明 createVisible 与 createAvailable 对应的同一页面状态。',
  'hospital-project.local.0f42a15b7a44', 'hospital-project.local.9b84f9b68e36')
sameState('workspace-startup.overlay.5f37fb0c2b21', '打开归档文件后，同一按钮设置 previewVisible、previewRow，其项目文件范围有效，共用预览实际显示所选方案名。',
  'workspace-startup.local.8fc16efac71f')
sameState('workspace-meeting.detail.meeting-create', 'createVisible 直接对应 detail=meeting-create；实际显示含 11 项的新建会议表单。',
  'workspace-meeting.local.990057f1e055')
sameState('workspace-meeting.detail.meeting', 'detailVisible 直接对应 detail=meeting；同一按钮打开 MT-2026-003 的详情。',
  'workspace-meeting.local.f6cbc2898999')
sameState('hospital-project.detail.project', '项目详情 PageFrame 内挂载有效 ProjectDetailPanel，正常项目详情已独立实开。',
  'hospital-project.local.fa044ca37c82', 'hospital-project.local.42186375aa67')
sameState('hospital-project.detail.approval-task', '审批任务实际打开后由 detailOpen 渲染审批详情 PageFrame。',
  'hospital-project.local.6303e44491ae')
sameState('hospital-project.detail.report-designer', '设计报表地址进入 designerVisible，按钮打开时有效 designerContext 渲染同一页面内设计器。',
  'hospital-project.local.7ac9c977b006', 'hospital-project.local.0c49c85714ba')
sameState('hospital-drug-dictionary.detail.dictionary-detail', '药品字典已从记录正常进入详情，detailOpen 是详情 PageFrame 的唯一外层条件。',
  'hospital-drug-dictionary.local.c1bee67907e2')
sameState('hospital-drug-dictionary.detail.dictionary-edit', '已从药品字典记录进入编辑，editorOpen 是编辑 PageFrame 的唯一外层条件。',
  'hospital-drug-dictionary.local.70d7b44cf649')
for (const [detail, local] of [
  ['startup-design-edit','385ff0c765bb'], ['startup-protocol-create','84802bb588bb'],
  ['startup-institution-create','b02f846d4ff5'], ['startup-ethics-create','98505422578d'],
  ['startup-contract-create','ff90147ac134'], ['startup-hgrac-create','91f119aa26fd']
]) {
  sameState('workspace-startup.detail.' + detail, '本组件的打开条件精确匹配 detail=' + detail + '，正常入口已经呈现该编辑器。',
    'workspace-startup.local.' + local)
}
sameState('workspace-subject.detail.subject', '正常打开 S001-018；detailOpen 容器、detailSubject 对象以及 page=true 的档案内容同属此次详情。',
  'workspace-subject.local.129bdea66550', 'workspace-subject.local.3503ad29e067', 'workspace-subject.local.9d37cd13122d')
sameState('workspace-subject.detail.enrollment-plan-edit', '正常打开计划编辑，命中 editOpen 对应的同一页面。',
  'workspace-subject.local.3cd738b0e89c')
sameState('workspace-visit.detail.visit-record', '访视记录实际进入 detailOpen 和 detailMounted，对应一个业务记录内页。',
  'workspace-visit.local.1a582e80bfb0', 'workspace-visit.local.85bf18a354d7')
sameState('workspace-visit.detail.visit-plan-import', '方案导入编辑器已实际打开并选中 EDC／HIS 页签，满足 importOpen 与可用导入上下文。',
  'workspace-visit.local.0610f58e588e')
sameState('workspace-visit.detail.visit-version', '访视版本编辑器已实际打开并选中版本页签，满足 versionOpen 与可用版本上下文。',
  'workspace-visit.local.73bf1d8a99a0')
sameState('workspace-drug.detail.strategy-demo', '实际点击 001 药品总览的策略演示，overview 与 strategyVisible 同时命中。',
  'workspace-drug.local.f1f576558bb1')
sameState('workspace-drug.detail.drug', '药品记录实际详情内以 page=true 挂载有效 detailDrug。',
  'workspace-drug.local.65d2c2c51303', 'workspace-drug.local.39891b0a5f60', 'workspace-drug.local.4e7dace48974')
sameState('workspace-finance.detail.finance-contract', '001 主合同正常下钻后实际显示合同详情，contractDetailOpen 和 detailContract 是同一记录的外层与内层。',
  'workspace-finance.local.640c2071475c', 'workspace-finance.local.a18a47e58e5a')
sameState('workspace-finance.detail.finance-approval', '审批详情的 detailOpen 容器已通过具名审批入口实测。',
  'workspace-finance.local.47927b88256d')
sameState('workspace-quality.detail.quality', '正常质控任务详情使用 detailTask，以及 page=true 的同一详情容器。',
  'workspace-quality.local.7225c6bada15', 'workspace-quality.local.7eaac3e1aa23')
sameState('workspace-remote.detail.remote-visit', '进入远程监查工作台后四个实际页签均在 detailOpen 页面内挂载。',
  'workspace-remote.local.764328cf596d')
sameState('workspace-safety.detail.safety', '已从 SAE 正常进入事件详情，detailEvent 与 page=true 是同一安全事件内容。',
  'workspace-safety.local.f6905c812695', 'workspace-safety.local.704cafe00143', 'workspace-safety.local.4eaa67e9d531')
sameState('workspace-safety.detail.safety-event-edit', '已正常打开安全事件登记且实际出现表单，命中 formVisible 与 editorMounted。',
  'workspace-safety.local.31ef5ffaede0')

sameState('workspace-recruitment.detail.recruitment-review', '实际点击 REC-20260902-001，与可用患者和条件组共同挂载项目候选判定。',
  'workspace-recruitment.local.5f154062d8c5')
sameState('hospital-project.detail.approval-task', '项目审批正常入口的 ApprovalDrawer 明确 page=true，动态根节点为同一审批详情的 section。',
  'hospital-project.local.29c745c2cce7')
sameState('workspace-subject.detail.subject-edit', '从正常档案修改进入有效表单，实际打开电子签名时其父级仍是同一 subject-edit 页面。',
  'workspace-subject.local.1a2579a98ff6')
sameState('workspace-finance.view.contract', '合同列表实测显示记录和「经费预算与税费」，通过 validScope 与 openedMenu 条件的同一合同主视图。',
  'workspace-finance.local.c1173db1b38b')
sameState('workspace-remote.view.overview', '远程总览连续视图实测与本节 activeMenu===overview 分支一致。',
  'workspace-remote.local.7461f70a96dc')
sameState('workspace-safety.detail.safety-template', '实际点击 RPT-SUSAR-CIOMS 设计按钮显示设计器及同一记录；组件依 designerContext 挂载。',
  'workspace-safety.local.598ad320c439')
const crossModuleTargets = new Map([
  ['hospital-org-overview.detail.project', 'hospital-project.detail.project'],
  ['hospital-project.detail.finance-contract', 'workspace-finance.detail.finance-contract'],
  ['workspace-startup.detail.finance-contract', 'workspace-finance.detail.finance-contract']
])


// An observed route is an equivalent only when its own view value is the current
// predicate, its other guards are closed-state guards, and the component is the
// default branch selected by those conditions.
const snapshots = new Map(original.rows.filter(row => row.requested === row.resolved).map(row => [row.id, row]))
const known = new Map()
for (const row of closure.current) {
  const present = [...row.finalBrowser.filter(proof => proof.scope !== 'fallback'), ...row.stageBrowser]
  if (present.length) known.set(row.id, present)
}
for (const row of first.rows.filter(row => row.disposition === 'dev-browser')) {
  const proof = row.browser.filter(sample => sample.ok && sample.headings.length)
  assert.ok(proof.length, row.id)
  known.set(row.id, proof.map(sample => ({ ...sample, source: doc('ctms-owner-ui-dev-recheck-actions'), start: sample.source })))
}
for (const [id, proof] of openingProof) known.set(id, proof)

const visibleMainViews = new Map(round2.rows.filter(row => row.hash === row.requested && Object.keys(row.sizes).length)
  .map(row => [row.requested, row]))
const defaultViewGuards = new Set([
  'openedMenu === activeMenu', 'openedMenu === activeKey', 'scopeOpened', 'validProject',
  'validScope', 'menuAccessible', 'hasOpenedProject', "activeMenu !== 'activity'"
])
function viewAlias(row) {
  if (row.kind !== 'local' || !row.anchor?.condition || row.anchor.binding) return null
  const clauses = row.anchor.condition.split(/ → | && /)
  const viewClause = /^(?:activeKey|activeMenu|activeView) === ['"]([\w-]+)['"]$/
  const names = new Set(clauses.map(clause => clause.match(viewClause)?.[1]).filter(Boolean))
  if (names.size !== 1 || clauses.some(clause => !viewClause.test(clause) && !/^!\w+$/.test(clause) && !defaultViewGuards.has(clause))) return null

  const [view] = names
  const id = row.id.split('.')[0] + '.view.' + view
  const open = snapshots.get(id)
  const target = rowsById.get(id)
  if (!open || target?.route !== row.route || !target.owners.includes(row.anchor.file)) return null
  const params = new URLSearchParams(open.resolved.split('?')[1])
  if (params.get('view') !== view || [...params.keys()].some(key => key !== 'view')) return null
  const extended = clauses.some(clause => defaultViewGuards.has(clause))
  if (extended && !visibleMainViews.has(open.resolved)) return null
  return {
    destination: id,
    explanation: '同一路由组件按 view=' + view + ' 挂载该内容。精确地址的主区已有实际进入证据，源码中的有效项目、已打开菜单及详情关闭条件只控制本视图的挂载，不产生独立入口。',
    ...(extended ? { observedMainView: open.resolved, guards: clauses, observationSource: doc('ctms-s4-round2-lead-text') } : {})
  }
}

const sources = new Map()
function source(file) {
  if (sources.has(file)) return sources.get(file)
  const input = readFileSync(file, 'utf8')
  const lines = input.split('\n')
  const nodes = new Map()
  if (file.endsWith('.vue')) {
    const { descriptor } = parse(input, { filename: file })
    const visit = (node, ancestors = [], preceding = null) => {
      if (node.type !== 1 && node.type !== 0) return
      if (node.type === 1) {
        const sameLine = nodes.get(node.loc.start.line) ?? []
        sameLine.push({ node, ancestors, preceding })
        nodes.set(node.loc.start.line, sameLine)
      }
      let previousElement
      for (const child of node.children ?? []) {
        visit(child, node.type === 1 ? [...ancestors, node] : ancestors, previousElement)
        if (child.type === 1) previousElement = child
      }
    }
    if (descriptor.template?.ast) visit(descriptor.template.ast)
  }
  const result = { lines, nodes }
  sources.set(file, result)
  return result
}
const displayContainerTags = new Set(['PageFrame', 'CreateRecordPage', 'el-dialog', 'el-drawer', 'el-tab-pane'])
const anchoredSurfaces = new Map()
for (const row of ledger.rows) {
  if (!row.anchor?.tag || !displayContainerTags.has(row.anchor.tag)) continue
  anchoredSurfaces.set([row.route, row.anchor.file, row.anchor.line, row.anchor.tag].join('|'), row)
}
const verificationRunner = readFileSync('scripts/verify/run-all.cjs', 'utf8')
const testedStates = new Map([
  ['hospital-project.exception.5a2588c38b0f', ['project-document-history-render', '资料详情或版本历史的无效编号、重复、跨项目与无权分支']],
  ['hospital-project.exception.687a54135f37', ['project-document-history-render', '资料详情或版本历史的无效编号、重复、跨项目与无权分支']],
  ['workspace-followup.exception.635a27c8b904', ['followup-task-create-render', '新建随访任务时项目无效、权限关停及 CRA 拒绝']],
  ['workspace-finance.exception.5bb60aa7f4bb', ['finance-approval-render', '审批记录缺失、重复、项目不匹配以及无权访问']],
  ['workspace-quality.exception.5960eaebc919', ['quality-task-editor-render', '项目或角色无权编辑质控任务']],
  ['workspace-quality.exception.6c88ad462e53', ['audit-capa-route-render', 'CAPA 发现项不唯一、关闭或越权']],
  ['workspace-quality.exception.9f473e11cfc0', ['audit-capa-route-render', 'CAPA 复验记录或发现项无效']],
  ['workspace-remote.exception.a177204c4fd5', ['remote-review-render', '无有效监查范围时安全查阅回退']],
  ['workspace-document.exception.09bbe7625b34', ['document-single-upload-render', '文档版本记录无效或跨项目回退']]
])
const historicalActions = new Map([
  ['workspace-closing', '关中心样本 DEMO-CLOSE-02 缺少清点及发放证据；需要按状态分别触发提交或处理动作。'],
  ['workspace-remote', '项目 001 需使用合成授权、切到对应远程角色并定位当前获准的记录；项目 003 作为权限失效对照。'],
  ['workspace-document', '项目 001 需选择可见目录和未锁定的合成文件，再在具目录操作权限的角色下触发。']
])
function scopedHost(out, row, file, ancestorNodes) {
  for (const node of [...ancestorNodes].reverse()) {
    const exact = anchoredSurfaces.get([row.route, file, node.loc.start.line, node.tag].join('|'))
    if (exact) {
      const target = aliases.get(exact.id)?.destination ?? viewAlias(exact)?.destination ?? exact.id
      return { ...out, target, ownerSurface: surfaceOf(target), placement: { file, line: node.loc.start.line, tag: node.tag } }
    }
    const predicate = node.props.find(prop => prop.type === 7 && ['if', 'else-if'].includes(prop.name))?.exp?.content
    const prefix = row.id.split('.')[0]
    const view = predicate?.match(/^(?:activeKey|activeMenu|activeView) === ['"]([\w-]+)['"]$/)?.[1]
    let target = view && `${prefix}.view.${view}`
    if (!target && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(predicate ?? '')) {
      const pattern = new RegExp(`^const ${predicate} = computed\\(\\(\\) => route\\.query\\.detail === ['"]([\\w-]+)['"]\\)$`)
      for (const line of source(file).lines) {
        const detail = line.trim().match(pattern)?.[1]
        if (!detail) continue
        const id = `${prefix}.detail.${detail}`
        if (rowsById.get(id)?.surface === `${file}:detail=${detail}`) target = id
        break
      }
    }
    if (target && rowsById.get(target)?.route === row.route) {
      return { ...out, target, ownerSurface: surfaceOf(target), placement: { file, line: node.loc.start.line, tag: node.tag, predicate } }
    }
  }
  return null
}
function calledWithin(row, anchor, marker) {
  if (!anchor?.file || !row.owners.includes(anchor.file)) return null
  let child = anchor.file
  const callsites = []
  const parentFiles = row.owners.slice(0, row.owners.indexOf(child)).reverse()
  for (const parent of parentFiles) {
    const basename = child.split('/').at(-1)
    const data = source(parent)
    const importName = data.lines.find(line => line.includes('/' + basename))?.match(/^import\s+(\w+)\s+from /)?.[1]
    if (!importName) return null
    const mounts = [...data.nodes.values()].flat().filter(entry => entry.node.tag === importName)
    if (mounts.length !== 1) return null
    const mount = mounts[0]
    callsites.unshift({ file: parent, line: mount.node.loc.start.line, tag: importName })
    const owner = scopedHost({ marker, callsites }, row, parent, [...mount.ancestors, mount.node])
    if (owner) return owner
    const guardedMount = mount.node.props.some(prop => prop.type === 7 && ['if', 'else-if', 'show'].includes(prop.name))
    if (guardedMount && anchor.containers?.length) return null
    child = parent
  }
  return null
}
const hostBindings = new Map()
function bindHost(place, ...ids) {
  for (const id of ids) {
    assert.ok(rowsById.has(id), id)
    assert.ok(!hostBindings.has(id), id)
    hostBindings.set(id, place)
  }
}
bindHost({ target: 'hospital-institution-templates.route.default', component: 'InstitutionTemplatesView.vue', text: '<FormRenderer :schema="current.schema"' },
  'hospital-institution-templates.exception.e9bb1c382cae')
bindHost({ target: 'hospital-project.view.project', component: 'ProjectManagementView.vue', text: "activeKey === 'project' && visibleMenus" },
  'hospital-project.local.e0697be15baf')
bindHost({ target: 'hospital-project.detail.intention-create', component: 'ProjectManagementView.vue', text: '<IntentionDialog v-if="intentionVisible"' },
  'hospital-project.exception.858b91d0e5dc')
bindHost({ target: 'hospital-project.detail.application-form', component: 'ProjectManagementView.vue', text: '<ApplicationDialog v-if="applicationReady && canOpenApplication"' },
  'hospital-project.local.f374a2f1bb3b')
bindHost({ target: 'hospital-project.detail.project-doc-upload', component: 'ProjectManagementView.vue', text: '<UploadDialog v-if="uploadVisible"' },
  'hospital-project.local.1f5fe74f6e10', 'hospital-project.exception.926592b01cf6')
bindHost({ target: 'hospital-project.tab.d2c1bb5a6fe7', component: 'WorkflowSection.vue', text: 'tab="instances"' },
  'hospital-project.local.4957971aac40', 'hospital-project.local.546672730eb1')
bindHost({ context: 'view={role,user,company,dictionary,message,log}&access-denied', component: 'PlatformSettings.vue', text: 'v-if="!activeAllowed"' },
  'hospital-platform.exception.1b2107146e27')
for (const [scope, root] of [['hospital-drug-batch', 'DrugBatchDispatchView.vue'], ['workspace-drug', 'DrugManagementView.vue']]) {
  bindHost({ target: scope + '.view.receive', component: 'DrugFlowView.vue', text: "flowKey === 'receive'" },
    scope + '.exception.451db15f7899')
  for (const [detail, predicate, id] of [['drug-receive-create','receiveOpen','d6fffca4f7c4'], ['drug-issue','issueOpen','3e6ae4c05f2e'], ['drug-isolate-dispose','disposeOpen','1e7e5ceab4e0']]) {
    bindHost({ target: scope + '.detail.' + detail, component: 'DrugFlowView.vue', text: 'const ' + predicate + ' = ' },
      scope + '.exception.' + id)
  }
  bindHost({ context: 'view={recover,return}&detail=drug-{recover,return}', component: 'DrugFlowView.vue', text: 'const operationOpen = ' }, scope + '.exception.b6ab839e6ef7')
  bindHost({ context: 'view=recover&detail=drug-recover', component: 'DrugFlowView.vue', text: 'recover: DrugRecoverDialog' }, scope + '.local.34daa368e38c')
  bindHost({ target: scope + '.detail.strategy-demo', component: root, text: '<StrategySourcesDemo v-if=' },
    ...['f926c8a52bf9','f78faca50e17','0ecca957d798'].map(id => scope + '.exception.' + id))
}
bindHost({ target: 'hospital-drug-batch.view.warning', component: 'HospitalInventoryWarningDemo.vue', text: 'v-if="!detail"' },
  'hospital-drug-batch.exception.c778478c9b64', 'hospital-drug-batch.exception.020834dfb5d1')
bindHost({ context: 'view=warning&d9scope={project}&d9batch={batch}', component: 'HospitalInventoryWarningDemo.vue', text: 'const detail = ' },
  'hospital-drug-batch.exception.cfd34a037567')
bindHost({ target: 'workspace-subject.detail.subject-edit', component: 'SubjectListView.vue', text: '<SubjectFormDialog v-if="formVisible && editorMounted"' },
  'workspace-subject.exception.63fd8e583ddd')
bindHost({ context: 'view=subjects&consent=review', component: 'SubjectListView.vue', text: '<ConsentVersionDemo v-if="consentVisible && allowed"' },
  'workspace-subject.local.c63704d86a86', 'workspace-subject.exception.a5ab7a65464a')
bindHost({ context: 'view=subjects&consent=review&consentRecord={record}', component: 'ConsentVersionDemo.vue', text: 'const isDetail = ' },
  'workspace-subject.exception.3a6cdcbcb4d7')
bindHost({ target: 'workspace-subject.tab.evidence-overview', component: 'SubjectListView.vue', text: '<ParticipantEvidenceDemo v-if="evidenceVisible && allowed"' },
  'workspace-subject.exception.083d099520d8')
bindHost({ context: 'view=subjects&evidence=overview&evidenceCase={case}&evidenceType={type}&evidenceSource={source}', component: 'ParticipantEvidenceDemo.vue', text: 'const hasSource =' },
  'workspace-subject.exception.a5f51a2ead17')
bindHost({ context: 'view=subjects&evidence=overview&evidenceCase={case}', component: 'ParticipantEvidenceDemo.vue', text: 'const hasCase =' },
  'workspace-subject.exception.0be2bd6f27fb')
bindHost({ target: 'workspace-visit.detail.visit-unplanned', component: 'VisitScheduleView.vue', text: 'v-else-if="unplannedVisible"' },
  'workspace-visit.exception.e97ad735f6ce')
bindHost({ context: 'view=export&detail={sample-export-create,sample-export-review,sample-backup-create}', component: 'SampleExportView.vue', text: '<CreateRecordPage v-if="pageMode && pageContext"' },
  'workspace-sample.exception.ba28630983c0')
bindHost({ context: 'finance&access-denied', component: 'FinanceDisplayTable.vue', text: '!menuAccessible && !contractDetailOpen && !budgetVisible && !entryMode' },
  'workspace-finance.exception.b98a05857c41')
bindHost({ context: 'detail={finance-contract-create,finance-income-create,finance-expense-create}', component: 'FinanceDisplayTable.vue', text: 'v-if="entryMode && !entryContext"' },
  'workspace-finance.exception.824d0f89bb75')
bindHost({ target: 'workspace-finance.detail.finance-budget', component: 'FinanceDisplayTable.vue', text: 'v-if="!budgetAvailable"' },
  'workspace-finance.exception.a9d15b9124f8')
for (const [mode, name, id] of [['contract','Contract','4780ac71d6d5'],['income','Income','2ab0387debbf'],['expense','Expense','1d237bde1497']]) {
  bindHost({ context: 'detail=finance-' + mode + '-create', component: 'FinanceDisplayTable.vue', text: '<Finance' + name + 'Dialog v-if="entryMode === ' },
    'workspace-finance.exception.' + id)
}
bindHost({ target: 'workspace-quality.detail.quality-task-edit', component: 'QualityTaskView.vue', text: '<QualityFormDialog v-if="taskEditorOpen && editorMounted"' },
  'workspace-quality.exception.ab5e838791d9')
bindHost({ target: 'workspace-quality.detail.quality-issue-create', component: 'QualityTaskView.vue', text: '<QualityIssueDialog v-if="issueOpen"' },
  'workspace-quality.exception.54759d378a3e')
bindHost({ target: 'workspace-quality.detail.quality-checklist', component: 'QualityTaskView.vue', text: '<QualityChecklistDialog v-if="checklistOpen"' },
  'workspace-quality.exception.7683173d2a5c')
bindHost({ context: 'remote&access-denied', component: 'RemoteMonitoringAccessPlatform.vue', text: '!menuAccessible && !applicationVisible' },
  'workspace-remote.exception.4b28ef0d28e4')
bindHost({ target: 'workspace-remote.detail.remote-application-new', component: 'RemoteMonitoringAccessPlatform.vue', text: 'v-if="!applicationCurrent"' },
  'workspace-remote.exception.3cfec4da0733')
bindHost({ target: 'workspace-safety.detail.safety-event-edit', component: 'SafetyEventView.vue', text: '<SafetyFormDialog v-if="formVisible && editorMounted"' },
  'workspace-safety.local.0863eb23d403', 'workspace-safety.local.0863eb23d403-2', 'workspace-safety.exception.75d46f0c02a7')
bindHost({ context: 'workspace=project&navigation-shell', component: 'MainLayout.vue', text: 'v-if="currentProject.phase"' },
  'shell.local.4832335a524d')

for (const [scope, component, condition, id] of [
  ['hospital-recruitment','RecruitmentManagementView.vue','!activeAllowed','102ccf08f3a3'],
  ['workspace-recruitment','RecruitmentManagementView.vue','!activeAllowed','102ccf08f3a3'],
  ['workspace-safety','SafetyManagementView.vue','!activeAllowed','13abdfcdd107'],
  ['workspace-document','DocumentManagementView.vue','!activeAllowed','0aa0366d0ea1']
]) bindHost({ context: 'route-view&permission-denied', component, text: 'v-if="' + condition + '"' }, scope + '.local.' + id)
bindHost({ context: 'detail={quality,quality-issue}', component: 'QualityManagementView.vue', text: 'v-if="detailOpen" kind="workspace"' },
  'workspace-quality.local.8b1cfbe8e760')
bindHost({ target: 'workspace-quality.detail.quality-task-edit', component: 'QualityTaskView.vue', text: 'v-if="taskEditorOpen && !editorMounted"' },
  'workspace-quality.local.5c46a8142c25')
bindHost({ target: 'workspace-remote.detail.remote-visit-create', component: 'RemoteMonitoringWorkbench.vue', text: 'v-if="createVisible && !createCurrent"' },
  'workspace-remote.local.f1bd7fea4917')
bindHost({ context: 'current-remote-menu', component: 'RemoteMonitoringAccessPlatform.vue', text: 'v-if="openedMenu === activeMenu"' },
  'workspace-remote.local.57bed4410628')
bindHost({ target: 'workspace-safety.detail.safety-event-edit', component: 'SafetyEventView.vue', text: 'v-if="formVisible && !editorMounted"' },
  'workspace-safety.local.7c3ae28fbd00')
bindHost({ target: 'workspace-safety.detail.safety-template', component: 'ReportTemplateView.vue', text: 'v-if="!designerAvailable"' },
  'workspace-safety.local.35fe1c7617cd')
bindHost({ context: 'approval-form:institution|ethics|hgrac', component: 'ApprovalDocDialog.vue', text: 'page ?' },
  'workspace-startup.local.b32eb7a287cc')
bindHost({ target: 'workspace-startup.view.institution-review', component: 'InstitutionReviewView.vue', text: 'detailAllowed && projectNo ===' },
  'workspace-startup.local.602e49dc7d27')
bindHost({ target: 'workspace-startup.view.ethics-review', component: 'EthicsReviewView.vue', text: 'detailAllowed && projectNo ===' },
  'workspace-startup.local.792c23ecf484')
bindHost({ context: 'detail=project-document-versions|mode=material-history', component: 'VersionHistoryDialog.vue', text: 'page ?' },
  'hospital-project.local.1206804c2d4c')
bindHost({ context: 'view={planned,unplanned}', component: 'FollowUpManagementView.vue', text: '<FollowUpTaskList' },
  'workspace-followup.local.37057df56984')
function boundHost(row, marker) {
  const binding = hostBindings.get(row.id)
  if (!binding) return null
  const file = row.owners.find(owner => owner.endsWith('/' + binding.component))
  assert.ok(file, row.id)
  const lines = source(file).lines
  const line = lines.findIndex(value => value.includes(binding.text))
  assert.ok(line >= 0, row.id + ' ' + binding.text)
  const target = binding.target ? rowsById.get(binding.target) : null
  assert.ok(!binding.target || (target && target.route === row.route), row.id)
  return {
    marker,
    ...(target ? { target: target.id, ownerSurface: target.surface } : {
      ownerContext: binding.context,
      ownerSurface: 'context:' + (row.route || 'shell') + '|' + binding.context
    }),
    placement: { file, line: line + 1, excerpt: lines[line].trim().slice(0, 320) },
    distinction: '所列挂载条件限定内部状态的容器。按项目、视图、详情参数和组件实例核对，宿主定位不证明该状态已触发。'
  }
}

function inlineSurface(row, anchor) {
  const marker = row.kind === 'exception' ? 'fallback-message'
    : anchor?.tag === 'template' ? 'conditional-template'
      : anchor?.tag === 'TableScrollRegion' ? 'table-region' : hostBindings.has(row.id) ? 'route-shell-state' : null
  if (!marker) return null
  // Ignore the ledger's nearest tag as a host key unless the parsed ancestor
  // actually owns the state. A root fallback can still be an inline view state.
  for (const container of anchor?.containers ?? []) {
    const entry = anchoredSurfaces.get([row.route, anchor.file, container.line, container.tag].join('|'))
    if (!entry) continue
    const target = aliases.get(entry.id) ?? viewAlias(entry)
    return {
      marker, target: target?.destination ?? entry.id, ownerSurface: surfaceOf(target?.destination ?? entry.id),
      boundary: container, distinction: '同一内容容器内的消息、模板分支或表格区域，单独核验此状态，不增加一个独立页面或浮层。'
    }
  }
  const externalOwner = calledWithin(row, anchor, marker)
  if (externalOwner) return {
    ...externalOwner,
    distinction: '组件的唯一模板挂载点位于所列业务表面条件内。本锚点是该表面内部的状态或区域，资料记录和权限条件仍需单独核对。'
  }
  const explicit = boundHost(row, marker)
  if (explicit) return explicit
  const rootRoute = ledger.routes.find(route => route.canonical === row.route)
  if (rootRoute?.root === anchor?.file) {
    const routeId = row.id.split('.')[0] + '.route.default'
    if (rowsById.has(routeId)) {
      return {
        marker, target: routeId, ownerSurface: surfaceOf(routeId),
        distinction: '路由组件自身包含这个状态，条件切换内容；本状态不会单独打开另一容器。'
      }
    }
  }
  const parent = row.owners.at(-2)
  return {
    marker, origin: parent || row.owners[0] || row.route,
    boundary: anchor?.containers?.[0] ?? null,
    distinction: '此锚点仅声明容器内状态，所属独立入口仍需根据组件调用点和分支条件确认。'
  }
}

function inactiveClosingImport(row) {
  if (!row.id.startsWith('workspace-closing.')) return null
  const file = 'src/components/closing-study/ProjectClosingPanel.vue'
  const child = 'src/components/common/EngineApprovalPanel.vue'
  const owner = row.owners.indexOf(file)
  if (owner < 0 || row.owners[owner + 1] !== child) return null
  const current = source(file)
  const engineUses = current.lines.flatMap((line, index) => line.includes('EngineApprovalPanel') ? [{ line: index + 1, excerpt: line.trim() }] : [])
  if (engineUses.length !== 1 || !engineUses[0].excerpt.startsWith('import EngineApprovalPanel from ')) return null
  return { file, ...engineUses[0], explanation: '关中心组件中只存在未使用的导入。该链没有模板挂载或动态实例，不能形成关中心侧表面。' }
}

function templateTriggers(nodes, expression) {
  if (!expression || !/^\w+$/.test(expression)) return []
  const word = new RegExp('\\b' + expression + '\\b')
  return [...nodes.values()].flat().flatMap(({ node }) => node.props
    .filter(prop => prop.type === 7 && prop.name === 'on' && word.test(prop.exp?.content ?? ''))
    .map(prop => ({ line: node.loc.start.line, tag: node.tag, event: prop.arg?.content, expression: prop.exp.content, markup: node.loc.source.split('\n')[0].slice(0, 200) })))
}

function sourceAnchor(row) {
  let anchor = row.anchor
  if (!anchor && row.kind === 'detail') {
    const detail = row.id.split('.').at(-1)
    for (const file of [...row.owners].reverse()) {
      const index = source(file).lines.findIndex(line => line.includes("detail: '" + detail + "'") || line.includes("detail:'" + detail + "'"))
      if (index >= 0) {
        anchor = { file, line: index + 1 }
        break
      }
    }
  }
  if (!anchor?.file) return null
  const { lines, nodes } = source(anchor.file)
  const output = { ...anchor, excerpt: lines[anchor.line - 1]?.trim().slice(0, 350) }
  if (!anchor.tag) {
    const prefix = lines.slice(Math.max(0, anchor.line - 28), anchor.line)
    output.guardContext = prefix.filter(line => /\bif\s*\(|\bfunction\b|ElMessageBox/.test(line)).slice(-5).map(line => line.trim().slice(0, 255))
    const sourcePrefix = lines.slice(0, anchor.line)
    const handler = sourcePrefix.findLastIndex(line => /^\s*(?:async )?function \w+\(/.test(line))
    if (handler >= 0 && anchor.line - handler < 45) {
      const name = sourcePrefix[handler].match(/function (\w+)\(/)[1]
      output.handlerCandidate = { name, line: handler + 1, excerpt: lines[handler].trim() }
      const triggers = templateTriggers(nodes, name)
      if (triggers.length) output.templateTriggerCandidates = triggers
    }
    return output
  }
  const match = (nodes.get(anchor.line) ?? []).find(item => item.node.tag === anchor.tag)
  if (!match) return output
  output.containers = match.ancestors.filter(node => displayContainerTags.has(node.tag)).reverse().map(node => ({
    line: node.loc.start.line, tag: node.tag,
    condition: node.props.find(prop => prop.type === 7 && ['if', 'else-if', 'show'].includes(prop.name))?.exp?.content ?? '',
    name: node.props.find(prop => prop.name === 'name')?.value?.content ?? ''
  }))
  const directives = match.node.props.filter(prop => prop.type === 7)
  if (directives.some(prop => prop.name === 'else' || prop.name === 'else-if') && match.preceding) {
    output.previousBranch = match.preceding.props.filter(prop => prop.type === 7 && ['if', 'else-if'].includes(prop.name))
      .map(prop => prop.exp?.content).filter(Boolean)
  }
  if (row.kind === 'overlay' && /^[a-zA-Z_$][\w$]*$/.test(anchor.binding)) {
    const opensBinding = new RegExp('\\b' + anchor.binding.replaceAll('$', '\\$') + '(?:\\.value)?\\s*=\\s*true\\b')
    const candidates = lines.flatMap((line, index) => opensBinding.test(line)
      ? [{ line: index + 1, excerpt: line.trim().slice(0, 250) }] : [])
    if (candidates.length) output.openAssignments = candidates
  }

  if (row.kind === 'overlay' && ['el-dropdown', 'el-popover'].includes(anchor.tag)) {
    const trigger = match.node.children.find(node => node.type === 1)
    const event = directives.find(prop => prop.name === 'on' && prop.arg?.content === 'command')?.exp?.content
    output.trigger = { mode: match.node.props.find(prop => prop.name === 'trigger')?.value?.content ?? '', template: trigger?.loc.source.slice(0, 240), command: event }
  }

  return output
}

const priorIds = [
  ...snapshots.keys(), ...original.accountRows,
  ...first.rows.filter(row => row.disposition === 'dev-browser').map(row => row.id)
]
const surfaceOf = id => {
  assert.ok(rowsById.has(id), id)
  return rowsById.get(id).surface
}
const surfacesOf = ids => new Set([...ids].map(surfaceOf))
assert.equal(surfacesOf(priorIds).size, 194)
const historical = closure.current.filter(row => row.stageBrowser.length || row.finalBrowser.some(proof => proof.scope !== 'fallback'))
const confirmed = new Map()
function confirm(id, evidence) {
  const key = surfaceOf(id)
  const entries = confirmed.get(key) ?? []
  entries.push({ id, evidence })
  confirmed.set(key, entries)
}
for (const id of priorIds) confirm(id, '原 194 表面登记')
for (const row of historical) {
  if (!priorIds.includes(row.id)) confirm(row.id, [...row.stageBrowser, ...row.finalBrowser.filter(proof => proof.scope !== 'fallback')])
}

const moduleBoundariesPath = doc('ctms-s4-module-fixture-boundaries')
const moduleBoundaries = new Map(read(moduleBoundariesPath).map(row => [row.group, row]))
const emptyFixtureGroups = new Map([
  ['workspace-startup.local.064d21c7cadd', '机构审查'],
  ['workspace-startup.local.62450958a85c', '伦理审查'],
  ['workspace-startup.local.8f00f3869e17', '合同与预算'],
  ['workspace-startup.overlay.744284a0611c', '合同与预算'],
  ['workspace-startup.local.d3d0dbb40f2a', '研究团队'],
  ['workspace-startup.local.2231f167958e', '人员变更'],
  ['workspace-startup.local.1662f84f26fb', '人遗申报'],
  ['workspace-startup.local.9ca57998e66c', '方案文档'],
  ['workspace-startup.overlay.eda92a6e22b1', '方案文档'],
  ['hospital-recruitment.local.29591083e1f8', '全院招募审核'],
  ['hospital-recruitment.local.5f154062d8c5', '全院招募审核'],
  ['hospital-recruitment.overlay.7401176dd85e', '全院招募审核'],
  ['hospital-recruitment.overlay.61007b54c75c', '全院招募审核']
])
function fixtureBoundary(id) {
  const name = emptyFixtureGroups.get(id)
  const data = moduleBoundaries.get(name)
  if (!data || data.rows !== 0) return null
  return {
    fixture: name,
    observed: '固定候选的本入口无可进入的当前范围记录。',
    recordPrerequisite: name === '全院招募审核'
      ? '需一条未归属任何项目、编号唯一且处于待审核的合成候选。'
      : '需一条唯一且明确归属 001 的合成记录。旧未归属记录由项目过滤器排除。',
    ...data,
    start: data.source,
    source: moduleBoundariesPath
  }
}
const availableStartingFixtures = new Map([
  ['hospital-project.overlay.8d4df61394c1', ['CTMS_ProjectApproval v3', '在节点配置改动一个可编辑节点，切换流程配置前触发未保存确认。', 'ctms-s4-round2-lead-overlays']],
  ['hospital-project.overlay.2e5aa9d3c620', ['立项统计报表设计器', '修改一个布局属性，使用返回按钮观察未保存确认。', 'ctms-owner-ui-dev-recheck-actions']],
  ['workspace-visit.overlay.6ca78e6043e9', ['001 访视版本配置', '从已打开的方案版本页修改草稿，再选择另一源版本触发覆盖确认。', 'ctms-owner-ui-semantic-actions']],
  ['workspace-subject.overlay.ac4ba76c726a', ['001 的 S001-018 文件册', '在具目录权限的角色下，选一个非保留目录，打开重命名并检查原名称。', 'ctms-owner-ui-semantic-actions']],
  ['workspace-subject.overlay.03346bc43ff6', ['001 的 S001-018 文件册', '选择允许新建子目录的父目录，打开名称输入，校验父目录范围。', 'ctms-owner-ui-semantic-actions']],
  ['workspace-subject.overlay.71970f9aa7b8', ['001 的 S001-018 文件册', '选可作废且当前角色有权操作的文件，显示作废原因输入。', 'ctms-owner-ui-semantic-actions']],
  ['workspace-subject.local.585179e65157', ['001 的 S001-018 文件册', '选择有编辑权的目录与文件，再从该文件的行操作进入表单；读取文件页签本身不等于打开表单。', 'ctms-owner-ui-semantic-actions']],
  ['workspace-drug.overlay.d5669c90491a', ['001 设盲包装与规则页', '筛选并勾选一条未被使用、当前项目内的模拟分装规则，再点击批量删除；空选择及已使用规则不能进入。', 'ctms-owner-ui-semantic-actions']]
])
function startingFixture(id) {
  const proof = availableStartingFixtures.get(id)
  return proof ? { fixture: proof[0], prerequisite: proof[1], source: doc(proof[2]) } : null
}
function guardedState(row, anchor) {
  if (row.kind === 'detail') {
    if (row.id.endsWith('.finance-contract')) return '跨模块跳转需由有效项目的面试证据入口发起，点击财务主合同并验证项目、合同编号与目标回程；直接打开财务页不足以证明此来源。'
    if (row.id.endsWith('.approval-task')) return '需项目总览的当前角色有可见且唯一的审批任务，再点击其待办卡片核对 task 详情；审批中心列表可见不足以证明此分支。'
    return '需从机构待办来源进入，目标项目存在且角色可访问，再点击查看项目详情。'
  }
  if (row.kind === 'print') return '需进入有报告内容的 SUSAR 报告，实际触发系统打印并检查打印预览和回程；仅可查看报告不足以证明打印。'
  if (anchor?.tag === 'el-tab-pane') return '按父页和前置条件显示该页签，点击标签「' + row.title + '」并验证实际内容区。'
  if (row.kind === 'overlay' && !anchor?.tag) {
    const call = anchor?.excerpt?.match(/ElMessageBox\.(confirm|alert|prompt)/)?.[1] ?? '确认／提示'
    return '在当前角色及记录下，从业务按钮进入该处理分支并出现 ' + call + '。' + (historicalActions.get(row.id.split('.')[0]) ?? '')
  }
  if (row.id === 'workspace-recruitment.overlay.e072ec38df26') return '001 默认组未绑定方案号、版本或来源文件名。可见控件点击后，verdictReviewContext 按缺少可追溯来源拦截。复验需合成项目条件组具明确方案／来源及版本，并有待确认条款。'
  if (row.id === 'hospital-recruitment.overlay.2a27699de294') return '选择全院方案与有效条件组中未转出的合成候选，且当前条款明确未命中、可豁免。仅选择普通待确认样本不会出现豁免按钮。'
  if (row.id === 'workspace-startup.overlay.6a1e8732a0d9') return '001 的机构、伦理、人遗等前置证据及所有启动门槛需通过，再点项目启动。普通 001 初始未核对项由启动权限测试明确覆盖，开始前任何一项未就绪均不会出现启动确认。'
  if (row.id === 'workspace-safety.overlay.5e0f527f3a56') return '须准备必填字段完整且处于草稿状态的合成报告模板。现有 RPT-SUSAR-SPONSOR 缺两项，实际按钮只打开发布校验告警；确认发布需另一合法状态。'
  if (row.id === 'workspace-quality.overlay.e3456eedbd40') return '须用当前项目存在待审批重大问题的任务，并从该行「更多 → 审批重大问题」进入。001 首条任务触发无待审批问题提示；003 缺正常进入目标行证据。'
  if (row.id === 'workspace-quality.overlay.1562d0413e9c') return '须从唯一且项目可写的 SOP 模板点击删除，并且 usageOf 返回无在用任务和计划。SOP-QC-001 的 10 个计划和 6 个任务触发删除拦截，未显示删除确认。'
  if (row.id === 'hospital-project.overlay.45267070c503') return '立项审批必须实际返回 approve 才触发 onProcessed 打开立项签名，普通待办详情与其他模块签名不能证明。当前样本复验只打开审批任务，未推进模拟审批状态。'
  if (row.id === 'workspace-startup.overlay.45267070c503') return '以具方案编辑权限的角色，在项目内选定唯一可操作的方案文档，打开方案变更，选可生成待办的章节，再点登记并生成待办；目前 001 点击未进入变更登记，保留普通入口实测缺项。'
  if (row.id === 'hospital-project.overlay.5f37fb0c2b21') return '已逐条检查全院材料评审的 6 个现有合成记录，均仅有上传入口，缺少可预览的材料。需添加合成附件后走「材料与详情 → 在线查看」。项目档案和药品报告共用同一组件，已各自打开，但两者不能证明全院材料入口。'
  if (row.kind === 'overlay') return '在当前角色与对象范围中触发 ' + (anchor?.binding || anchor?.condition || row.title) + '，核对指定浮层内容及关闭回程。'
  if (row.kind === 'exception') {
    const branches = [anchor?.condition, ...(anchor?.previousBranch ?? []).map(value => '前序分支不命中 ' + value)].filter(Boolean)
    return '需单独构造 ' + (branches.join('；') || row.title) + '，并核查本条异常或回退的实际内容。'
  }
  return '核查 ' + (anchor?.condition || anchor?.binding || row.title) + ' 对应的实际内容或控件状态；普通父页面可见不足以证明。'
}

const dispositions = targets.map(reference => {
  const row = rowsById.get(reference.id)
  assert.ok(row, reference.id)
  const anchor = sourceAnchor(row)
  const out = { id: row.id, kind: row.kind, surface: row.surface, route: row.route, entry: row.entry }
  if (row.roles.length) out.routeRoles = row.roles
  if (anchor) out.source = anchor
  const closingBoundary = leadAdditional.closingGateBoundary
  if (closingBoundary && row.id === closingBoundary.id && !openingProof.has(row.id)) {
    assert.ok(closingBoundary.assessment.every(sample => !sample.done), row.id)
    assert.ok(closingBoundary.browser.data.every(sample => sample.ok && !sample.outcome.modal), row.id)
    return {
      ...out, disposition: 'fixture-unreachable',
      proof: { source: leadAdditionalPath, section: 'closingGateBoundary', projects: closingBoundary.assessment.map(sample => sample.projectNo) },
      explanation: closingBoundary.condition
    }
  }
  if (retiredLogIds.has(row.id)) {
    const file = leadAdditional.contextUnreachable.owningSource
    const { lines } = source(file)
    const log = lines.findIndex(line => line.includes("<PlatformLogView") && line.includes("activeKey === 'log'"))
    const list = lines.findIndex(line => line.includes('<PlatformOptionList'))
    assert.ok(log >= 0 && list === log + 1 && lines[list + 1].includes('v-else-if'), row.id)
    return {
      ...out, disposition: 'context-unreachable',
      proof: { source: leadAdditionalPath, file, lines: [log + 1, list + 2], ...leadAdditional.contextUnreachable },
      explanation: leadAdditional.contextUnreachable.mount
    }
  }
  if (row.id === 'workspace-recruitment.tab.fdedddd135ae') {
    const file = 'src/views/RecruitmentManagementView.vue'
    const match = source(file).lines.findIndex(line => line.includes('<RecruitmentProtocolView') && line.includes(':standalone="!scoped"'))
    assert.ok(match >= 0 && anchor.condition.startsWith('standalone → '), row.id)
    return {
      ...out, disposition: 'context-unreachable',
      proof: { file, line: match + 1, prop: 'standalone = !scoped', guard: anchor.condition },
      explanation: '项目路由固定以 scoped 渲染，项目方案使用另一套模板。这一页签只在全院独立方案挂载。'
    }
  }
  if (['hospital-recruitment.overlay.718d1bdde0d1', 'workspace-recruitment.overlay.b4f3dc12a8fd', 'workspace-recruitment.overlay.7d4ca62ba5a3'].includes(row.id)) {
    const protocol = 'src/components/recruitment-management/views/RecruitmentProtocolView.vue'
    const screening = 'src/components/recruitment-management/views/RecruitmentScreeningView.vue'
    const projectOnly = row.id.startsWith('hospital-')
    const clause = projectOnly ? 'v-else-if="project"'
      : row.id.endsWith('b4f3dc12a8fd') ? '@click="clearProto"' : '@click="runRecruit"'
    const anchors = [{ file: protocol, clause }]
    if (row.id.endsWith('7d4ca62ba5a3')) anchors.push({ file: screening, clause: '@click="recruitVisible = true"' })
    const proof = anchors.map(({ file, clause }) => {
      const { lines, nodes } = source(file)
      const index = lines.findIndex(line => line.includes(clause))
      assert.ok(index >= 0, row.id)
      const entries = nodes.get(index + 1) ?? []
      const standalone = entries.some(entry => [entry.node, ...entry.ancestors].some(node => node.props.some(prop => prop.type === 7 && prop.name === 'if' && prop.exp?.content === 'standalone')))
      if (!projectOnly) assert.ok(standalone, row.id)
      return { file, line: index + 1, excerpt: lines[index].trim() }
    })
    return {
      ...out, disposition: 'context-unreachable', proof,
      explanation: projectOnly ? '文件查看控件属于项目方案模板，全院 standalone 分支不会挂载它。'
        : '所有使该弹层从 UI 打开的按钮受 standalone 条件约束，项目范围不提供此入口。'
    }
  }
  const unused = inactiveClosingImport(row)
  if (unused) return { ...out, disposition: 'unmounted-import', proof: unused }
  const state = inlineSurface(row, anchor)
  if (state) out.inlineState = state

  if (openingProof.has(row.id)) {
    const proof = openingProof.get(row.id)
    // This is a cross-module link, so count only the rendered target surface.
    if (crossModuleTargets.has(row.id)) {
      const destination = crossModuleTargets.get(row.id)
      confirm(destination, { via: row.id, proof })
      return {
        ...out, disposition: 'exact-equivalent', destination, proof,
        explanation: '从本条来源的正常业务按钮打开另一模块中的有效记录详情。来源跳转和目标页面共用一个实际展示表面。'
      }
    }
    confirm(row.id, proof)
    return { ...out, disposition: 'normal-open', proof }
  }
  const equivalent = aliases.get(row.id) ?? viewAlias(row)
  if (equivalent && known.get(equivalent.destination)?.length) {
    return { ...out, disposition: 'exact-equivalent', ...equivalent, proof: known.get(equivalent.destination) }
  }
  if (['shell.auxiliary.root', 'shell.local.6725d8a41697'].includes(row.id)) {
    return { ...out, disposition: 'structure-only', explanation: '应用容器的 RouterView 只挂载当前实际路由组件。' }
  }
  if (row.kind === 'local' && anchor?.tag === 'component' && anchor.excerpt.includes('<el-icon')) {
    return { ...out, disposition: 'structure-only', explanation: '条件切换的是内联图标，并未打开独立页面、菜单或浮层。' }
  }
  const explicitError = errorProof.get(row.id)
  if (explicitError) {
    assert.equal(row.kind, 'exception', row.id)
    return { ...out, disposition: 'browser-conditional-state', proof: explicitError }
  }
  const tested = testedStates.get(row.id)
  if (tested) {
    const source = 'scripts/verify/' + tested[0] + '.mjs'
    assert.ok(verificationRunner.includes(source), source)
    return { ...out, disposition: 'named-rendered-state', proof: { source, assertion: tested[1], level: 'SSR 断言' } }
  }
  if (state) return { ...out, disposition: 'inline-state', nextVerification: guardedState(row, anchor) }
  const boundary = fixtureBoundary(row.id)
  const start = startingFixture(row.id)
  return {
    ...out, disposition: 'condition-unobserved',
    nextVerification: boundary?.recordPrerequisite ?? start?.prerequisite ?? guardedState(row, anchor),
    ...(boundary ? { fixtureBoundary: boundary } : {}),
    ...(start ? { startingFixture: start } : {})
  }
})

// Actions outside the source-only set are retained as refreshed evidence, not
// counted as extra IDs in the 572 dispositions.
const targetIds = new Set(targets.map(row => row.id))
for (const [id, proof] of openingProof) if (!targetIds.has(id)) confirm(id, proof)
const unverified = dispositions.filter(row => row.disposition === 'condition-unobserved')
const groupBy = (rows, key) => Object.fromEntries([...new Set(rows.map(row => row[key]))].sort()
  .map(value => [value, rows.filter(row => row[key] === value).length]))
const possibleRemaining = surfacesOf(unverified.map(row => row.id))
const inline = dispositions.filter(row => row.disposition === 'inline-state')
const candidateGroups = new Map()
for (const row of unverified) {
  const tag = row.source?.tag
  const type = row.kind === 'overlay' ? tag === 'el-dropdown' ? '操作菜单'
    : tag === 'el-popover' ? '气泡提示' : tag ? '模板弹层' : '程序式确认'
    : row.kind === 'tab' ? '页签内容' : row.kind === 'print' ? '系统打印'
      : row.kind === 'detail' ? '业务详情' : '详情框架或条件组件'
  const mechanism = row.kind === 'overlay'
    ? row.source?.tag ?? row.source?.excerpt?.match(/ElMessageBox\.(confirm|prompt|alert)/)?.[0] ?? '程序式确认'
    : row.source?.tag ?? row.kind
  const key = [type, mechanism, row.route, row.source?.file ?? ''].join('|')
  const group = candidateGroups.get(key) ?? { type, mechanism, route: row.route, file: row.source?.file ?? '', entries: [] }
  group.entries.push({
    id: row.id, surface: row.surface, prerequisite: row.nextVerification,
    ...(row.source?.condition ? { sourceGuard: row.source.condition } : {}),
    ...(row.fixtureBoundary ? { fixtureEvidence: row.fixtureBoundary.source, fixture: row.fixtureBoundary.fixture } : {}),
    ...(row.startingFixture ? { startingFixture: row.startingFixture } : {}),
    ...(row.source?.guardContext?.length ? { guardContext: row.source.guardContext } : {}),
    ...(row.source?.openAssignments?.length ? { openAssignments: row.source.openAssignments } : {}),
    ...(row.source?.handlerCandidate ? { handler: row.source.handlerCandidate.name } : {}),
    ...(row.source?.templateTriggerCandidates?.length ? { triggerEvidence: row.source.templateTriggerCandidates } : {}),
    ...(actions.some(action => action.id === row.id && !action.ok) ? { attempted: doc('ctms-owner-ui-semantic-actions') } : {})
  })
  candidateGroups.set(key, group)
}
const unresolvedAlreadySeen = [...possibleRemaining].filter(key => confirmed.has(key))
const possibleNew = [...possibleRemaining].filter(key => !confirmed.has(key))

assert.equal(round2.rows.length, 314)
assert.ok(round2.rows.every(row => row.root === row.width && row.hash === row.expected &&
  !row.off.length && !row.legacy.length && !row.tableMismatch.length))
const typographySamples = new Map()
for (const row of round2.rows) {
  for (const sample of row.extra) {
    const key = [sample.class, sample.size, sample.line, sample.role, sample.tag, sample.parent].join('|')
    const usage = /^(批|人)$/.test(sample.text) && sample.class.includes('stat-icon') ? '指标图标'
      : sample.text === '瓶/支' ? '剂量单位'
        : /^(?:¥)?[\d,.]+(?: (?:个|份)| \/ [\d,.]+)?$/.test(sample.text) ? '突出统计数值' : '待语义确认'
    const group = typographySamples.get(key) ?? { ...sample, usage, widths: [], examples: [] }
    if (!group.widths.includes(row.width)) group.widths.push(row.width)
    if (!group.examples.includes(sample.text) && group.examples.length < 4) group.examples.push(sample.text)
    assert.equal(group.usage, usage, key)
    typographySamples.set(key, group)
  }
}
assert.equal(typographySamples.size, 57)
assert.ok([...typographySamples.values()].every(group => group.usage !== '待语义确认'))

const evidence = {
  asset: round2.assets,
  thresholdRepairAsset: thresholdActions.assets,
  messageBoxRepairAsset: { source: messageBoxAssetsPath, asset: messageBoxProof.asset, independentSource: leadMessagePath },
  scope: '逐条复算原收口中仅源码的 659 条减去第一轮的 87 条。证据按同一对象、入口动作和分支匹配；共享表面键只去重，不证明其他上下文。',
  totals: {
    firstRoundRows: first.rows.length,
    previouslyProvenSurfaces: surfacesOf(priorIds).size,
    currentRows: dispositions.length,
    byKind: groupBy(dispositions, 'kind'),
    byDisposition: groupBy(dispositions, 'disposition'),
    overlaysByDisposition: groupBy(dispositions.filter(row => row.kind === 'overlay'), 'disposition'),
    historicalStageOrFinalBrowserSurfaces: surfacesOf(historical.map(row => row.id)).size,
    normalOpeningSurfaceCandidatesForThisRound: surfacesOf(dispositions.filter(row => row.disposition === 'normal-open').map(row => row.id)).size,
    observedSurfacesWithHistoricEvidence: confirmed.size,
    unverifiedIndependentCandidates: unverified.length,
    unverifiedInlineStates: inline.length,
    sourceResolvedHostOnly: inline.filter(row => row.inlineState.ownerContext).length,
    inlineStatesWithExactOwnerKey: inline.filter(row => row.inlineState.ownerSurface).length,
    independentCandidateGroups: candidateGroups.size,
    unverifiedSurfaceKeysAlsoObservedInOtherContexts: unresolvedAlreadySeen.length,
    unverifiedSurfaceKeysOutsideObservedUnion: possibleNew.length
  },
  remainingFixtureStatus: {
    observedEmptyFixture: unverified.filter(row => row.fixtureBoundary).map(row => row.id),
    demonstratedStartingFixture: unverified.filter(row => row.startingFixture).map(row => row.id),
    otherPrerequisiteOrTriggerUnverified: unverified.filter(row => !row.fixtureBoundary && !row.startingFixture).map(row => row.id),
    sourceUnreachable: dispositions.filter(row => ['context-unreachable', 'unmounted-import'].includes(row.disposition)).map(row => row.id)
  },
  typographyExceptionsForOwner: [...typographySamples.values()],
  denominator: {
    method: '按台账 surface 键去重。并入独立实际浏览器证据，忽略回退作为来源键；精确等价项计入已证明目标，数据／权限条件未实测及仅源码声明保留待验证。已证明表面数是可达下限，全部可达分母仍待确认。',
    baseline: priorIds.map(id => ({ id, surface: surfaceOf(id) })),
    observed: [...confirmed.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([surface, entries]) => ({ surface, entries })),
    remainingCandidateKeys: possibleNew.sort(),
    observedCount: confirmed.size,
    maximumIfAllRemainingNewKeysAreDistinctAndReachable: confirmed.size + possibleNew.length,
    unverifiedSharedContexts: unverified.filter(row => confirmed.has(row.surface)).map(row => ({
      id: row.id, surface: row.surface, trigger: row.nextVerification
    })),
    remainingCandidateGroups: [...candidateGroups.values()],
    browserAttemptsWithoutOpeningProof: actions.filter(row => !row.ok).map(row => ({
      id: row.id, width: row.width, source: row.source, actions: row.actions,
      error: row.error, asset: row.asset ?? round2.assets.js
    })),
    knownDefectOnPreviousAsset: { source: sampledEntriesPath, asset: sampledEntries.asset, entries: sampledEntries.failures }
  },
  rows: dispositions
}
const serialized = JSON.stringify(evidence, null, 2) + '\n'
const destination = doc('ctms-owner-ui-semantic-coverage')
if (process.argv.includes('--check')) assert.ok(readFileSync(destination, 'utf8') === serialized, 'round2 evidence is out of date')
else writeFileSync(destination, serialized)
console.log(JSON.stringify(evidence.totals, null, 2))
