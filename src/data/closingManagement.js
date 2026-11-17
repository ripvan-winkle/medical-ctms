/**
 * 结题关中心 / 归档管理 —— 演示数据
 *
 * 「结题与关中心」「归档管理」原是两个独立子菜单，现已并入
 * 「阶段管理 → 项目阶段管理」（项目生命周期末段：结题关中心 → 归档）。
 *
 * ⚠️ 数据**按项目铺**：中心、遗留问题、归档包都挂在具体项目下，
 *    切项目后不能看到别的项目的中心与遗留问题（本仓库已多次踩这个坑）。
 */

const EMPTY = {
  finance: { pending: '¥ 0', note: '无待结算款项' },
  issues: [],
  archive: { handoverTarget: '—', retentionYears: 30, retentionUntil: '—', packages: [] }
}

export const CLOSING_RECORDS = {
  'CTMS-2026-001': {
    finance: { pending: '¥ 425K', note: '结题尾款待确认' },
    issues: [
      { id: 'IS-001', title: '访视记录缺失', center: 'CTR-001', level: '高', status: '开放' },
      { id: 'IS-002', title: '知情同意书签署日期错误', center: 'CTR-002', level: '中', status: '开放' },
      { id: 'IS-003', title: 'AE 报告超期未填写', center: 'CTR-001', level: '高', status: '开放' },
      { id: 'IS-004', title: '实验室结果未归档', center: 'CTR-003', level: '低', status: '开放' }
    ],
    archive: {
      handoverTarget: '09-28',
      retentionYears: 30,
      retentionUntil: 2056,
      packages: [
        { id: 'institution', name: '机构 TMF', fileCount: 92, rate: 96, owner: '院方档案管理员', status: '检查中' },
        { id: 'sponsor', name: '申办方 TMF', fileCount: 174, rate: 94, owner: 'CRO-PM / CRA', status: '待确认' },
        { id: 'system', name: '系统数据归档', fileCount: 8, unit: '数据集', rate: 100, owner: '系统管理员', status: '已完结' }
      ]
    }
  },

  'CTMS-2026-003': {
    finance: { pending: '¥ 180K', note: '尾款待结算' },
    issues: [
      { id: 'IS-011', title: '方案偏离未上报', center: 'CTR-002', level: '高', status: '开放' },
      { id: 'IS-012', title: '合并用药记录不完整', center: 'CTR-005', level: '中', status: '开放' }
    ],
    archive: {
      handoverTarget: '10-15',
      retentionYears: 30,
      retentionUntil: 2056,
      packages: [
        { id: 'institution', name: '机构 TMF', fileCount: 64, rate: 91, owner: '院方档案管理员', status: '检查中' },
        { id: 'sponsor', name: '申办方 TMF', fileCount: 120, rate: 88, owner: 'CRO-PM / CRA', status: '待确认' }
      ]
    }
  },

  'CTMS-2026-004': {
    finance: { pending: '¥ 96K', note: '结题尾款已确认，待打款' },
    issues: [
      { id: 'IS-021', title: 'SAE 随访记录缺失', center: 'CTR-004', level: '高', status: '开放' },
      { id: 'IS-022', title: '生物样本销毁记录待补', center: 'CTR-006', level: '中', status: '开放' }
    ],
    archive: {
      handoverTarget: '10-08',
      retentionYears: 30,
      retentionUntil: 2056,
      packages: [
        { id: 'institution', name: '机构 TMF', fileCount: 78, rate: 98, owner: '院方档案管理员', status: '检查中' },
        { id: 'sponsor', name: '申办方 TMF', fileCount: 132, rate: 97, owner: 'CRO-PM / CRA', status: '待确认' },
        { id: 'system', name: '系统数据归档', fileCount: 6, unit: '数据集', rate: 100, owner: '系统管理员', status: '已完结' }
      ]
    }
  },

  'CTMS-2026-005': {
    finance: { pending: '¥ 210K', note: '尾款待结算' },
    issues: [
      { id: 'IS-031', title: '疫苗冷链温度记录断档', center: 'CTR-005', level: '高', status: '开放' },
      { id: 'IS-032', title: '免疫原性样本送检超期', center: 'CTR-005', level: '中', status: '开放' },
      { id: 'IS-033', title: '试验参与者日记卡回收不全', center: 'CTR-002', level: '低', status: '开放' }
    ],
    archive: {
      handoverTarget: '11-20',
      retentionYears: 30,
      retentionUntil: 2056,
      packages: [
        { id: 'institution', name: '机构 TMF', fileCount: 58, rate: 89, owner: '院方档案管理员', status: '检查中' },
        { id: 'sponsor', name: '申办方 TMF', fileCount: 104, rate: 86, owner: 'CRO-PM / CRA', status: '待确认' }
      ]
    }
  }
}

/** 取某项目的结题/归档记录，未铺数据的项目返回空壳（不返回别的项目的） */
export function closingRecordOf(projectNo) {
  return CLOSING_RECORDS[projectNo] || EMPTY
}

/** 归档说明（三段：冻结 / 交付 / 保存） */
export const ARCHIVE_NOTES = [
  { key: '冻', title: '冻结最终版本', desc: '冻结后只能受控解冻' },
  { key: '交', title: '双方确认交付', desc: '院方与申办方确认目录' },
  { key: '存', title: '长期保存', desc: '记录期限、位置与销毁计划' }
]
