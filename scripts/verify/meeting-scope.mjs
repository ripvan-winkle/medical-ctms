import assert from 'node:assert/strict'
import { hasUniqueMeetingProject, meetingForScope } from '../../src/utils/meetingScope.js'
import { meetingActionMatches, meetingEditingMatches } from '../../src/utils/meetingActionContext.js'
const projects = [{ id: 1, projectNo: 'CTMS-1' }, { id: 2, projectNo: 'CTMS-2' }, { id: 3, projectNo: '待生成' }]
assert.equal(hasUniqueMeetingProject(projects, '1', 'CTMS-1'), true)
assert.equal(hasUniqueMeetingProject(projects, '2', 'CTMS-1'), false)
assert.equal(hasUniqueMeetingProject(projects, '999', ''), false)
assert.equal(hasUniqueMeetingProject(projects, '3', '待生成'), false)
assert.equal(hasUniqueMeetingProject([...projects, { id: 4, projectNo: 'CTMS-1' }], '1', 'CTMS-1'), false)
assert.equal(hasUniqueMeetingProject([...projects, { id: 1, projectNo: 'CTMS-4' }], '1', 'CTMS-1'), false)
assert.equal(hasUniqueMeetingProject([{ projectNo: 'CTMS-X' }], 'undefined', 'CTMS-X'), false)
const meetings = [{ id: 12, projectNo: 'CTMS-1' }]
assert.equal(meetingForScope(meetings, '12', true), meetings[0])
assert.equal(meetingForScope(meetings, '12', false), null)
assert.equal(meetingForScope(meetings, 'CTMS-1', true), null)
assert.equal(meetingForScope([...meetings, { ...meetings[0] }], '12', true), null)
assert.equal(meetingForScope(meetings, ['12'], true), null)
const meeting = { status: '已批准', actualDate: '' }
const context = { meeting, projectNo: 'CTMS-1', role: 'PI', status: '已批准', actualDate: '' }
const current = { meeting, projectNo: 'CTMS-1', role: 'PI', available: true, editable: true, mounted: true }
assert.equal(meetingEditingMatches(context, current), true)
assert.equal(meetingEditingMatches(context, { ...current, role: 'CRC' }), false)
assert.equal(meetingEditingMatches(context, { ...current, projectNo: 'CTMS-2' }), false)
assert.equal(meetingActionMatches(context, current), true)
assert.equal(meetingActionMatches(context, { ...current, role: 'CRC' }), false)
assert.equal(meetingActionMatches(context, { ...current, projectNo: 'CTMS-2' }), false)
assert.equal(meetingActionMatches(context, { ...current, mounted: false }), false)
assert.equal(meetingActionMatches(context, { ...current, available: false }), false)
assert.equal(meetingEditingMatches(context, { ...current, editable: false }), false)
assert.equal(meetingActionMatches(context, { ...current, editable: false }), false)
assert.equal(meetingActionMatches(context, { ...current, meeting: { ...meeting } }), false)
meeting.status = '已召开'
assert.equal(meetingActionMatches(context, current), false)
console.log('Meeting workspace requires a unique project and scoped record ID')
