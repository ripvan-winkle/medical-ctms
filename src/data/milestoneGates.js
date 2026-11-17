import { MILESTONE_DEFS, milestonesOf } from './milestones.js'
import { visitRows } from './visitManagement.js'
import { qualityRows } from './qualityManagement.js'
import { safetyRows } from './safetyManagement.js'

/**
 * 里程碑门控条件求值
 *
 * 门控型节点（数据库锁定 / 总结报告 / 中心关闭）不是「某个数字到了就自动完成」，
 * 而是一组前置条件的合取。这个模块把 `MILESTONE_DEFS` 里声明的 gate **逐项落到真实数据上**，
 * 未满足时能明确说出「还差什么」，而不是只给一句「条件不满足」。
 *
 * ⚠️ 单独成文件是为了避开循环引用：qualityManagement.js 已经 import 了 milestones.js
 *    （质控的核查阶段要引用里程碑名称），所以里程碑本身不能再反过来 import 它。
 */

/** 各数据源的前置条件检查 */
const DATA_CHECKS = {
  visit: projectNo => {
    const rows = visitRows.filter(r => r.projectNo === projectNo)
    const open = rows.filter(r => r.status !== '已完成')
    return {
      pass: open.length === 0,
      detail: open.length
        ? `${open.length} 次访视未完成（${[...new Set(open.map(r => r.status))].join('/')}）`
        : ''
    }
  },
  quality: projectNo => {
    const rows = qualityRows.filter(r => r.projectNo === projectNo)
    const open = rows.filter(r => r.status !== '已关闭')
    return {
      pass: open.length === 0,
      detail: open.length
        ? `${open.length} 条质控问题未关闭（${[...new Set(open.map(r => r.status))].join('/')}）`
        : ''
    }
  },
  safety: projectNo => {
    const rows = safetyRows.filter(r => r.projectNo === projectNo)
    const open = rows.filter(r => r.status !== '已结束')
    return {
      pass: open.length === 0,
      detail: open.length
        ? `${open.length} 例安全事件未随访结束（${[...new Set(open.map(r => r.status))].join('/')}）`
        : ''
    }
  }
}

/**
 * 求值某节点的门控条件
 * @returns [{ label, pass, detail, blocking, type }]
 *   blocking = true 的条件未满足时**禁止落定**；
 *   manual 类条件不阻塞按钮，但必须在登记弹窗里勾选确认。
 */
export function gateChecksOf(projectNo, key) {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  if (!def || !def.gate) return []
  const list = milestonesOf(projectNo)

  return def.gate.map(g => {
    if (g.type === 'milestone') {
      const m = list.find(x => x.key === g.key)
      const pass = !!m && m.status === '已完成'
      return {
        label: g.label, type: g.type, blocking: true, pass,
        detail: pass ? '' : `「${m ? m.name : g.key}」尚未落定`
      }
    }
    if (g.type === 'data') {
      const r = DATA_CHECKS[g.source] ? DATA_CHECKS[g.source](projectNo) : { pass: true, detail: '' }
      return { label: g.label, type: g.type, blocking: true, pass: r.pass, detail: r.detail }
    }
    // manual：需在登记时人工勾选确认，不作为按钮的阻塞项
    return { label: g.label, type: 'manual', blocking: false, pass: false, detail: '需登记时人工确认' }
  })
}

/** 阻塞项（未满足则不允许落定） */
export function blockingGatesOf(projectNo, key) {
  return gateChecksOf(projectNo, key).filter(c => c.blocking && !c.pass)
}

/** 需要在登记弹窗里勾选确认的人工项 */
export function manualGatesOf(projectNo, key) {
  return gateChecksOf(projectNo, key).filter(c => c.type === 'manual').map(c => c.label)
}

/** 是否满足落定条件 */
export function canRegisterMilestone(projectNo, key) {
  return blockingGatesOf(projectNo, key).length === 0
}
