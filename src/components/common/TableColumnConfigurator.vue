<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { tableConfigIdentity } from '../../utils/tableConfigIdentity.js'
import { effectiveColumnOrder } from '../../utils/tableColumnOrder.js'
import { createTableNaturalOrderCache } from '../../utils/tableNaturalOrder.js'

/**
 * 全局表格列配置
 *
 * 目标：**所有 el-table** 都能配置列的显隐，不用逐张表改模板。
 *
 * 交互（对齐参考图）：
 *  · 每张表**上方注入一行工具行**，右侧一个「列配置」图标按钮；
 *  · 点按钮弹出面板：全选 + 每列一个勾选框 + 底部「恢复默认 / 取消 / 确认」；
 *  · **暂存式**：勾选只改草稿，点「确认」才落库并生效，「取消」丢弃。
 *
 * 实现要点：
 *  · 扫描当前页面可见的 .el-table，按「表」分组列出表头；
 *  · 勾选后给对应 th / col / td 加 display:none（Element Plus 2.8+ 的固定列是 sticky，
 *    只有一张 header 表 + 一张 body 表，按索引对齐即可）；
 *  · 配置按「路由 + 表标题」存 localStorage，跨页面/刷新保留；
 *  · MutationObserver 监听 DOM 变化，分页/筛选/切路由后自动重新应用。
 *
 * ⚠️ 固定列（fixed）也支持显隐：隐藏后由 recalcFixed() 重算 sticky 偏移与阴影类，
 *    否则后面的固定列会留出被隐藏列宽度的空隙（实测隐藏「操作」后「状态」仍 right:110px）。
 */
const STORAGE_KEY = 'ctms_table_columns_v1'
const ROW_CLASS = 'ctms-table-tools-row'
const BTN_CLASS = 'ctms-colcfg-trigger'

const route = useRoute()

/** 非响应式：里面存 DOM 元素，交给 Vue 代理没意义还慢 */
let entries = []
// A table DOM node may remain mounted while its record/variant changes.
const triggers = new Map()

const popVisible = ref(false)
const anchorEl = shallowRef(null)
const activeEntry = shallowRef(null)
const draft = ref([])
const dragFrom = ref(-1)
const dragOff = ref(false)

let observer = null
let timer = null
let injecting = false

const norm = s => String(s || '').replace(/\s+/g, ' ').trim()

function readStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}
    // 兼容旧格式（值直接是隐藏列数组）→ 新格式 { hidden, pinned }
    const out = {}
    Object.keys(raw).forEach(k => {
      const v = raw[k]
      if (Array.isArray(v)) out[k] = { hidden: v, pinned: {}, order: [] }
      // ⚠️ order 也要带上 —— 归一化时漏掉它，读回来的配置就没有顺序，
      //    表现为「拖完确认了、表格纹丝不动」（踩过）
      else out[k] = { hidden: v.hidden || [], pinned: v.pinned || {}, order: v.order || [] }
    })
    return out
  } catch { return {} }
}
function writeStore(store) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)) } catch { /* ignore */ }
}
const confOf = (store, key) => store[key] || { hidden: [], pinned: {} }

/** 表头列（含空表头的选择列，保证 index 与 td/col 对齐） */
function columnsOf(tableEl) {
  const ths = [...tableEl.querySelectorAll('thead tr:last-child th')]
  const seen = {}
  return ths.map((th, index) => {
    const label = norm(th.innerText)
    const n = (seen[label] = (seen[label] || 0) + 1)
    return {
      index,
      label,
      key: label ? (n > 1 ? `${label}#${n}` : label) : `__col_${index}__`,
      // 自己钉的列（有 data-ctms-pin）不算「模板已固定」，否则钉完就锁死、不能再改
      fixed: /el-table-fixed-column--/.test(th.className) && !th.hasAttribute('data-ctms-pin')
    }
  })
}

/** 给表起一个可读标题，用于持久化 key */
function titleOf(el) {
  const container = el.closest('.management-table-wrap, .panel, .el-dialog, .el-drawer, .project-secondary-content')
  const selectors = [
    '.project-table-toolbar-left strong',
    '.p1c-panel-head strong',
    '.vcfg-panel-head strong',
    '.el-dialog__title',
    '.el-drawer__title',
    'strong', 'h2', 'h3'
  ]
  if (container) {
    for (const sel of selectors) {
      const n = container.querySelector(sel)
      if (n && norm(n.innerText)) return norm(n.innerText)
    }
  }
  return ''
}

function visibleTables() {
  return [...document.querySelectorAll('.el-table')].filter(el => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
}

function applyTable(el, hiddenSet, cols) {
  const mainCols = cols || columnsOf(el.querySelector('.el-table__header-wrapper table') || el.querySelector('table'))
  const mainKeys = mainCols.map(c => c.key)
  el.querySelectorAll('table').forEach(tb => {
    const ownThs = [...tb.querySelectorAll('thead tr:last-child th')]
    const keys = ownThs.length ? columnsOf(tb).map(c => c.key) : mainKeys
    ownThs.forEach((th, i) => { th.style.display = hiddenSet.has(keys[i]) ? 'none' : '' })
    tb.querySelectorAll('colgroup col').forEach((c, i) => { c.style.display = hiddenSet.has(keys[i]) ? 'none' : '' })
    tb.querySelectorAll('tbody tr').forEach(tr => {
      [...tr.children].forEach((td, i) => { td.style.display = hiddenSet.has(keys[i]) ? 'none' : '' })
    })
  })
}

/* ---------------- 图钉（固定列） ---------------- */

/** 当前 DOM 顺序的列 key（移动后会变，所以每次重新读） */
function keysOf(el) {
  return columnsOf(el.querySelector('.el-table__header-wrapper table') || el.querySelector('table')).map(c => c.key)
}

/** 只有单行表头能安全地换位置（分组表头有 colspan，挪了会错位） */
function singleRowHeader(el) {
  const tb = el.querySelector('.el-table__header-wrapper table')
  return !!tb && tb.querySelectorAll('thead tr').length === 1
}

/** 把第 from 个单元格移到 to 位置；对每张表都做，保证 col / th / td 对齐 */
function moveCell(parent, from, to, sel) {
  const kids = [...parent.children].filter(c => c.matches(sel))
  if (kids.length !== parent.children.length || from >= kids.length) return
  const node = kids[from]
  parent.removeChild(node)
  const rest = kids.filter((_, i) => i !== from)
  if (to >= rest.length) parent.appendChild(node)
  else parent.insertBefore(node, rest[to])
}

function moveColumn(el, from, to) {
  el.querySelectorAll('table').forEach(tb => {
    const cg = tb.querySelector('colgroup')
    if (cg) moveCell(cg, from, to, 'col')
    tb.querySelectorAll('thead tr').forEach(tr => moveCell(tr, from, to, 'th'))
    tb.querySelectorAll('tbody tr').forEach(tr => moveCell(tr, from, to, 'td'))
  })
}

/** 给第 index 列打上固定列类（EP 靠这个类做 position:sticky） */
function markPin(el, index, side) {
  const cls = side === 'left' ? 'el-table-fixed-column--left' : 'el-table-fixed-column--right'
  el.querySelectorAll('table').forEach(tb => {
    tb.querySelectorAll('thead tr, tbody tr').forEach(tr => {
      const cell = tr.children[index]
      if (!cell) return
      cell.classList.add(cls)
      cell.setAttribute('data-ctms-pin', side)
    })
  })
}

/**
 * 把列按目标顺序摆好（对每张表都做，保证 col / th / td 对齐）
 * 已经是对的就直接返回 —— 每次 refresh 都会调，别白跑。
 */
function reorderTo(el, target) {
  const cur = keysOf(el)
  if (cur.length !== target.length || cur.every((k, i) => k === target[i])) return
  for (let i = 0; i < target.length; i++) {
    const from = keysOf(el).indexOf(target[i])
    if (from < 0 || from === i) continue
    moveColumn(el, from, i)
  }
}

/**
 * 生效顺序 = 用户拖拽保存的顺序（若有）∩ 当前存在的列，缺的按自然顺序补在后面
 * ⚠️ 列可能增删（改模板/不同数据），存储里的 order 不能直接当真用
 */
/** 首次见到这张表时记下「自然顺序」与「模板自带的固定列」，之后所有排布都从它推导 */
const cachedNaturalOrder = createTableNaturalOrderCache()
function naturalOf(el, key) {
  const order = keysOf(el)
  return cachedNaturalOrder(el, key, order, () => {
    const info = { order, left: new Set(), right: new Set() }
    const ths = [...el.querySelectorAll('.el-table__header-wrapper thead th')]
    ths.forEach((th, i) => {
      if (th.hasAttribute('data-ctms-pin')) return
      if (th.classList.contains('el-table-fixed-column--left')) info.left.add(order[i])
      if (th.classList.contains('el-table-fixed-column--right')) info.right.add(order[i])
    })
    return info
  })
}

/**
 * 应用图钉（固定列）
 *
 * ⚠️ **加式管理**：只撤销自己加过的（`data-ctms-pin` 标记），
 *    模板里 `fixed="left"` 的那些列一律不碰 —— 否则会把 EP 自带的固定列清掉。
 * ⚠️ **声明式重排**：目标顺序 = 模板左固定 → 钉左 → 中间 → 钉右 → 模板右固定。
 *    这样「钉 / 改钉 / 取消钉」三种情况走同一套计算，取消钉能自然回到原位。
 *    （早先做成「钉的时候挪一次」，取消钉后列会卡在挪过去的位置 ✗）
 * ⚠️ EP 的 sticky 偏移按顺序累加，列不在边缘时偏移会算错 —— 所以必须挪到边缘。
 */
function applyPins(el, pinned, order, nat) {
  el.querySelectorAll('[data-ctms-pin]').forEach(c => {
    c.removeAttribute('data-ctms-pin')
    c.classList.remove('el-table-fixed-column--left', 'el-table-fixed-column--right')
    // ⚠️ 必须清掉内联偏移：钉左改钉右时若留着 left，sticky 会同时受两个方向约束，
    //    列会卡在旧的 left 位置不动（实测改钉右后 left=322px 仍然生效 ✗）
    c.style.left = ''
    c.style.right = ''
  })
  const pins = pinned || {}
  const pinKeys = Object.keys(pins)
  if (pinKeys.length && !singleRowHeader(el)) return   // 分组表头不支持挪列

  const base = effectiveColumnOrder(nat.order, order)
  const L = base.filter(k => nat.left.has(k))
  const R = base.filter(k => nat.right.has(k))
  const pL = base.filter(k => pins[k] === 'left' && !nat.left.has(k) && !nat.right.has(k))
  const pR = base.filter(k => pins[k] === 'right' && !nat.left.has(k) && !nat.right.has(k))
  const used = new Set([...L, ...R, ...pL, ...pR])
  const mid = base.filter(k => !used.has(k))

  reorderTo(el, [...L, ...pL, ...mid, ...pR, ...R])

  pL.forEach(k => markPin(el, keysOf(el).indexOf(k), 'left'))
  pR.forEach(k => markPin(el, keysOf(el).indexOf(k), 'right'))
}

/**
 * 重算固定列的 sticky 偏移
 *
 * ⚠️ Element Plus 的 left/right 偏移是**按列宽预先算好的**；隐藏固定列后不重算，
 *    后面的固定列会留出被隐藏列宽度的空隙（实测隐藏「操作」后「状态」仍 right:110px）。
 */
function recalcFixed(el) {
  const headerTable = el.querySelector('.el-table__header-wrapper table')
  if (!headerTable) return
  const ths = [...headerTable.querySelectorAll('thead tr:last-child th')]
  if (!ths.length) return
  const visible = i => getComputedStyle(ths[i]).display !== 'none'
  const leftIdx = []
  const rightIdx = []
  let left = 0
  ths.forEach((th, i) => {
    if (!th.classList.contains('el-table-fixed-column--left')) return
    if (!visible(i)) return
    th.style.left = `${left}px`
    leftIdx.push(i)
    left += th.getBoundingClientRect().width
  })
  let right = 0
  for (let i = ths.length - 1; i >= 0; i--) {
    const th = ths[i]
    if (!th.classList.contains('el-table-fixed-column--right')) continue
    if (!visible(i)) continue
    th.style.right = `${right}px`
    rightIdx.push(i)
    right += th.getBoundingClientRect().width
  }
  ths.forEach(th => th.classList.remove('is-last-column', 'is-first-column'))
  if (leftIdx.length) ths[leftIdx[leftIdx.length - 1]].classList.add('is-last-column')
  if (rightIdx.length) ths[rightIdx[rightIdx.length - 1]].classList.add('is-first-column')

  el.querySelectorAll('.el-table__body-wrapper table').forEach(tb => {
    tb.querySelectorAll('tbody tr').forEach(tr => {
      const tds = [...tr.children]
      tds.forEach(td => td.classList.remove('is-last-column', 'is-first-column'))
      leftIdx.forEach(i => { if (tds[i]) tds[i].style.left = ths[i].style.left })
      rightIdx.forEach(i => { if (tds[i]) tds[i].style.right = ths[i].style.right })
      if (leftIdx.length && tds[leftIdx[leftIdx.length - 1]]) tds[leftIdx[leftIdx.length - 1]].classList.add('is-last-column')
      if (rightIdx.length && tds[rightIdx[rightIdx.length - 1]]) tds[rightIdx[rightIdx.length - 1]].classList.add('is-first-column')
    })
  })
}

/**
 * 在表格上方保证有一行工具行 + 一个「列配置」按钮
 *
 * 用 data-ctms-colcfg 标记归属，refresh 时按标记复用，避免每次重建 DOM
 * （重建会触发 MutationObserver → 又刷新 → 死循环）。
 */
function ensureTrigger(entry) {
  const el = entry.el
  const parent = el.parentElement
  if (!parent) return

  // 查找范围要往上抬一层：表格常被 .list-table-scroll 包着，而工具条是它的**兄弟**，
  // 只在 el.parentElement 里找不到槽位/已有按钮，会导致「多出一行」+ 每次刷新重复注入。
  const scope = el.closest('.panel') || el.closest('.management-table-wrap, .finance-overview-shell') || parent

  const owned = triggers.get(el)
  if (owned?.isConnected) {
    owned.dataset.ctmsColcfg = entry.key
    return
  }

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = BTN_CLASS
  btn.title = '列配置'
  btn.setAttribute('aria-label', '列配置')
  btn.dataset.ctmsColcfg = entry.key
  triggers.set(el, btn)
  btn.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">'
    + '<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/>'
    + '<path d="M2.2 6.2h11.6M6.2 6.2v7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>'

  // 若表格上方已有工具行，并且预留了槽位（data-ctms-tools-slot），
  // 就把按钮放进那一行，**不再额外插一整行**（否则会出现「说明一行 + 列配置一行」）。
  const slot = scope.querySelector('[data-ctms-tools-slot]')
  if (slot) {
    slot.appendChild(btn)
    return
  }

  const row = document.createElement('div')
  row.className = ROW_CLASS
  parent.insertBefore(row, el)
  row.appendChild(btn)
}

function refresh() {
  if (injecting) return
  injecting = true
  try {
    const store = readStore()
    const list = []
    const seen = {}
    const seenStable = {}
    const seenLegacyStable = {}
    let migrated = false
    const tables = visibleTables()
    const liveTables = new Set(tables)
    for (const [table, button] of triggers) {
      if (liveTables.has(table) && button.isConnected) continue
      const row = button.parentElement
      button.remove()
      if (row?.classList.contains(ROW_CLASS) && !row.children.length) row.remove()
      triggers.delete(table)
    }
    tables.forEach((el, i) => {
      const title = titleOf(el) || `表格 ${i + 1}`
      let legacyKey = `${route.path}|${title}`
      const n = (seen[legacyKey] = (seen[legacyKey] || 0) + 1)
      if (n > 1) legacyKey += `#${n}`
      const stableId = el.getAttribute('data-ctms-table-id')
      const variant = el.getAttribute('data-ctms-table-variant') || ''
      const identity = `${route.path}|@${stableId}|${variant}`
      const occurrence = (seenStable[identity] = (seenStable[identity] || 0) + 1)
      const oldIdentity = `${route.path}|@${stableId}`
      const legacyOccurrence = (seenLegacyStable[oldIdentity] = (seenLegacyStable[oldIdentity] || 0) + 1)
      const resolved = tableConfigIdentity(store, route.path, stableId, variant, legacyKey, occurrence, legacyOccurrence)
      const key = resolved.key
      if (resolved.migrated) migrated = true
      const conf = confOf(store, key)

      // ⚠️ 顺序：先捕获自然顺序（必须在挪节点之前）→ 应用图钉与排序 →
      //    再重新读列（DOM 已是最终顺序）→ 再隐藏 → 最后重算 sticky 偏移。
      //    反过来做，隐藏用的索引会和移动后的 DOM 对不上。
      const nat = naturalOf(el, key)
      applyPins(el, conf.pinned, conf.order, nat)
      const cols = columnsOf(el.querySelector('.el-table__header-wrapper table') || el.querySelector('table'))
      const hidden = new Set(conf.hidden)
      applyTable(el, hidden, cols)
      recalcFixed(el)

      // 面板按「自然顺序」列（钉/排序是叠加在它上面的，不能把移动后的位置当成顺序）
      const labelByKey = new Map(cols.map(c => [c.key, c.label]))
      const configCols = nat.order
        .map(k => ({ key: k, label: labelByKey.get(k) || '', fixed: nat.left.has(k) || nat.right.has(k) }))
        .filter(c => c.label)
      const entry = {
        key, title, el, variant, path: route.path, cols: configCols, hidden,
        pinned: conf.pinned || {},
        order: conf.order || [],
        grouped: !singleRowHeader(el)
      }
      list.push(entry)
      // 至少有两列可配置才挂入口（只剩一列时藏了没意义）
      if (configCols.length > 1) ensureTrigger(entry)
    })
    entries = list
    if (popVisible.value && activeEntry.value && !list.some(entry => entry.el === activeEntry.value.el && entry.key === activeEntry.value.key)) popVisible.value = false
    if (migrated) writeStore(store)
  } finally {
    // 注入产生的 DOM 变化要等 observer 回调跑完才清标记
    setTimeout(() => { injecting = false }, 0)
  }
}

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(refresh, 120)
}

/* ---------------- 弹层交互 ---------------- */

function openFor(btn) {
  const entry = entries.find(e => e.key === btn.dataset.ctmsColcfg)
  if (!entry) return
  if (!entry.el.isConnected || route.path !== entry.path || (entry.el.getAttribute('data-ctms-table-variant') || '') !== entry.variant) {
    ElMessage.warning('表格内容已切换，请重新打开列配置')
    schedule()
    return
  }
  activeEntry.value = entry
  anchorEl.value = btn
  const columnsByKey = new Map(entry.cols.map(c => [c.key, c]))
  const keys = entry.grouped ? entry.cols.map(c => c.key) : effectiveColumnOrder(entry.cols.map(c => c.key), entry.order)
  draft.value = keys.map(key => columnsByKey.get(key)).map(c => ({
    key: c.key,
    label: c.label,
    checked: !entry.hidden.has(c.key),
    // 模板里已经是 fixed 的列（选择列/序号/操作…）不允许再钉，否则会和 EP 打架
    locked: !!c.fixed,
    pin: (entry.pinned && entry.pinned[c.key]) || 'none'
  }))
  dragOff.value = !!entry.grouped
  dragFrom.value = -1
  popVisible.value = true
  nextTick(() => { if (popVisible.value && anchorEl.value === btn) document.querySelector('.ctms-colcfg input[type=checkbox]')?.focus() })
}

/* 拖拽排序：只有把手可拖，避免勾选框被拖动打断 */
function onDragStart(i, e) {
  if (dragOff.value) return
  dragFrom.value = i
  e.dataTransfer.effectAllowed = 'move'
  // Firefox 必须 setData 才会真正开始拖
  try { e.dataTransfer.setData('text/plain', String(i)) } catch { /* ignore */ }
}
function onDragOver(i, e) {
  if (dragOff.value || dragFrom.value < 0) return
  e.preventDefault()
  e.dataTransfer.dropEffect = 'move'
}
function onDrop(i) {
  if (dragOff.value || dragFrom.value < 0 || dragFrom.value === i) return
  const arr = [...draft.value]
  const [moved] = arr.splice(dragFrom.value, 1)
  arr.splice(i, 0, moved)
  draft.value = arr
  dragFrom.value = -1
}
function onDragEnd() { dragFrom.value = -1 }

async function moveDraft(i, delta, event) {
  const to = i + delta
  if (dragOff.value || to < 0 || to >= draft.value.length) return
  const control = event.currentTarget
  const items = [...draft.value]
  const [moved] = items.splice(i, 1)
  items.splice(to, 0, moved)
  draft.value = items
  await nextTick()
  control.focus()
}

/** 图钉三态：不钉 → 钉左 → 钉右 → 不钉 */
function cyclePin(d) {
  if (d.locked) return
  d.pin = d.pin === 'none' ? 'left' : d.pin === 'left' ? 'right' : 'none'
}

function toggleAll(val) {
  draft.value = draft.value.map(d => ({ ...d, checked: !!val }))
}

/** 恢复默认：显隐、顺序、图钉三样一起还原（顺序回到 entry.cols 的自然顺序） */
function resetDraft() {
  const entry = activeEntry.value
  if (!entry) return
  draft.value = entry.cols.map(c => ({
    key: c.key,
    label: c.label,
    checked: true,
    locked: !!c.fixed,
    pin: 'none'
  }))
}

function confirmDraft() {
  const entry = activeEntry.value
  if (!entry) return
  if (!entry.el.isConnected || route.path !== entry.path || (entry.el.getAttribute('data-ctms-table-variant') || '') !== entry.variant) {
    popVisible.value = false
    ElMessage.warning('表格内容已切换，请重新打开列配置')
    schedule()
    return
  }
  const store = readStore()
  const hidden = draft.value.filter(d => !d.checked).map(d => d.key)
  const pinned = {}
  draft.value.forEach(d => { if (d.pin && d.pin !== 'none') pinned[d.key] = d.pin })
  const conf = {}
  if (hidden.length) conf.hidden = hidden
  if (Object.keys(pinned).length) conf.pinned = pinned
  // 顺序：只在真的拖过时才写（没拖过就保持自然顺序，少存点没用的东西）
  const order = draft.value.map(d => d.key)
  if (!dragOff.value && order.join('|') !== entry.cols.map(c => c.key).join('|')) conf.order = order
  if (conf.hidden || conf.pinned || conf.order) store[entry.key] = conf
  else delete store[entry.key]
  writeStore(store)
  popVisible.value = false
  refresh()
  window.dispatchEvent(new Event('resize'))
}

function onDocClick(e) {
  const btn = e.target.closest && e.target.closest(`.${BTN_CLASS}`)
  if (btn) {
    e.stopPropagation()
    openFor(btn)
    return
  }
  if (!popVisible.value) return
  // 点在弹层内部不关
  if (e.target.closest && e.target.closest('.el-popover, .el-popper')) return
  popVisible.value = false
}

function onDocKeydown(event) {
  if (!popVisible.value || event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  popVisible.value = false
  anchorEl.value?.focus()
}

const allChecked = () => draft.value.length > 0 && draft.value.every(d => d.checked)
const someChecked = () => draft.value.some(d => d.checked) && !allChecked()

onMounted(() => {
  nextTick(schedule)
  observer = new MutationObserver(muts => {
    if (injecting) return
    const relevant = muts.some(m => {
      const t = m.target
      // 忽略我们自己的注入与表格内部的样式变化
      if (t.closest && t.closest(`.${ROW_CLASS}, .${BTN_CLASS}, [data-ctms-tools-slot]`)) return false
      if (m.type === 'attributes' && m.attributeName !== 'data-ctms-table-variant' && t.closest && t.closest('.el-table')) return false
      return true
    })
    if (relevant) schedule()
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'data-ctms-table-variant']
  })
  document.addEventListener('click', onDocClick, true)
  document.addEventListener('keydown', onDocKeydown, true)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('click', onDocClick, true)
  document.removeEventListener('keydown', onDocKeydown, true)
  clearTimeout(timer)
  for (const button of triggers.values()) {
    const row = button.parentElement
    button.remove()
    if (row?.classList.contains(ROW_CLASS) && !row.children.length) row.remove()
  }
  triggers.clear()
})
</script>

<template>
  <el-popover
    :visible="popVisible"
    :virtual-ref="anchorEl"
    virtual-triggering
    placement="bottom-end"
    :width="252"
    popper-class="ctms-colcfg-pop"
  >
    <div class="ctms-colcfg" role="dialog" aria-label="表格列配置">
      <div class="ctms-colcfg__all">
        <el-checkbox
          :model-value="allChecked()"
          aria-label="显示全部列"
          :indeterminate="someChecked()"
          @change="toggleAll"
        >全部</el-checkbox>
      </div>

      <div v-if="dragOff" class="ctms-colcfg__hint">该表为分组表头，暂不支持调序与固定</div>

      <div class="ctms-colcfg__list">
        <div
          v-for="(d, i) in draft"
          :key="d.key"
          class="ctms-colcfg__row"
          :class="{ 'is-dragging': dragFrom === i }"
          @dragover="onDragOver(i, $event)"
          @drop="onDrop(i)"
        >
          <span
            v-if="!dragOff"
            class="ctms-colcfg__grip"
            draggable="true"
            title="拖拽调整顺序"
            @dragstart="onDragStart(i, $event)"
            @dragend="onDragEnd"
          >
            <svg viewBox="0 0 10 16" width="9" height="14" aria-hidden="true">
              <g fill="currentColor">
                <circle cx="3" cy="4" r="1" /><circle cx="7" cy="4" r="1" />
                <circle cx="3" cy="8" r="1" /><circle cx="7" cy="8" r="1" />
                <circle cx="3" cy="12" r="1" /><circle cx="7" cy="12" r="1" />
              </g>
            </svg>
          </span>
          <span v-else class="ctms-colcfg__grip is-off"></span>
          <el-checkbox
            :model-value="d.checked"
            :aria-label="`显示列 ${d.label}`"
            @change="v => (d.checked = v)"
          >{{ d.label }}</el-checkbox>
          <button v-if="!dragOff" type="button" class="ctms-colcfg__move" :aria-label="`上移列 ${d.label}`" :aria-disabled="i === 0" @click="moveDraft(i, -1, $event)">↑</button>
          <button v-if="!dragOff" type="button" class="ctms-colcfg__move" :aria-label="`下移列 ${d.label}`" :aria-disabled="i === draft.length - 1" @click="moveDraft(i, 1, $event)">↓</button>
          <button
            type="button"
            class="ctms-colcfg__pin"
            :class="{ 'is-left': d.pin === 'left', 'is-right': d.pin === 'right', 'is-locked': d.locked }"
            :disabled="d.locked"
            :aria-label="`${d.label}：${d.locked ? '模板已固定' : d.pin === 'none' ? '固定到左侧' : d.pin === 'left' ? '固定到右侧' : '取消固定'}`"
            :title="d.locked
              ? '模板里已固定，不能调整'
              : d.pin === 'none' ? '固定到左侧' : d.pin === 'left' ? '固定到右侧' : '取消固定'"
            @click="cyclePin(d)"
          >
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
              <path d="M6.2 2h3.6v3l1.5 2.1V9H4.7V7.1L6.2 5V2z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
              <path d="M8 9v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div class="ctms-colcfg__foot">
        <el-button link type="primary" @click="resetDraft">恢复默认</el-button>
        <div class="ctms-colcfg__spacer"></div>
        <el-button size="small" @click="popVisible = false">取消</el-button>
        <el-button size="small" type="primary" @click="confirmDraft">确认</el-button>
      </div>
    </div>
  </el-popover>
</template>

<style scoped>
.ctms-colcfg {
  display: flex;
  flex-direction: column;
}
.ctms-colcfg__all {
  padding: 2px 0 6px;
  border-bottom: 1px solid var(--ctms-border-light, #e6e6e7);
  margin-bottom: 4px;
}
.ctms-colcfg__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 300px;
  overflow: auto;
  padding: 2px 0;
}
.ctms-colcfg__row {
  display: flex;
  align-items: center;
  gap: 2px;
  border-radius: var(--ctms-radius, 4px);
}
.ctms-colcfg__row.is-dragging {
  opacity: 0.45;
  background: var(--ctms-primary-lighter, #f0f6ff);
}
.ctms-colcfg__grip {
  flex: 0 0 auto;
  width: 16px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ctms-text-4, #b4b7be);
  cursor: grab;
  /* 常显但淡，悬停变清晰 —— 悬停才出现的话根本发现不了能拖 */
  opacity: .5;
  transition: opacity .12s, color .12s;
}
.ctms-colcfg__row:hover .ctms-colcfg__grip:not(.is-off) {
  opacity: 1;
  color: var(--ctms-text-2, #50505b);
}
.ctms-colcfg__grip:active {
  cursor: grabbing;
}
.ctms-colcfg__grip.is-off {
  opacity: 0;
  cursor: default;
}
.ctms-colcfg__hint {
  margin: 0 0 6px;
  padding: 5px 8px;
  border-radius: var(--ctms-radius, 4px);
  background: var(--ctms-warning-light, #fbf4e2);
  color: var(--ctms-warning, #d69e00);
  font-size: 11.5px;
  line-height: 1.4;
}
.ctms-colcfg__row :deep(.el-checkbox) {
  flex: 1;
  min-width: 0;
  height: 26px;
  margin-right: 0;
}
.ctms-colcfg__pin {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--ctms-radius, 4px);
  background: transparent;
  color: var(--ctms-text-3, #898c95);
  cursor: pointer;
  opacity: .65;
  transition: opacity .12s, color .12s, background .12s;
}
/* 默认淡出，悬停整行才显形（避免一片图标抢视线） */
.ctms-colcfg__row:hover .ctms-colcfg__pin,
.ctms-colcfg__pin:focus-visible,
.ctms-colcfg__pin.is-left,
.ctms-colcfg__pin.is-right {
  opacity: 1;
}
.ctms-colcfg__move { width: 22px; height: 26px; flex: none; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--ctms-text-2, #50505b); cursor: pointer; }
.ctms-colcfg__move:hover, .ctms-colcfg__move:focus-visible { background: var(--ctms-primary-lighter, #f0f6ff); }
.ctms-colcfg__move[aria-disabled="true"] { opacity: .35; cursor: not-allowed; }
.ctms-colcfg__pin:hover {
  background: var(--ctms-primary-lighter, #f0f6ff);
  color: var(--ctms-primary, #0066f2);
}
.ctms-colcfg__pin.is-left,
.ctms-colcfg__pin.is-right {
  color: var(--ctms-primary, #0066f2);
  background: var(--ctms-primary-light, #e2edfe);
}
.ctms-colcfg__pin.is-locked {
  cursor: not-allowed;
  opacity: 0.35;
}
.ctms-colcfg__pin.is-locked:hover {
  background: transparent;
  color: var(--ctms-text-3, #898c95);
}
.ctms-colcfg__foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
  margin-top: 4px;
  border-top: 1px solid var(--ctms-border-light, #e6e6e7);
}
.ctms-colcfg__spacer {
  flex: 1;
}
</style>

<!--
  ⚠️ 工具行与按钮是**运行时注入的 DOM**，不在模板里，样式必须放全局块。
-->
<style>
/* 表格上方的工具行：右侧一个「列配置」图标 */
.ctms-table-tools-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 30px;
  padding: 0 12px 2px;
  background: transparent;
}
.ctms-colcfg-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--ctms-border-light, #e6e6e7);
  border-radius: var(--ctms-radius, 4px);
  background: #fff;
  color: var(--ctms-text-2, #50505b);
  cursor: pointer;
  transition: color .15s, background .15s, border-color .15s;
}
.ctms-colcfg-trigger:hover {
  color: var(--ctms-primary, #0066f2);
  background: var(--ctms-primary-lighter, #f0f6ff);
  border-color: var(--ctms-primary-light, #e2edfe);
}
.ctms-colcfg-trigger svg {
  display: block;
}
/* 面板里的勾选框紧凑一点 */
.ctms-colcfg-pop .el-checkbox {
  height: 26px;
  margin-right: 0;
}
</style>
