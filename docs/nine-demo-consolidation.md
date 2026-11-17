# B · 九包展示收口

2026-11-16 · 静态展示范围独立复验通过

README 以一张表列出九个已验收静态演示的现有入口、一个演示步骤和各自的原验收文档。没有新增看板或改变原有路由。九个页面的原有范围说明保留，并通过共同的 `DemoScopeBadge` 标识固定样本／快照、只读或会话模拟；各页面原有的缺失、来源、临床和访问边界仍按其原文呈现。

## 开发验证

- 5224 服务的 Ego 浏览器桌面冒烟：六个全院导航入口均打开；项目 1 的参与者关联证据和知情同意查验各自从档案进入、查看详情并返回；全院招募的预筛证据演示可进入并返回工作台。
- 项目 3 的同号参与者只显示项目 3 来源。切换 CRA 后参与者档案仍为只读、关联证据入口可打开；测试后恢复系统管理员。此为代表角色抽查，不扩展原包独立验收结论。
- 390px 抽查全院导航、归档材料列表及参与者关联详情，无根页面横向溢出。截图：`ui-screenshots/b-demo-scopes-mobile.png`。
- `npm run build`、完整 `npm run verify` 和 README 文档链接检查通过；完整验证包含权限矩阵和 176 个表格标识。构建仍提示大体积 chunk。

## 修改清单与边界

- `README.md`：九个入口与原验收文档索引。
- `src/components/common/DemoScopeBadge.vue`：复用 Element Plus 的统一演示范围标识。
- 六个全院演示视图 `PersonalTasksView.vue`、`InstitutionOverviewView.vue`、`InstitutionTemplatesView.vue`、`AccessScopeDemoView.vue`、`UnifiedAuditView.vue`、`ArchiveCompletenessView.vue`，以及项目内 `ParticipantEvidenceDemo.vue`、`ConsentVersionDemo.vue` 和招募 `RecruitmentEvidenceDemo.vue`：仅在既有页头描述中接入标识。
- 开发截图与本记录。以上文件中有先前未提交改动，均保留；未全量提交或推送。

A 返修已有独立 5223 服务验收记录；本轮额外运行复核上下文隔离、只读分流与四案例定向检查，均通过。该记录不代替 B 的独立验收。B 仅做入口导览及展示标识，不扩展业务能力、真实权限或后端。


## 独立复验（2026-11-16）

独立启动 5225 服务并使用 Ego 浏览器，逐一从导航或原业务入口打开九个演示，核对对应范围标识；项目 1 的两个档案入口分别查看并返回，招募预筛演示可返回工作台。项目 3 同号案例只见本项目来源；CRA 下档案编辑入口不可见且知情同意查验可打开，随后恢复系统管理员。390px 抽查导航、归档列表和关联详情，根页面无横向溢出。独立 `npm run build` 和完整 `npm run verify` 均退出 0，包含权限矩阵和 176 个表格标识。构建仍有大 chunk 提示。本结论仅覆盖展示收口，不扩大原九包验收范围。
