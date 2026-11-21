# CTMS 面试 v0.4 开发自测 · 条件草稿与失败回退

2026-11-18 · 基于 `main@d9e8333` 及已验收的 v0.1–v0.3 工作区。Owner A6 的本地异常场景待独立复验。A3 真实解析尚未验证。

用 `user01` 以系统管理员进入全院「智能患者招募 → 患者筛选工作台 → 小样本预筛 → 用自然语言起草条件」。详情地址为 `/#/recruitment?view=screening&detail=recruitment-prescreen`。沿用小样本预筛的 11 例合成病例及本地判定。解析请求只有当前条件原句，病例和标注留在浏览器执行规则。草稿、确认和最近一次成功解析的回放保存在当前页面会话，「重置预筛」或刷新可恢复初始状态。

## 本地复验

需要 Node 22。生产预览从同一进程提供静态页面和条件接口。

```sh
npm run build
CTMS_PRESCREEN_MODE=fixture npm run preview -- --host 127.0.0.1 --port 5258 --strictPort
```

1. 点「填入示例 → 解析条件」。预设原句为「我要20–45周岁的女性，患有二型糖尿病，没有高血压」。四条草稿分别指向「20–45周岁」「女性」「患有二型糖尿病」「没有高血压」。页面显示「固定响应 · 模拟解析」。确认后运行，得到满足 2／冲突 5／待复核 4。
2. 把上限改为 50，填写修改原因并重新确认，结果为 3／4／4。打开 PS-SYN-04，核对 46 周岁及出生日期原文。
3. 将原句改为已收录的固定响应改写「请筛选年龄20到45岁的女性，确诊2型糖尿病且无高血压病史」，重新解析可看到该句中的四段引用。输入「近期控制良好」会显示需澄清并禁用确认、运行。切手工仍会提示先改写这句已知待澄清的文本。
4. 解析完成并确认运行后，可以打开上次解析回放。页面以「历史回放」标注来源和历史结果。切回起草、固定或手工可以继续新任务。实测同页断网重试失败后，回放仍可打开，旧结果只在历史界面中展示。

| 场景 | 本地启动配置 | 实测 |
| --- | --- | --- |
| 无 Key | 模式为 `live` 且未设置 `CTMS_PRESCREEN_API_KEY` | 提示服务端缺 Key，原句保留。切手工录入四项、确认并运行得到 2／5／4。 |
| 超时 | `CTMS_PRESCREEN_MODE=fixture CTMS_PRESCREEN_FIXTURE=timeout CTMS_PRESCREEN_TIMEOUT_MS=350` | 提示超时，原句保留。点「重试解析」正常重发并再次明确失败。 |
| 无效输出 | `CTMS_PRESCREEN_MODE=fixture CTMS_PRESCREEN_FIXTURE=invalid` | 结构校验失败，页面提示无效，确认和运行保持禁用。 |
| 过期请求 | `CTMS_PRESCREEN_MODE=fixture CTMS_PRESCREEN_FIXTURE=slow` | 请求未完成时换原句，旧请求不会生成回放、草稿或结果。用新原句再请求后只显示新引用。 |
| 原路径与权限 | 固定响应模式，或原筛选工作台 | 固定示例确认与运行、返回筛选工作台、打开旧 DEMO-04 通过。切安全审计员离开沙盒，直达回退原方案信息。项目 001 页携带全院详情参数时仍显示项目原工作台。 |

Ego Lite 在独立 CTMS 生产预览的 5258–5263 端口完成上述复验。390px 确认需澄清状态和页面横向无溢出。固定响应的脱敏请求样例为 `da9521e1-64a3-4116-b173-ccb2d5f20577`，模式 `fixture`、草稿校验通过，提示版本 `ctms-conditions-v1`，解析耗时 1 ms。服务端日志只记请求号、模式、状态、耗时和提示版本，供对应界面核对。

[固定草稿桌面截图](ui-screenshots/interview-v04-fixture-draft-1440.png) · [390px 需澄清截图](ui-screenshots/interview-v04-clarification-390.png)

## Owner 真实解析配置

2026-11-19 复验批次：真实 A3 待配置，本轮只使用固定响应与注入响应，真实模型调用为 0。历史 v1.0 本机模型补验保留在 [Owner 验收记录](owner-interview-acceptance.md#v10-本机真实模型与对照试跑独立补验2026-11-18)。

在获准访问模型服务后，将以下值写入工作区外的仅本人可读文件。使用有权限调用 JSON 输出的 Chat Completions 兼容模型，基础地址写到 API 前缀（例如批准服务的 `/v1`），服务端会追加 `/chat/completions`。

| 参数 | 值 |
| --- | --- |
| `CTMS_PRESCREEN_MODE` | `live` |
| `CTMS_PRESCREEN_BASE_URL` | 获准的 HTTPS API 基础地址 |
| `CTMS_PRESCREEN_MODEL` | 获准的兼容模型标识，支持 `response_format: json_object` |
| `CTMS_PRESCREEN_API_KEY` | 由 Owner 私下配置的服务端凭据 |
| `CTMS_PRESCREEN_TIMEOUT_MS` | 可选整数 250–30000，默认 8000 毫秒 |

```sh
npm run build
node --env-file=/absolute/path/to/ctms-prescreen.env ./node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5258 --strictPort
```

从同一本地地址打开页面，分别用 A3 原句、Owner 自备的未见过改写、未定义表达复验，记录本次请求号和提示版本。成功的真实请求标为「实时解析」，记录需与本次服务端请求对应。接口按本地主机范围提供，检查浏览器来源是否与当前本地地址匹配。应用在合成条件输入旁提示数据边界，服务端拒绝常见身份标识及多行记录格式。请仅使用获准的合成条件。真实服务行为和新改写的解析准确性以 Owner 实测为准。

## 代码与检查

服务端适配器和固定响应位于 `server/`，Vite 为 Dev／Preview 安装同源接口。草稿契约校验、客户端请求及过期响应处理分别在 `src/utils/prescreenDraftContract.js`、`src/utils/prescreenDraftClient.js` 和预筛页面。新增 `scripts/verify/prescreen-draft.mjs` 使用本地 HTTP 与注入的上游响应核对解析协议、合法原文、缺项、年龄边界、本人或亲属、失败状态及脱敏。真实上游调用次数为 0。

生产构建、模拟密钥与服务端鉴权标识的产物扫描、完整 `npm run verify`、`git diff --check` 通过。构建仍报告大分包提示。
