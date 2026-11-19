# CTMS Element Plus S1 主题、组件与预览

2026-11-19。S0 已通过独立复核。S1 公共层实现及开发侧自动验证已完成，Lead 已回传代表页的浏览器实测。复验用生产预览地址为 `http://127.0.0.1:5295/`，组件页为 `/styleguide.html`。

## 已交付

- [样式入口](../src/styles/theme-entry.js)统一 Element Plus、共享变量、全局基础、EP 主题、外壳和公共组件的加载顺序。应用和 Styleguide 实际使用同一个 CSS 产物。生产构建输出两个 HTML，验证了根路径资产与相对 base 的资产引用。
- [公共组件样式](../src/styles/ui-contract/components.css)由 PageFrame 管理 24／16／12 px，清除旧 10 px 覆盖及窄屏外壳重复留白。清除公共管理表头的等宽字距和 12 px 强制裁切，管理表使用 13／20 px、单行目标 40／44 px。列级溢出提示与固定列保留；证据列可换行并自然撑高。
- [Element Plus 主题](../src/styles/ctms-theme.css)使用共享字体栈和 32／24 px 控件，补充按钮可见焦点、输入只读样式和错误聚焦。日期输入的组件内只读属性沿用其交互。共有色值和尺寸在根层提供给挂载到 body 的组件。原有弹窗视口限制、滚动体和范围日期弹层的窄屏适配继续生效。
- [搜索面板](../src/components/common/SearchPanel.vue)使用 Element Plus 文本按钮与图标，展开状态向辅助技术提供。不改变草稿、确认和重置事件。
- [Styleguide](../src/styleguide/StyleguideApp.vue)复用真实工作区、PageFrame、PageHeader、SearchPanel、TableScrollRegion、PaginationScrollRegion 和 FormRenderer。展示正常、加载、禁用、只读、校验错误和键盘焦点入口，以及日期范围、弹窗、抽屉、说明和程序式消息浮层。

旧式列表的密度规则限于尚未使用管理页框的容器。旧业务浮层的标签兼容保留在既有选择器，新预览表单直接使用顶部标签。项目列表、登录与预筛的结构和业务流程由 S2 迁移。表格标识和角色权限继续通过既有回归。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| `npm run build` | 通过，输出 `index.html` 和 `styleguide.html`。仍有大分包提示。 |
| `npm run build -- --base ./ --outDir /private/tmp/ctms-s1-retest-relative` | 两份 HTML 使用 `./assets/`，并加载同一份主题 CSS。 |
| 生产预览的 HTML 与资产 | 根路径和用相对 base 构建后挂载到 `/ctms/` 的两对入口及其 CSS／JS 引用均返回 HTTP 200，媒体类型正确。从共同 CSS 产物核对 24 px 紧凑高度、20 px 表格行高和两档媒体查询。 |
| 全量与定向回归 | `npm run verify`，177 个表格标识，列顺序及旧偏好，表格滚动／变体，预筛草稿与事实，001 交接，财务回程及角色切换通过。 |
| 台账与差异 | 生成器 `--check` 和 `git diff --check` 通过。当前 903 条上下文，较 S0 多两个预览中的浮层记录。S0 逐文件计数已冻结，浏览器 S0 证据继续保留。 |

使用同一源码统计口径，原生按钮从 96 到 88，CSS 规则从 6,236 到 6,216，字号声明及 token 从 1,852 到 1,842。模板统计包含 Styleguide。业务页剩余仿制控件、半像素值及保留理由按后续分包登记。[S0 冻结计数](ctms-element-plus-s0-source-counts.json) · [当前机器台账](ctms-element-plus-page-ledger.json)

## 独立浏览器验收

开发任务的 Ego Lite 空间仍由用户控制。下表使用 Lead 通过其独立浏览器回传的实测，正式验收与截图以[独立验收记录](ctms-element-plus-acceptance.md)为准。S0 截图及 S0 浏览器记录作为对照。

代表证据为项目列表 [1440](ui-screenshots/ep-s1-owner-project-1440.png)、[1280](ui-screenshots/ep-s1-owner-project-1280.png)、[768](ui-screenshots/ep-s1-owner-project-768.png)、[390](ui-screenshots/ep-s1-owner-project-390.png)，以及 [390 px 组件预览](ui-screenshots/ep-s1-owner-styleguide-390.png)和 [390 px 编辑弹窗](ui-screenshots/ep-s1-owner-dialog-390.png)。

| 场景 | Lead 实测与剩余核对 |
| --- | --- |
| 项目列表及 Styleguide，1440／1280／900／768／390 px | 页框内边距为 24／24／16／12／12 px，标题 20／28，表格 13／20，无页面级横向溢出。Styleguide 单行表头与数据行实测 40／44 px，多行证据自然增高。 |
| 共享控件及实际表单 | 标准和紧凑按钮实测 32／24 px，品牌按钮圆角 8 px，卡片圆角 12 px。可见键盘焦点通过。加载、禁用、只读和错误态可从预览访问，逐态截图由独立验收登记。 |
| 业务列配置和预览 Portal | 实际列配置挂载到 Portal，CRO 显隐刷新持久且可恢复默认。390 px 的编辑弹窗、抽屉、消息框在视口内，Escape 关闭编辑后焦点回到触发按钮。日期范围与长内容继续随业务页验证。 |
| S2 迁移基线 | 项目筛选确认及详情回程通过。登录和预筛清空与重算仍按 S2 样板链复核。 |

首次独立测量在 390 px 发现禁用输入框高 34 px。返修改用内向虚线描边，保留禁用样式和 8 px 圆角，并移除覆盖紧凑尺寸的全局 `.el-input` 高度。Lead 在最终产物独立确认标准禁用输入／选择均为 32 px、紧凑禁用输入／选择与普通紧凑输入均为 24 px，日期范围可内部滚动，五宽与列表密度回归通过。S1 已通过独立验收。
