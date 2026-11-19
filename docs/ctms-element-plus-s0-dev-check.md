# CTMS Element Plus S0 回交与 S1 实施准备

2026-11-19。S0 使用当前混合工作区的生产预览。构建和验证在现有业务逻辑上运行。本次交付只增加盘点脚本、台账、记录和截图。源代码、公共样式和业务数据没有迁移。

## S0 证据

- [页面清单、分母和清理基数](ctms-element-plus-page-ledger.md)与 [JSON 台账](ctms-element-plus-page-ledger.json)可用生成器复算，模板和 CSS 解析均无警告。
- 生产构建通过，产物保留大分包提示。完整 `npm run verify`、`git diff --check`、台账的 `--check` 通过。
- Dev 从 `http://127.0.0.1:5294/#/login` 截取 [1440 × 900 登录](ui-screenshots/ep-s0-login-1440.png)和 [390 × 900 登录](ui-screenshots/ep-s0-login-390.png)。两种窗口的文档宽与视口相同。页面显示“登录系统”，账号和密码初始为空，其他登录方式默认折叠。浏览器系统自动填充提示妨碍后续操作，任务空间已由用户控制，开发侧的浏览器证据止于登录初态。
- Lead 从当前工作区的生产构建独立操作，补足登录、列表、预筛、面试交接和财务回程的行为证据。[独立验收原记录](ctms-element-plus-acceptance.md#s0-当前工作区对照)

| 核对项 | 当前行为与来源 |
| --- | --- |
| 筛选草稿和列表回程 | Lead 实测输入 `CTMS-2026-001` 时维持 5 行，确认后收窄为 1 行，打开详情返回后保留关键词与结果。`useFilterDraft.js` 分开草稿与已应用条件，并同步回程状态。 |
| 列配置 | Lead 实测隐藏 CRO 后刷新仍隐藏，选择恢复默认并确认后重新显示。列身份、表格变体、滚动上下文和旧设置迁移的自动脚本通过。固定和排序的浏览器验收留给 S2。 |
| 登录 | Dev 截图覆盖初态。Lead 在 390 px 实测 `user01` 空密码提示及输入非空密码后进入全院项目概览。 |
| 全院预筛 | Lead 实测默认 5／8／7。清空上限会清除旧结果，重新设为 50 并确认后为 6／6／8。固定条件草稿与单份事实核对脚本通过。本次基线没有真实模型调用。 |
| `001` 候选交接 | Lead 实测 CRC 提交、PI 要求补证、CRC 用 R2 重算并再提交、PI 记录复核。参加者正式入组保持独立。交接和角色脚本通过。 |
| 财务证据回程 | Lead 实测已生效财务主合同回到立项证据并可继续启动。缺药品凭证时关中心仍受阻。财务证据回程定向脚本通过。 |
| 计算样式偏差 | Lead 在项目列表测得标题 20／27 px、表格 12／23 px、主按钮约 34 px、外层内边距 10 px。样板据此复测。 |
| 窄屏与未复现项 | 390 px 有登录截图。Lead 在 1440、1280、768、390 px 实测项目列表宽表在表内横滚，并在 390 px 用 Escape 关闭侧栏。全流程和业务浮层四宽截图留待迁移阶段。 |
| 顶层直达冒烟 | Lead 直达 13 个全院入口和 `001` 的 15 个项目入口，并打开登录与激活页。记录在浏览器映射。角色菜单、子视图、详情与浮层仍按操作场景逐包复验。 |

## S1 实施范围

生产入口现在依次引入 Element Plus、共享变量、`global.css`、`ctms-theme.css`、`shell.css`、`ui-contract/components.css`。Styleguide 缺少 `global.css` 和 `shell.css`，也缺少 HTML 宿主。S1 在 `src/main.js` 和 `src/styleguide/main.js` 使用单一基础入口，顺序为 Element Plus → tokens → 基础重置及根样式 → EP 主题映射 → 共用组件与外壳，生产与示例同源。为 Styleguide 接入明确的 `/styleguide.html` 预览入口，在真实 `.ctms-workspace` 容器中展示样例，并验证 Portal 的 body 节点。是否随最终生产发布由打包入口明确决定，验收使用实际生成的预览产物。

| 现有规则 | S1 处理 |
| --- | --- |
| `ui-contract/components.css` 的 `.ctms-page-frame`、`.ctms-workspace .ctms-page-frame` 和 `shell.css` 的 `.main-area:has(> .ctms-page-frame)` | 页框接管三级内边距，外壳提供宽度及滚动；删除规范页框上的 10 px 覆盖与相邻容器重复内边距。旧页面容器保留其现有空间约束，随迁移逐项移除重复。 |
| `ui-contract/components.css` 的 `.ctms-page-overview .ctms-page-heading h1` 与管理页表头等宽规则 | 概览、管理、详情走统一标题 token；删除普通表头的等宽与字距，逐字对照代码保留局部等宽。 |
| `ui-contract/components.css` 的 `.ctms-workspace :is(th, td)` 及 `.el-table .el-table__cell > .cell` | 解除全工作区 12 px 和单行裁切。表格基本字号和行高由 EP 主题控制；数字金额、单行表及需要换行的证据列用明确列配置。 |
| `ctms-theme.css` 的 `--el-font-size-*`、`.el-button`、`.el-input__wrapper`、`.el-select__wrapper` 和 `.el-table` | 对齐根变量与 EP 主题的标准／紧凑尺寸。保留可见聚焦、禁用、错误和加载语义，删除重复的同属性覆盖。 |
| `ctms-theme.css` 的 `.el-dialog/.el-drawer :is(.el-form--label-right, .el-form--label-left)` | 公共样板改用 `el-form label-position="top"`，适配规则仅保留在尚未迁移的旧容器或明确的业务例外。复核 `.ctms-label-left`。 |
| `shell.css` 的非全屏弹窗最大尺寸、滚动体、范围时间选择器和窄屏弹窗边距，`ctms-theme.css` 的抽屉及消息框 | 将 Portal 字体、边线、间距和控件尺寸放在共享主题，保留基于视口的布局约束。实际打开日期范围、弹窗、抽屉、下拉和程序式消息框，检查父节点与计算值。 |
| `global.css` 的 body 字体和 `.page-heading`、`.query-field` 等传统规则 | 将根样式与工作区无关的继承纳入共享基础。传统标题、筛选与布局规则沿原页作用域保留到其迁移，避免覆盖规范组件。 |

实现文件为 `src/styles/ui-contract/tokens.css`、`src/styles/ctms-theme.css`、`src/styles/global.css`、`src/styles/shell.css`、`src/styles/ui-contract/components.css` 及双入口。组件复用 `PageFrame.vue`、`PageHeader.vue`、`SearchPanel.vue`、`FormRenderer.vue`、`TableScrollRegion.vue`、`PaginationScrollRegion.vue`。列配置器在 S1 用作真实 Portal 验证，表格标识和偏好逻辑沿用现有实现。

## S1 复现和验收

```sh
npm run build
npm run preview -- --host 127.0.0.1 --strictPort --port 5294
npm run verify
node scripts/inventory/element-plus-ledger.mjs --check
git diff --check
```

台账随实际变更重新生成后运行 `--check`。定向检查可运行 `scripts/verify/` 中的 `table-identities.cjs`、`table-config-identity.mjs`、`table-scroll-context.mjs`、`table-variant-render.mjs`、`prescreen-draft.mjs`、`prescreen-facts.mjs`、`recruitment-handoff.mjs`、`interview-finance-return.mjs`、`role-transition.mjs`。

1. 在 1440、1280、768、390 px 打开真实列表和 Styleguide，记录视口宽、文档宽、页框左右 padding 和内表可滚宽度。四个断点页框依次为 24、24、12、12 px，补查中档 900 px 为 16 px。
2. 用计算样式同时检查页面、Styleguide 和已挂载到 body 的 Portal。比对字体族、字号、行高、颜色、背景、边线、圆角、控件实际高度及状态。目标为标题 24／32 和 20／28、区块 16／24、正文 14／22、表格 13／20、辅助 12／18，控件 32／24、圆角 8／12，单行表头／数据行 40／44。
3. 在真实按钮／输入／表单和预览上验证普通、悬停、键盘聚焦、加载、只读、禁用、错误及长内容滚动。用 Tab 和 Escape 操作弹层，核对关闭后焦点恢复、标题及提交可达。保存同宽证据及实际触发动作。
4. 从项目列表走筛选确认、详情回程和列设置，实际打开日期、列配置、消息框。核对全院预筛数值清空、001 角色及财务返回。S2 再验证业务链内分页、列固定、排序与旧偏好。
