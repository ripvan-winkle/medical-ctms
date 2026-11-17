import assert from 'node:assert/strict'
import { calendarPeriodVisits, calendarWeekdays, shiftCalendarAnchor } from '../../src/utils/visitCalendarDates.js'

const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 8, 1 + i))
assert.deepEqual(calendarWeekdays(week), ['二', '三', '四', '五', '六', '日', '一'])
const february = shiftCalendarAnchor(new Date(2026, 0, 31), 'month', 1)
assert.deepEqual([february.getFullYear(), february.getMonth(), february.getDate()], [2026, 1, 28])
const leapFebruary = shiftCalendarAnchor(new Date(2024, 0, 31), 'month', 1)
assert.deepEqual([leapFebruary.getFullYear(), leapFebruary.getMonth(), leapFebruary.getDate()], [2024, 1, 29])
assert.equal(shiftCalendarAnchor(week[0], 'week', -1).getDate(), 25)
const visits = [{ plannedDate: '2026-08-30' }, { plannedDate: '2026-09-03' }, { plannedDate: '2026-09-20' }]
assert.equal(calendarPeriodVisits(visits, 'week', week[0], week).length, 1)
assert.equal(calendarPeriodVisits(visits, 'month', week[0], week).length, 2)
console.log('Visit calendar headers follow dates and month shifts do not skip February')
