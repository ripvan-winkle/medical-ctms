import { recruitmentAuditRowsForScope } from '../data/recruitmentAudit.js'
const sampleActions = new Set(['查看样本详情', '样本录入', '样本批量导入', '样本入库', '样本出库', '样本转运', '样本接收', '样本销毁', '样本返还', '导出样本清单', '导出样本审计', '合规状态更新', '年度报告提交', '样本对外提供记录', '样本备份记录'])
export function sampleAuditRowsForProject(projectNo, allowed) {
  return allowed && projectNo ? recruitmentAuditRowsForScope(projectNo).filter(row => sampleActions.has(row.action)) : []
}
