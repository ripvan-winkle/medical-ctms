/**
 * 院内访视方案模版 —— EDC / HIS 导入源（原型 Mock）
 *
 * 组装口径：
 *  · **EDC** 提供「方案骨架」：访视组 + 访视 + 目标日 / 时间窗
 *  · **HIS** 提供「院内执行内容」：各访视下的活动项（检验 / 检查 / 评估…）
 *  · 两者在 CTMS「方案版本与访视组」里合并成完整的院内访视方案模版
 *
 * ⚠️ 真实系统里 EDC / HIS 各有自己的接口与鉴权；原型只模拟「拉取到结构化数据」后的组装。
 */

/** EDC 方案源 —— 按项目过滤；visits 里混有已存在的节点，导入时会自动跳过 */
export const EDC_PLAN_SOURCES = [
  {
    id: 'edc-ct101-v32',
    name: 'CT-101 方案 V3.2（EDC 同步）',
    projectNo: 'CTMS-2026-001',
    groups: ['筛选/基线', '治疗期', '随访期', '结束期'],
    visits: [
      { group: '筛选/基线', visit: '筛选访视', targetDay: 'D-14~D-1', windowBefore: 0, windowAfter: 0, remark: '知情同意后完成筛选评估' },
      { group: '筛选/基线', visit: '基线访视', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: '随机/首次给药前完成' },
      { group: '治疗期', visit: 'C1D1', targetDay: 'D1', windowBefore: 1, windowAfter: 1, remark: '首次给药' },
      { group: '治疗期', visit: 'C4D1', targetDay: 'D64', windowBefore: 1, windowAfter: 1, remark: '第四周期首日（EDC 新增）' },
      { group: '治疗期', visit: 'C5D1', targetDay: 'D85', windowBefore: 1, windowAfter: 1, remark: '第五周期首日（EDC 新增）' },
      { group: '随访期', visit: '生存随访', targetDay: 'D180', windowBefore: 7, windowAfter: 7, remark: '长期生存随访（EDC 新增）' }
    ]
  },
  {
    id: 'edc-ct003-v11',
    name: '新型抗凝药方案 V1.1（EDC 同步）',
    projectNo: 'CTMS-2026-003',
    groups: ['筛选/基线', '随访期'],
    visits: [
      { group: '筛选/基线', visit: '基线访视', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: '' },
      { group: '随访期', visit: '第12周电话随访', targetDay: 'W12', windowBefore: 3, windowAfter: 3, remark: '' },
      { group: '随访期', visit: '第24周电话随访', targetDay: 'W24', windowBefore: 3, windowAfter: 3, remark: 'EDC 新增' }
    ]
  },
  {
    id: 'edc-vaccine-v10',
    name: '疫苗 A 方案 V1.0（EDC 同步）',
    projectNo: 'CTMS-2026-005',
    groups: ['随访期'],
    visits: [
      { group: '随访期', visit: 'D28', targetDay: 'D28', windowBefore: 2, windowAfter: 2, remark: '' },
      { group: '随访期', visit: 'D56', targetDay: 'D56', windowBefore: 2, windowAfter: 2, remark: 'EDC 新增' }
    ]
  }
]

/** HIS 内容源 —— 按项目过滤；activities 里混有已存在的项，导入时会自动跳过 */
export const HIS_CONTENT_SOURCES = [
  {
    id: 'his-ct101-lab',
    name: '院内检验 / 检查内容模板（HIS）',
    projectNo: 'CTMS-2026-001',
    activities: [
      { group: '筛选/基线', visit: '筛选访视', name: '知情同意', code: 'ICF', required: true },
      { group: '治疗期', visit: 'C1D1', name: '首次给药', code: 'IP', required: true },
      { group: '治疗期', visit: 'C4D1', name: '生命体征', code: 'VS', required: true },
      { group: '治疗期', visit: 'C4D1', name: '实验室检查', code: 'LB', required: true },
      { group: '治疗期', visit: 'C5D1', name: '生命体征', code: 'VS', required: true },
      { group: '治疗期', visit: 'C5D1', name: '影像学检查', code: 'IMG', required: true },
      { group: '随访期', visit: '生存随访', name: '生存状态确认', code: 'SURV', required: true },
      { group: '随访期', visit: '生存随访', name: '电话随访记录', code: 'PHONE', required: false }
    ]
  },
  {
    id: 'his-ct003-followup',
    name: '院内随访内容模板（HIS）',
    projectNo: 'CTMS-2026-003',
    activities: [
      { group: '随访期', visit: '第12周电话随访', name: '事件评估', code: 'EVENT', required: true },
      { group: '随访期', visit: '第24周电话随访', name: '事件评估', code: 'EVENT', required: true },
      { group: '随访期', visit: '第24周电话随访', name: '用药依从性', code: 'ADH', required: false }
    ]
  },
  {
    id: 'his-vaccine-safety',
    name: '院内安全性观察模板（HIS）',
    projectNo: 'CTMS-2026-005',
    activities: [
      { group: '随访期', visit: 'D28', name: '安全性评估', code: 'SAFETY', required: true },
      { group: '随访期', visit: 'D56', name: '安全性评估', code: 'SAFETY', required: true },
      { group: '随访期', visit: 'D56', name: '抗体检测', code: 'AB', required: true }
    ]
  }
]

/** 某项目的 EDC 方案源 */
export function edcSourcesOf(projectNo) {
  return EDC_PLAN_SOURCES.filter(s => s.projectNo === projectNo)
}

/** 某项目的 HIS 内容源 */
export function hisSourcesOf(projectNo) {
  return HIS_CONTENT_SOURCES.filter(s => s.projectNo === projectNo)
}
