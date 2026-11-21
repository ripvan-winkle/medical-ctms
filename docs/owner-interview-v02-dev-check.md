# CTMS 面试 v0.2 开发自测 · 登录视觉

2026-11-18 · 代码基线 `main@d9e8333`。本版改动为 `src/views/LoginView.vue` 的登录视觉和两张实测截图。Owner A2 待独立验收。

参照同一工作区的 Medical LLM `LoginPage.tsx`、`auth.css` 与 `auth-responsive.css`，在 CTMS 内实现浅蓝背景、左侧品牌与流程图形、右侧白色卡片，以及 900px 以下纵向排列。卡片使用 CTMS 既有 Vue 表单和角色逻辑。标题为「登录临床试验管理工作台」，主按钮为「进入试验工作台」，卡片标明「合成演示环境」。当前对话无法访问 Owner 确认图，未进行逐项截图对照。

运行 `npm run build`，然后 `npm run preview -- --host 127.0.0.1 --port 5252 --strictPort`。仅运行 CTMS，即可从根地址或 `/#/login` 开始。默认演示账号 `user01`，使用任意非空演示密码。登录后右上角可「退出登录」恢复初始入口。

| 检查 | Ego Lite 实测 |
| --- | --- |
| 桌面 1440px 与移动 390px | 桌面两列，390px 为上下布局，均可完成登录。另在 768px、414px 核对单列布局。四种宽度的页面与登录容器滚动宽度均等于视口宽度。 |
| 登录方式与空密码 | 390px 上依次切换邮箱、手机号和账号，字段提示随模式更新。「忘记密码？」能进入身份认证并取消返回。桌面与 390px 清空密码后点主按钮，均显示「请输入密码」，填写演示密码后可登录。 |
| 角色和目的地 | 两端均从全院项目页选 CTMS-2026-001 行的「查看 → 进入项目」，到达 `#/workspace/1/workbench`。账号为 user01，默认角色为系统管理员。 |
| 构建 | 生产构建通过，保留既有大分包提示。 |

[1440px 桌面截图](ui-screenshots/interview-v02-login-1440.png) · [390px 移动截图](ui-screenshots/interview-v02-login-390.png)

## A2 桌面流程图返修

2026-11-18 已查看 Owner 原参考图。本次仅调整桌面流程图位置和尺寸。1440×900 下图框从约 `x=274, y=553, 590×329` 移到 `x=441, y=108, 397×222`。新图框底边约 330px，品牌标题上边约 396px，图框右边约 838px，登录卡片左边约 939px。截图可核对流程图位于品牌区中间偏右的上半段。[修前桌面](ui-screenshots/interview-v02-login-1440.png) · [修后桌面](ui-screenshots/interview-v02-login-repair-1440.png)

重新构建且仅启动 CTMS 生产预览 `5256`。1440px 的 `/#/login` 与 390px 的根入口均复验空密码提示与纠正后用 `user01` 登录。390px 再切邮箱、手机号和账号，登录后用系统管理员进入 001 工作台。两端无页面级横向溢出，390px 修前后截图 SHA-256 一致。生产构建和 `git diff --check` 通过，待 Lead 独立复验。[修后 390px](ui-screenshots/interview-v02-login-repair-390.png)
