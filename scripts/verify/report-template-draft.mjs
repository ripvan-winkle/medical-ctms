import assert from 'node:assert/strict'
import { addReportTemplate, saveReportTemplate, removeReportTemplate } from '../../src/data/reportTemplates.js'
const template = addReportTemplate({
  name: '测试模板', eventType: 'SAE',
  header: { org: '测试机构', title: '报告标题', subtitle: '副标题' },
  footer: { statement: '测试声明', signOff: '签名', showPageNo: false },
  sections: [{ key: 'A', title: '基本信息', fields: ['eventNo'] }]
})
assert.deepEqual({ ...template.header }, { org: '测试机构', title: '报告标题', subtitle: '副标题' })
assert.deepEqual({ ...template.footer }, { statement: '测试声明', signOff: '签名', showPageNo: false })
assert.equal(saveReportTemplate(template.id, { header: { ...template.header, title: '修改后的标题' } }).header.title, '修改后的标题')
assert.equal(removeReportTemplate(template.id).ok, true)
const legacy = addReportTemplate({ org: '旧调用机构', title: '旧调用标题', subtitle: '旧调用副标题' })
assert.equal(legacy.header.org, '旧调用机构')
assert.equal(legacy.header.title, '旧调用标题')
assert.equal(removeReportTemplate(legacy.id).ok, true)
console.log('Report template creation preserves editor content and legacy callers')
