import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { inspectUploadTarget, uploadTargetOptions, parseUploadFileName } = await import('../../src/utils/documentUploadRule.js')
const library = [{ id: 'project-root', nodeType: 'folder', children: [
  { id: 'a', nodeType: 'folder', projectNo: 'A', children: [{ id: 'a-folder', nodeType: 'folder', children: [] }] },
  { id: 'b', nodeType: 'folder', projectNo: 'B', children: [{ id: 'restricted', nodeType: 'folder', scope: 'subject', children: [{ id: 'nested', nodeType: 'folder', children: [] }] }, { id: 'b-folder', nodeType: 'folder', children: [] }] }
] }]
assert.equal(inspectUploadTarget('a-folder', library).projectNo, 'A')
assert.equal(inspectUploadTarget('b-folder', library).projectNo, 'B')
assert.equal(inspectUploadTarget('nested', library).locked, true)
assert.equal(uploadTargetOptions(library).find(row => row.id === 'b').children.some(row => row.id === 'restricted'), false)
assert.equal(inspectUploadTarget('missing', library), null)
const duplicate = structuredClone(library)
duplicate[0].children[1].children.push({ id: 'a-folder', nodeType: 'folder', children: [] })
assert.equal(inspectUploadTarget('a-folder', duplicate), null)
const ambiguousNames = [{ id: 'project-root', nodeType: 'folder', children: [
  { id: 'a', name: '项目甲', projectNo: 'A', nodeType: 'folder', children: [
    { id: 'f1', name: '资料', nodeType: 'folder', children: [] },
    { id: 'f2', name: '资料', nodeType: 'folder', children: [] }
  ] },
  { id: 'b', name: '项目甲', projectNo: 'B', nodeType: 'folder', children: [{ id: 'f3', name: '资料', nodeType: 'folder', children: [] }] }
] }]
assert.match(parseUploadFileName('项目甲_资料_文件.pdf', { library: ambiguousNames }).reason, /项目.*不唯一/)
assert.match(parseUploadFileName('A_资料_文件.pdf', { library: ambiguousNames }).reason, /目录.*不唯一/)
const options = uploadTargetOptions(ambiguousNames)
assert.match(options[0].name, /标识：a/)
assert.match(options[0].children[0].name, /标识：f1/)
assert.match(options[0].children[1].name, /标识：f2/)
console.log('Batch upload resolves actual project and rejects read-only or ambiguous targets')
