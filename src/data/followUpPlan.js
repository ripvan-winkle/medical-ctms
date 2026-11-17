/**
 * 随访计划（2026-10-27）
 *
 * ## 为什么要单独有「计划」
 * 原来的随访模块只有**任务视角**（已生成的待随访/已完成），但「这个项目该在
 * 末次给药后第 7 天、第 30 天、第 90 天各随访一次」这种**规则**没地方维护。
 * 没有计划，任务只能一条条手工加，也说不清"漏了哪次随访"。
 *
 * ## 数据结构
 * 计划 = 一组**随访节点**，每个节点描述：
 *  · anchor      锚点（相对哪个事件算：末次给药 / 入组 / 随机）
 *  · dayOffset   相对天数
 *  · window      允许时间窗（前后各几天）
 *  · category    随访类别
 *  · content     随访内容
 *  · owner       默认执行人角色
 */
import { reactive } from 'vue'

export const FOLLOWUP_ANCHORS = ['末次给药', '首次给药', '入组', '随机', '手术']
export const FOLLOWUP_CATEGORIES = ['安全性随访', '疗效随访', '生存随访', '研究结束随访', '电话随访']
export const FOLLOWUP_OWNERS = ['CRC', '研究者', '研究护士', 'PI']

export const followUpPlans = reactive([
  {
    id: 'FUP-001',
    name: 'CT-101 安全性随访计划',
    projectNo: 'CTMS-2026-001',
    status: '启用中',
    updatedAt: '2026-09-01 10:00',
    by: '钱某',
    remark: '末次给药后按 7/30/90 天三次安全性随访',
    nodes: [
      { id: 'N1', anchor: '末次给药', dayOffset: 7, windowBefore: 2, windowAfter: 2, category: '安全性随访', content: '生命体征、AE 评估、合并用药', owner: 'CRC' },
      { id: 'N2', anchor: '末次给药', dayOffset: 30, windowBefore: 3, windowAfter: 3, category: '安全性随访', content: 'AE 评估、实验室检查、生存状态', owner: 'CRC' },
      { id: 'N3', anchor: '末次给药', dayOffset: 90, windowBefore: 7, windowAfter: 7, category: '研究结束随访', content: '研究结束评估、转归确认', owner: '研究者' }
    ]
  },
  {
    id: 'FUP-002',
    name: '疫苗 A 免疫原性随访计划',
    projectNo: 'CTMS-2026-005',
    status: '草稿',
    updatedAt: '2026-09-20 14:30',
    by: '钱某',
    remark: '接种后 28 天、180 天抗体检测',
    nodes: [
      { id: 'N1', anchor: '首次给药', dayOffset: 28, windowBefore: 3, windowAfter: 3, category: '疗效随访', content: '抗体滴度检测、AE 评估', owner: '研究护士' },
      { id: 'N2', anchor: '首次给药', dayOffset: 180, windowBefore: 14, windowAfter: 14, category: '疗效随访', content: '长期免疫原性、SAE 随访', owner: '研究者' }
    ]
  }
])

export function planById(id) {
  return followUpPlans.find(p => p.id === id) || null
}

export function nextNodeId(plan) {
  const max = (plan?.nodes || []).reduce((m, n) => Math.max(m, Number(String(n.id).replace(/\D/g, '')) || 0), 0)
  return 'N' + (max + 1)
}
