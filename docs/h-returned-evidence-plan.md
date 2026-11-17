# H · 立项退回证据演示

2026-11-17 · 返修后独立验收通过。范围与逐条条件见 `ctms-feature-benchmark.md` 的 H 包交接。独立固定样例不进入原申请、流程实例、任务、历史集合或统计；无编辑、受理、重提、签署入口。原业务流程保持现状。

## 实现与测试

- `src/data/returnedEvidenceDemo.js` 保存四条合成来源并以实例 ID 唯一定位；缺失、同 ID 重复、项目/实例/节点/状态不一致不返回意见。`scripts/verify/returned-evidence-demo.mjs` 检查全部来源缺失和重复、跨项目、错误任务、历史结果及非法编号。既有审批记录、任务、退回定位脚本通过。
- `ReturnedEvidenceDemo.vue` 由立项申请、退回修改复用。系统管理员从申请入口打开四个编号及固定意见，返回后申请筛选内容仍在；退回入口打开并返回原列表。错误编号、重复详情参数提示无法定位；390px 根宽 390px，截图 `ui-screenshots/h-returned-evidence-390.png`。PI 查看详情无重提或编辑；切 CRA 后页面回到概览，详情和意见清除；测试后恢复系统管理员。浏览器前进后退、无效来源回退和旧详情完整路径待独立复验。
- `ApprovalSection.vue` 页面说明当前本地模拟，折叠的端点标为未来接入参考。
- 最终版本 `npm run build` 通过，既有大 chunk 提示仍在；`npm run verify` 在最后补充重复详情和失权清理前通过（177 个表标识和权限矩阵通过），最终版本重跑关联、审批和退回定向脚本通过。

## 修改清单

新增 `src/data/returnedEvidenceDemo.js`、`src/components/project-management/common/ReturnedEvidenceDemo.vue`、`scripts/verify/returned-evidence-demo.mjs`、本记录和截图；修改 `ApplicationSection.vue`、`ReturnedSection.vue`、`ApprovalSection.vue`、`ProjectManagementView.vue`、`scripts/verify/run-all.cjs`。其中部分文件混有既有未提交改动，均保留。未提交或推送。

## 首次独立验收（2026-11-17）

用独立 5251 服务和 Ego 浏览器复验。申请和退回入口打开相同四个编号、项目、状态和历史意见；页内返回及浏览器前进后退保留各自筛选。未知、空白或重复记录及重复详情参数拒绝显示。直达不带来源、未知来源、重复来源时都返回退回列表。管理员与 PI 在样例中仅能查看，PI 切换 CRA 清除详情、意见和地址，CRA 从申请和退回两种地址直达均无样例。测试后恢复管理员。390 px 两入口可打开与返回，根页面无横向溢出。原概览仍四条，旧申请 `APP-260901-05` 保留资料及已退回状态，已完成审批详情和旧退回空态可查看及返回。审批页与折叠说明明确当前本地模拟及未来参考端点。

| 待返修 | 复现、实际与预期 |
| --- | --- |
| 缺失关键来源字段仍解析成功 | 对 `structuredClone(returnedEvidence)` 删除申请和实例两端的 `projectNo`，调用 `resolveReturnedEvidence(data, 'DEMO-INS-H01')`，仍返回历史意见。将历史 `comment` 改为纯空白也返回成功。预期缺少可核对的项目标识或意见正文时明确提示来源不完整，隐藏意见。现实现仅比较两端相等，正文仅判真值。 |
| 直达地址可冒充申请页入口 | 从项目概览直接打开 `#/project?view=application&detail=returned-evidence-demo&record=DEMO-INS-H01&demoFrom=application`，显示「返回立项申请」并落到申请列表。预期仅实际从申请入口进入时原路返回，直接打开详情时回到有权访问的退回列表。现实现把查询参数当作返回来源，历史匹配只决定使用 `back` 或 `replace`。 |

独立构造四类来源记录整体缺失、重复 ID、项目／实例／节点和历史结果冲突，均拒绝且不返回意见。关联、审批记录、审批任务和旧退回定向检查，以及最终独立构建和完整 `npm run verify` 均退出 0，含 177 个表格标识和权限矩阵校验。构建仍提示大体积分包。H 等待以上两处返修复验。

## 返修独立复验（2026-11-17）

独立构造申请与实例两端项目编号缺失、各端单独空白、项目编号冲突，以及历史正文缺失或纯空白、历史时间纯空白。均显示对应来源错误，解析结果无历史意见；正常样例仍显示固定原文。

在独立 5253 服务用 Ego 浏览器复验。从真实申请入口进入，返回保留原申请筛选，浏览器前进和后退均通过。分别从项目概览与申请列表直接打开带 `demoFrom=application` 的详情链接，均显示「返回退回列表」并回到退回列表。真实退回入口与重复来源参数同样安全返回。原角色与业务入口的验收见上节。

返修后的定向检查、独立构建及完整 `npm run verify` 均退出 0，包含 177 个表格标识和权限矩阵校验，构建仍有大体积分包提示。角色矩阵、路由守卫、模拟流程 API 与种子相对 `cd5ba6e` 无差异。H 的静态只读范围验收通过。
