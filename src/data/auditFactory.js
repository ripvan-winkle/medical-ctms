import { reactive } from 'vue'
import { downloadCsv } from '../utils/csvExport.js'

/**
 * 审计留痕通用工厂
 *
 * 生物样本、访视、质控、试验参与者、安全事件都需要「审计留痕」页，
 * 结构完全一致（操作人/角色/时间/对象/动作/详情/IP + 指标 + 导出），
 * 因此抽成一个工厂，各模块只提供种子数据与指标口径。
 *
 * 合规依据：GCP / ICH E6(R3) 与 21 CFR Part 11 —— 关键操作须可追溯、不可篡改。
 *
 * ⚠️ 留痕不能只是静态展示：各模块的真实动作要调用 log()，
 *    这样演示时操作一下就能看到留痕实时增加。
 */

const pad = n => String(n).padStart(2, '0')

function nowText() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function todayText() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * @param {object} cfg
 * @param {string} cfg.prefix       记录编号前缀，如 'QA'（质控）/ 'SA'（试验参与者）/ 'SE'（安全）
 * @param {string[]} cfg.actions    操作类型（下拉筛选）
 * @param {Array} cfg.seed          种子记录
 * @param {string} cfg.today        用于统计「今日操作」的日期
 * @param {function} cfg.summary    自定义指标：rows => object（可选）
 */
export function createAuditStore({ prefix = 'AU', actions = [], seed = [], today, summary }) {
  const rows = reactive([...seed])

  /** 写入一条留痕 */
  function log({ projectNo, action, target, detail, operator = '当前用户', role = 'CRC', ip = '10.20.31.10', before, after }) {
    const day = todayText()
    const seq = String(rows.length + 1).padStart(3, '0')
    const row = {
      id: `${prefix}-${day.replace(/-/g, '')}-${seq}`,
      projectNo,
      time: nowText(),
      operator,
      role,
      action,
      target,
      detail,
      // 修改前 / 修改后：仅「变更类」动作需要填写，其余留空（渲染时显示占位符）
      before: before ?? '',
      after: after ?? '',
      ip
    }
    rows.unshift(row)
    return row
  }

  /** 顶部指标 */
  function summarize(list) {
    const data = list || rows
    const day = today || todayText()
    const base = {
      total: data.length,
      today: data.filter(r => String(r.time).startsWith(day)).length,
      operators: new Set(data.map(r => r.operator)).size
    }
    return summary ? { ...base, ...summary(data, base) } : base
  }

  return { rows, log, summarize, ACTIONS: actions }
}

/** 导出 CSV（带 BOM，Excel 直接打开不乱码） */
export function exportAuditCsv(fileName, header, rows) {
  downloadCsv(fileName, header, rows)
}
