export const subjectStatusOptions = ['筛选中', '筛选失败', '入组', '给药中', '随访', '退出', '结束']

/** 试验参与者状态流转阶段（详情抽屉用） */
export const SUBJECT_LIFECYCLE = ['签署知情同意', '筛选登记', '随机入组', '给药治疗', '随访', '研究结束']

/** 筛败 / 退出原因字典（GCP 要求记录退出原因） */
export const SUBJECT_EXIT_REASONS = [
  '不符合入选标准', '符合排除标准', '试验参与者撤回知情同意', '失访',
  '不良事件', '疾病进展', '研究者判断', '依从性差', '其他'
]

/**
 * 入组计划（多中心设计已移除 · jack 2026-10-21）
 *
 * 🔴 **不再按中心分配** ✗ —— 单中心（本院）设计 ⇒ 计划就是本项目一个总量 ✓
 *    `planned` / `enrolled` 与「方案与研究设计」的分组例数总和核对 ✓
 * ⚠️ 旧数据里的 `centers[]` 已按项目**求和**平迁过来 ✓（原来的 6+4+2 / 30+30 / 15+10 / 50+30 ✓）
 */
/**
 * 入组计划 —— **按月排**（2026-10-27 甲方口径）
 *
 * 只登记一个总量没法指导实际工作：入组是按月推进的，第 1 个月几个、第 2 个月几个，
 * 才是能拿去跟申办方对进度、跟科室排床位的东西。
 * `planned` / `enrolled` 保留为**合计**（由 months 汇总，页面进度条仍读它），
 * 避免动一处要改一片 ✗
 */
function plan(projectNo, projectName, months) {
  return {
    projectNo,
    projectName,
    months,
    planned: months.reduce((s, m) => s + Number(m.planned || 0), 0),
    enrolled: months.reduce((s, m) => s + Number(m.enrolled || 0), 0)
  }
}

export const enrollmentPlans = [
  plan('CTMS-2026-001', 'CT-101实体瘤I期', [
    { month: '2026-07', planned: 3, enrolled: 4 },
    { month: '2026-08', planned: 5, enrolled: 5 },
    { month: '2026-09', planned: 4, enrolled: 4 }
  ]),
  plan('CTMS-2026-003', '新型抗凝药房颤研究', [
    { month: '2026-06', planned: 12, enrolled: 11 },
    { month: '2026-07', planned: 18, enrolled: 15 },
    { month: '2026-08', planned: 18, enrolled: 12 },
    { month: '2026-09', planned: 12, enrolled: 6 }
  ]),
  plan('CTMS-2026-004', 'CT-201淋巴瘤研究', [
    { month: '2026-07', planned: 6, enrolled: 6 },
    { month: '2026-08', planned: 9, enrolled: 8 },
    { month: '2026-09', planned: 10, enrolled: 7 }
  ]),
  plan('CTMS-2026-005', '疫苗 A 试验', [
    { month: '2026-05', planned: 20, enrolled: 20 },
    { month: '2026-06', planned: 20, enrolled: 18 },
    { month: '2026-07', planned: 20, enrolled: 12 },
    { month: '2026-08', planned: 20, enrolled: 7 }
  ])
]

const currentProjectSubjects = [
  {
    id: 1, screenNo: 'S001-018', name: '张**', hospitalNo: 'ZY2****0817021', idCard: 'CTMS-DEMO-ID-***018', birthDate: '1966-03-12', age: 60, sex: '女', weight: 58, height: 158, medicalHistory: '高血压 2 级（2019 年确诊，规律服用氨氯地平）', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: 'CT-101 50mg', status: '给药中', currentVisit: 'C2D1', enrolledAt: '2026-08-17', updatedAt: '2026-09-03 08:22',
    history: [
      { status: '筛选中', time: '2026-08-17 08:12', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-17 09:12', reason: '完成初筛登记' },
      { status: '入组', time: '2026-08-20 14:05', reason: '满足纳排标准并完成入组' },
      { status: '给药中', time: '2026-08-21 10:18', reason: '首次给药完成' }
    ]
  },
  {
    id: 2, screenNo: 'S001-019', name: '李**', hospitalNo: 'ZY2****0821008', idCard: 'CTMS-DEMO-ID-***019', birthDate: '1959-07-24', age: 67, sex: '男', weight: 72, height: 172, medicalHistory: '2 型糖尿病（2015 年确诊，二甲双胍控制）；慢性乙型肝炎病毒携带', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: 'CT-101 50mg', status: '随访', currentVisit: '安全随访', enrolledAt: '2026-08-21', updatedAt: '2026-09-02 16:41',
    history: [
      { status: '筛选中', time: '2026-08-21 08:06', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-21 09:06', reason: '完成筛选登记' },
      { status: '入组', time: '2026-08-23 11:22', reason: '研究者确认入组' },
      { status: '给药中', time: '2026-08-24 09:40', reason: '完成首次给药' },
      { status: '随访', time: '2026-09-01 15:30', reason: '进入安全随访' }
    ]
  },
  {
    id: 3, screenNo: 'S001-020', name: '王*', hospitalNo: 'ZY2****0826016', idCard: 'CTMS-DEMO-ID-***020', birthDate: '1979-11-08', age: 47, sex: '女', weight: 54, height: 163, medicalHistory: '无特殊既往史；否认药物、食物过敏史', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: 'CT-101 50mg', status: '入组', currentVisit: '基线访视', enrolledAt: '2026-08-26', updatedAt: '2026-09-03 09:15',
    history: [
      { status: '筛选中', time: '2026-08-26 07:48', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-26 08:48', reason: '住院筛选' },
      { status: '入组', time: '2026-08-30 10:15', reason: '基线检查符合方案要求' }
    ]
  },
  {
    id: 4, screenNo: 'S001-021', name: '赵**', hospitalNo: 'ZY2****0830011', idCard: 'CTMS-DEMO-ID-***021', birthDate: '1963-05-30', age: 63, sex: '男', weight: 68, height: 170, medicalHistory: '冠心病（2020 年 PCI 术后，双抗治疗中）；高脂血症', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-003',
    group: 'CT-101 100mg', status: '入组', currentVisit: 'C1D1', enrolledAt: '2026-08-30', updatedAt: '2026-09-03 09:42',
    history: [
      { status: '筛选中', time: '2026-08-30 10:26', reason: '完成知情同意，进入筛选登记' },
      { status: '入组', time: '2026-09-01 14:20', reason: '研究者确认入组' }
    ]
  },
  {
    id: 5, screenNo: 'S001-022', name: '陈**', hospitalNo: 'ZY2****0725036', idCard: 'CTMS-DEMO-ID-***022', birthDate: '1968-09-16', age: 58, sex: '女', weight: 56, height: 160, medicalHistory: '甲状腺功能减退（长期左甲状腺素替代治疗）；否认肝炎、结核病史', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: 'CT-101 50mg', status: '给药中', currentVisit: 'C1D8', enrolledAt: '2026-08-24', updatedAt: '2026-09-03 10:08',
    history: [
      { status: '筛选中', time: '2026-08-19 08:18', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-19 09:18', reason: '门诊筛选' },
      { status: '入组', time: '2026-08-24 11:05', reason: '满足入组条件' },
      { status: '给药中', time: '2026-08-27 09:16', reason: 'C1D1 给药完成' }
    ]
  },
  {
    id: 6, screenNo: 'S001-023', name: '林**', hospitalNo: 'ZY2****0802042', idCard: 'CTMS-DEMO-ID-***023', birthDate: '1955-01-21', age: 71, sex: '男', weight: 65, height: 168, medicalHistory: '慢性阻塞性肺疾病；吸烟 30 年，已戒烟 5 年', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: 'CT-101 150mg', status: '给药中', currentVisit: 'C3D1', enrolledAt: '2026-07-22', updatedAt: '2026-09-02 17:05',
    history: [
      { status: '筛选中', time: '2026-07-18 12:05', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-07-18 13:05', reason: '完成筛选' },
      { status: '入组', time: '2026-07-22 09:32', reason: '随机入组' },
      { status: '给药中', time: '2026-07-23 10:06', reason: '开始方案治疗' }
    ]
  },
  {
    id: 7, screenNo: 'S001-024', name: '周**', hospitalNo: 'ZY2****0619018', idCard: 'CTMS-DEMO-ID-***024', birthDate: '1972-12-03', age: 54, sex: '女', weight: 61, height: 165, medicalHistory: '无重大既往史；2018 年腹腔镜胆囊切除术后', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: 'CT-101 50mg', status: '退出', currentVisit: '提前终止访视', enrolledAt: '2026-06-22', updatedAt: '2026-09-01 14:25',
    history: [
      { status: '筛选中', time: '2026-06-22 09:12', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2026-06-22 10:12', reason: '完成入组' },
      { status: '给药中', time: '2026-06-23 09:15', reason: '开始治疗' },
      { status: '退出', time: '2026-09-01 14:25', reason: '试验参与者撤回知情同意' }
    ]
  },
  {
    id: 8, screenNo: 'S001-025', name: '孙**', hospitalNo: 'ZY2****0412027', idCard: 'CTMS-DEMO-ID-***025', birthDate: '1961-08-19', age: 65, sex: '男', weight: 75, height: 174, medicalHistory: '高血压 3 级；既往脑梗死（2021 年，无遗留功能障碍）', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-003',
    group: 'CT-101 100mg', status: '结束', currentVisit: '研究结束', enrolledAt: '2026-04-18', updatedAt: '2026-08-30 16:10',
    history: [
      { status: '筛选中', time: '2026-04-18 08:20', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2026-04-18 09:20', reason: '完成入组' },
      { status: '随访', time: '2026-08-02 14:16', reason: '完成治疗期' },
      { status: '结束', time: '2026-08-30 16:10', reason: '完成全部研究访视' }
    ]
  },
  {
    id: 9, screenNo: 'S001-026', name: '吴**', hospitalNo: 'MZ2****0903012', idCard: 'CTMS-DEMO-ID-***026', birthDate: '1976-04-27', age: 50, sex: '女', weight: 52, height: 156, medicalHistory: '类风湿关节炎（甲氨蝶呤治疗中）；否认肝炎结核史', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: '', status: '筛选中', currentVisit: '筛选访视', enrolledAt: '', updatedAt: '2026-09-03 09:01',
    history: [{ status: '筛选中', time: '2026-09-03 08:01', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-09-03 09:01', reason: '新增试验参与者并进入筛选' }]
  },
  {
    id: 10, screenNo: 'S001-027', name: '郑**', hospitalNo: 'ZY2****0815033', idCard: 'CTMS-DEMO-ID-***027', birthDate: '1960-10-11', age: 66, sex: '男', weight: 70, height: 171, medicalHistory: '2 型糖尿病；糖尿病肾病（CKD 2 期）', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: 'CT-101 50mg', status: '给药中', currentVisit: 'C2D1', enrolledAt: '2026-08-16', updatedAt: '2026-09-03 10:32',
    history: [
      { status: '筛选中', time: '2026-08-13 09:15', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-13 10:15', reason: '完成筛选' },
      { status: '入组', time: '2026-08-16 09:30', reason: '完成基线评估并入组' },
      { status: '给药中', time: '2026-08-17 11:12', reason: '首次给药完成' }
    ]
  },
  {
    id: 11, screenNo: 'S001-028', name: '何**', hospitalNo: 'ZY2****0708016', idCard: 'CTMS-DEMO-ID-***028', birthDate: '1957-06-05', age: 69, sex: '男', weight: 63, height: 167, medicalHistory: '慢性萎缩性胃炎；否认高血压、糖尿病史', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-003',
    group: 'CT-101 100mg', status: '随访', currentVisit: '安全随访', enrolledAt: '2026-07-10', updatedAt: '2026-09-03 08:40',
    history: [
      { status: '筛选中', time: '2026-07-10 09:11', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2026-07-10 10:11', reason: '完成入组' },
      { status: '给药中', time: '2026-07-11 09:26', reason: '完成首次给药' },
      { status: '随访', time: '2026-08-28 15:18', reason: '治疗期完成，进入随访' }
    ]
  },
  {
    id: 12, screenNo: 'S001-029', name: '方**', hospitalNo: 'ZY2****0901029', idCard: 'CTMS-DEMO-ID-***029', birthDate: '1981-02-14', age: 45, sex: '女', weight: 55, height: 162, medicalHistory: '无特殊既往史；否认输血及手术史', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: 'CT-101 50mg', status: '入组', currentVisit: '基线访视', enrolledAt: '2026-09-01', updatedAt: '2026-09-03 11:06',
    history: [
      { status: '筛选中', time: '2026-08-29 08:45', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-29 09:45', reason: '完成筛选' },
      { status: '入组', time: '2026-09-01 11:06', reason: '确认入组' }
    ]
  },
  {
    id: 13, screenNo: 'S001-030', name: '高**', hospitalNo: 'ZY2****0805021', idCard: 'CTMS-DEMO-ID-***030', birthDate: '1969-07-31', age: 57, sex: '女', weight: 59, height: 159, medicalHistory: '骨质疏松症；甲状腺结节（随访中）', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: 'CT-101 50mg', status: '给药中', currentVisit: 'C1D15', enrolledAt: '2026-08-20', updatedAt: '2026-09-02 13:16',
    history: [
      { status: '筛选中', time: '2026-08-15 07:55', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-15 08:55', reason: '完成筛选' },
      { status: '入组', time: '2026-08-20 13:10', reason: '确认入组' },
      { status: '给药中', time: '2026-08-21 09:05', reason: '开始方案治疗' }
    ]
  },
  {
    id: 14, screenNo: 'S001-031', name: '罗**', hospitalNo: 'ZY2****0521019', idCard: 'CTMS-DEMO-ID-***031', birthDate: '1977-06-18', age: 49, sex: '女', weight: 53, height: 157, medicalHistory: '无特殊既往史；否认肝炎、结核病史', centerId: 'CTR-003',
    group: 'CT-101 100mg', status: '结束', currentVisit: '研究结束', enrolledAt: '2026-05-28', updatedAt: '2026-08-25 15:45',
    history: [
      { status: '筛选中', time: '2026-05-28 09:28', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2026-05-28 10:28', reason: '完成入组' },
      { status: '随访', time: '2026-08-01 10:08', reason: '治疗完成进入随访' },
      { status: '结束', time: '2026-08-25 15:45', reason: '完成研究结束访视' }
    ]
  }
].map(item => ({ ...item, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期' }))

export const subjectRows = [
  {
    id: 41, screenNo: 'S002-001', name: '钱**', hospitalNo: 'ZY2****40012', idCard: '320***********2015', birthDate: '1964-01-09', age: 62, sex: '男', weight: 74, height: 173, medicalHistory: '高血压 1 级；非瓣膜性房颤（2022 年确诊，抗凝治疗中）', projectNo: 'CTMS-2026-002', projectName: 'ABX-102随机对照', group: '试验组（ABX-102 联合标准治疗）', status: '入组', currentVisit: 'C1D1 给药', enrolledAt: '2026-09-02', updatedAt: '2026-09-04 09:20', history: [
      { status: '筛选中', time: '2026-08-28 08:40', reason: '签署知情同意书（试验相关操作前）' },
      { status: '筛选中', time: '2026-08-28 09:40', reason: '完成筛选登记与随机' },
      { status: '入组', time: '2026-09-02 09:15', reason: '随机入组并首次给药' }
    ]
  },
  {
    id: 42, screenNo: 'S002-002', name: '孙**', hospitalNo: 'ZY2****40023', idCard: '320***********3117', birthDate: '1970-05-22', age: 56, sex: '男', weight: 69, height: 169, medicalHistory: '高脂血症；非酒精性脂肪性肝病', projectNo: 'CTMS-2026-002', projectName: 'ABX-102随机对照', group: '对照组（安慰剂联合标准治疗）', status: '入组', currentVisit: 'C1D1 给药', enrolledAt: '2026-09-03', updatedAt: '2026-09-05 10:05', history: [
      { status: '筛选中', time: '2026-08-29 09:10', reason: '签署知情同意书（试验相关操作前）' },
      { status: '筛选中', time: '2026-08-29 10:10', reason: '完成筛选登记与随机' },
      { status: '入组', time: '2026-09-03 09:40', reason: '随机入组并首次给药' }
    ]
  },
  ...currentProjectSubjects,
  {
    id: 31, screenNo: 'S003-006', name: '孙**', hospitalNo: 'ZY2****80316', idCard: '330***********3918', birthDate: '1958-03-17', age: 68, sex: '男', weight: 71, height: 170, medicalHistory: '持续性房颤；华法林抗凝中，INR 控制可', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', group: '试验组（新型抗凝药）', status: '入组', currentVisit: '基线访视', enrolledAt: '2026-09-01', updatedAt: '2026-09-03 07:55', history: [
      { status: '筛选中', time: '2026-08-29 09:15', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-08-29 10:15', reason: '门诊筛选' }, { status: '入组', time: '2026-09-01 09:30', reason: '完成基线评估并入组' }
    ]
  },
  {
    id: 32, screenNo: 'S004-031', name: '周**', hospitalNo: 'ZY2****10937', idCard: '310***********1034', birthDate: '1962-09-08', age: 64, sex: '男', weight: 66, height: 168, medicalHistory: '弥漫大 B 细胞淋巴瘤（本研究适应症）；既往高血压病史', projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', group: '试验组（CT-201）', status: '结束', currentVisit: '研究结束', enrolledAt: '2025-12-01', updatedAt: '2026-08-28 14:10', history: [
      { status: '筛选中', time: '2025-12-01 08:06', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2025-12-01 09:06', reason: '完成随机入组' }, { status: '随访', time: '2026-06-02 10:12', reason: '治疗期完成' }, { status: '结束', time: '2026-08-28 14:10', reason: '完成全部研究访视' }
    ]
  },
  {
    id: 33, screenNo: 'S005-057', name: '吴**', hospitalNo: 'MZ2****90128', idCard: '320***********5621', birthDate: '1974-11-26', age: 52, sex: '女', weight: 57, height: 161, medicalHistory: '无特殊既往史；2021 年剖宫产术后', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', group: '疫苗组（V21）', status: '筛选中', currentVisit: '筛选访视', enrolledAt: '', updatedAt: '2026-09-03 09:01', history: [
      { status: '筛选中', time: '2026-09-03 08:01', reason: '签署知情同意书（试验相关操作前）' }, { status: '筛选中', time: '2026-09-03 09:01', reason: '新增试验参与者并进入筛选' }
    ]
  },
  {
    id: 34, screenNo: 'S003-041', name: '郑**', hospitalNo: 'ZY2****73109', idCard: '330***********7710', birthDate: '1959-12-12', age: 67, sex: '男', weight: 73, height: 172, medicalHistory: '2 型糖尿病；阵发性房颤', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', group: '对照组（华法林）', status: '退出', currentVisit: '提前退出', enrolledAt: '2026-08-02', updatedAt: '2026-08-30 13:27', history: [
      { status: '筛选中', time: '2026-08-02 09:11', reason: '签署知情同意书（试验相关操作前）' }, { status: '入组', time: '2026-08-02 10:11', reason: '完成入组' }, { status: '退出', time: '2026-08-30 13:27', reason: '试验参与者撤回知情同意' }
    ]
  },
  {
    id: 35, screenNo: 'S001-032', name: '杨**', hospitalNo: 'MZ2****0904027', idCard: '110116********4471', birthDate: '1965-04-02', age: 61, sex: '男', weight: 67, height: 169, medicalHistory: '慢性乙型肝炎；肝硬化代偿期', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-001',
    group: '', status: '筛选失败', currentVisit: '筛选访视', enrolledAt: '', updatedAt: '2026-09-02 11:20',
    exitReason: '符合排除标准', exitDetail: 'eGFR 42 mL/min 低于方案要求的 50 mL/min',
    history: [
      { status: '筛选中', time: '2026-08-30 09:12', reason: '完成知情同意，进入筛选登记' },
      { status: '筛选失败', time: '2026-09-02 11:20', reason: '筛选失败：eGFR 42 mL/min 低于方案要求' }
    ]
  },
  {
    id: 36, screenNo: 'S001-033', name: '许**', hospitalNo: 'MZ2****0905011', idCard: '110117********5528', birthDate: '1973-08-23', age: 53, sex: '女', weight: 60, height: 164, medicalHistory: '无重大既往史；甲状腺功能正常', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', centerId: 'CTR-002',
    group: '', status: '筛选失败', currentVisit: '筛选访视', enrolledAt: '', updatedAt: '2026-09-03 15:40',
    exitReason: '试验参与者撤回知情同意', exitDetail: '试验参与者因个人原因在筛选期撤回知情同意',
    history: [
      { status: '筛选中', time: '2026-09-01 10:05', reason: '完成知情同意，进入筛选登记' },
      { status: '筛选失败', time: '2026-09-03 15:40', reason: '筛选失败：试验参与者撤回知情同意' }
    ]
  }
]

/**
 * 知情同意 / 随机化等 GCP 关键字段（集中维护，避免散落在各试验参与者对象里）
 * · icfDate  —— 知情同意书签署日期（GCP 要求记录，且须早于任何试验相关操作）
 * · randomNo —— 随机号（入组后才产生）
 */
const SUBJECT_GCP_FIELDS = {
  'S001-018': { icfDate: '2026-08-17', randomNo: 'RND-0018' },
  'S001-019': { icfDate: '2026-08-21', randomNo: 'RND-0019' },
  'S001-020': { icfDate: '2026-08-26', randomNo: 'RND-0020' },
  'S001-021': { icfDate: '2026-08-30', randomNo: 'RND-0021' },
  'S001-022': { icfDate: '2026-08-19', randomNo: 'RND-0022' },
  'S001-023': { icfDate: '2026-07-18', randomNo: 'RND-0023' },
  'S001-024': { icfDate: '2026-06-20', randomNo: 'RND-0024' },
  'S001-025': { icfDate: '2026-04-16', randomNo: 'RND-0025' },
  'S001-026': { icfDate: '2026-09-03', randomNo: '' },
  'S001-027': { icfDate: '2026-08-13', randomNo: 'RND-0027' },
  'S001-028': { icfDate: '2026-07-08', randomNo: 'RND-0028' },
  'S001-029': { icfDate: '2026-08-29', randomNo: 'RND-0029' },
  'S001-030': { icfDate: '2026-08-15', randomNo: 'RND-0030' },
  'S001-031': { icfDate: '2026-05-26', randomNo: 'RND-0031' },
  'S001-032': { icfDate: '2026-08-30', randomNo: '' },
  'S001-033': { icfDate: '2026-09-01', randomNo: '' },
  'S003-006': { icfDate: '2026-08-29', randomNo: 'RND-0306' },
  'S004-031': { icfDate: '2025-11-28', randomNo: 'RND-0431' },
  'S005-057': { icfDate: '2026-09-03', randomNo: '' },
  'S003-041': { icfDate: '2026-07-30', randomNo: 'RND-0341' }
}

subjectRows.forEach(s => {
  const extra = SUBJECT_GCP_FIELDS[s.screenNo] || {}
  s.icfDate = extra.icfDate || ''
  s.randomNo = extra.randomNo || ''
})
