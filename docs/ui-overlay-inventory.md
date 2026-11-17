# 当前静态弹层盘点

由 `python3 scripts/inventory/ui-overlays.py` 从 `src/main.js` 跟踪相对静态导入生成，记录源码中可达的 Element Plus Dialog / Drawer。此表是候选清单，**不是运行时覆盖证明或迁移完成声明**：条件分支、动态组件、运行时权限与间接引用仍需结合页面验收。路径行号以生成时源码为准。

机构、伦理和人遗批件登记已使用 `ApprovalDocDialog` 的页面模式，不属于下列字面量弹层；该共享组件仍保留弹窗模式以兼容其他调用方。单文件选择与完整文件管理需要区分；表格可能是只读预览，也可能包含编辑操作，均不能仅凭标签数量判断。

| 源码 | 类型 | 标题 | 静态初筛（需人工确认） |
| --- | --- | --- | --- |
| [src/components/common/DocumentPreviewDialog.vue:35](../src/components/common/DocumentPreviewDialog.vue#L35) | dialog | 文档预览 | 短表单、确认或预览，需人工核对 |
| [src/components/common/SignatureDialog.vue:122](../src/components/common/SignatureDialog.vue#L122) | dialog | 电子签名 | 短表单、确认或预览，需人工核对 |
| [src/components/common/VersionDiffDialog.vue:91](../src/components/common/VersionDiffDialog.vue#L91) | dialog | 动态标题（查看源码） | 表格／预览，需核对是否含持续编辑 |
| [src/components/document-management/dialogs/DocumentPreviewDialog.vue:7](../src/components/document-management/dialogs/DocumentPreviewDialog.vue#L7) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/document-management/dialogs/MoveNodeDialog.vue:46](../src/components/document-management/dialogs/MoveNodeDialog.vue#L46) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/document-management/dialogs/NewFolderDialog.vue:22](../src/components/document-management/dialogs/NewFolderDialog.vue#L22) | dialog | 新建文件夹 | 短表单、确认或预览，需人工核对 |
| [src/components/drug-management/dialogs/DrugDetailDrawer.vue:67](../src/components/drug-management/dialogs/DrugDetailDrawer.vue#L67) | dialog | 查看质检报告 | 短表单、确认或预览，需人工核对 |
| [src/components/drug-management/dialogs/DrugReportDialog.vue:61](../src/components/drug-management/dialogs/DrugReportDialog.vue#L61) | dialog | 查看质检报告 | 短表单、确认或预览，需人工核对 |
| [src/components/followup-management/FollowUpPlanView.vue:259](../src/components/followup-management/FollowUpPlanView.vue#L259) | dialog | 本次修改影响已生成的随访任务 | 表格／预览，需核对是否含持续编辑 |
| [src/components/layout/NotificationDrawer.vue:65](../src/components/layout/NotificationDrawer.vue#L65) | drawer | 提醒信息 | 短表单、确认或预览，需人工核对 |
| [src/components/platform-management/dialogs/LogSettingDialog.vue:5](../src/components/platform-management/dialogs/LogSettingDialog.vue#L5) | dialog | 操作日志详情 | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/dialogs/ExportDialog.vue:13](../src/components/project-management/dialogs/ExportDialog.vue#L13) | dialog | 导出立项统计表 | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/sections/WorkflowSection.vue:586](../src/components/project-management/sections/WorkflowSection.vue#L586) | drawer | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/sections/WorkflowSection.vue:601](../src/components/project-management/sections/WorkflowSection.vue#L601) | drawer | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/sections/WorkflowSection.vue:615](../src/components/project-management/sections/WorkflowSection.vue#L615) | dialog | 提交发布审批 | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/sections/WorkflowSection.vue:635](../src/components/project-management/sections/WorkflowSection.vue#L635) | dialog | 流程发布审批 | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/sections/WorkflowSection.vue:660](../src/components/project-management/sections/WorkflowSection.vue#L660) | dialog | 发布审批设置 | 短表单、确认或预览，需人工核对 |
| [src/components/project-management/views/ChecklistTemplatePanel.vue:214](../src/components/project-management/views/ChecklistTemplatePanel.vue#L214) | dialog | 从其他类型复制清单 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/AuditChecklistItemDialog.vue:45](../src/components/quality-management/dialogs/AuditChecklistItemDialog.vue#L45) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/MonitoringWorkbenchDrawer.vue:378](../src/components/quality-management/dialogs/MonitoringWorkbenchDrawer.vue#L378) | dialog | 登记监查访视 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/QualityApproveDialog.vue:12](../src/components/quality-management/dialogs/QualityApproveDialog.vue#L12) | dialog | 重大问题审批 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/QualityReplyDialog.vue:29](../src/components/quality-management/dialogs/QualityReplyDialog.vue#L29) | dialog | 回复质控问题 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/QualityReturnDialog.vue:12](../src/components/quality-management/dialogs/QualityReturnDialog.vue#L12) | dialog | 退回质控任务 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/QualityTrackDialog.vue:12](../src/components/quality-management/dialogs/QualityTrackDialog.vue#L12) | dialog | 问题跟踪 / 整改回复 | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/SopItemDialog.vue:51](../src/components/quality-management/dialogs/SopItemDialog.vue#L51) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/quality-management/dialogs/SopTemplateDialog.vue:54](../src/components/quality-management/dialogs/SopTemplateDialog.vue#L54) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/HgracApprovalView.vue:340](../src/components/recruitment-management/HgracApprovalView.vue#L340) | dialog | 备案文件目录 | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/dialogs/RecruitDialog.vue:89](../src/components/recruitment-management/dialogs/RecruitDialog.vue#L89) | dialog | 执行招募 | 表格／预览，需核对是否含持续编辑 |
| [src/components/recruitment-management/dialogs/RecruitmentApproveProjectDialog.vue:60](../src/components/recruitment-management/dialogs/RecruitmentApproveProjectDialog.vue#L60) | dialog | 审核通过 · 选择立项项目 | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue:547](../src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue#L547) | dialog | 演示版本信息 | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue:567](../src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue#L567) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/views/RecruitmentProtocolView.vue:331](../src/components/recruitment-management/views/RecruitmentProtocolView.vue#L331) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/views/RecruitmentScreeningView.vue:1018](../src/components/recruitment-management/views/RecruitmentScreeningView.vue#L1018) | dialog | 排除待筛患者 | 短表单、确认或预览，需人工核对 |
| [src/components/recruitment-management/views/RecruitmentScreeningView.vue:1046](../src/components/recruitment-management/views/RecruitmentScreeningView.vue#L1046) | dialog | 豁免入排标准 | 短表单、确认或预览，需人工核对 |
| [src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue:1248](../src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue#L1248) | dialog | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue:1263](../src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue#L1263) | drawer | 动态标题（查看源码） | 短表单、确认或预览，需人工核对 |
| [src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue:1269](../src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue#L1269) | dialog | 安全文件预览 | 短表单、确认或预览，需人工核对 |
| [src/components/safety-management/dialogs/SusarReportDialog.vue:34](../src/components/safety-management/dialogs/SusarReportDialog.vue#L34) | dialog | 个例安全性报告 | 短表单、确认或预览，需人工核对 |
| [src/components/subject-management/dialogs/SubjectImportDialog.vue:16](../src/components/subject-management/dialogs/SubjectImportDialog.vue#L16) | dialog | 试验参与者数据导入 | 单文件操作，核对是否含完整文件管理 |
| [src/components/subject-management/dialogs/SubjectStatusDialog.vue:24](../src/components/subject-management/dialogs/SubjectStatusDialog.vue#L24) | dialog | 试验参与者状态变更 | 短表单、确认或预览，需人工核对 |
| [src/components/visit-management/views/Phase1VisitView.vue:350](../src/components/visit-management/views/Phase1VisitView.vue#L350) | dialog | 动态标题（查看源码） | 按类型互斥显示，需分别核对 |
| [src/components/visit-management/views/VisitActivityView.vue:296](../src/components/visit-management/views/VisitActivityView.vue#L296) | dialog | 编辑活动项 | 短表单、确认或预览，需人工核对 |
| [src/components/visit-management/views/VisitConfigView.vue:535](../src/components/visit-management/views/VisitConfigView.vue#L535) | dialog | 动态标题（查看源码） | 按类型互斥显示，需分别核对 |
| [src/components/visit-management/views/VisitConfigView.vue:554](../src/components/visit-management/views/VisitConfigView.vue#L554) | dialog | 动态标题（查看源码） | 按类型互斥显示，需分别核对 |
| [src/components/visit-management/views/VisitScheduleView.vue:349](../src/components/visit-management/views/VisitScheduleView.vue#L349) | dialog | 批量改期 | 短表单、确认或预览，需人工核对 |

静态候选：45 处；缺少运行时入口和权限验证的项不能视为已验收。
