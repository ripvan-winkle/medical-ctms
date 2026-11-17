import assert from 'node:assert/strict'
import { buildBpmnXml, flowableProcessDefinitions, flowableNodeConfigs } from '../../src/data/flowableWorkflow.js'

for (const def of flowableProcessDefinitions) {
  const xml = buildBpmnXml(def, flowableNodeConfigs[def.key] || [])
  assert.match(xml, /xmlns:bpmndi="http:\/\/www\.omg\.org\/spec\/BPMN\/20100524\/DI"/, `${def.key} declares the diagram namespace`)
  assert.match(xml, /<bpmndi:BPMNDiagram\b/)
  assert.match(xml, /<bpmndi:BPMNPlane\b/)
}
const xml = buildBpmnXml({ key: 'test', name: '审查 & <确认>' }, [
  { id: 'start', name: '开始', type: 'startEvent' },
  { id: 'end', name: '结束', type: 'endEvent' }
])
assert.match(xml, /name="审查 &amp; &lt;确认&gt;"/)
assert.match(xml, /sourceRef="start" targetRef="end"/)
console.log('BPMN previews declare the diagram namespace and escape process metadata')
