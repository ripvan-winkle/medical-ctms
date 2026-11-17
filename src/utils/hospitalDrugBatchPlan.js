import { validateDrugDispense } from './drugDispenseValidation.js'
import { applyDispense } from '../data/drugManagement.js'

export const drugBatchOptionKey = (projectNo, value) => JSON.stringify([String(projectNo || ''), String(value || '')])

export function hospitalBatchVersionFingerprint(batches, versions) {
  const projects = [...new Set(batches.map(row => row.projectNo))].sort()
  return JSON.stringify(projects.map(projectNo => [projectNo, versions
    .filter(row => row.projectNo === projectNo && row.status === '当前版本')
    .map(row => [String(row.id ?? ''), String(row.version ?? '')])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) ]))
}

/** Use only the unambiguous current visit plan for each project. */
export function hospitalBatchVisits(schedules, versions) {
  const current = new Map()
  for (const row of versions) {
    if (row.projectNo && row.status === '当前版本') {
      const entries = current.get(row.projectNo) || []
      entries.push(row.version)
      current.set(row.projectNo, entries)
    }
  }
  return schedules.filter(row => {
    const entries = current.get(row.projectNo) || []
    return entries.length === 1 && entries[0] && row.version === entries[0] && row.visit
  }).map(row => ({ ...row, visitName: row.visit }))
}

/** Validate the whole batch before any inventory is mutated. */
export function prepareHospitalDrugBatch(batches, subjects, visits, screenKeys, visitKeys, quantity) {
  const qty = Number(quantity)
  if (!Array.isArray(batches) || !batches.length || batches.some(row => !row.projectNo || row.id == null)) return { error: '请选择有效批次' }
  if (new Set(batches.map(row => String(row.id))).size !== batches.length) return { error: '批次编号不唯一' }
  if (!Number.isInteger(qty) || qty <= 0) return { error: '每位参与者每个访视的发放数量必须为正整数' }
  if (!Array.isArray(screenKeys) || !screenKeys.length || new Set(screenKeys).size !== screenKeys.length) return { error: '请选择不重复的参与者' }
  if (!Array.isArray(visitKeys) || !visitKeys.length || new Set(visitKeys).size !== visitKeys.length) return { error: '请选择不重复的访视' }
  const selectedSubjects = []
  for (const key of screenKeys) {
    const matches = subjects.filter(row => row.projectNo && row.screenNo && drugBatchOptionKey(row.projectNo, row.screenNo) === key)
    if (matches.length !== 1) return { error: '参与者不存在或筛选号在项目内不唯一' }
    selectedSubjects.push(matches[0])
  }
  const availableVisits = new Map()
  for (const visit of visits) if (visit.projectNo && visit.visitName) availableVisits.set(drugBatchOptionKey(visit.projectNo, visit.visitName), visit)
  const selectedVisits = visitKeys.map(key => availableVisits.get(key))
  if (selectedVisits.some(row => !row)) return { error: '所选访视已不存在' }
  const projects = new Set(batches.map(row => row.projectNo))
  if (selectedSubjects.some(row => !projects.has(row.projectNo)) || selectedVisits.some(row => !projects.has(row.projectNo))) return { error: '所选参与者或访视没有对应项目的药品批次' }
  const operations = []
  for (const batch of batches) {
    const people = selectedSubjects.filter(row => row.projectNo === batch.projectNo)
    const projectVisits = selectedVisits.filter(row => row.projectNo === batch.projectNo)
    if (!people.length || !projectVisits.length) return { error: `项目 ${batch.projectNo} 缺少参与者或访视` }
    const total = qty * people.length * projectVisits.length
    if (!Number.isSafeInteger(total) || total > Number(batch.availableQty || 0)) return { error: `批次 ${batch.batch} 可用库存不足，需 ${total} 件` }
    let codes = []
    if (Array.isArray(batch.codes)) {
      codes = batch.codes.filter(row => row.status === '在库').map(row => row.code)
      if (codes.length < total || new Set(codes).size !== codes.length || codes.some(code => !code)) return { error: `批次 ${batch.batch} 的可用编码不足或不唯一` }
    }
    let index = 0
    for (const subject of people) for (const visit of projectVisits) {
      const payload = { qty, screenNo: subject.screenNo, visit: visit.visitName, codes: Array.isArray(batch.codes) ? codes.slice(index, index + qty) : null }
      const error = validateDrugDispense(batch, payload)
      if (error) return { error: `批次 ${batch.batch}：${error}` }
      operations.push({ batch, payload })
      index += qty
    }
  }
  return { error: '', operations }
}

export function applyHospitalDrugBatch(batches, subjects, visits, screenKeys, visitKeys, quantity, time) {
  const result = prepareHospitalDrugBatch(batches, subjects, visits, screenKeys, visitKeys, quantity)
  if (result.error) return result
  for (const { batch, payload } of result.operations) {
    const codes = applyDispense(batch, payload, time)
    if (!Array.isArray(batch.logs)) batch.logs = []
    batch.logs.push({ type: '发放', time, qty: payload.qty, operator: '药品管理员', remark: `全院批量发放 / ${payload.screenNo} / ${payload.visit}`, codes })
  }
  return result
}
