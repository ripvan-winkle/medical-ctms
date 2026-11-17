/**
 * 药品包装规格备案（Packaging Specification）—— **单一数据来源**
 *
 * 依据《CTMS 系统操作手册》「9.2 新增包装规格备案」：
 *   · 先选**单位**（医院有常用单位可在配置里维护，省去每个项目单独添加）；
 *   · 「新增外包装」= 最外层、**贴有药品编号**的那层；鼠标移入已有包装可「加内包装」；
 *   · 搭好后**自动生成规格描述**（如 `1 盒 × 2 板 × 10 片`），要留意单位顺序；
 *   · 删除时若该包装有内包装，需二选一：
 *       「仅删除该条」= 内包装不删、直接挂靠被删包装的**上一级**；
 *       「删除该条及后续内包装」= 连同下游全部删除；
 *   · **已入库的包装规格不可删除和修改**；
 *   · 提交：无需审核的药品只有「保存」（保存后即为「已备案」，可投入使用）；
 *     需审核的药品填好后走「提交」。
 *
 * ⚠️ `layers` 用**扁平数组 + parentId**，不用嵌套 children ——
 *    「仅删除该条」要把子节点改挂到祖父上，扁平结构改一个 parentId 就够，
 *    嵌套结构得递归搬运，很容易出错。
 */

import { reactive } from 'vue'
import { findUniqueRecord } from '../utils/uniqueRecord.js'
import { drugDictionary } from './drugManagement.js'

/** 单位字典（可维护：医院常用单位只维护一次，各项目复用） */
export const unitOptions = reactive(['盒', '板', '瓶', '支', '袋', '片', '粒', 'ml'])

/** 药品包装规格 */
export const packagingSpecs = reactive([
  {
    id: 'PKG-2026-001',
    drugId: 'DD-001',
    drugName: 'CT-101',
    drugSpec: '50mg/瓶',
    status: '已备案',
    inStock: true,
    submittedAt: '2026-08-12',
    reviewedBy: '机构药房 · 褚某',
    opinion: '',
    layers: [
      { id: 'L1', parentId: '', unit: '盒', qty: 1 },
      { id: 'L2', parentId: 'L1', unit: '板', qty: 2 },
      { id: 'L3', parentId: 'L2', unit: '片', qty: 10 }
    ]
  },
  {
    id: 'PKG-2026-002',
    drugId: 'DD-002',
    drugName: 'CT-101',
    drugSpec: '100mg/瓶',
    status: '已备案',
    inStock: false,
    submittedAt: '2026-08-12',
    reviewedBy: '机构药房 · 褚某',
    opinion: '',
    layers: [
      { id: 'L1', parentId: '', unit: '盒', qty: 1 },
      { id: 'L2', parentId: 'L1', unit: '瓶', qty: 1 }
    ]
  },
  {
    id: 'PKG-2026-003',
    drugId: 'DD-003',
    drugName: '安慰剂',
    drugSpec: '50mg/瓶',
    status: '待审核',
    inStock: false,
    submittedAt: '2026-09-20',
    reviewedBy: '',
    opinion: '',
    layers: [
      { id: 'L1', parentId: '', unit: '盒', qty: 1 },
      { id: 'L2', parentId: 'L1', unit: '板', qty: 2 },
      { id: 'L3', parentId: 'L2', unit: '片', qty: 10 }
    ]
  }
])

let layerSeq = 100
function nextLayerId() {
  return 'L' + (++layerSeq)
}

/** 某药品的规格列表 */
export function specsOfDrug(drugId) {
  return packagingSpecs.filter(s => s.drugId === drugId)
}

/** 该规格下某层的直接子层（按插入顺序） */
export function childrenOf(spec, parentId) {
  return spec.layers.filter(l => l.parentId === (parentId || ''))
}

/**
 * 生成规格描述 —— 从根到叶拼「1 盒 × 2 板 × 10 片」
 *
 * 多个最外层包装（同一药品两种包装）用 ` / ` 分隔。
 */
export function specText(spec) {
  const walk = (parentId, acc) => {
    const kids = childrenOf(spec, parentId)
    if (!kids.length) return acc
    // 一条链上每层取第一个子节点（同层多规格时并列展示）
    return kids.map(k => {
      const part = `${k.qty} ${k.unit}`
      const next = walk(k.id, [])
      return next.length ? `${part} × ${next[0]}` : part
    })
  }
  const roots = childrenOf(spec, '')
  if (!roots.length) return '（未设置包装层级）'
  const texts = roots.map(r => {
    const inner = walk(r.id, [])
    return inner.length ? `${r.qty} ${r.unit} × ${inner[0]}` : `${r.qty} ${r.unit}`
  })
  return texts.join(' / ')
}

/** 是否可编辑 —— 已入库或待审核时锁定（手册：已入库不可删除和修改） */
export function canEditSpec(spec) {
  if (!spec) return false
  if (spec.inStock) return false
  return spec.status !== '待审核'
}

/** 不可编辑的原因（用于界面上说清楚为什么按钮是灰的） */
export function lockReason(spec) {
  if (!spec) return ''
  if (spec.inStock) return '该包装规格已入库，按手册要求不可删除和修改'
  if (spec.status === '待审核') return '已提交审核，审核期间不可修改'
  return ''
}

/** 新增最外层包装（贴药品编号的那层） */
export function addRootLayer(spec) {
  if (!canEditSpec(spec)) return null
  const layer = { id: nextLayerId(), parentId: '', unit: unitOptions[0], qty: 1 }
  spec.layers.push(layer)
  if (spec.status !== '未备案') spec.status = '未备案'
  return layer
}

/** 给某层加内包装 */
export function addInnerLayer(spec, parentId) {
  if (!canEditSpec(spec)) return null
  const layer = { id: nextLayerId(), parentId, unit: unitOptions[0], qty: 1 }
  spec.layers.push(layer)
  if (spec.status !== '未备案') spec.status = '未备案'
  return layer
}

/**
 * 删除某一层
 * @param mode 'only' 仅删除该条（子层挂靠上一级）| 'cascade' 删除该条及后续内包装
 */
export function removeLayer(spec, layerId, mode = 'cascade') {
  if (!canEditSpec(spec)) return false
  const target = spec.layers.find(l => l.id === layerId)
  if (!target) return false
  if (mode === 'cascade') {
    const doomed = new Set([layerId])
    let grew = true
    while (grew) {
      grew = false
      for (const l of spec.layers) {
        if (!doomed.has(l.id) && doomed.has(l.parentId)) { doomed.add(l.id); grew = true }
      }
    }
    spec.layers = spec.layers.filter(l => !doomed.has(l.id))
  } else {
    // 仅删除该条：把直接子层改挂到被删层的父级上
    spec.layers.forEach(l => { if (l.parentId === layerId) l.parentId = target.parentId })
    spec.layers = spec.layers.filter(l => l.id !== layerId)
  }
  return true
}

/** 该层是否还有内包装（决定删除时要不要弹二选一） */
export function hasInner(spec, layerId) {
  return spec.layers.some(l => l.parentId === layerId)
}

/**
 * 把扁平 layers 展平成「带层级深度」的行列表，供编辑器缩进渲染
 * 返回顺序即树的前序遍历顺序。
 */
export function flattenLayers(spec) {
  const out = []
  const walk = (parentId, depth) => {
    childrenOf(spec, parentId).forEach(l => {
      out.push({ ...l, depth })
      walk(l.id, depth + 1)
    })
  }
  walk('', 0)
  return out
}

/** 修改某层的单位 / 数量 */
export function setLayer(spec, layerId, patch) {
  if (!canEditSpec(spec)) return false
  const layer = spec.layers.find(l => l.id === layerId)
  if (!layer) return false
  Object.assign(layer, patch)
  return true
}

/** 保存（无需审核的药品：保存即「已备案」，可投入使用） */
export function saveSpec(spec) {
  if (!canEditSpec(spec)) return false
  if (!spec.layers.length) return false
  spec.status = '已备案'
  spec.submittedAt = new Date().toISOString().slice(0, 10)
  return true
}

/** 提交审核（需审核的药品） */
export function submitSpec(spec) {
  if (!canEditSpec(spec)) return false
  if (!spec.layers.length) return false
  spec.status = '待审核'
  spec.submittedAt = new Date().toISOString().slice(0, 10)
  return true
}

/** 新增一条包装规格（选药品） */
export function createSpec(drugId) {
  const drug = drugDictionary.find(d => d.id === drugId)
  if (!drug) return null
  const spec = {
    id: `PKG-2026-${String(packagingSpecs.length + 1).padStart(3, '0')}`,
    drugId,
    drugName: drug.genericName,
    drugSpec: drug.spec,
    status: '未备案',
    inStock: false,
    submittedAt: '',
    reviewedBy: '',
    opinion: '',
    layers: []
  }
  packagingSpecs.push(spec)
  return spec
}

/** Build an isolated draft; opening the editor must not mutate the shared dictionary. */
export function createSpecDraft(drugId) {
  const drug = drugDictionary.find(row => row.id === drugId && row.status === '启用')
  if (!drug) return null
  return { id: '', drugId, drugName: drug.genericName, drugSpec: drug.spec, status: '未备案', inStock: false, submittedAt: '', reviewedBy: '', opinion: '', layers: [] }
}

/** Commit only if the original shared record remains unchanged and editable. */
export function commitSpecDraft(draft, sourceId, originalSnapshot) {
  if (!draft || !Array.isArray(draft.layers) || !draft.layers.length) return null
  if (sourceId) {
    const source = findUniqueRecord(packagingSpecs, sourceId)
    if (!source || !canEditSpec(source) || JSON.stringify(source) !== originalSnapshot || source.drugId !== draft.drugId) return null
    Object.assign(source, { status: draft.status, submittedAt: draft.submittedAt, layers: draft.layers.map(layer => ({ ...layer })) })
    return source
  }
  if (!drugDictionary.some(row => row.id === draft.drugId && row.status === '启用')) return null
  let seq = packagingSpecs.length + 1
  let id = `PKG-2026-${String(seq).padStart(3, '0')}`
  while (packagingSpecs.some(row => row.id === id)) id = `PKG-2026-${String(++seq).padStart(3, '0')}`
  const source = { ...draft, id, layers: draft.layers.map(layer => ({ ...layer })) }
  packagingSpecs.push(source)
  return source
}
