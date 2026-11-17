import { reactive } from 'vue'

// 演示数据仅在当前页面会话中存在；刷新后恢复初始状态。
export const personalTasks = reactive([
  { id: 'TASK-001', title: '处理质控任务 QC-260903-01', projectId: 1, type: '质控', dueDate: '2026-11-20', status: '待处理', source: '质控管理', description: '查看项目质控任务及已登记问题，核对后续整改进展。', qualityTask: 'QC-260903-01' },
  { id: 'TASK-002', title: '审核项目立项申请', projectId: 2, type: '立项审批', dueDate: '2026-11-22', status: '待处理', source: '项目管理', description: '核对立项申请资料与审批进度。' },
  { id: 'TASK-003', title: '跟进质控问题整改', projectId: 3, type: '质控', dueDate: '2026-11-24', status: '待处理', source: '质控管理', description: '查看项目问题整改进度并跟进责任人。' },
  { id: 'TASK-004', title: '核对立项审批资料', projectId: 1, type: '立项审批', dueDate: '2026-11-26', status: '待处理', source: '项目管理', description: '核对立项审批所需资料是否齐备。' },
  { id: 'TASK-005', title: '查看质控计划执行情况', projectId: 2, type: '质控', dueDate: '2026-11-28', status: '待处理', source: '质控管理', description: '查看项目质控计划及待处理事项。' },
  { id: 'TASK-006', title: '复核项目审批记录', projectId: 3, type: '立项审批', dueDate: '2026-11-18', status: '已完成', source: '项目管理', description: '查看已完成的项目审批记录。' }
])
