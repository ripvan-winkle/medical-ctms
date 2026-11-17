# CTMS UI 规范迁移验证

2026-11-15。基准为 `medical-ui-contract@0.1.0`（2026-11-14 草案）。源应用提交 `ff958bfe44f717dfdd39699363118f9f5a45cb85`。基准包内容由[来源散列](medical-ui-contract-0.1.0.sha256)固定。接入规则见 [CTMS 界面开发规范](../ui-design-system.md)。

## 页面与截图

| 页面 | 真实 CTMS 路由 | 截图 |
|---|---|---|
| 项目工作台 | `/#/workspace/1/workbench` | [1440 × 900 展开](screenshots/workbench-desktop.png) · [收起](screenshots/workbench-collapsed.png) · [820 × 900](screenshots/workbench-tablet.png) · [390 × 844](screenshots/workbench-mobile.png) · [移动抽屉](screenshots/workbench-mobile-drawer.png) |
| 平台用户管理 | `/#/platform?view=user` | [桌面](screenshots/users-desktop.png) |
| 参与者详情 | 从 `/#/workspace/1/subject?view=subjects` 打开已有记录 | [桌面](screenshots/subject-detail-desktop.png) |
| 文档上传 | 从 `/#/workspace/1/document?view=files` 选择允许上传的目录并打开上传 | [桌面](screenshots/upload-desktop.png) · [移动](screenshots/upload-mobile.png) |
| 远程访视 | `/#/workspace/1/remote?view=visits` | [移动风险区](screenshots/remote-mobile.png) |
| 基准包展示 | 独立演示入口 | [同环境桌面复拍](screenshots/baseline-desktop.png) |

当前验证使用本地预览端口 5190。也可从仓库运行 `npm run dev`，通过 README 中的原型登录方式进入工作台。截图只包含原型内置的演示数据。

## 实际检查

- 同一 Ego Lite Chromium、macOS 字体回退、100% 页面缩放、DPR 1。浏览器测得桌面扩展侧栏 236px、顶栏 64px、品牌标记 30 × 30、导航 36px、总览标题 30px。紧凑标题 20px，平台筛选输入 34px，单文件上传区域 147px、虚线边框。基准按同环境复拍，依据包内计算样式和参考图核对公共元素。
- 手动收起侧栏时顶栏左缘为 72px。992／991、820、769／768、414、390px 的布局检查通过。移动抽屉宽 280px，键盘 Escape 关闭并恢复焦点，选择当前工作台也会关闭抽屉。
- 20 个受保护入口在 1440 和 390px 分别检查路由及外层宽度，共 40 次。检查时内容区和根文档均无水平溢出。390px 远程访视风险面板的收起按钮可见且可操作。
- 使用 `user01` 演示账号从系统管理员切换到安全审计员，会议菜单消失，会议深链重定向到工作台并携带拒绝原因。随后恢复系统管理员。参与者筛选值在详情返回后保留，列配置面板能打开。
- 文档上传空白表单的提交按钮为禁用。真实 Tab 聚焦有可见轮廓，Enter 打开文件选择器。选取及拖放的本地合成文本均有文件名反馈。选取后仍在原页，显式提交后返回列表并出现模拟文档。离开未提交的上传草稿触发了现有确认弹层。
- `npm run build` 成功，Vite 报告主包体积提示。 `npm run verify` 的 215 项检查通过。最终外壳调整后复跑了折叠导航和单文件上传路由检查。来源散列和 Git 差异空白检查通过。

## 差异与覆盖边界

- CTMS 外壳保留项目与全院上下文、树状子菜单、未读通知数、角色选择，以及现有权限入口。这些内容会影响菜单起点、滚动长度和顶栏操作宽度。按对应公共元素核对，截图保留各自业务内容。
- Vue／Element Plus 沿用现有图标、表格固定列、分页、弹层与文件列表行为。项目工作台、项目列表及详情、参与者列表及详情、平台列表、文档列表及上传、通用记录表单接入页型。其余入口使用统一外壳及主题，复杂业务局部仍有原有组件和局部样式。
- 40 次入口检查覆盖路由和外层布局。尚未逐一验收全部子菜单、角色组合、表单状态和业务写操作。浏览器已检查选中、键盘焦点、禁用和权限拒绝。加载、失败和空状态仍依赖各业务路径，未逐页触发截图。移动真机和其他浏览器未验证。
