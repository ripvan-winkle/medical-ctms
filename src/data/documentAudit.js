import { createAuditStore } from './auditFactory.js'

/**
 * 文档管理 —— 审计留痕
 *
 * 监管关注点（TMF / ISF 完整性）：
 *  - 研究文件的**新增、修改、删除、版本替换**须可追溯，是 TMF 完整性的核心证据
 *  - 关键文件（方案、知情同意、批件、授权表）的**版本正确性**是核查重点
 *  - 文件的下载与外发属数据外带行为，须留痕
 */
export const DOCUMENT_AUDIT_ACTIONS = [
  '文件上传',
  '文件重命名',
  '文件移动',
  '文件版本替换',
  '文件下载',
  '文件外发',
  '文件删除',
  '文件夹创建',
  '文件夹重命名',
  '文件夹移动',
  '文件夹删除',
  '文件预览',
  '权限变更',
  '文件归档',
  '解除归档',
  '导出文件清单'
]

const seed = [
  { id: 'DO-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:25', operator: 'CRC-陈某', role: 'CRC',
    action: '文件上传', target: '研究者文件夹 / 授权表 V3',
    detail: '上传授权表 V3（新增授权 CRC 陈某）；文件校验通过，版本标记为最新', ip: '10.20.31.62' },

  { id: 'DO-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:40', operator: '业务管理员', role: '业务管理员',
    action: '文件版本替换', target: '方案文件 / 方案 V2.0',
    detail: '方案 V1.0 → V2.0：替换为伦理批准版本；旧版本保留为历史版本，未删除', ip: '10.20.30.9',
    before: '方案 V1.0', after: '方案 V2.0（旧版保留为历史版本）' },

  { id: 'DO-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:35', operator: 'CRA-孙某', role: 'CRA',
    action: '文件下载', target: '监查记录 / 2026-09 监查报告',
    detail: '下载监查报告用于申办方内部评审；下载行为已留痕', ip: '10.20.35.12' },

  { id: 'DO-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:05', operator: 'CRC-陈某', role: 'CRC',
    action: '文件外发', target: '试验参与者文件 / S001-021 检验报告',
    detail: '按试验参与者授权向中心检验科外发检验报告（脱敏版）；外发对象与用途已记录', ip: '10.20.31.62' },

  { id: 'DO-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 14:20', operator: '数据管理员-卫某', role: '数据管理员',
    action: '权限变更', target: '文件夹 / 试验参与者文件',
    detail: '新增 CRA 孙某的只读权限（监查需要）；权限变更经 PM 审批', ip: '10.20.33.28',
    before: '试验参与者文件：无 CRA 权限', after: '试验参与者文件：CRA 孙某（只读）' },

  { id: 'DO-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:10', operator: 'CRC-陈某', role: 'CRC',
    action: '文件删除', target: '临时文件 / 扫描件_草稿.pdf',
    detail: '删除误上传的草稿扫描件；删除记录保留，可追溯', ip: '10.20.31.62',
    before: '草稿扫描件存在', after: '已删除（记录保留）' },

  { id: 'DO-20260916-006', projectNo: 'CTMS-2026-001', time: '2026-09-16 15:40', operator: '业务管理员', role: '业务管理员',
    action: '文件归档', target: '伦理批件 / EC-2025-118',
    detail: '将伦理批件及年度审查材料归档至机构档案目录；归档后标记为只读', ip: '10.20.30.9' },

  { id: 'DO-20260916-005', projectNo: 'CTMS-2026-001', time: '2026-09-16 10:15', operator: 'CRC-陈某', role: 'CRC',
    action: '文件夹创建', target: '研究者文件夹 / 药品管理记录',
    detail: '创建「药品管理记录」子目录，用于归档接收、发放、回收记录', ip: '10.20.31.62' },

  { id: 'DO-20260915-004', projectNo: 'CTMS-2026-001', time: '2026-09-15 16:30', operator: 'PI-沈某', role: 'PI',
    action: '文件预览', target: '知情同意书 / ICF V2.1',
    detail: '预览知情同意书 V2.1 核对版本与签署要求', ip: '10.20.30.15' },

  { id: 'DO-20260915-003', projectNo: 'CTMS-2026-003', time: '2026-09-15 14:05', operator: 'CRC-示例受试者020', role: 'CRC',
    action: '文件上传', target: '试验参与者文件 / S003-018 筛选失败记录',
    detail: '上传筛选失败记录及原因说明（抗凝治疗调整后不符合入排标准）', ip: '10.20.31.77' },

  { id: 'DO-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 11:35', operator: 'PM-许某', role: 'PM',
    action: '导出文件清单', target: '研究者文件夹清单（42 项）',
    detail: '导出 ISF 文件清单用于关中心前的完整性核对', ip: '10.20.30.21' },

  { id: 'DO-20260913-001', projectNo: 'CTMS-2026-001', time: '2026-09-13 09:20', operator: '业务管理员', role: '业务管理员',
    action: '文件重命名', target: '方案文件 / 方案_2026.pdf',
    detail: '重命名为「方案 V1.0_2026-08-15.pdf」，统一命名规范便于版本识别', ip: '10.20.30.9',
    before: '方案_2026.pdf', after: '方案 V1.0_2026-08-15.pdf' }
]

export const documentAuditStore = createAuditStore({
  prefix: 'DO',
  actions: DOCUMENT_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 增删改：TMF 完整性核心
    mutations: data.filter(r => /上传|替换|删除|重命名|移动/.test(r.action)).length,
    // 外带行为：下载 / 外发 / 导出
    external: data.filter(r => /下载|外发|导出/.test(r.action)).length,
    // 版本与归档
    versioned: data.filter(r => /版本|归档/.test(r.action)).length
  })
})

export const logDocumentAudit = documentAuditStore.log
