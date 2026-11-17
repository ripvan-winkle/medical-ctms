import assert from 'node:assert/strict'
import { uniqueSubjectFileNode, subjectFileContextError } from '../../src/utils/subjectFileContext.js'
const file = { id: 'F1', nodeType: 'file', voided: false, version: 'V1.0' }
const folder = { id: 'D1', subject: 'S1', nodeType: 'folder', children: [file] }
const roots = [folder, { id: 'D2', subject: 'S2', nodeType: 'folder', children: [] }]
const subject = { projectNo: 'A', screenNo: 'S1', name: '甲', icfDate: '2026-01-01' }
const subjectSnapshot = JSON.stringify(subject)
const ctx = { allowed: true, projectNo: 'A', subject, openedSubject: subject, subjectSnapshot, target: uniqueSubjectFileNode(roots, 'F1'), openedTarget: file, targetSnapshot: JSON.stringify(file), mode: 'version' }
assert.equal(subjectFileContextError(ctx), '')
assert.match(subjectFileContextError({ ...ctx, projectNo: 'B' }), /项目/)
assert.match(subjectFileContextError({ ...ctx, subject: { ...subject } }), /项目/)
file.version = 'V1.1'
assert.match(subjectFileContextError(ctx), /变化/)
file.version = 'V1.0'; file.voided = true
assert.match(subjectFileContextError({ ...ctx, targetSnapshot: JSON.stringify(file) }), /作废/)
roots[1].children.push({ id: 'F1', nodeType: 'file' })
assert.equal(uniqueSubjectFileNode(roots, 'F1'), null)
console.log('Subject file operations reject changed subjects, targets and ambiguous IDs')
