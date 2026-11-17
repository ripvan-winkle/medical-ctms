import { subjectRows } from '../data/subjectManagement.js'
import { nowText } from '../utils/datetime.js'
import {
  safetyProjectRows,
  reportFieldDict,
  reportFieldLabel,
  reportFieldKnown,
  reportFieldValue,
  REPORT_FIELD_GROUPS
} from '../data/safetyManagement.js'
import { templateFieldsOf } from '../data/reportTemplates.js'

/**
 * 个例安全性报告（SAE / SUSAR）渲染
 *
 * 报告的**字段清单与取值只有一个来源**：
 *   · 字段清单 ← 报告模板（`data/reportTemplates.js`），模板又只能引用字段字典
 *   · 字段取值 ← `data/safetyManagement.js` 的 `reportFieldValue()`
 * 预览、打印、导出全部走这里，避免出现「打印一份字段、导出一份字段」的两套口径
 * （改造前就是这样：`SusarReportDialog` 里写死 9 行，`exportSusar()` 里又拼一份）。
 */

/** 关联主数据上下文：试验参与者人口学 + 项目 */
export function reportContext() {
  return { subjects: subjectRows, projects: safetyProjectRows }
}

/**
 * 按分组组织成可渲染的区块
 *
 * @param {object} record   安全事件记录
 * @param {Array}  [fields] 要渲染的字段（默认全部字段字典）
 * @returns {Array<{key,title,label,hint,rows:Array<{key,label,known,value,required,type}>}>}
 */
export function reportSections(record, fields = reportFieldDict) {
  const ctx = reportContext()
  return REPORT_FIELD_GROUPS
    .map(group => ({
      key: group.key,
      title: group.label,
      label: group.label,
      hint: group.hint,
      rows: fields
        .filter(f => f.group === group.key)
        .map(f => ({
          key: f.key,
          label: reportFieldLabel(f),
          known: reportFieldKnown(f),
          value: reportFieldValue(record, f, ctx),
          required: !!f.required,
          type: f.type
        }))
    }))
    .filter(section => section.rows.length)
}

/**
 * 组装报告文档模型（预览 / 打印 / 导出共用）
 *
 * @param {object} record   安全事件记录
 * @param {object} template 生效的报告模板；不传则用全部字段 + 默认版式
 */
export function reportDoc(record, template = null) {
  const fields = template ? templateFieldsOf(template) : reportFieldDict
  return {
    record,
    title: template?.header?.title || 'SAE / SUSAR 个例安全性报告',
    org: template?.header?.org || '',
    subtitle: template?.header?.subtitle || '',
    footer: template?.footer || null,
    templateId: template?.id || '',
    templateName: template?.name || '（默认字段集）',
    templateVersion: template?.version || '',
    sections: reportSections(record, fields)
  }
}

/** 导出用纯文本 */
export function reportText(record, template = null) {
  const doc = reportDoc(record, template)
  const lines = [doc.title]
  if (doc.org) lines.push(doc.org)
  if (doc.subtitle) lines.push(doc.subtitle)
  lines.push(`事件编号：${record?.eventNo || '—'}`, `报告模板：${doc.templateName} ${doc.templateVersion}`.trim(),
    `生成时间：${nowText()}`, '')
  doc.sections.forEach(section => {
    lines.push(`【${section.key} ${section.title}】`)
    section.rows.forEach(row => lines.push(`${row.label}：${row.value || '—'}`))
    lines.push('')
  })
  if (doc.footer?.statement) lines.push(doc.footer.statement)
  if (doc.footer?.signOff) lines.push(doc.footer.signOff)
  return lines.join('\n')
}

/** 打印用 HTML（打印与 PDF 共用同一份结构） */
export function reportHtml(record, template = null) {
  const doc = reportDoc(record, template)
  const body = doc.sections.map(section => `
    <section>
      <h3>${section.key} ${section.title}</h3>
      <table>${section.rows.map(row => `
        <tr><th>${row.label}</th><td>${row.value || '—'}</td></tr>`).join('')}
      </table>
    </section>`).join('')
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${doc.title}</title>
<style>
  body{font-family:"Microsoft YaHei",Arial,sans-serif;color:#262626;padding:28px;font-size:13px}
  h2{text-align:center;font-size:17px;margin:0 0 6px}
  .meta{text-align:center;color:#8c8c8c;font-size:12px;margin-bottom:18px;line-height:1.7}
  h3{font-size:14px;margin:16px 0 6px;padding-bottom:4px;border-bottom:1px solid #d9d9d9}
  table{width:100%;border-collapse:collapse}
  th{width:130px;text-align:left;vertical-align:top;font-weight:400;color:#595959;padding:5px 8px;background:#f3f4f6;border:1px solid #d9d9d9}
  td{padding:5px 8px;border:1px solid #d9d9d9;word-break:break-all}
  .foot{margin-top:18px;padding-top:10px;border-top:1px dashed #d9d9d9;color:#8c8c8c;font-size:11px;line-height:1.8}
  @page{size:A4;margin:16mm}
</style></head><body>
<h2>${doc.title}</h2>
<div class="meta">
  ${doc.org ? doc.org + '<br>' : ''}
  ${doc.subtitle ? doc.subtitle + '<br>' : ''}
  事件编号 ${record?.eventNo || '—'} · 报告模板 ${doc.templateName} ${doc.templateVersion} · 打印时间 ${nowText()}
</div>
${body}
${doc.footer ? `<div class="foot">${doc.footer.statement || ''}${doc.footer.signOff ? '<br>' + doc.footer.signOff : ''}</div>` : ''}
</body></html>`
}
