// 独立的演示快照，结构与现有表单 schema 一致；不读取或写入设计器数据。
const field = (prop, label, type, required = false, options) => ({ id: prop, prop, label, type, required, span: 1, ...(options ? { options } : {}) })
const base = [field('projectName', '项目名称', 'input', true), field('pi', '主要研究者', 'input'), field('studyType', '研究类型', 'select', false, ['药物', '医疗器械', '其他'])]
const schema = fields => ({ key: 'demo://institution-registration', name: '立项资料登记表', layout: { columns: 1, labelWidth: 120, labelPosition: 'top' }, fields })
export const templateSnapshots = Object.freeze({
  'system:v1.0': { level: '系统', version: 'v1.0', schema: schema(base.map(x => ({ ...x }))) },
  'system:v1.1': { level: '系统', version: 'v1.1', schema: schema([...base.map(x => ({ ...x })), field('startDate', '计划开始日期', 'date')]) },
  'institution:v1.0': { level: '机构', version: 'v1.0', reference: 'system:v1.0', schema: schema([...base.map(x => ({ ...x, ...(x.prop === 'pi' ? { required: true } : {}) })), field('contact', '机构联系人', 'input')]) },
  'project:v1.0': { level: '项目', projectNo: 'CTMS-2026-001', version: 'v1.0', reference: 'institution:v1.0', schema: schema([...base.map(x => ({ ...x, ...(x.options ? { options: [...x.options] } : {}), ...(x.prop === 'pi' ? { required: true } : {}) })), field('contact', '机构联系人', 'input')]) }
})
export function compareTemplateFields(reference, current) {
  if (!reference || !current) return null
  const previous = new Map(reference.schema.fields.map(f => [f.prop, f]))
  const changes = []
  for (const f of current.schema.fields) {
    const old = previous.get(f.prop)
    if (!old) changes.push({ key: f.prop, label: f.label, description: `新增${f.label}（${f.required ? '必填' : '选填'}）` })
    else if (!!old.required !== !!f.required) changes.push({ key: f.prop, label: f.label, description: `${f.label}由${old.required ? '必填' : '选填'}改为${f.required ? '必填' : '选填'}` })
  }
  return changes
}

export function fieldsNotAdopted(current, latest) {
  if (!current || !latest) return []
  const keys = new Set(current.schema.fields.map(f => f.prop))
  return latest.schema.fields.filter(f => !keys.has(f.prop)).map(f => ({ prop: f.prop, label: f.label }))
}
