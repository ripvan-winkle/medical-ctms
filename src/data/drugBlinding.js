/**
 * 设盲包装（Blinding Packaging）—— **单一数据来源**
 *
 * 依据《CTMS 系统操作手册》「9.3 设盲包装」：
 *   · 「新增包装」添加一种包装；「复制」复制当前内容（复制后可再「编辑」）；
 *     **包装还未被使用时可「删除」**；
 *   · 新增时输入**包装名称**，再选择本盲态包装中**真实要放置**哪些药品、
 *     药品的规格及放置数量（选药品时要选合适的**单位**）。
 *
 * 「分装规则备案」（手册注明「慎用，现几乎无此操作」）：
 *   · 定义在**医院重新包装后**新的药品编号信息；
 *   · 可「新增规则 / 导入规则 / 打印随机表 / 批量删除」，**已被使用的不可删除**；
 *   · 每条规则要选「分装后药品对应的盲态包装」；
 *   · ⚠️ 若药品到机构时是**未分配编号的大包装**、发放前才拆成小包装，
 *     这种属于**不设盲**的分装，**无需选择盲态包装**（`blindingId` 留空）。
 */

import { reactive } from 'vue'
import { findUniqueRecord } from '../utils/uniqueRecord.js'
import { drugDictionary } from './drugManagement.js'

/** 分装后可选的入库 / 发放单位 */
export const BLINDING_UNITS = ['盒', '板', '瓶', '支', '片', '粒', '袋']

/** 盲态包装 */
export const blindingPackages = reactive([
  {
    id: 'BP-2026-001',
    name: '试验药 A 组包装',
    createdAt: '2026-08-15',
    used: true,
    items: [
      { drugId: 'DD-001', drugName: 'CT-101', spec: '50mg/瓶', unit: '盒', qty: 2 },
      { drugId: 'DD-002', drugName: 'CT-101', spec: '100mg/瓶', unit: '瓶', qty: 1 }
    ]
  },
  {
    id: 'BP-2026-002',
    name: '安慰剂 B 组包装',
    createdAt: '2026-08-15',
    used: false,
    items: [
      { drugId: 'DD-003', drugName: '安慰剂', spec: '50mg/瓶', unit: '盒', qty: 2 }
    ]
  },
  {
    id: 'BP-2026-003',
    name: '开放标签包装',
    createdAt: '2026-09-02',
    used: false,
    items: []
  }
])

/** 分装规则备案 */
export const repackRules = reactive([
  {
    id: 'RP-2026-001',
    newDrugNo: 'CT-101-R001',
    drugId: 'DD-001',
    drugName: 'CT-101',
    spec: '50mg/瓶',
    unit: '盒',
    blindingId: 'BP-2026-001',
    used: true
  },
  {
    id: 'RP-2026-002',
    newDrugNo: 'CT-101-R002',
    drugId: 'DD-003',
    drugName: '安慰剂',
    spec: '50mg/瓶',
    unit: '盒',
    blindingId: '',
    used: false
  }
])

/** 可选药品（来自药品字典） */
export function drugOptions() {
  return drugDictionary
    .filter(d => d.status === '启用')
    .map(d => ({ value: d.id, label: `${d.genericName} · ${d.spec}` }))
}

/** 按 id 取药品 */
export const drugById = id => drugDictionary.find(d => d.id === id)

/** Historical snapshots may no longer match the current dictionary; never silently rewrite them. */
export function drugItemMatchesDictionary(item) {
  const matches = drugDictionary.filter(row => row.id === item?.drugId)
  return matches.length === 1 && matches[0].genericName === item.drugName && matches[0].spec === item.spec
}

/**
 * 包装是否「已被使用」
 *
 * 手册说「在包装还未被使用的时候，可删除」。这里把两种占用都算进去：
 *   ① 已随药品入库 / 发放使用过（`used`）
 *   ② 被某条分装规则引用（引用中删除会让规则悬空）
 */
export function packageInUse(pkg) {
  if (!pkg) return false
  if (pkg.used) return true
  return repackRules.some(r => r.blindingId === pkg.id)
}

/** 包装内药品总数量 */
export function packageQty(pkg) {
  return (pkg?.items || []).reduce((n, it) => n + (Number(it.qty) || 0), 0)
}

function nextPackageId() {
  let number = blindingPackages.length + 1
  let id = `BP-2026-${String(number).padStart(3, '0')}`
  while (blindingPackages.some(row => row.id === id)) id = `BP-2026-${String(++number).padStart(3, '0')}`
  return id
}

export function createPackageDraft() {
  return { id: '', name: '', createdAt: new Date().toISOString().slice(0, 10), used: false, items: [] }
}

export function commitPackageDraft(draft, sourceId, originalSnapshot) {
  if (!draft || !String(draft.name || '').trim() || !Array.isArray(draft.items)) return null
  if (draft.items.some(item => !drugItemMatchesDictionary(item) || !BLINDING_UNITS.includes(item.unit) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 9999)) return null
  if (sourceId) {
    const source = findUniqueRecord(blindingPackages, sourceId)
    if (!source || JSON.stringify(source) !== originalSnapshot) return null
    source.name = draft.name.trim()
    source.items = draft.items.map(item => ({ ...item }))
    return source
  }
  const source = { ...createPackageDraft(), id: nextPackageId(), name: draft.name.trim(), items: draft.items.map(item => ({ ...item })) }
  blindingPackages.push(source)
  return source
}

/** 新增一种包装 */
export function addPackage(name = '') {
  const pkg = {
    id: nextPackageId(),
    name: name || '未命名包装',
    createdAt: new Date().toISOString().slice(0, 10),
    used: false,
    items: []
  }
  blindingPackages.push(pkg)
  return pkg
}

/** 复制一种包装（手册：点击「复制」复制当前内容，可通过「编辑」修改） */
export function copyPackage(id) {
  const src = findUniqueRecord(blindingPackages, id)
  if (!src) return null
  const pkg = {
    id: nextPackageId(),
    name: `${src.name}（副本）`,
    createdAt: new Date().toISOString().slice(0, 10),
    used: false,
    items: src.items.map(it => ({ ...it }))
  }
  blindingPackages.push(pkg)
  return pkg
}

/** 删除包装 —— 已被使用不可删 */
export function removePackage(id) {
  const source = findUniqueRecord(blindingPackages, id)
  if (!source || packageInUse(source)) return false
  const i = blindingPackages.indexOf(source)
  if (i < 0) return false
  blindingPackages.splice(i, 1)
  return true
}

/** 包装内新增一条药品明细 */
export function addPackageItem(pkg, drugId) {
  const d = drugById(drugId)
  if (!d) return null
  const item = { drugId, drugName: d.genericName, spec: d.spec, unit: BLINDING_UNITS[0], qty: 1 }
  pkg.items.push(item)
  return item
}

/** 新增分装规则 */
export function addRepackRule() {
  let index = 1
  while (repackRules.some(row => row.id === `RP-2026-${String(index).padStart(3, '0')}`)) index++
  const rule = {
    id: `RP-2026-${String(index).padStart(3, '0')}`,
    newDrugNo: '',
    drugId: '',
    drugName: '',
    spec: '',
    unit: BLINDING_UNITS[0],
    blindingId: '',
    used: false
  }
  repackRules.push(rule)
  return rule
}

/** 批量删除分装规则 —— 已被使用的不可删除，返回实际删除条数 */
export function removeRepackRules(ids) {
  const set = new Set(ids)
  if ([...set].some(id => !id || repackRules.filter(row => row.id === id).length !== 1)) return 0
  let n = 0
  for (let i = repackRules.length - 1; i >= 0; i--) {
    if (set.has(repackRules[i].id) && !repackRules[i].used) {
      repackRules.splice(i, 1)
      n++
    }
  }
  return n
}
