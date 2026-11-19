# CTMS Element Plus S2 样板链

2026-11-19。复验生产入口 `http://127.0.0.1:5299/` 使用固定条件和事实响应。 `http://127.0.0.1:5300/` 使用同一产物，只为合成病例事实抽取注入来源错误。没有真实模型调用。

## 范围与正常入口

| 样板链 | 交付及复现 |
| --- | --- |
| 全院 → 项目管理 → 项目列表 → 001 详情 | 复用 PageFrame、PageHeader、SearchPanel、表格与分页滚动区。筛选先于操作工具条，以 Element Plus 切换列表和卡片。输入 `CTMS-2026-001`，确认后打开详情并返回，检查筛选、页码、固定列与表格滚动。有效上一条列表历史使用 Back；直达、过期记录或其他历史来源用当前项目列表地址。保留阶段、里程碑、项目状态、权限和审批入口。 |
| 项目列表 → 列配置 | 检查 `eac8a7cf-1`、CRO 隐藏、固定列调整、排序、刷新及恢复默认。项目团队表沿用 `55df327f-1` 和项目编号变体。共享配置器、既有存储和 DOM 注入未更改。 |
| 全院 → 智能患者招募 → 患者筛选工作台 → 小样本预筛 | 共享页框和 Element Plus 表单，原句、可追溯条款、三态、澄清和回放均保留。用固定示例确认并运行，20 例应为 5／8／7；清空年龄上限后应保持空白、清除结果并阻止运行。填 50、写修改原因并重新确认后应为 6／6／8。采用 Element Plus 的数字类型输入，空值进入草稿仍为空字符串。规则继续验证整数及范围。 |
| 小样本预筛 → 候选依据 → 单份记录事实核对 | 打开 `PS-SYN-04` 可见固定预筛日 46 周岁及原文；`PS-SYN-19` 选择 R2 可看到段落与人工标注。用 5300 注入错误，抽取应失败并保留人工标注与原文。打开自然语言固定响应的历史回放可看操作者、确认版本与证据，无法重新确认或运行。 |
| 根地址 → 登录 → 项目列表 → 进入 `001` | Element Plus 表单、输入、显隐按钮、勾选、单选及反馈。保留当前品牌、合成提醒和其他登录方式，手机端展开后在正常文档流中滚动。空账号／密码校验、记住我、身份认证与模拟验证码流程沿用原逻辑。以合成账号 `user01` 输入演示密码，经项目列表进入 `001`。激活页仍属 S3-F。 |

## 源码清理

在 [机器台账](ctms-element-plus-page-ledger.json) 筛选 `package = S2` 可定位 19 条入口与状态。主链 ID 为 `hospital-project.view.project`、`hospital-project.detail.project`、`hospital-project.overlay.table-columns`、`hospital-recruitment.view.screening`、`hospital-recruitment.detail.recruitment-prescreen`、`hospital-recruitment.detail.prescreen-record-facts`、`hospital-recruitment.view.prescreen-replay`、`login.route.default` 和 `workspace-workbench.route.default`。状态行关联缺失项目、条件分支、里程碑提示及两项登录子入口。台账浏览器字段保留 S0 原始观察，本阶段独立结果由下方记录承接。

| 同口径统计 | S1 末 | S2 开发 |
| --- | ---: | ---: |
| 原生按钮模板节点 | 88 | 76 |
| 原生输入、选择和文本区节点合计 | 23 | 8 |
| CSS 规则 | 6,216 | 6,174 |
| 字号声明及 token | 1,842 | 1,830 |

保留登录品牌图形及其他方式的原生 disclosure，病例原文和人工标注的 `details`／`summary`，阶段图形与证据语义节点。保留项目详情和关中心共享的里程碑内容，详情页额外字号与分区规则限于项目列表打开的详情。列配置触发器由共享配置器注入，随其公共能力验证。原生控件统计来自模板源，生成后实际表单 DOM 仍含语义化输入。

## 回归与证据

`npm run build`、`npm run verify`、`node scripts/inventory/element-plus-ledger.mjs --check` 和 `git diff --check` 通过。定向验证覆盖 177 个表格 ID、旧偏好与顺序、权限、项目详情所用数据、合成预筛与事实回退。两个生产预览均提供 `app-CH4r3THH.js`，本机 HTTP 验证固定草稿成功、R2 单项来源成功及来源错误返回 502。生产构建保留大分包提示。

开发侧 Ego Lite 处于用户控制，Lead 已采集 [1440 px 登录](ui-screenshots/ep-s2-owner-login-1440.png)、[390 px 登录校验](ui-screenshots/ep-s2-owner-login-390.png)、[1440 px 项目列表](ui-screenshots/ep-s2-owner-project-1440.png)、[390 px 项目详情](ui-screenshots/ep-s2-owner-project-detail-390.png)、[1440 px 预筛](ui-screenshots/ep-s2-owner-prescreen-1440.png)和 [390 px R2 错误来源回退](ui-screenshots/ep-s2-owner-prescreen-390.png)。390 px 图可见来源错误提示、R2 原文和人工标注。操作结论见[独立验收](ctms-element-plus-acceptance.md)。

Lead 已确认三条样板链通过。项目样本只有第 1 页，浏览器复走覆盖每页条数与回程保留，后续页仍依赖自动回归。
