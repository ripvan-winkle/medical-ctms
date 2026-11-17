import assert from 'node:assert/strict'
import { attendeeCount, createMeeting, meetingRows } from '../../src/data/meetingManagement.js'

assert.equal(attendeeCount({ attendees: '伦理委员 7 人、钱某' }), null)
assert.equal(attendeeCount({ attendees: '张某、李某' }), 2)
assert.equal(attendeeCount({ attendees: '' }), 0)

const originalNow = Date.now
const previous = [...meetingRows.value]
try {
  Date.now = () => 1000
  const payload = { title: '测试会议', type: '启动会', mode: '现场', plannedDate: '2026-10-01', host: '主持人', files: [] }
  const first = createMeeting(payload, { projectNo: 'A' })
  const second = createMeeting(payload, { projectNo: 'A' })
  assert.notEqual(first.id, second.id)
  assert.equal(new Set(meetingRows.value.map(row => String(row.id))).size, meetingRows.value.length)
  assert.equal(first.projectNo, 'A')
} finally {
  Date.now = originalNow
  meetingRows.value = previous
}
console.log('Repeated meeting creation allocates distinct IDs')
