# CTMS 界面变量与组件使用说明

2026-11-19 全站优化采用[Element Plus 改版规划](ctms-element-plus-rollout.md)。现行实现按该规划的 CTMS 字号、颜色与密度表执行。实现与验收范围见[全站收口](ctms-element-plus-s4-dev-check.md)。

前端外壳、视觉变量、基础组件和页型遵循 `medical-ui-contract@0.1.0`（2026-11-14 草案）。本机基准包位于 `/Users/winkle/project/medical_ai/medical-llm/ui-contract/`，包含 `UI-SPEC.md`、tokens、组件及参考截图。来源应用提交为 `ff958bfe44f717dfdd39699363118f9f5a45cb85`，以[来源文件散列](ui-contract/medical-ui-contract-0.1.0.sha256)固定当时的基准包内容。CTMS 的路由、权限、数据和模拟交互仍由本仓库负责。

## 主题变量与复用

- [tokens.css](../src/styles/ui-contract/tokens.css) 复用基准的 `:root` 变量。文档重置和 Ant Design 选择器由 CTMS 的 Vue／Element Plus 样式适配。
- [ctms-theme.css](../src/styles/ctms-theme.css) 映射现有 `--ctms-*` 和 Element Plus 变量，供正常页面及挂载到 `body` 的弹层共用。主入口按组件库、基准变量、全局样式、主题、外壳和共享组件顺序加载。
- 新总览、列表及操作页用 [PageFrame](../src/components/common/PageFrame.vue) 和 [PageHeader](../src/components/common/PageHeader.vue)。总览采用 30px 页头，操作和管理采用 20px 页头。卡面复用 `ctms-surface`，按钮、链接、输入、标签和拖拽区沿用统一主题。上传控件继续使用 Element Plus 的文件选择与拖拽事件，由业务页管理校验、确认与反馈。
- 规范升级时记录版本、差异和来源散列，更新共享实现及验收截图。增加公共变体时同步补充规范和展示示例。

## 布局与导航

[MainLayout.vue](../src/components/MainLayout.vue) 和 `shell.css` 提供真实路由外壳。品牌位于左侧栏顶部，64px 顶栏位于右侧。桌面侧栏展开 236px、收起 72px，769–991px 默认收起，768px 及以下使用 280px 抽屉。工作区与导航分别滚动，菜单来源于运行时权限。保留全院、项目上下文和折叠态子菜单。

页框左右内距在 992 px 及以上为 24 px，769–991 px 为 16 px，768 px 及以下为 12 px。主区保留自身的纵向滚动，宽表的横向滚动留在表格区。登录与激活共享 `ctms-auth-layout` 和 `AuthBrandPanel`。

路由采用 Hash 模式，详情和编辑应保留项目、`view` 与记录参数。信息量大的详情、表单和设计器优先放在主内容区；确认、短表单和文件预览可以使用弹层。进入详情后应能返回原列表并保留适当的筛选状态；找不到记录、未知 Hash 或无权限时显示明确状态。权限拒绝仍由原守卫判断，外壳在可用目的地显示原因。

## 通用组件

- [SearchPanel.vue](../src/components/common/SearchPanel.vue)：折叠式搜索容器。调用页面管理草稿和已应用条件，并实现查询与重置；展开状态也由调用方维护。
- [TableScrollRegion.vue](../src/components/common/TableScrollRegion.vue)：为需要内部滚动的 Element Plus 表格提供具名区域及方向键滚动；给 `label` 传有意义的表名。表格须保证主要内容和操作可达，不能只检查页面是否溢出。
- [PaginationScrollRegion.vue](../src/components/common/PaginationScrollRegion.vue)：为分页容器提供具名焦点区域和左右方向键滚动；`label` 应能区分同页多个列表。若分页按记录数显示，应以最小可选每页条数判断，确保调大每页数量后仍能切回。
- [TableColumnConfigurator.vue](../src/components/common/TableColumnConfigurator.vue)：框架全局挂载，管理列显隐、固定和排序。表格使用稳定的 `data-ctms-table-id`；共享组件有独立配置需求时使用 `data-ctms-table-variant`。组件兼容旧配置；避免随意改变现有标识。可用 `data-ctms-tools-slot` 安置列配置入口。
- [CreateRecordPage.vue](../src/components/common/CreateRecordPage.vue)：字段驱动的主内容区表单；调用方提供字段、默认值、项目和权限状态，并负责保存前业务校验。复杂页面可以自建表单，沿用相同的返回、状态与草稿原则。
- [useFormLeaveGuard.js](../src/composables/useFormLeaveGuard.js)：表单脏状态和离开确认；初始化及成功保存后标记基线。保留草稿的页面还须在项目、角色或原记录失效时暂停提交，并在恢复原上下文时继续，而不是重新初始化。
- [SignatureDialog.vue](../src/components/common/SignatureDialog.vue)：仅为前端模拟签署；调用方提供真实对应的操作含义和待签内容。它不提供真实身份认证、持久化或防篡改保障。

## 验证与参考

根路径和相对 base 的生产构建都生成 `index.html` 与独立的 `styleguide.html`，两者共用主题入口。交互、构建及源码证据的计数口径见[最终逐项对照](ctms-element-plus-s4-coverage.json)。

改动按风险运行 `npm run build` 和相关 `scripts/verify/` 检查；涉及交互、权限或草稿时在临时会话验证实际路径。当前 PC MVP 的已验证内容和后续范围见 [PC 验收总表](pc-ui-status.md)，详细记录与截图见 [迁移记录](ui-migration-inventory.md)。代表截图包括 [项目列表](ui-screenshots/project-list-1440.png)、[项目工作台](ui-screenshots/workbench-1440.png) 和 [参与者档案](ui-screenshots/subject-list-pc-1280-updated.png)。
