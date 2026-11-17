# Medical CTMS 原型

这是供 PC 端体验的临床试验管理界面原型，使用 Vue 3、Vite 和 Element Plus。当前数据及业务操作为模拟实现，不能用于真实临床数据或实际审批。

## 本地启动

需要 Node.js 环境。在项目目录运行：

```bash
npm ci
npm run dev
```

打开终端显示的本地地址（通常为 `http://localhost:5173`）。登录页默认账号为 `user01`，密码可填写任意非空值；原型不会校验真实身份。登录后可从项目列表进入 `CTMS-2026-001`，在工作台左侧选择“试验参与者管理 → 试验参与者档案”，体验查看、修改及返回列表。演示电子签名可使用 `admin123` 或 `123456`，只用于原型交互，不具有真实签名效力。

项目使用 Hash 路由。各项目的菜单按原型角色规则显示，可通过顶部角色菜单切换已分配的演示角色。参与者档案及样本部分操作区分查看与编辑权限。

## 静态演示入口

下表指向已验收的演示范围。固定样本和只读页面不连接真实业务；“会话模拟”的交互仅在页面会话内生效，刷新或重置后的具体行为以各记录为准。项目内入口先从项目列表进入 CTMS-2026-001。

| 演示 | 入口 | 一个演示步骤 | 原验收记录 |
| --- | --- | --- | --- |
| 系统首页模拟规模 | 全院导航「系统首页」（系统管理员） / `#/system-home` | 点击项目样本查看同源明细；系统健康显示未接入。 | [D3](docs/j-system-home-plan.md) |
| 跨项目个人待办 | 全院「我的工作台」 / `#/my` | 筛选项目并打开任务详情。 | [D1](docs/d1-personal-tasks-plan.md) |
| 机构总览 | 全院「机构总览」 / `#/org-overview` | 选择实施阶段查看对应项目。 | [D2](docs/d2-institution-overview-plan.md) |
| 机构表单模板来源 | 全院「机构表单模板」 / `#/institution-templates` | 查看机构版本与引用版的差异。 | [D4](docs/d4-template-provenance-plan.md) |
| 权限与数据范围对照 | 全院「权限与数据范围对照」 / `#/access-scope-demo` | 切换两个合成 CRA 身份，比较项目范围。 | [D5](docs/d5-access-scope-demo-plan.md) |
| 审计留痕快照 | 全院「审计留痕」 / `#/audit` | 筛选一条业务留痕并查看详情。 | [D6](docs/d6-unified-audit-plan.md) |
| 参与者关联证据 | 项目 1「试验参与者档案 → 关联证据概览」 | 打开 DEMO-REL-01 并查看访视来源。 | [D12](docs/d12-participant-evidence-plan.md) |
| 知情同意版本查验 | 项目 1「试验参与者档案 → 知情同意版本查验」 | 查看 DEMO-ICF-02 的版本来源。 | [D13](docs/d13-consent-version-review-plan.md) |
| 归档材料完整性 | 全院「归档材料查验」 / `#/archive-completeness` | 查看 DEMO-ARC-02 的缺失材料。 | [D14](docs/d14-archive-completeness-plan.md) |
| 预筛证据与待复核 | 全院「智能患者招募 → 患者筛选工作台 → 预筛证据演示」 | 查看 DEMO-04 的缺失病史及模拟复核。 | [预筛证据](docs/recruitment-evidence-plan.md) |
| 全院库存预警下钻 | 全院「全院药品管理 → 库存预警总览」 / `#/drug-batch?view=warning` | 筛选项目 CTMS-2026-001 和低库存，打开 DEMO-BATCH-01 查看来源，再返回筛选结果。 | [D9](docs/d9-hospital-inventory-warning-plan.md) |
| 拆零策略来源对照 | 全院「全院药品管理 → 库存预警总览 → 查看合成策略来源」 / `#/drug-batch?view=warning`；或项目 1「药品管理 → 药品总览 → 查看合成策略来源」 | 在全院选择项目 001 的 DEMO-SPEC-A 查看机构和项目字段差异；项目 003 的 DEMO-SPEC-B 显示机构来源缺失。 | [D15](docs/k-strategy-source-plan.md) |
| 项目模板三级来源 | 全院「机构表单模板」 / `#/institution-templates` | 点「查看项目版本 → 查看机构来源 → 查看系统来源」；也可在列表开启机构来源缺失，观察无法定位提示。 | [D11](docs/d11-project-template-reference-plan.md) |
| 全院财务合同下钻 | 全院「全院财务总览」 / `#/finance-overview` | 点击 CTMS-2026-001，按状态筛选合同，查看一条详情并返回；汇总仅计已生效合同。 | [D10](docs/d10-finance-drilldown-plan.md) |
| 立项退回证据 | 全院「项目管理 → 立项申请」或「退回修改」 / `#/project?view=application` 或 `#/project?view=returned` | 点「查看立项退回证据」，核对申请、实例、任务和历史意见，再返回入口。 | [H](docs/h-returned-evidence-plan.md) |

演示时可使用系统管理员依次打开库存预警、模板来源、财务合同和立项退回证据；每一页查看完详情后返回列表，再从全院导航进入下一页。库存、模板和立项退回是独立合成样例；财务合同使用前端会话模拟数据。上述下钻均为只读展示，未接入真实库存、审批、后端或模型。权限依演示角色矩阵变化；切换角色测试后请恢复系统管理员。

拆零策略页只比较独立合成来源记录，不确定实际使用版本、优先级、生效时间或对库存与发放的影响，也不执行拆零。原包装样本冲突仍待核对。

当前项目通过 `main` 分支维护，包含原对标需求 D1–D15 的约定演示范围及预筛证据专题。各包的验证范围和余项见 [对标队列](docs/ctms-feature-benchmark.md#连续交付队列)。健康监控数据、招募个体记录实算及拆零执行规则仍需确认业务来源。

## 面试演示主线

以合成项目 `CTMS-2026-001` 为例，从全院「项目管理 → 立项申请」点击「查看 DEMO-APP-001 立项与启动证据」，依次打开院内立项、伦理审查、合同与预算、财务主合同及启动准备；各入口依据当前角色权限显示。证据页使用合成申请和批件，以及财务会话主合同 `HT-KX301-2026-01`；缺失、重复、错项目或未生效时显示待核对并阻断相应启动条件。已启动记录只是合成历史快照，院内立项不代表监管许可或备案。

随后在项目内导航查看智能患者招募、试验参与者、访视、质控和安全事件；在「阶段管理 → 结题关中心」查看按项目、批次和单位区分的合成药品流向与清点凭证。SAE 页区分主要研究者立即报告、申办者安全性评估与内部模拟提醒；本原型不会对外发送报告或执行真实审批、发药和清点。

## 验证与范围

```bash
npm run build
npm run verify
```

`build` 构建生产静态文件；`verify` 运行仓库中的自动检查，不能代替真实系统的完整验收。启动与代表操作见 [PC 体验说明](docs/pc-preview-guide.md)，已验证内容和后续项见 [PC 验收总表](docs/pc-ui-status.md)，各阶段证据与截图索引见 [迁移记录](docs/ui-migration-inventory.md)，变量及通用组件用法见 [界面开发规范](docs/ui-design-system.md)。

模拟业务数据大多保存在当前页面的前端内存，刷新后会重置；部分界面偏好和登录状态保存在浏览器存储。文件上传、外部提交、认证、审计与电子签名均不连接真实服务，也不提供真实数据持久化或防篡改保障。

参考 CTMS 的功能差距、可复用能力和建议迭代顺序见 [功能对标与需求清单](docs/ctms-feature-benchmark.md)。

## 本地版本历史

当前工作目录使用独立的本地 Git 目录 `work/ctms-ui-history.git`。查看状态和历史可运行：

```bash
git --git-dir=work/ctms-ui-history.git --work-tree=. status
git --git-dir=work/ctms-ui-history.git --work-tree=. log --oneline -10
```

`work/`、`node_modules/` 和 `dist/` 不属于源码提交。后续角色、异常状态、次要页面及移动端细节仍在 [PC 验收总表](docs/pc-ui-status.md) 中列为后续工作。

2026-11-02 通过 GitHub 连接器确认仓库 `ripvan-winkle/medical-ctms` 默认分支仍为 `main`，远端 `main` 指向 `a433ab44ed8e08406067b6e825fb417f21239f5d`，当前账号具有读写权限。命令行 Git 当前没有可用的交互式凭据。本地 `ui-refresh-baseline` 保留该提交历史；截至 `4f50022`，相对 `main` 有 294 个本地提交、1,452 个文件变化，包含初始项目替换及后续改造和验收记录，尚未推送。合并前应按整体项目替换的范围审查差异，不能把它视为普通小改动。
