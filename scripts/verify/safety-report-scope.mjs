import assert from 'node:assert/strict'
import { ref } from 'vue'
import { useScopedSafetyReport } from '../../src/composables/useScopedSafetyReport.js'
const records = ref([{ projectNo: 'A', eventNo: 'E1', eventType: 'SUSAR' }, { projectNo: 'B', eventNo: 'E2' }])
const projectNo = ref('A'), role = ref('PI'), allowed = ref(true), selected = ref(null), visible = ref(false)
let exports = 0
const report = useScopedSafetyReport({ records, projectNo, role, allowed, selected, visible, open: row => { selected.value = row; visible.value = true }, exportReport: () => { exports++ } })
report.show(records.value[0])
assert.equal(report.valid.value, true)
report.exportCurrent()
assert.equal(exports, 1)
role.value = 'CRA'
assert.equal(visible.value, false)
role.value = 'PI'
report.show(records.value[0])
projectNo.value = 'B'
assert.equal(visible.value, false)
projectNo.value = 'A'
report.show(records.value[0])
records.value.push({ projectNo: 'A', eventNo: 'E1' })
assert.equal(visible.value, false)
console.log('Safety report closes on role, project or event identity changes')
