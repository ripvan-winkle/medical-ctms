import { reactive } from 'vue'

/**
 * 业务表单定义（低代码表单的 schema 数据源）
 *
 * ## 这是什么
 * 流程节点上绑的 `flowable:formKey`（如 `form://formal-review`）现在对应到这里的一张**表单定义**：
 * 字段列表 + 布局 + 校验。设计器改的就是它，审批面板按它渲染。
 *
 * ## 迁移到正式项目（ctms-client + ctms-server）
 * schema 是**纯 JSON**；渲染器（FormRenderer）与设计器（FormDesigner）只依赖 Vue3 + Element Plus，
 * 不含原型专属依赖，可直接拷到正式项目。正式环境把下面的 store 换成接口即可（契约固定，别改字段名）：
 *
 *   GET    /form/definitions                 列表
 *   GET    /form/definitions/{key}           单个（key 要 encodeURIComponent）
 *   POST   /form/definitions                 新增 / 更新（body = schema）
 *   DELETE /form/definitions/{key}           删除
 *   GET    /form/definitions/{key}/versions  历史版本（可选）
 *
 * 建议表结构：
 *   sys_form_definition(id, form_key, name, version, schema_json, status, update_by, update_time)
 *   —— schema_json 存整份 schema；form_key 唯一；version 用于灰度 / 回滚。
 *
 * ⚠️ 正式环境**不要**把 schema 拆成字段表：整份 JSON 存取最简单，前端也能直接渲染。
 * ⚠️ 审批时填的表单数据建议作为流程变量 `formData` 提交（POST /runtime/tasks/{id} 的 variables 里），
 *    与 schema 解耦：schema 定义「有哪些字段」，formData 存「这次填了什么」。
 */

/** 可拖拽的字段类型（设计器左栏） */
export const FORM_FIELD_TYPES = [
  { type: 'input', label: '单行文本' },
  { type: 'textarea', label: '多行文本' },
  { type: 'number', label: '数字' },
  { type: 'select', label: '下拉选择' },
  { type: 'radio', label: '单选' },
  { type: 'checkbox', label: '多选' },
  { type: 'date', label: '日期' },
  { type: 'switch', label: '开关' },
  { type: 'upload', label: '附件' },
  { type: 'divider', label: '分隔标题' }
]

/** 需要配置选项的字段类型 */
export const OPTION_FIELD_TYPES = ['select', 'radio', 'checkbox']

/** Pick a free default key even when fields have been removed or reordered. */
export function nextFieldProp(fields = []) {
  const used = new Set(fields.map(field => field.prop))
  let index = 1
  while (used.has(`field_${index}`)) index++
  return `field_${index}`
}

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ')

let seq = 0
export function newFieldId() {
  seq += 1
  return `f_${Date.now().toString(36)}_${seq}`
}

/** 空白 schema（新建表单用） */
export function blankSchema(key = '') {
  return {
    key,
    name: '未命名表单',
    version: 1,
    layout: { columns: 2, labelWidth: 120, labelPosition: 'right' },
    fields: [],
    updatedAt: now()
  }
}

/** 默认表单定义（与流程节点上的 formKey 对应） */
const SEED = [
  {
    key: 'form://project-application',
    name: '立项申请单',
    version: 1,
    layout: { columns: 2, labelWidth: 120, labelPosition: 'right' },
    fields: [
      { id: 'pa1', type: 'input', label: '项目名称', prop: 'projectName', required: true, span: 2, placeholder: '如 CT-101 晚期实体瘤 I 期临床研究' },
      { id: 'pa2', type: 'input', label: '申办方', prop: 'sponsor', required: true, span: 1 },
      { id: 'pa3', type: 'input', label: '主要研究者', prop: 'pi', required: true, span: 1 },
      { id: 'pa4', type: 'select', label: '研究类型', prop: 'studyType', span: 1, options: ['药物', '医疗器械', '诊断试剂', '其他'] },
      { id: 'pa5', type: 'number', label: '预算金额（元）', prop: 'budget', span: 1 },
      { id: 'pa6', type: 'textarea', label: '项目简介', prop: 'intro', span: 2, placeholder: '研究目的、适应症、样本量等' }
    ],
    updatedAt: '2026-10-20 09:00:00'
  },
  {
    key: 'form://formal-review',
    name: '形式审查单',
    version: 1,
    layout: { columns: 2, labelWidth: 120, labelPosition: 'right' },
    fields: [
      { id: 'fr1', type: 'radio', label: '审查结论', prop: 'result', required: true, span: 1, options: ['通过', '补充资料', '不通过'] },
      { id: 'fr2', type: 'date', label: '审查日期', prop: 'reviewDate', span: 1 },
      { id: 'fr3', type: 'textarea', label: '审查意见', prop: 'opinion', required: true, span: 2, placeholder: '说明依据与需要补充的材料' }
    ],
    updatedAt: '2026-10-20 09:00:00'
  },
  {
    key: 'form://professional-review',
    name: '专业组审核单',
    version: 1,
    layout: { columns: 2, labelWidth: 120, labelPosition: 'right' },
    fields: [
      { id: 'pr1', type: 'input', label: '专业组', prop: 'dept', span: 1 },
      { id: 'pr2', type: 'radio', label: '是否同意', prop: 'agree', required: true, span: 1, options: ['同意', '不同意'] },
      { id: 'pr3', type: 'textarea', label: '审核建议', prop: 'advice', span: 2 }
    ],
    updatedAt: '2026-10-20 09:00:00'
  },
  {
    key: 'form://director-approval',
    name: '机构主任审批单',
    version: 1,
    layout: { columns: 2, labelWidth: 120, labelPosition: 'right' },
    fields: [
      { id: 'da1', type: 'radio', label: '审批结论', prop: 'result', required: true, span: 1, options: ['同意', '不同意'] },
      { id: 'da2', type: 'textarea', label: '审批意见', prop: 'opinion', required: true, span: 2 }
    ],
    updatedAt: '2026-10-20 09:00:00'
  }
]

/** 表单定义列表（模块级 reactive 单例；正式环境替换为接口数据） */
export const formSchemas = reactive(JSON.parse(JSON.stringify(SEED)))

export function getFormSchema(key) {
  if (!key) return null
  return formSchemas.find(f => f.key === key) || null
}

/** 新增 / 更新（按 key 覆盖；version 自增） */
export function saveFormSchema(schema) {
  if (!schema || !schema.key) return false
  const next = JSON.parse(JSON.stringify(schema))
  next.updatedAt = now()
  const i = formSchemas.findIndex(f => f.key === next.key)
  if (i >= 0) {
    next.version = (formSchemas[i].version || 1) + 1
    formSchemas.splice(i, 1, next)
  } else {
    next.version = 1
    formSchemas.unshift(next)
  }
  return true
}

export function deleteFormSchema(key) {
  const i = formSchemas.findIndex(f => f.key === key)
  if (i < 0) return false
  formSchemas.splice(i, 1)
  return true
}

/** 恢复默认（仅原型演示用） */
export function resetFormSchemas() {
  formSchemas.splice(0, formSchemas.length, ...JSON.parse(JSON.stringify(SEED)))
}
