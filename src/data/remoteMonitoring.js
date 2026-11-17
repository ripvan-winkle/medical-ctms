import { documentLibrary } from './documentManagement.js'
import { projectFilesOf } from '../utils/fileUtils.js'
import { subjectFolders } from './subjectFiles.js'
import { subjectRows } from './subjectManagement.js'
import { projectRows } from './projectManagement.js'

/**
 * 演示「现在」—— **全模块唯一来源**。
 *
 * ⚠️ 此前各组件各自硬编码 `'2026-09-03 13:00'` / `'2026-09-03'`（共 10 处），
 *    改演示时点要满仓找，漏一处就会出现「有的地方是 9/3、有的地方是别的日期」。
 *    mock 数据的日期是冻结的，所以这个常量也必须是冻结值，不能用真实今天。
 */
export const DEMO_NOW = '2026-09-03 13:00'
/** 演示「今天」（只有日期部分）—— 用于和 `due` 这类只有日期的字段比较 */
export const DEMO_TODAY = '2026-09-03'

/** 演示「今天 + n 天」（只有日期）—— 表单里默认的 Due Date 用它推，别写死 */
export function demoTodayPlus(days) {
  const d = new Date(`${DEMO_TODAY}T00:00:00`)
  d.setDate(d.getDate() + Number(days || 0))
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * 角色权限矩阵
 *
 * 需求 2.1.8 的授权口径：
 * - 研究者文件夹：「CRA/CRC 增删改项目内研究者文件目录」⇒ CRA、CRC 都可维护
 * - 试验参与者文件夹：「CRC 增删改项目内试验参与者文件目录」⇒ 仅 CRC 可维护；
 *   CRA 只能看脱敏、质控管理员可切脱敏/非脱敏、国家局看非脱敏，三者均只读
 * - 病历查看：CRC 无权限；CRA 强制脱敏；质控管理员可切换；国家局非脱敏 + 全部就诊数据
 *
 * ⚠️ 两处「增删改」的对象是**文件目录（文件夹结构）**，不是文件本体 ——
 *    远程监查**不提供文件上传**，文件由文档管理 / eISF / eTMF 侧产生，
 *    这里只做远程阅览与「把文件归到正确目录」。
 *
 * ⚠️ 这四个 canXxx 字段是**唯一判据**，视图按它们显隐按钮、操作函数按它们拦截。
 *    不要再引入「定义了但没人读」的权限字段（历史上 canManageSubjectFolders /
 *    canUploadFiles 就是这样变成死字段的，导致 CRC 被自己的提示拦下）。
 */
export const roleProfiles = {
  CRA: {
    user: '孙某',
    description: '申办方监查员，按有效授权远程查看脱敏试验参与者资料，并可增删改项目内研究者文件目录；试验参与者文件夹仅脱敏只读',
    medicalRecord: '脱敏只读', investigatorFolder: '可增删改', subjectFolder: '脱敏只读', history: '可查看',
    canViewMedical: true, canEditInvestigator: true, canEditSubject: false, allVisits: false
  },
  CRC: {
    user: '赵某',
    description: '研究中心协调员，可增删改项目内研究者文件夹与试验参与者文件夹的目录结构（文件本体由文档管理侧产生），不具备远程病历查阅权限',
    medicalRecord: '无权限', investigatorFolder: '可增删改', subjectFolder: '可增删改（原始）', history: '可查看',
    canViewMedical: false, canEditInvestigator: true, canEditSubject: true, allVisits: false
  },
  '质控管理员': {
    user: '钱老师',
    description: '机构质控角色，可在授权期内查看脱敏或非脱敏资料、文件目录及历史记录，不参与文件维护',
    medicalRecord: '脱敏 / 非脱敏只读', investigatorFolder: '只读', subjectFolder: '脱敏 / 非脱敏只读', history: '可查看完整历史',
    canViewMedical: true, canEditInvestigator: false, canEditSubject: false, allVisits: false
  },
  '国家局监察员': {
    user: '国家局监察员-郑工',
    description: '国家局核查专用角色，在专项授权期内查看非脱敏资料及试验参与者全部就诊数据，不参与文件维护',
    medicalRecord: '非脱敏只读', investigatorFolder: '只读', subjectFolder: '非脱敏只读', history: '可查看完整历史',
    canViewMedical: true, canEditInvestigator: false, canEditSubject: false, allVisits: true
  }
}

export const securityControls = [
  { key: 'readonly', name: '病历只读控制', description: '病历、检验检查报告仅提供受控在线阅览，不提供下载、打印及原始地址。', status: '已启用' },
  { key: 'masking', name: '数据脱敏', description: 'CRA 强制脱敏；质控管理员按授权可切换；国家局核查专用角色查看非脱敏数据。', status: '已启用' },
  { key: 'window', name: '临床试验时间窗', description: 'CRA / 质控管理员仅可查看试验参与者临床试验期间就诊数据；国家局专项核查除外。', status: '已启用' },
  { key: 'watermark', name: '动态追溯水印', description: '试验参与者检验检查报告强制叠加用户、角色、授权号和访问时间水印。', status: '已启用' },
  { key: 'audit', name: '全程操作留痕', description: '记录用户、项目、授权、时间、对象及查看/新增/修改/删除等操作。', status: '已启用' },
  { key: 'terminate', name: '授权即时终止', description: '授权终止或超过有效期后，服务端应立即拒绝病历与远程文件访问。', status: '已启用' }
]

export const accessApplications = [
  {
    id: 1, requestNo: 'RM-20260901-01', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA',
    subjects: ['S001-018', 'S001-019', 'S001-020', 'S001-021'],
    accessStart: '2026-09-03 08:00', accessEnd: '2026-09-05 20:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录'],
    reason: '例行远程监查，核对新入组试验参与者关键源数据及研究者文件。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '有效',
    approver: '机构权限管理员', approvedAt: '2026-09-02 16:42:10', terminatedAt: ''
  },
  {
    id: 2, requestNo: 'QA-20260902-02', type: '远程稽查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '钱老师', requestedRole: '质控管理员',
    subjects: ['S001-018', 'S001-020'],
    accessStart: '2026-09-03 09:00', accessEnd: '2026-09-04 18:00',
    scope: ['脱敏病历', '非脱敏病历', '试验参与者文件夹', '研究者文件夹', '文件历史记录'],
    reason: '机构质量抽查，复核知情同意及关键检验检查资料。',
    masking: '可切换脱敏 / 非脱敏', timeWindow: '仅临床试验期间', status: '有效',
    approver: '机构权限管理员', approvedAt: '2026-09-02 17:05:34', terminatedAt: ''
  },
  {
    id: 3, requestNo: 'NMPA-20260903-01', type: '国家局核查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '国家局监察员-郑工', requestedRole: '国家局监察员',
    subjects: ['全部试验参与者'],
    accessStart: '2026-09-03 08:30', accessEnd: '2026-09-06 18:00',
    scope: ['非脱敏病历', '全部就诊数据', '试验参与者文件夹', '研究者文件夹', '文件历史记录'],
    reason: '国家药品监督管理部门现场/远程核查专项授权。',
    masking: '非脱敏', timeWindow: '国家局核查：全部就诊数据', status: '有效',
    approver: '机构主任', approvedAt: '2026-09-03 08:15:00', terminatedAt: ''
  },
  {
    id: 4, requestNo: 'RM-20260818-03', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA', subjects: ['S001-018'],
    accessStart: '2026-08-18 09:00', accessEnd: '2026-08-19 18:00', scope: ['脱敏病历', '试验参与者文件夹'],
    reason: '补充核对基线病历。', masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '已终止',
    approver: '机构权限管理员', approvedAt: '2026-08-18 08:45:00', terminatedAt: '2026-08-18 16:21:07'
  },
  {
    id: 5, requestNo: 'RM-20260903-05', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '郑某', requestedRole: 'CRA', subjects: ['S001-019'],
    accessStart: '2026-09-04 08:00', accessEnd: '2026-09-05 18:00', scope: ['脱敏病历'], reason: '专项数据核对。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '待审批', approver: '', approvedAt: '', terminatedAt: ''
  },
  {
    id: 11, requestNo: 'RM-20260915-11', type: '远程监查', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    siteNo: '003', siteName: '京**临床中心', applicant: '郑某', requestedRole: 'CRA',
    subjects: ['S003-011', 'S003-018'],
    accessStart: '2026-09-16 08:00', accessEnd: '2026-09-18 20:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录'],
    reason: '例行远程监查，核对第 12 周电话随访记录与出血事件评估。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '有效',
    approver: '机构权限管理员', approvedAt: '2026-09-15 15:20:08', terminatedAt: ''
  },
  {
    id: 12, requestNo: 'QA-20260916-12', type: '远程稽查', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    siteNo: '003', siteName: '京**临床中心', applicant: '钱老师', requestedRole: '质控管理员',
    subjects: ['S003-011'],
    accessStart: '2026-09-17 09:00', accessEnd: '2026-09-17 18:00',
    scope: ['脱敏病历', '试验参与者文件夹'],
    reason: '质控抽查：复核抗凝治疗期间合并用药记录。', masking: '强制脱敏',
    timeWindow: '仅临床试验期间', status: '待审批', approver: '', approvedAt: '', terminatedAt: ''
  },
  {
    id: 13, requestNo: 'RM-20260910-13', type: '远程监查', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验',
    siteNo: '005', siteName: '京**临床中心', applicant: '卫某', requestedRole: 'CRA',
    subjects: ['S005-003', 'S005-007'],
    accessStart: '2026-09-11 08:00', accessEnd: '2026-09-13 20:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹'],
    reason: 'D28 随访窗口监查，核对免疫原性采血时间点与安全性随访。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '有效',
    approver: '机构权限管理员', approvedAt: '2026-09-10 17:02:44', terminatedAt: ''
  },
  // 以下 4 张单是**为访视补的授权单**：访视侧（remoteVisits）此前没有 requestNo，
  // 7 次访视里有 4 次找不到对应授权。授权单的参数（中心 / 申请人 / 时间窗）
  // 全部取自对应访视，不另造口径。合规上「访视必须有授权」是硬要求，
  // 所以这里是补齐而不是给访视留空。
  {
    id: 6, requestNo: 'RM-20260826-06', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA',
    subjects: ['S001-018', 'S001-020', 'S001-023'],
    accessStart: '2026-08-28 09:00', accessEnd: '2026-08-30 18:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹', '文件历史记录'],
    reason: '例行远程监查，核对新入组试验参与者关键源数据。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '已终止',
    approver: '机构权限管理员', approvedAt: '2026-08-27 16:20:11', terminatedAt: '2026-08-30 18:00:00'
  },
  {
    id: 7, requestNo: 'RM-20260831-07', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '施某', requestedRole: 'CRA',
    subjects: ['S001-018', 'S001-020', 'S001-023'],
    accessStart: '2026-09-02 08:00', accessEnd: '2026-09-04 20:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录'],
    reason: '试验用药温控记录专项核对。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '有效',
    approver: '机构权限管理员', approvedAt: '2026-09-01 15:48:37', terminatedAt: ''
  },
  {
    id: 8, requestNo: 'RM-20260912-08', type: '远程监查', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', applicant: '孙某', requestedRole: 'CRA',
    subjects: ['S001-018', 'S001-019', 'S001-020', 'S001-021'],
    accessStart: '2026-09-15 08:00', accessEnd: '2026-09-17 20:00',
    scope: ['脱敏病历', '试验参与者文件夹', '研究者文件夹'],
    reason: '计划内远程监查，跟进上次发现项整改情况。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '待审批',
    approver: '', approvedAt: '', terminatedAt: ''
  },
  {
    id: 9, requestNo: 'RM-20260830-09', type: '远程监查', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    siteNo: '003', siteName: '京**临床中心', applicant: '郑某', requestedRole: 'CRA',
    subjects: ['S003-011', 'S003-018'],
    accessStart: '2026-09-01 09:00', accessEnd: '2026-09-02 18:00',
    scope: ['脱敏病历', '试验参与者文件夹'],
    reason: '方案偏离专项核对。',
    masking: '强制脱敏', timeWindow: '仅临床试验期间', status: '已终止',
    approver: '机构权限管理员', approvedAt: '2026-08-31 09:52:18', terminatedAt: '2026-09-02 18:00:00'
  },
]

/** 按申请编号取授权单 —— 访视用它回链到授权来源（此前两侧完全无关联） */
export function applicationByRequestNo(requestNo) {
  if (!requestNo) return null
  return accessApplications.find(item => item.requestNo === requestNo) || null
}

/**
 * 可关联的授权单：某项目 + 中心下、状态为「有效」的**远程监查**单。
 * 稽查 / 国家局核查单不用于发起常规访视。
 */
export function authorizableApplications(projectNo, siteNo) {
  return accessApplications.filter(item =>
    item.status === '有效' &&
    item.type === '远程监查' &&
    item.projectNo === projectNo &&
    (!siteNo || item.siteNo === siteNo)
  )
}

/**
 * 校验访视的访问窗口是否落在其授权单窗口内。
 * @returns {string} '' 表示通过，否则为不通过的原因
 */
export function checkVisitWithinAuthorization(visit) {
  const app = applicationByRequestNo(visit?.requestNo)
  if (!app) return '未关联监查申请，无法确认访问授权'
  if (app.status !== '有效') return `关联的申请单（${app.requestNo}）状态为「${app.status}」，不能用于执行访视`
  if (app.projectNo !== visit.projectNo || app.siteNo !== visit.siteNo) {
    return `申请单（${app.requestNo}）的项目 / 中心与本次访视不一致`
  }
  if (visit.accessStart && visit.accessStart < app.accessStart) {
    return `访视开始时间 ${visit.accessStart} 早于授权窗口起点 ${app.accessStart}`
  }
  if (visit.accessEnd && visit.accessEnd > app.accessEnd) {
    return `访视结束时间 ${visit.accessEnd} 晚于授权窗口终点 ${app.accessEnd}`
  }
  // 监查范围必须落在授权单的「申请权限」内 —— 授权单给的是钥匙，访视勾的是任务，
  // 任务不能超出钥匙能开的门。
  const exceeded = outOfAuthorizationScopes(visit, app.scope)
  if (exceeded.length) {
    return '监查范围超出授权：' +
      exceeded.map(item => `${item.scope} 需要「${item.missing.join(' 或 ')}」`).join('；')
  }
  return ''
}

export const subjectProfiles = [
  { subject: 'S001-018', name: '示例受试者018', maskedName: '张**', idNo: 'CTMS-DEMO-ID-018', maskedIdNo: 'CTMS-DEMO-ID-***018', mobile: 'CTMS-DEMO-TEL-018', maskedMobile: 'CTMS-DEMO-TEL-***018', hospitalNo: 'CTMS-DEMO-MRN-018', maskedHospitalNo: 'CTMS-DEMO-MRN-***030', trialStart: '2026-08-17', trialEnd: '2027-02-17' },
  { subject: 'S001-019', name: '示例受试者019', maskedName: '李**', idNo: 'CTMS-DEMO-ID-019', maskedIdNo: 'CTMS-DEMO-ID-***019', mobile: 'CTMS-DEMO-TEL-019', maskedMobile: 'CTMS-DEMO-TEL-***019', hospitalNo: 'CTMS-DEMO-MRN-019', maskedHospitalNo: 'CTMS-DEMO-MRN-***019', trialStart: '2026-08-21', trialEnd: '2027-02-21' },
  { subject: 'S001-020', name: '示例受试者020', maskedName: '王*', idNo: 'CTMS-DEMO-ID-020', maskedIdNo: 'CTMS-DEMO-ID-***020', mobile: 'CTMS-DEMO-TEL-020', maskedMobile: 'CTMS-DEMO-TEL-***020', hospitalNo: 'CTMS-DEMO-MRN-020', maskedHospitalNo: 'CTMS-DEMO-MRN-***028', trialStart: '2026-08-26', trialEnd: '2027-02-26' },
  { subject: 'S001-021', name: '示例受试者021', maskedName: '赵**', idNo: 'CTMS-DEMO-ID-021', maskedIdNo: 'CTMS-DEMO-ID-***021', mobile: 'CTMS-DEMO-TEL-021', maskedMobile: 'CTMS-DEMO-TEL-***021', hospitalNo: 'CTMS-DEMO-MRN-021', maskedHospitalNo: 'CTMS-DEMO-MRN-***021', trialStart: '2026-08-30', trialEnd: '2027-03-01' },
  { subject: 'S001-022', name: '示例受试者022', maskedName: '陈**', idNo: 'CTMS-DEMO-ID-022', maskedIdNo: 'CTMS-DEMO-ID-***022', mobile: 'CTMS-DEMO-TEL-022', maskedMobile: 'CTMS-DEMO-TEL-***022', hospitalNo: 'CTMS-DEMO-MRN-022', maskedHospitalNo: 'CTMS-DEMO-MRN-***022', trialStart: '2026-08-19', trialEnd: '2027-02-24' },
  { subject: 'S001-023', name: '示例受试者023', maskedName: '林**', idNo: 'CTMS-DEMO-ID-023', maskedIdNo: 'CTMS-DEMO-ID-***023', mobile: 'CTMS-DEMO-TEL-023', maskedMobile: 'CTMS-DEMO-TEL-***023', hospitalNo: 'CTMS-DEMO-MRN-023', maskedHospitalNo: 'CTMS-DEMO-MRN-***023', trialStart: '2026-07-18', trialEnd: '2027-01-23' },
  { subject: 'S001-024', name: '示例受试者024', maskedName: '周**', idNo: 'CTMS-DEMO-ID-024', maskedIdNo: 'CTMS-DEMO-ID-***024', mobile: 'CTMS-DEMO-TEL-024', maskedMobile: 'CTMS-DEMO-TEL-***024', hospitalNo: 'CTMS-DEMO-MRN-024', maskedHospitalNo: 'CTMS-DEMO-MRN-***024', trialStart: '2026-06-19', trialEnd: '2026-09-01' },
  { subject: 'S001-025', name: '示例受试者025', maskedName: '孙**', idNo: 'CTMS-DEMO-ID-025', maskedIdNo: 'CTMS-DEMO-ID-***025', mobile: 'CTMS-DEMO-TEL-025', maskedMobile: 'CTMS-DEMO-TEL-***025', hospitalNo: 'CTMS-DEMO-MRN-025', maskedHospitalNo: 'CTMS-DEMO-MRN-***025', trialStart: '2026-04-12', trialEnd: '2026-08-30' },
  { subject: 'S001-026', name: '示例受试者026', maskedName: '吴**', idNo: 'CTMS-DEMO-ID-026', maskedIdNo: 'CTMS-DEMO-ID-***026', mobile: 'CTMS-DEMO-TEL-026', maskedMobile: 'CTMS-DEMO-TEL-***026', hospitalNo: 'CTMS-DEMO-MRN-026', maskedHospitalNo: 'CTMS-DEMO-MRN-***026', trialStart: '2026-09-03', trialEnd: '2027-03-03' },
  { subject: 'S001-027', name: '示例受试者027', maskedName: '郑**', idNo: 'CTMS-DEMO-ID-027', maskedIdNo: 'CTMS-DEMO-ID-***027', mobile: 'CTMS-DEMO-TEL-027', maskedMobile: 'CTMS-DEMO-TEL-***027', hospitalNo: 'CTMS-DEMO-MRN-027', maskedHospitalNo: 'CTMS-DEMO-MRN-***027', trialStart: '2026-08-13', trialEnd: '2027-02-16' },
  { subject: 'S001-028', name: '示例受试者028', maskedName: '何**', idNo: 'CTMS-DEMO-ID-028', maskedIdNo: 'CTMS-DEMO-ID-***028', mobile: 'CTMS-DEMO-TEL-028', maskedMobile: 'CTMS-DEMO-TEL-***028', hospitalNo: 'CTMS-DEMO-MRN-028', maskedHospitalNo: 'CTMS-DEMO-MRN-***028', trialStart: '2026-07-08', trialEnd: '2027-01-10' },
  { subject: 'S001-029', name: '示例受试者029', maskedName: '方**', idNo: 'CTMS-DEMO-ID-029', maskedIdNo: 'CTMS-DEMO-ID-***029', mobile: 'CTMS-DEMO-TEL-029', maskedMobile: 'CTMS-DEMO-TEL-***029', hospitalNo: 'CTMS-DEMO-MRN-029', maskedHospitalNo: 'CTMS-DEMO-MRN-***029', trialStart: '2026-08-29', trialEnd: '2027-03-01' },
  { subject: 'S001-030', name: '示例受试者030', maskedName: '高**', idNo: 'CTMS-DEMO-ID-030', maskedIdNo: 'CTMS-DEMO-ID-***030', mobile: 'CTMS-DEMO-TEL-030', maskedMobile: 'CTMS-DEMO-TEL-***030', hospitalNo: 'CTMS-DEMO-MRN-030', maskedHospitalNo: 'CTMS-DEMO-MRN-***030', trialStart: '2026-08-15', trialEnd: '2027-02-20' },
  { subject: 'S001-031', name: '示例受试者031', maskedName: '罗**', idNo: 'CTMS-DEMO-ID-031', maskedIdNo: 'CTMS-DEMO-ID-***031', mobile: 'CTMS-DEMO-TEL-031', maskedMobile: 'CTMS-DEMO-TEL-***031', hospitalNo: 'CTMS-DEMO-MRN-031', maskedHospitalNo: 'CTMS-DEMO-MRN-***031', trialStart: '2026-05-21', trialEnd: '2026-08-25' }
]

export const medicalRecords = [
  { id: 1, subject: 'S001-018', visitDate: '2026-07-28', encounterType: '门诊', department: '肿瘤内科', recordType: '门诊病历', title: '试验前门诊病历', source: 'EMR', watermarkRequired: true, diagnosis: '肺部占位，进一步检查。', content: '患者因咳嗽、胸闷就诊，完成初步影像学评估。该记录发生在试验参与者临床试验入组时间窗之前。' },
  { id: 2, subject: 'S001-018', visitDate: '2026-08-17', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '入院记录', source: 'EMR', watermarkRequired: true, diagnosis: '晚期实体瘤，拟参加 CT-101 临床试验。', content: '主诉、现病史、既往史及体格检查等源病历内容。系统按角色返回脱敏或非脱敏字段，仅支持在线只读阅览。' },
  { id: 3, subject: 'S001-018', visitDate: '2026-08-18', encounterType: '住院', department: '检验科', recordType: '检验报告', title: '血常规（基线）', source: 'LIS', watermarkRequired: true, diagnosis: 'WBC、HGB、PLT 等指标用于入组基线评估。', content: '血常规检验结果及参考范围。所有检验报告在安全阅览页强制叠加动态追溯水印。' },
  { id: 4, subject: 'S001-018', visitDate: '2026-08-19', encounterType: '门诊', department: '影像科', recordType: '检查报告', title: '胸腹部增强 CT', source: 'PACS', watermarkRequired: true, diagnosis: '靶病灶基线影像评估。', content: '影像报告文字描述及测量结果。原始影像不从 CTMS 提供直接下载地址。' },
  { id: 5, subject: 'S001-018', visitDate: '2026-08-25', encounterType: '住院', department: '肿瘤内科', recordType: '病程记录', title: '首次给药后病程记录', source: 'EMR', watermarkRequired: true, diagnosis: '治疗后一般情况稳定。', content: '首次给药后症状、生命体征及处置记录。' },
  { id: 6, subject: 'S001-018', visitDate: '2027-03-04', encounterType: '门诊', department: '呼吸科', recordType: '门诊病历', title: '试验结束后普通门诊', source: 'EMR', watermarkRequired: true, diagnosis: '咳嗽复诊。', content: '该就诊发生于试验时间窗结束后，仅国家局专项核查角色可在本 Mock 中看到。' },
  { id: 7, subject: 'S001-019', visitDate: '2026-08-21', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '入院记录', source: 'EMR', watermarkRequired: true, diagnosis: '符合筛选流程。', content: '入院评估和筛选相关病历记录。' },
  { id: 8, subject: 'S001-019', visitDate: '2026-08-22', encounterType: '住院', department: '检验科', recordType: '检验报告', title: '肝肾功能（筛选期）', source: 'LIS', watermarkRequired: true, diagnosis: '实验室检查满足方案要求。', content: '肝功能、肾功能、电解质等检测结果。' },
  { id: 9, subject: 'S001-020', visitDate: '2026-08-26', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '入院记录', source: 'EMR', watermarkRequired: true, diagnosis: '拟纳入 CT-101 试验。', content: '入院记录及方案相关基线信息。' },
  { id: 10, subject: 'S001-020', visitDate: '2026-08-27', encounterType: '住院', department: '检验科', recordType: '检验报告', title: '血常规（筛选期）', source: 'LIS', watermarkRequired: true, diagnosis: '筛选实验室检查。', content: '检验检查报告强制叠加访问者追溯水印。' },
  { id: 11, subject: 'S001-020', visitDate: '2026-08-28', encounterType: '门诊', department: '心电图室', recordType: '检查报告', title: '12 导联心电图', source: 'ECG', watermarkRequired: true, diagnosis: '未见临床显著异常。', content: '心电图检查摘要及判读结论。' },
  { id: 12, subject: 'S001-021', visitDate: '2026-08-30', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '入院记录', source: 'EMR', watermarkRequired: true, diagnosis: '筛选入组。', content: '住院病历及筛选评估记录。' }
,  { id: 13, subject: 'S001-022', visitDate: '2026-08-24', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '基线评估记录', source: 'EMR', watermarkRequired: true, diagnosis: '完成基线评估并入组。', content: '基线病史、体格检查及研究相关评估。' }
  ,{ id: 14, subject: 'S001-022', visitDate: '2026-09-03', encounterType: '门诊', department: '检验科', recordType: '检验报告', title: 'C1D8 血常规', source: 'LIS', watermarkRequired: true, diagnosis: '治疗期安全性实验室检查。', content: '血常规及分类结果。' }
  ,{ id: 15, subject: 'S001-023', visitDate: '2026-08-14', encounterType: '住院', department: '肿瘤内科', recordType: '病程记录', title: 'C2D1 给药记录', source: 'EMR', watermarkRequired: true, diagnosis: '按方案完成第二周期给药。', content: '给药过程、生命体征及不良事件评估。' }
  ,{ id: 16, subject: 'S001-024', visitDate: '2026-09-01', encounterType: '门诊', department: '肿瘤内科', recordType: '病程记录', title: '提前终止访视记录', source: 'EMR', watermarkRequired: true, diagnosis: '试验参与者撤回知情同意。', content: '完成提前终止评估及后续安全性安排。' }
  ,{ id: 17, subject: 'S001-025', visitDate: '2026-08-30', encounterType: '门诊', department: '肿瘤内科', recordType: '门诊病历', title: '研究结束访视', source: 'EMR', watermarkRequired: true, diagnosis: '完成研究结束评估。', content: 'EOS 访视记录。' }
  ,{ id: 18, subject: 'S001-026', visitDate: '2026-09-03', encounterType: '门诊', department: '肿瘤内科', recordType: '门诊病历', title: '筛选访视记录', source: 'EMR', watermarkRequired: true, diagnosis: '进入方案筛选阶段。', content: '知情沟通及筛选检查安排。' }
  ,{ id: 19, subject: 'S001-027', visitDate: '2026-09-03', encounterType: '住院', department: '检验科', recordType: '检验报告', title: 'C2D1 肝肾功能', source: 'LIS', watermarkRequired: true, diagnosis: '治疗期实验室评估。', content: '肝功能、肾功能和电解质结果。' }
  ,{ id: 20, subject: 'S001-028', visitDate: '2026-08-29', encounterType: '门诊', department: '肿瘤内科', recordType: '门诊病历', title: '安全随访未完成记录', source: 'EMR', watermarkRequired: true, diagnosis: '计划安全随访。', content: '电话联系未成功，记录再次联系计划。' }
  ,{ id: 21, subject: 'S001-029', visitDate: '2026-09-03', encounterType: '住院', department: '肿瘤内科', recordType: '住院病历', title: '基线访视记录', source: 'EMR', watermarkRequired: true, diagnosis: '完成入组基线评估。', content: '基线访视源记录。' }
  ,{ id: 22, subject: 'S001-030', visitDate: '2026-08-21', encounterType: '住院', department: '肿瘤内科', recordType: '病程记录', title: 'C1D1 给药记录', source: 'EMR', watermarkRequired: true, diagnosis: '完成首次给药。', content: '首次给药记录及观察。' }
  ,{ id: 23, subject: 'S001-031', visitDate: '2026-08-25', encounterType: '门诊', department: '肿瘤内科', recordType: '门诊病历', title: '研究结束记录', source: 'EMR', watermarkRequired: true, diagnosis: '完成末次研究访视。', content: '研究结束评估和归档说明。' }
]

/**
 * 研究者文件夹（ISF）已**并入文档管理的单一数据源**
 *
 * 原先这里有一份独立的 `investigatorFolders`，与文档管理「03 研究者与中心文件」
 * 是同一批文件的**两套数据**（PI 简历、实验室正常值范围各存一份、口径还不一致）。
 * 现已并入 `documentManagement.js` —— 项目节点下 `scope:'isf'` 的
 * 「研究者文件夹（ISF）」子树，保留 ISF 自己的分类（研究者资质 / 授权与分工 / 实验室与检查）。
 *
 * 远程监查侧读同一份数据：
 *   projectScopeRoot(documentLibrary, projectNo, 'isf')  → 该项目的 ISF 子树根
 * 视图只做**目录维护 + 按授权只读阅览**，不再自建一套文件夹数据。
 */

/**
 * 试验参与者文件夹已抽到独立的单一来源 `subjectFiles.js`
 * （远程监查与试验参与者管理两边读同一份，见该文件顶部说明）
 */

export const accessLogs = [
  { id: 1, time: '2026-09-03 12:46:18', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'NMPA-20260903-01', user: '国家局监察员-郑工', role: '国家局监察员', action: '查看', objectType: '门诊病历', target: 'S001-018 / 试验前门诊病历', dataMode: '非脱敏 + 水印', result: '成功', ip: '10.16.5.***', note: '国家局专项授权：全部就诊数据' },
  { id: 2, time: '2026-09-03 11:32:05', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'QA-20260902-02', user: '钱老师', role: '质控管理员', action: '查看', objectType: '检验报告', target: 'S001-020 / 血常规（筛选期）', dataMode: '非脱敏 + 水印', result: '成功', ip: '10.22.9.***', note: '病历只读访问，无下载/打印入口' },
  { id: 3, time: '2026-09-03 10:28:41', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'RM-20260901-01', user: '孙某', role: 'CRA', action: '查看', objectType: '试验参与者文件', target: 'S001-018 / 基线血常规.pdf', dataMode: '脱敏 + 水印', result: '成功', ip: '10.22.16.***', note: '安全只读预览' },
  { id: 4, time: '2026-09-03 10:04:09', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'RM-20260901-01', user: '孙某', role: 'CRA', action: '查看', objectType: '住院病历', target: 'S001-020 / 入院记录', dataMode: '脱敏 + 水印', result: '成功', ip: '10.22.16.***', note: '病历只读访问，无下载/打印入口' },
  { id: 5, time: '2026-09-03 09:42:33', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: '-', user: '赵某', role: 'CRC', action: '修改', objectType: '研究者文件', target: '研究团队授权分工表_V2.0.pdf → V2.1.pdf', dataMode: '原文', result: '成功', ip: '10.18.8.***', note: '文档管理（eISF）侧维护，非远程监查内操作', before: '研究团队授权分工表_V2.0.pdf', after: 'V2.1.pdf' },
  { id: 6, time: '2026-09-03 09:18:43', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'RM-20260901-01', user: '孙某', role: 'CRA', action: '查看', objectType: '住院病历', target: 'S001-018 / 入院记录', dataMode: '脱敏 + 水印', result: '成功', ip: '10.22.16.***', note: '病历只读访问，无下载/打印入口' },
  { id: 7, time: '2026-09-02 16:42:10', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'RM-20260901-01', user: '机构权限管理员', role: '系统管理员', action: '修改', objectType: '监查授权', target: 'RM-20260901-01 / CRA', dataMode: '-', result: '成功', ip: '10.10.1.***', note: '批准并下发角色权限', before: '授权状态：待审批', after: '授权状态：已批准并下发' },
  { id: 8, time: '2026-08-30 11:42:06', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: 'RM-20260901-01', user: '孙某', role: 'CRA', action: '修改', objectType: '研究者文件', target: '研究团队授权分工表_V2.1.pdf', dataMode: '项目文件', result: '成功', ip: '10.22.16.***', note: '更新文件版本', before: '研究团队授权分工表（上一版本）', after: '研究团队授权分工表_V2.1.pdf（更新版）' },
  { id: 9, time: '2026-08-26 09:12:19', project: 'CT-101实体瘤I期', projectNo: 'CTMS-2026-001', requestNo: '-', user: '赵某', role: 'CRC', action: '新增', objectType: '试验参与者文件', target: 'S001-020 / ICF_V3.0_签署页.pdf', dataMode: '原文', result: '成功', ip: '10.18.8.***', note: '文档管理（eTMF）侧维护，非远程监查内操作' }
]

/**
 * 远程监查访视（RMV）—— 「远程访视」子视图的数据源。
 *
 * 原先这里标的是 `Legacy … retained for the earlier workbench components`，
 * 但那条工作台**至今仍是「远程访视」的唯一实现**，所以它并不 legacy，注释已更正。
 *
 * ⚠️ 每条访视都带 `requestNo` 回链到 `accessApplications` 的授权单 ——
 *    合规上「访视必须有授权」，新增访视走 `checkVisitWithinAuthorization()` 校验窗口。
 * ⚠️ 命名歧义：这里的「远程访视」是 **CRA 的远程监查访视**（`RMV-` = Remote Monitoring Visit），
 *    不是试验参与者的访视；后者归「访视管理」模块。改动菜单文案时要留意这两处不要混。
 */
export const remoteVisits = [
  {
    id: 1, visitNo: 'RMV-001-20260903', requestNo: 'RM-20260901-01', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', cra: '孙某', plannedDate: '2026-09-03', actualDate: '2026-09-03',
    mode: '远程监查', trigger: '例行计划', riskLevel: '中',
    accessStart: '2026-09-03 08:00', accessEnd: '2026-09-05 20:00',
    status: '执行中', reportStatus: '未生成', lastUpdated: '2026-09-03 11:26',
    scopes: [
      { category: '知情同意', reviewRange: '自上次监查以来新入组试验参与者', source: 'eISF / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: '入排标准', reviewRange: '自上次监查以来新入组试验参与者', source: 'EDC / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: 'AE/SAE', reviewRange: '自上次监查以来全部安全事件', source: 'EDC / 安全系统', status: '进行中', result: '待确认', findingCount: 1 },
      { category: '试验用药', reviewRange: '库存、发放、回收及温控记录', source: 'IRT / 药品管理', status: '未开始', result: '', findingCount: 0 },
      { category: '研究者文件', reviewRange: '自上次监查以来新增/更新文件', source: 'eTMF / eISF', status: '未开始', result: '', findingCount: 0 }
    ],
    findings: [
      {
        no: 'F-001', category: 'AE/SAE', severity: '一般', subject: 'S001-018',
        description: '模拟 SAE 记录超出内部 24 小时提醒阈值，需按获知时间和适用要求核实',
        action: '补充上报延迟说明并归档', owner: '孙某', due: '2026-09-10', status: '待整改'
      }
    ]
  },
  {
    id: 2, visitNo: 'RMV-001-20260828', requestNo: 'RM-20260826-06', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', cra: '孙某', plannedDate: '2026-08-28', actualDate: '2026-08-28',
    mode: '远程监查', trigger: '风险触发', riskLevel: '高',
    accessStart: '2026-08-28 09:00', accessEnd: '2026-08-30 18:00',
    status: '已完成', reportStatus: '已生成', lastUpdated: '2026-08-30 17:40',
    scopes: [
      { category: '知情同意', reviewRange: '全部已入组试验参与者', source: 'eISF / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: 'AE/SAE', reviewRange: '自上次监查以来全部安全事件', source: 'EDC / 安全系统', status: '已完成', result: '需跟进', findingCount: 2 },
      { category: '方案偏离', reviewRange: '全部开放方案偏离', source: 'EDC / CTMS', status: '已完成', result: '需跟进', findingCount: 1 }
    ],
    findings: [
      {
        no: 'F-002', category: '方案偏离', severity: '重大', subject: 'S001-021',
        description: 'C1D1 访视超窗 3 天，未记录方案偏离说明',
        action: '补录方案偏离并提交伦理备案', owner: '陈某', due: '2026-09-05', status: '已关闭'
      },
      {
        no: 'F-003', category: 'AE/SAE', severity: '一般', subject: 'S001-022',
        description: 'AE 记录未同步至 EDC，存在 5 天延迟',
        action: '补录 AE 并说明延迟原因', owner: '赵某', due: '2026-09-08', status: '已关闭'
      }
    ]
  },
  {
    id: 3, visitNo: 'RMV-001-20260902', requestNo: 'RM-20260831-07', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', cra: '施某', plannedDate: '2026-09-02', actualDate: '2026-09-02',
    mode: '远程监查', trigger: '例行计划', riskLevel: '中',
    accessStart: '2026-09-02 08:00', accessEnd: '2026-09-04 20:00',
    status: '待跟进', reportStatus: '已生成', lastUpdated: '2026-09-02 16:12',
    scopes: [
      { category: '试验用药', reviewRange: '库存、发放、回收及温控记录', source: 'IRT / 药品管理', status: '已完成', result: '需跟进', findingCount: 1 },
      { category: '研究者文件', reviewRange: '自上次监查以来新增/更新文件', source: 'eTMF / eISF', status: '已完成', result: '符合', findingCount: 0 }
    ],
    findings: [
      {
        no: 'F-004', category: '试验用药', severity: '一般', subject: '-',
        description: '温控记录存在 1 次 2~8℃ 之外的短时波动，未记录处理措施',
        action: '补充温度偏移评估与处理记录', owner: '施某', due: '2026-09-12', status: '待整改'
      }
    ]
  },
  {
    id: 4, visitNo: 'RMV-001-20260915', requestNo: 'RM-20260912-08', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    siteNo: '001', siteName: '京**临床中心', cra: '孙某', plannedDate: '2026-09-15', actualDate: '',
    mode: '远程监查', trigger: '例行计划', riskLevel: '低',
    accessStart: '', accessEnd: '',
    status: '待执行', reportStatus: '未生成', lastUpdated: '2026-09-10 09:30',
    scopes: [], findings: []
  },
  {
    id: 11, visitNo: 'RMV-003-20260916', requestNo: 'RM-20260915-11', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    siteNo: '003', siteName: '京**临床中心', cra: '郑某', plannedDate: '2026-09-16', actualDate: '2026-09-16',
    mode: '远程监查', trigger: '例行计划', riskLevel: '中',
    accessStart: '2026-09-16 08:00', accessEnd: '2026-09-18 20:00',
    status: '执行中', reportStatus: '未生成', lastUpdated: '2026-09-18 10:12',
    scopes: [
      { category: '知情同意', reviewRange: '自上次监查以来新入组试验参与者', source: 'eISF / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: '入排标准', reviewRange: '自上次监查以来新入组试验参与者', source: 'EDC / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: 'AE/SAE', reviewRange: '抗凝相关出血事件', source: 'EDC / 安全系统', status: '进行中', result: '待确认', findingCount: 1 },
      { category: '试验用药', reviewRange: '发放、回收及依从性记录', source: 'IRT / 药品管理', status: '未开始', result: '', findingCount: 0 }
    ],
    findings: [
      {
        no: 'F-011', category: 'AE/SAE', severity: '一般', subject: 'S003-018',
        description: '牙龈轻度出血记录于病历，但未在 EDC 中作为 AE 录入',
        action: '核实后补录 AE 或说明不构成 AE 的依据', owner: '郑某', due: '2026-09-24', status: '待整改'
      }
    ]
  },
  {
    id: 12, visitNo: 'RMV-003-20260901', requestNo: 'RM-20260830-09', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    siteNo: '003', siteName: '京**临床中心', cra: '郑某', plannedDate: '2026-09-01', actualDate: '2026-09-01',
    mode: '远程监查', trigger: '风险触发', riskLevel: '高',
    accessStart: '2026-09-01 09:00', accessEnd: '2026-09-02 18:00',
    status: '已完成', reportStatus: '已生成', lastUpdated: '2026-09-02 17:30',
    scopes: [
      { category: '知情同意', reviewRange: '全部已入组试验参与者', source: 'eISF / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: '方案偏离', reviewRange: '全部开放方案偏离', source: 'EDC / CTMS', status: '已完成', result: '需跟进', findingCount: 1 }
    ],
    findings: [
      {
        no: 'F-012', category: '方案偏离', severity: '一般', subject: 'S003-011',
        description: '访视 V3 超出允许时间窗 2 天完成，未见偏离记录',
        action: '补录方案偏离并评估对疗效评价的影响', owner: '示例受试者020', due: '2026-09-12', status: '已关闭'
      }
    ]
  },
  {
    id: 13, visitNo: 'RMV-005-20260911', requestNo: 'RM-20260910-13', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验',
    siteNo: '005', siteName: '京**临床中心', cra: '卫某', plannedDate: '2026-09-11', actualDate: '2026-09-11',
    mode: '远程监查', trigger: '例行计划', riskLevel: '低',
    accessStart: '2026-09-11 08:00', accessEnd: '2026-09-13 20:00',
    status: '已完成', reportStatus: '已生成', lastUpdated: '2026-09-13 16:48',
    scopes: [
      { category: '知情同意', reviewRange: '自上次监查以来新入组试验参与者', source: 'eISF / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: '入排标准', reviewRange: '自上次监查以来新入组试验参与者', source: 'EDC / 源文件', status: '已完成', result: '符合', findingCount: 0 },
      { category: '生物样本', reviewRange: '免疫原性采血时间点与冻存记录', source: 'LIMS / 样本管理', status: '已完成', result: '符合', findingCount: 0 }
    ],
    findings: []
  },
]

export const riskSignals = [
  { id: 1, projectNo: 'CTMS-2026-001', siteNo: '001', siteName: '京**临床中心', metric: 'Open Query > 7d', value: '12', threshold: '> 8', level: '中', status: '已触发 RMV' },
  { id: 11, projectNo: 'CTMS-2026-003', siteNo: '003', siteName: '京**临床中心', metric: 'AE 录入延迟 > 3d', value: '4', threshold: '> 2', level: '中', status: '已触发 RMV' },
  { id: 12, projectNo: 'CTMS-2026-005', siteNo: '005', siteName: '京**临床中心', metric: '样本采集时间窗偏离', value: '1', threshold: '> 0', level: '低', status: '已确认' },
]

/**
 * 待审阅的受控文件清单（Secure View）
 *
 * ⚠️ 两个来源都是**同源数据**，不要在这里另建一份：
 *   · 试验参与者文件 → `subjectFiles.js`（与试验参与者管理共用）
 *   · 研究者文件 → 文档管理里**各项目**的 ISF 子树（`scope:'isf'`）
 *
 * ⚠️ `projectNo` / `siteNo` 必须**按文档实际归属推导**，不能硬编码。
 *    此前整份清单写死 `CTMS-2026-001 / 001`，导致项目 003 / 005 的访视
 *    点进「安全复核」是**空白页**（本仓库踩过）。
 *
 * 归属口径：
 *   · 试验参与者文件 → 试验参与者档案的 `projectNo` + `centerId`（`CTR-001` → `001`）
 *   · 研究者文件 → **项目级**：ISF 子树在文档库里没有中心维度，
 *     故 `siteNo: ''`，语义是「该项目全部中心通用」，匹配时对任意中心放行
 */
const siteNoOfCenter = centerId => String(centerId || '').replace(/^CTR-/, '')

/** 试验参与者编号 → 所属项目与中心（取自台账；台账里没有该试验参与者时返回空串） */
function subjectSiteOf(screenNo) {
  const row = subjectRows.find(item => item.screenNo === screenNo)
  return { projectNo: row?.projectNo || '', siteNo: siteNoOfCenter(row?.centerId) }
}

/**
 * 某份受控文件是否落在某次访视的可复核范围内。
 * 规则：项目必须一致；中心一致、或该文件是项目级（`siteNo` 为空）才通过。
 */
export function documentInVisitScope(doc, visit) {
  if (!doc || !visit) return false
  if (doc.projectNo !== visit.projectNo) return false
  return !doc.siteNo || doc.siteNo === visit.siteNo
}

export const secureDocuments = subjectFolders.flatMap(folder => {
  const { projectNo, siteNo } = subjectSiteOf(folder.subject)
  return flattenFiles(folder).map((file, index) => ({
    id: `${folder.id}-${index}`, projectNo, siteNo, subject: folder.subject,
    folder: '试验参与者文件', type: file.category, document: file.name,
    documentDate: String(file.updatedAt).slice(0, 10), source: 'Secure View',
    status: '待审阅', sensitivity: '脱敏'
  }))
}).concat(projectRows.flatMap(row =>
  projectFilesOf(documentLibrary, row.projectNo, { scope: 'isf' }).map(file => ({
    id: `ISF-${row.projectNo}-${file.id}`, projectNo: row.projectNo, siteNo: '', subject: '-',
    folder: '研究者文件', type: file.category || '研究者文件', document: file.name,
    documentDate: String(file.updatedAt).slice(0, 10), source: 'eISF',
    status: '待审阅', sensitivity: '一般'
  }))
))

/** 递归取一棵文件夹树里的文件节点（试验参与者文件夹用） */
function flattenFiles(node, out = []) {
  for (const child of node.children || []) {
    if (child.nodeType === 'file') out.push(child)
    else flattenFiles(child, out)
  }
  return out
}

export const monitoringScopeOptions = [
  { category: '知情同意', reviewRange: '自上次监查以来新入组试验参与者', source: 'eISF / 源文件' },
  { category: '入排标准', reviewRange: '自上次监查以来新入组试验参与者', source: 'EDC / 源文件' },
  { category: 'AE/SAE', reviewRange: '自上次监查以来全部安全事件', source: 'EDC / 安全系统' },
  { category: '方案偏离', reviewRange: '全部开放方案偏离', source: 'EDC / CTMS' },
  { category: '试验用药', reviewRange: '库存、发放、回收及温控记录', source: 'IRT / 药品管理' },
  { category: '研究者文件', reviewRange: '自上次监查以来新增/更新文件', source: 'eTMF / eISF' }
]

/**
 * 申请权限（授权单 `scope`）的**词汇表**，同时给出各角色的默认勾选。
 *
 * ⚠️ 这是权限名字的**唯一来源** —— `SCOPE_REQUIRES` 引用它，新建申请表单的
 *    选项也由它派生。两边各写一份必然漂移。
 * ⚠️ 「试验用药记录」是 2026-09-29 补的：此前「试验用药」这个监查范围
 *    在申请权限里**没有对应项**，勾了也无处挂靠。
 */
export const ROLE_SCOPES = {
  CRA: ['脱敏病历', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录'],
  '质控管理员': ['脱敏病历', '非脱敏病历', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录'],
  '国家局监察员': ['非脱敏病历', '全部就诊数据', '试验参与者文件夹', '研究者文件夹', '试验用药记录', '文件历史记录']
}

/** 「病历」在授权单里被拆成三种粒度，任一即视为拥有病历访问权 */
const MEDICAL_ALTS = ['脱敏病历', '非脱敏病历', '全部就诊数据']

/**
 * 监查范围 → 需要的申请权限。
 *
 * 结构：`groups` 组间是**与**（每组都要满足），组内是**或**（任一即可）。
 * 例：「入排标准」既要看病历，也要看试验参与者文件。
 *
 * ⚠️ **不要照抄 `monitoringScopeOptions` 的 `source` 字段来生成这张表** ——
 *    `source` 标的是「数据登记在哪个系统」，不等于「监查时要访问哪些资源」。
 *    典型反例：方案偏离的 `source` 是「EDC / CTMS」（偏离**登记**在台账里），
 *    但**核实**偏离是否成立、算重大还是轻微，必须回病历。
 */
export const SCOPE_REQUIRES = {
  '知情同意': { groups: [['试验参与者文件夹', '研究者文件夹']] },
  '入排标准': { groups: [MEDICAL_ALTS, ['试验参与者文件夹', '研究者文件夹']] },
  'AE/SAE': { groups: [MEDICAL_ALTS] },
  '方案偏离': { groups: [MEDICAL_ALTS] },
  '试验用药': { groups: [['试验用药记录']] },
  '研究者文件': { groups: [['研究者文件夹']] }
}

/**
 * 监查范围 → **安全阅览里该展示什么**。
 *
 * ⚠️ 此前点任何一项范围打开的都是同一份「试验参与者文件 + 研究者文件」全量清单 ——
 *    范围只影响默认页签，不影响内容。于是「试验用药」点开看到的是一堆 ICF 和检验报告，
 *    而药品记录根本不在里面。
 *
 * `folders`：命中的 `secureDocuments.folder`；`categories`：命中的 `.type`
 * （空数组 = 该文件夹下全要）。`note` 会在对话框里提示内容边界。
 */
export const SCOPE_CONTENT = {
  '知情同意': {
    folders: ['试验参与者文件'],
    categories: ['知情同意书']
  },
  '入排标准': {
    folders: ['试验参与者文件'],
    categories: ['检验报告', '检查报告', '源文件']
  },
  'AE/SAE': {
    folders: ['试验参与者文件'],
    categories: ['病程记录', '随访记录'],
    note: 'AE/SAE 的完整诊疗记录在病历里，可到「病历查看」看脱敏病历；此处只列可佐证的源文件。'
  },
  '方案偏离': {
    folders: ['试验参与者文件'],
    categories: ['病程记录', '源文件'],
    note: '偏离台账登记在 EDC / CTMS；此处只列可佐证的源文件。'
  },
  '试验用药': {
    folders: ['试验参与者文件'],
    categories: ['给药记录'],
    note: '试验用药的库存、发放、回收与温控记录由「药品管理」维护，远程监查只做只读阅览。'
  },
  '研究者文件': {
    folders: ['研究者文件'],
    categories: []
  }
}

/** 把「字符串 / 带 category 的对象」都归一成范围名 */
const scopeCategoryOf = scope => (typeof scope === 'string' ? scope : scope?.category || '')

/** 某个监查范围在安全阅览里应当展示的文档 */
export function documentsForScope(scope, docs = []) {
  const rule = SCOPE_CONTENT[scopeCategoryOf(scope)]
  if (!rule) return docs
  return docs.filter(doc =>
    rule.folders.includes(doc.folder) &&
    (!rule.categories.length || rule.categories.includes(doc.type))
  )
}

/** 某个监查范围的内容边界提示（无则空串） */
export function scopeContentNote(scope) {
  return SCOPE_CONTENT[scopeCategoryOf(scope)]?.note || ''
}

/**
 * 某项监查范围在当前授权下**缺哪些权限**。
 * @returns {string[]} 空数组 = 满足；否则每项是「缺的那组权限」的可读文本
 */
export function missingPermissionsForScope(scope, grantedScopes = []) {
  const rule = SCOPE_REQUIRES[scopeCategoryOf(scope)]
  if (!rule) return []
  const granted = new Set(grantedScopes || [])
  return rule.groups
    .filter(group => !group.some(alt => granted.has(alt)))
    .map(group => group.join(' 或 '))
}

/**
 * 一次访视的全部监查范围里，哪些超出了授权。
 * @returns {{scope: string, missing: string[]}[]} 空数组 = 全部满足
 */
export function outOfAuthorizationScopes(visit, grantedScopes = []) {
  return (visit?.scopes || [])
    .map(s => ({ scope: scopeCategoryOf(s), missing: missingPermissionsForScope(s, grantedScopes) }))
    .filter(item => item.scope && item.missing.length)
}

/** Validate the existing mock authorization before opening a visit's secure scope. */
export function checkRemoteVisitAccess(visit, scope, role, application, now = DEMO_NOW) {
  const category = scopeCategoryOf(scope)
  if (!visit || !application || !visit.requestNo || application.requestNo !== visit.requestNo) return { ok: false, reason: '未关联有效授权单' }
  if (application.projectNo !== visit.projectNo || application.siteNo !== visit.siteNo) return { ok: false, reason: '授权单的项目或中心与访视不一致' }
  if (application.requestedRole !== role || !ROLE_SCOPES[role]) return { ok: false, reason: '当前角色与授权角色不一致' }
  if (!roleProfiles[role]?.user || application.applicant !== roleProfiles[role].user) return { ok: false, reason: '当前用户与授权对象不一致' }
  if (application.status !== '有效' || !application.accessStart || !application.accessEnd || now < application.accessStart || now > application.accessEnd) return { ok: false, reason: '授权未生效、已终止或不在授权时间窗内' }
  if (!visit.accessStart || !visit.accessEnd || now < visit.accessStart || now > visit.accessEnd) return { ok: false, reason: '当前时间不在访视访问时间窗内' }
  if (!['待执行', '执行中', '待跟进'].includes(visit.status)) return { ok: false, reason: '当前访视不在可阅览状态' }
  if (!category || !SCOPE_REQUIRES[category]) return { ok: false, reason: '监查范围未配置授权规则' }
  const granted = (application.scope || []).filter(item => ROLE_SCOPES[role].includes(item))
  const missing = missingPermissionsForScope(category, granted)
  if (missing.length) return { ok: false, reason: `授权范围不足：${missing.join('、')}` }
  return { ok: true, reason: '' }
}

/** Apply the authorization's resource and participant limits to a mock document. */
export function documentGrantedByAuthorization(doc, application, role) {
  const allowed = ROLE_SCOPES[role] || []
  const granted = (application?.scope || []).filter(item => allowed.includes(item))
  if (doc?.folder === '研究者文件') return granted.includes('研究者文件夹')
  if (doc?.folder !== '试验参与者文件' || !granted.includes('试验参与者文件夹')) return false
  const subjects = application?.subjects || []
  return subjects.includes('全部试验参与者') || subjects.includes(doc.subject)
}
