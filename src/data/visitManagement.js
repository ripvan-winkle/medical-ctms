export const visitRows = [
  { id: 1, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-018', subjectName: '张**', visitGroup: '治疗期', visitName: 'C2D1', plannedDate: '2026-09-03', windowStart: '2026-09-02', windowEnd: '2026-09-04', owner: '赵某', responsible: '钱某', status: '进行中', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '完成给药前实验室检查后执行 C2D1。' },
  { id: 2, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-019', subjectName: '李**', visitGroup: '随访期', visitName: '安全随访', plannedDate: '2026-09-04', windowStart: '2026-09-01', windowEnd: '2026-09-07', owner: '赵某', responsible: '沈某', status: '待访视', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '末次给药后安全性随访。' },
  { id: 3, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-020', subjectName: '王*', visitGroup: '筛选/基线', visitName: '基线访视', plannedDate: '2026-09-03', windowStart: '2026-09-03', windowEnd: '2026-09-03', owner: '陈某', responsible: '钱某', status: '待完成', windowStatus: '即将超窗', version: 'V2.0', unplanned: false, actualDate: '', remark: '需在当日完成随机前基线评估。' },
  { id: 4, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-021', subjectName: '赵**', visitGroup: '治疗期', visitName: 'C1D1', plannedDate: '2026-09-01', windowStart: '2026-08-31', windowEnd: '2026-09-02', owner: '陈某', responsible: '沈某', status: '未完成', windowStatus: '已超窗', version: 'V2.0', unplanned: false, actualDate: '', remark: '试验参与者因个人原因未按计划到院。' },
  { id: 5, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-022', subjectName: '陈**', visitGroup: '治疗期', visitName: 'C1D8', plannedDate: '2026-09-03', windowStart: '2026-09-02', windowEnd: '2026-09-04', owner: '赵某', responsible: '钱某', status: '进行中', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '计划完成生命体征及安全性实验室检查。' },
  { id: 6, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-023', subjectName: '林**', visitGroup: '治疗期', visitName: 'C3D1', plannedDate: '2026-09-05', windowStart: '2026-09-04', windowEnd: '2026-09-06', owner: '杨某', responsible: '沈某', status: '待访视', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '第三周期首日访视。' },
  { id: 7, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-024', subjectName: '周**', visitGroup: '结束期', visitName: '提前终止访视', plannedDate: '2026-09-01', windowStart: '2026-09-01', windowEnd: '2026-09-01', owner: '赵某', responsible: '钱某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: true, actualDate: '2026-09-01', remark: '试验参与者撤回知情同意，完成提前终止评估。' },
  { id: 8, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-025', subjectName: '孙**', visitGroup: '结束期', visitName: '研究结束', plannedDate: '2026-08-30', windowStart: '2026-08-23', windowEnd: '2026-09-06', owner: '杨某', responsible: '沈某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-30', remark: '完成 EOS 评估。' },
  { id: 9, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-026', subjectName: '吴**', visitGroup: '筛选/基线', visitName: '筛选访视', plannedDate: '2026-09-04', windowStart: '2026-09-04', windowEnd: '2026-09-04', owner: '陈某', responsible: '钱某', status: '待访视', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '新筛选试验参与者。' },
  { id: 10, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-027', subjectName: '郑**', visitGroup: '治疗期', visitName: 'C2D1', plannedDate: '2026-09-03', windowStart: '2026-09-02', windowEnd: '2026-09-03', owner: '赵某', responsible: '沈某', status: '待完成', windowStatus: '即将超窗', version: 'V2.0', unplanned: false, actualDate: '', remark: '今日为允许时间窗最后一天。' },
  { id: 11, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-028', subjectName: '何**', visitGroup: '随访期', visitName: '安全随访', plannedDate: '2026-08-29', windowStart: '2026-08-26', windowEnd: '2026-09-01', owner: '杨某', responsible: '钱某', status: '未完成', windowStatus: '已超窗', version: 'V2.0', unplanned: false, actualDate: '', remark: '电话未接通，已再次发送访视提醒。' },
  { id: 12, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-029', subjectName: '方**', visitGroup: '筛选/基线', visitName: '基线访视', plannedDate: '2026-09-03', windowStart: '2026-09-03', windowEnd: '2026-09-03', owner: '陈某', responsible: '沈某', status: '进行中', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-09-03', remark: '已到院，正在完成基线检查。' },
  { id: 13, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-030', subjectName: '高**', visitGroup: '治疗期', visitName: 'C1D15', plannedDate: '2026-09-06', windowStart: '2026-09-05', windowEnd: '2026-09-07', owner: '赵某', responsible: '钱某', status: '待访视', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '', remark: '' },
  { id: 14, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-031', subjectName: '罗**', visitGroup: '结束期', visitName: '研究结束', plannedDate: '2026-08-25', windowStart: '2026-08-18', windowEnd: '2026-09-01', owner: '杨某', responsible: '沈某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-25', remark: '完成末次研究访视。' },
  { id: 15, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-018', subjectName: '张**', visitGroup: '治疗期', visitName: 'C1D8', plannedDate: '2026-08-28', windowStart: '2026-08-27', windowEnd: '2026-08-29', owner: '赵某', responsible: '钱某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-28', remark: '按窗完成。' },
  { id: 16, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-022', subjectName: '陈**', visitGroup: '筛选/基线', visitName: '基线访视', plannedDate: '2026-08-24', windowStart: '2026-08-24', windowEnd: '2026-08-24', owner: '赵某', responsible: '沈某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-24', remark: '随机前基线完成。' },
  { id: 17, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-023', subjectName: '林**', visitGroup: '治疗期', visitName: 'C2D1', plannedDate: '2026-08-14', windowStart: '2026-08-13', windowEnd: '2026-08-15', owner: '杨某', responsible: '钱某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-14', remark: '按窗完成。' },
  { id: 18, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-027', subjectName: '郑**', visitGroup: '筛选/基线', visitName: '基线访视', plannedDate: '2026-08-16', windowStart: '2026-08-16', windowEnd: '2026-08-16', owner: '赵某', responsible: '沈某', status: '已完成', windowStatus: '正常', version: 'V2.0', unplanned: false, actualDate: '2026-08-16', remark: '基线完成。' },
  { id: 101, projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', screenNo: 'S003-006', subjectName: '孙**', visitGroup: '筛选/基线', visitName: '基线访视', plannedDate: '2026-09-03', windowStart: '2026-09-03', windowEnd: '2026-09-03', owner: '吴某', responsible: '钱某', status: '待完成', windowStatus: '即将超窗', version: 'V1.1', unplanned: false, actualDate: '', remark: '' },
  { id: 102, projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', screenNo: 'S005-057', subjectName: '吴**', visitGroup: '随访期', visitName: 'D28', plannedDate: '2026-09-01', windowStart: '2026-08-30', windowEnd: '2026-09-03', owner: '施某', responsible: '沈某', status: '未完成', windowStatus: '已超窗', version: 'V1.0', unplanned: false, actualDate: '', remark: '' },
  { id: 103, projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', screenNo: 'S004-031', subjectName: '周**', visitGroup: '结束期', visitName: '研究结束', plannedDate: '2026-08-28', windowStart: '2026-08-25', windowEnd: '2026-08-31', owner: '褚某', responsible: '钱某', status: '已完成', windowStatus: '正常', version: 'V3.0', unplanned: false, actualDate: '2026-08-28', remark: '' },
  { id: 104, projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', screenNo: 'S003-041', subjectName: '郑**', visitGroup: '计划外', visitName: '计划外访视-出血评估', plannedDate: '2026-08-30', windowStart: '2026-08-30', windowEnd: '2026-08-30', owner: '吴某', responsible: '沈某', status: '已完成', windowStatus: '正常', version: 'V1.1', unplanned: true, actualDate: '2026-08-30', remark: '出血事件专项评估。' }
]

/**
 * 访视执行人 / 责任人的角色 —— 「访视计划」列表带出角色用。
 * 原型人员主数据里只有部分人能反查到项目角色，这里按访视执行的实际分工给出稳定映射；
 * 查不到时回落 CRC（访视执行默认由 CRC 承担）。
 */
export const VISIT_OWNER_ROLES = {
  赵某: 'CRC',
  陈某: 'CRC',
  杨某: 'CRC',
  吴某: 'CRC',
  施某: 'CRC',
  褚某: 'CRA'
}

/** 访视责任人（临床责任落在研究者身上：PI / Sub-I） */
export const VISIT_RESPONSIBLE_ROLES = {
  钱某: 'PI',
  沈某: 'Sub-I'
}

export function ownerRoleOf(name) {
  return VISIT_OWNER_ROLES[name] || 'CRC'
}

export function responsibleRoleOf(name) {
  return VISIT_RESPONSIBLE_ROLES[name] || '研究者'
}

// 活动项、访视组、访视节点都显式绑定 projectNo + version。
// 发布新版本时会完整复制这三类配置，历史版本不会被覆盖。
export const visitActivities = [
  { id: 14, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '筛选访视', name: '知情同意', code: 'ICF', required: true },
  { id: 15, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '筛选访视', name: '纳入/排除标准核对', code: 'IE', required: true },
  { id: 1, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '基线访视', name: '知情同意', code: 'ICF', required: true },
  { id: 2, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '基线访视', name: '人口学资料', code: 'DM', required: true },
  { id: 3, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D1', name: '首次给药', code: 'IP', required: true },
  { id: 4, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D1', name: '生命体征', code: 'VS', required: true },
  { id: 5, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C2D1', name: '生命体征', code: 'VS', required: true },
  { id: 6, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C2D1', name: '实验室检查', code: 'LB', required: true },
  { id: 7, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '随访期', visit: '安全随访', name: '不良事件随访', code: 'AE', required: true },
  { id: 9, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D8', name: '生命体征', code: 'VS', required: true },
  { id: 10, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D8', name: '安全性实验室检查', code: 'LB', required: true },
  { id: 11, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D15', name: '不良事件评估', code: 'AE', required: true },
  { id: 12, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C3D1', name: '给药及剂量核对', code: 'IP', required: true },
  { id: 13, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C3D1', name: '实验室检查', code: 'LB', required: true },
  { id: 8, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '结束期', visit: '研究结束', name: '研究结束评估', code: 'EOS', required: true },
  { id: 21, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '筛选/基线', visit: '基线访视', name: '知情同意', code: 'ICF', required: true },
  { id: 22, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '随访期', visit: '第12周电话随访', name: '事件评估', code: 'EVENT', required: true },
  { id: 31, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '随访期', visit: 'D28', name: '安全性评估', code: 'SAFETY', required: true }
]

export const visitVersions = [
  { id: 1, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', version: 'V2.0', status: '当前版本', publishedAt: '2026-07-15', sourceVersion: 'V1.0', remark: '同步方案 V3.2：治疗期与安全随访时间窗调整' },
  { id: 11, projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', version: 'V1.0', status: '历史版本', publishedAt: '2026-03-01', sourceVersion: '-', remark: '初始发布版本' },
  { id: 2, projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', version: 'V1.1', status: '当前版本', publishedAt: '2026-08-20', sourceVersion: 'V1.0', remark: '新增第 12 周电话随访' },
  { id: 3, projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', version: 'V1.0', status: '当前版本', publishedAt: '2026-02-18', sourceVersion: '-', remark: '初始发布版本' }
]

export const visitGroups = [
  { id: 1, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '筛选/基线', order: 1, remark: '筛选期与基线活动' },
  { id: 2, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '治疗期', order: 2, remark: '按周期配置治疗访视' },
  { id: 3, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '随访期', order: 3, remark: '安全性与疗效随访' },
  { id: 4, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '结束期', order: 4, remark: '研究结束/提前终止访视' },
  { id: 11, projectNo: 'CTMS-2026-001', version: 'V1.0', name: '筛选/基线', order: 1, remark: 'V1.0 基线配置' },
  { id: 12, projectNo: 'CTMS-2026-001', version: 'V1.0', name: '治疗期', order: 2, remark: 'V1.0 治疗配置' },
  { id: 21, projectNo: 'CTMS-2026-003', version: 'V1.1', name: '筛选/基线', order: 1, remark: '基线' },
  { id: 22, projectNo: 'CTMS-2026-003', version: 'V1.1', name: '随访期', order: 2, remark: '随访' },
  { id: 31, projectNo: 'CTMS-2026-005', version: 'V1.0', name: '随访期', order: 1, remark: '疫苗随访' }
]

export const visitSchedules = [
  { id: 9, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '筛选访视', targetDay: 'D-14~D-1', windowBefore: 0, windowAfter: 0, remark: '知情同意后完成筛选评估' },
  { id: 1, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '筛选/基线', visit: '基线访视', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: '随机/首次给药前完成' },
  { id: 2, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D1', targetDay: 'D1', windowBefore: 1, windowAfter: 1, remark: '首次给药' },
  { id: 6, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D8', targetDay: 'D8', windowBefore: 1, windowAfter: 1, remark: '第一周期第 8 天' },
  { id: 7, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C1D15', targetDay: 'D15', windowBefore: 1, windowAfter: 1, remark: '第一周期第 15 天' },
  { id: 3, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C2D1', targetDay: 'D22', windowBefore: 1, windowAfter: 1, remark: '第二周期首日' },
  { id: 8, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '治疗期', visit: 'C3D1', targetDay: 'D43', windowBefore: 1, windowAfter: 1, remark: '第三周期首日' },
  { id: 4, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '随访期', visit: '安全随访', targetDay: 'D50', windowBefore: 3, windowAfter: 3, remark: '末次给药后安全随访' },
  { id: 5, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '结束期', visit: '研究结束', targetDay: 'D90', windowBefore: 7, windowAfter: 7, remark: '研究结束/提前终止' },
  { id: 11, projectNo: 'CTMS-2026-001', version: 'V1.0', group: '筛选/基线', visit: '基线访视', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: 'V1.0 基线' },
  { id: 12, projectNo: 'CTMS-2026-001', version: 'V1.0', group: '治疗期', visit: 'C1D1', targetDay: 'D1', windowBefore: 0, windowAfter: 0, remark: 'V1.0 无窗口' },
  { id: 21, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '筛选/基线', visit: '基线访视', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: '' },
  { id: 22, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '随访期', visit: '第12周电话随访', targetDay: 'W12', windowBefore: 3, windowAfter: 3, remark: 'V1.1 新增' },
  { id: 31, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '随访期', visit: 'D28', targetDay: 'D28', windowBefore: 2, windowAfter: 2, remark: '' }
]

/**
 * 临床一期（Phase I）访视计划 —— **以小时为单位**
 *
 * 与 `visitSchedules`（按天，targetDay = D0/D1/…）并存：
 *  · 一期试验的核心是 PK 采血与密集生命体征，时间点以「给药时点 = 0h」为锚，
 *    常见 0 / 0.5 / 1 / 2 / 4 / 8 / 12 / 24h，按天配置会丢失精度。
 *  · `hourOffset` 允许 0.5 这类小数；时间窗同样用小时（`windowBeforeHours` / `windowAfterHours`）。
 *  · 本数组是「临床一期访视」页的配置数据，由 `useVisitManagement` 的
 *    `phase1Schedules` ref 承载运行时编辑。
 */
export const phase1VisitSchedules = [
  // CTMS-2026-001 · 首次给药（D1）
  { id: 1, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药前 0h', hourOffset: 0, windowBeforeHours: 0, windowAfterHours: 0.25, remark: '给药前采血（PK 0h）' },
  { id: 2, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 0.5h', hourOffset: 0.5, windowBeforeHours: 0.1, windowAfterHours: 0.1, remark: 'PK 0.5h' },
  { id: 3, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 1h', hourOffset: 1, windowBeforeHours: 0.1, windowAfterHours: 0.1, remark: 'PK 1h + 生命体征' },
  { id: 4, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 2h', hourOffset: 2, windowBeforeHours: 0.15, windowAfterHours: 0.15, remark: 'PK 2h' },
  { id: 5, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 4h', hourOffset: 4, windowBeforeHours: 0.25, windowAfterHours: 0.25, remark: 'PK 4h + 安全性实验室检查' },
  { id: 6, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 8h', hourOffset: 8, windowBeforeHours: 0.5, windowAfterHours: 0.5, remark: 'PK 8h' },
  { id: 7, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 12h', hourOffset: 12, windowBeforeHours: 0.5, windowAfterHours: 0.5, remark: 'PK 12h' },
  { id: 8, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 24h', hourOffset: 24, windowBeforeHours: 1, windowAfterHours: 1, remark: 'PK 24h + 次日晨采' },
  // CTMS-2026-001 · 第二周期（D22）
  { id: 9, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药前 0h', hourOffset: 0, windowBeforeHours: 0, windowAfterHours: 0.25, remark: '谷浓度采血' },
  { id: 10, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药后 1h', hourOffset: 1, windowBeforeHours: 0.1, windowAfterHours: 0.1, remark: 'PK 1h' },
  { id: 11, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药后 4h', hourOffset: 4, windowBeforeHours: 0.25, windowAfterHours: 0.25, remark: 'PK 4h' },
  { id: 12, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药后 24h', hourOffset: 24, windowBeforeHours: 1, windowAfterHours: 1, remark: 'PK 24h' },
  // CTMS-2026-003 · 首次给药
  { id: 13, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药前 0h', hourOffset: 0, windowBeforeHours: 0, windowAfterHours: 0.25, remark: 'PK 0h' },
  { id: 14, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 1h', hourOffset: 1, windowBeforeHours: 0.1, windowAfterHours: 0.1, remark: 'PK 1h' },
  { id: 15, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 3h', hourOffset: 3, windowBeforeHours: 0.25, windowAfterHours: 0.25, remark: 'PK 3h' },
  { id: 16, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 6h', hourOffset: 6, windowBeforeHours: 0.5, windowAfterHours: 0.5, remark: 'PK 6h' },
  { id: 17, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 12h', hourOffset: 12, windowBeforeHours: 0.5, windowAfterHours: 0.5, remark: 'PK 12h' },
  { id: 18, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 24h', hourOffset: 24, windowBeforeHours: 1, windowAfterHours: 1, remark: 'PK 24h' },
  // CTMS-2026-005 · 疫苗 A 试验
  { id: 19, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种前 0h', hourOffset: 0, windowBeforeHours: 0, windowAfterHours: 0.25, remark: '基线采血' },
  { id: 20, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种后 1h', hourOffset: 1, windowBeforeHours: 0.25, windowAfterHours: 0.25, remark: '安全性观察' },
  { id: 21, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种后 4h', hourOffset: 4, windowBeforeHours: 0.5, windowAfterHours: 0.5, remark: '安全性观察' },
  { id: 22, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种后 24h', hourOffset: 24, windowBeforeHours: 1, windowAfterHours: 1, remark: '次日随访' }
]

/** 临床一期访视组 —— 与按天的 `visitGroups` 结构一致，独立维护 */
export const phase1VisitGroups = [
  { id: 101, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '首次给药（D1）', order: 1, remark: '单次给药 PK 密集采血' },
  { id: 102, projectNo: 'CTMS-2026-001', version: 'V2.0', name: '第二周期（D22）', order: 2, remark: '稳态 PK' },
  { id: 201, projectNo: 'CTMS-2026-003', version: 'V1.1', name: '首次给药（D1）', order: 1, remark: '房颤项目 PK 采血' },
  { id: 301, projectNo: 'CTMS-2026-005', version: 'V1.0', name: '接种当日（D1）', order: 1, remark: '疫苗安全性观察' }
]

/** 临床一期访视活动项 —— 与按天的 `visitActivities` 结构一致，独立维护 */
export const phase1VisitActivities = [
  { id: 1001, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药前 0h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1002, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药前 0h', name: '生命体征', code: 'VS', required: true },
  { id: 1003, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 0.5h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1004, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 1h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1005, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 1h', name: '生命体征', code: 'VS', required: true },
  { id: 1006, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 4h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1007, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 4h', name: '安全性实验室检查', code: 'LB', required: true },
  { id: 1008, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '首次给药（D1）', visit: '给药后 24h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1009, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药前 0h', name: '谷浓度采血', code: 'PK', required: true },
  { id: 1010, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药后 1h', name: 'PK 采血', code: 'PK', required: true },
  { id: 1011, projectNo: 'CTMS-2026-001', version: 'V2.0', group: '第二周期（D22）', visit: '给药后 24h', name: 'PK 采血', code: 'PK', required: true },
  { id: 2001, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药前 0h', name: 'PK 采血', code: 'PK', required: true },
  { id: 2002, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 1h', name: 'PK 采血', code: 'PK', required: true },
  { id: 2003, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 6h', name: 'PK 采血', code: 'PK', required: true },
  { id: 2004, projectNo: 'CTMS-2026-003', version: 'V1.1', group: '首次给药（D1）', visit: '给药后 24h', name: 'PK 采血', code: 'PK', required: true },
  { id: 3001, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种前 0h', name: '基线采血', code: 'PK', required: true },
  { id: 3002, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种后 1h', name: '安全性观察', code: 'SAFETY', required: true },
  { id: 3003, projectNo: 'CTMS-2026-005', version: 'V1.0', group: '接种当日（D1）', visit: '接种后 24h', name: '安全性观察', code: 'SAFETY', required: true }
]
