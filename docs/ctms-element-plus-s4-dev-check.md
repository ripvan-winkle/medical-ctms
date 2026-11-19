# CTMS Element Plus S4 全站收口

2026-11-19。最终生产候选为 `app-yR6v-dTB.js` 与 `app-qupk57kM.css`。正常固定响应预览为 `http://127.0.0.1:5307/`，病例来源错误预览为 `http://127.0.0.1:5308/`。两个服务使用同一份生产资产。合成 `PS-SYN-19-R2` 实测正常为 HTTP 200、来源错误为 HTTP 502 `invalid_output` 且无抽取结果。没有外部模型请求。

## 分母与迁移处置

[最终逐项对照](ctms-element-plus-s4-coverage.json)对照 S0 冻结的 901 个入口／状态。900 个有当前 ID，归并后对应 897 个不同 ID。一条旧 Styleguide 静态空态示例退出，业务空态仍有本轮证据。加上 13 个现行锚点，最终台账为 910 个入口／状态、828 个源码表面键。入口、条件、权限和源码见[机器台账](ctms-element-plus-page-ledger.json)。[计数方法](ctms-element-plus-page-ledger.md)说明原始样本和去重口径。分别执行台账和最终对照生成脚本的 `--check` 可复算。

S0 的 38 条独立观察只说明改版前基线。各阶段有明确条目关联的独立浏览器证据覆盖 194 条。24 条有具名的自动断言关联。其余条目的详细运行前置条件仍以源码或分包回交为依据。阶段与自动证据可同时关联同一项。最终关联 159 个直接入口、2 个原行为回退和 8 个主线操作键。按每项最强证据去重，910 项由最终浏览器 164、仅阶段浏览器 83、仅具名自动验证 4、仅源码处置 659 项组成。正常打开入口覆盖显示及滚动。

| 分包 | 主要实际证据 |
| --- | --- |
| S1–S2 | [公共主题与组件预览](ctms-element-plus-acceptance.md#s1-主题组件与预览) · [项目、登录与预筛三条样板](ctms-element-plus-acceptance.md#s2-三条样板链) |
| S3-A–C | [全院工作区](ctms-element-plus-acceptance.md#s3-a-全院工作区) · [项目与启动](ctms-element-plus-acceptance.md#s3-b-项目管理与准备) · [招募与执行](ctms-element-plus-acceptance.md#s3-c-招募与试验执行) |
| S3-D–F | [药品、样本与财务](ctms-element-plus-acceptance.md#s3-d-药品样本与财务) · [监督与收尾](ctms-element-plus-acceptance.md#s3-e-监督与收尾) · [共用入口](ctms-element-plus-acceptance.md#s3-f-独立入口与横向能力) |

## 清理与保留

删除 19 个无生产消费者的旧组件，及一个只剩未用导入的旧项目栏。删除前逐项核对引用与 Git 状态，相关路径没有原未提交修改。旧招募组件之间原有引用作为同一不可达分支移除。退出源码和当前承接入口可查 [S3-F 保留的历史反向索引](ctms-element-plus-s3-f-coverage.json)。远程监查删除已替换页头选择器，模拟病历预览的标题仍用自己的局部样式。财务移除旧审批弹窗样式，实际合同和支出审批沿用当前审批页。旧不可达表格的 5 个 ID 与组件一同退出，现行 179 个表格 ID 通过校验。

| 源码口径 | S0 | S4 |
| --- | ---: | ---: |
| 原生按钮 | 96 | 35 |
| 原生表格 | 8 | 1 |
| 原生输入、选择和文本区 | 23 | 0 |
| CSS 规则 | 6,236 | 5,686 |
| 字号声明和 token | 1,852 | 1,651 |
| 旧半像素字号 | 392 | 373 |
| 色彩、边框和阴影声明 | 5,189 | 4,605 |
| `!important` | 107 | 97 |

原生控件按模板统计。35 个按钮逐文件登记为路由导航、带键盘和拖放的设计器，或访视日历和时间线的图形交互。剩余原生表格是只读报表图块。文件选择、系统打印、图形及原生披露结构保留，对应业务页面继续管理授权和数据。样式清单逐来源列出实际剩余计数。共享规范覆盖页框、输入和管理表格，保留的局部规则继续支撑业务布局、颜色状态和图形；旧字号和局部皮肤未全部归并。参见[设计变量与组件规范](ui-design-system.md)。

## 构建与回归

- 默认生产构建和 `--base ./` 相对构建通过。根路径两份 HTML 及相对目录 `/ctms/` 下两份 HTML 都返回 200，每份四个前置资产链接均返回正确媒体类型，名称相同的资产散列相同。相对路径样式页为 `http://127.0.0.1:5309/ctms/styleguide.html`。
- 完整 `npm run verify` 的 232 项检查退出 0，包括权限矩阵、179 个表格标识、工作区上下文、数据来源、访问限制、退出草稿和各演示链。台账、最终对照、差异检查均通过。构建保留既有大分包提示。
- 保留现有模拟数据、权限与业务约定。全院批量发药按每人每访视计算；CRA 接收继续受现有矩阵限制；D10 只汇总已生效合同；001 缺凭证继续阻断关中心。
- 现有未提交改动保留。没有暂存、提交、推送或部署。

| 根路径产物 | SHA-256 |
| --- | --- |
| `app-yR6v-dTB.js` | `0291fe0d397346b4c08ce892fc8bcb06af8065ed9b0e45b952a51965411497da` |
| `app-qupk57kM.css` | `5776c10ca1c64135d9331bc5f88eda2f4723c2772380fd3098700e1dc1c7b9b3` |
| `index.html` | `46fdaf156d88e914dfdc3c75401a4759ea3c8bbb3204c3b481ddfc167f7ade37` |
| `styleguide.html` | `5f15b36091bb20a2ed9b2a3a7d9045b8b1d70d0df622c2ea14937d0f5bd75e43` |

## 最终独立验收

[独立浏览器实测键与结果](ctms-element-plus-s4-owner-browser.json)登记 157 个工作区路由／视图键和 4 个认证键。1440／390 px 的 157 个工作区键均显示主视图，页框内距分别为 24／12 px，根文档无横向溢出。155 个命中原 Hash；旧项目药品 `dictionary` 和直接请求 `prescreen-replay` 按现有逻辑回到正常可见页。13 个保留的重定向也有实际目标记录。

项目列表截图覆盖 [1920](ui-screenshots/ep-s4-owner-project-1920.png)、[1440](ui-screenshots/ep-s4-owner-project-1440.png)、[1280](ui-screenshots/ep-s4-owner-project-1280.png)、[1024](ui-screenshots/ep-s4-owner-project-1024.png)、[768](ui-screenshots/ep-s4-owner-project-768.png) 与 [390 px](ui-screenshots/ep-s4-owner-project-390.png)。默认根路径与相对目录的 Styleguide 也独立走查六种宽度。

Lead 在来源错误候选按 [README 演示主线](../README.md#面试演示主线)走通 001 立项及伦理、合同到启动，全院预筛重算、病例错误回退、001 CRC／PI 交接及关中心阻断。预筛从 5／8／7 变为 6／6／8，冻结留出集 6／6 匹配，三态各 2 例。相关证据见[来源失败回退](ui-screenshots/ep-s4-owner-prescreen-fallback.png)与[关中心阻断](ui-screenshots/ep-s4-owner-close-gate.png)。

入口检查只覆盖已登记的身份和状态，逐一操作所有动态写入、签署、弹层组合与系统打印仍需各自的前置条件。真人口播与人工对照用时属于对应面试版本的验收范围。构建分包提示及目录中已登记的局部字号和皮肤规则继续保留。
