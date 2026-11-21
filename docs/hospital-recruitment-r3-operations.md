# 全院智能招募 R3 本机运行与发布准备

## 本机运行

Node 22、npm 和 OpenSSL。先执行 `npm ci`、`npm run build`、`npm run verify`。完整检查中的 R3 用例生成临时 TLS 证书与合成账号，将对模型的两次请求替换为进程内响应。运行完会清理临时目录。

原固定演示仍可使用 `CTMS_PRESCREEN_MODE=fixture npm run preview -- --host 127.0.0.1 --port 5393 --strictPort`。此处沿用本地演示登录，供断网演示和项目内角色回归。公开服务使用 `npm run start:public` 并监听 IPv4 回环地址。

## 账号文件与认证

账号文件由服务端读取，JSON 数组中每一项包含以下字段。将文件和服务端环境放在构建目录外，限制为服务运行用户可读。按需发布普通账号和筛选账号。

| 字段 | 含义 |
| --- | --- |
| `username` | 登录名，唯一，最多 64 个 ASCII 字母、数字、下划线、点或连字符 |
| `demoAccount` | 已知 CTMS 合成账号，例如 `user01`，用于演示界面角色 |
| `passwordHash` | `node scripts/auth/hash-public-password.mjs` 从 stdin 读取密码后生成的带随机盐 scrypt 哈希 |
| `canScreen` | 服务端模型权限，显式布尔值。两个映射到同一 `demoAccount` 的账号可拥有不同的模型权限 |

会话 Cookie 是随机令牌，进程仅保存其摘要、账号和期限。默认一小时，登录轮换当前 Cookie，退出吊销并清空 Cookie，重启会使旧会话失效。当前运行方式是单实例，适合面试演示。公开模式的本地角色选择只作用于原型菜单。草稿和病例事实接口均按服务端会话授权。没有访客次数或每日模型用量配额。

## 服务端配置

| 环境变量 | 条件 |
| --- | --- |
| `CTMS_PUBLIC_ORIGIN` | 必填，规范的 HTTPS 源，形如 `https://ctms.example.invalid`。使用实际准备核实的域名 |
| `CTMS_PUBLIC_PORT` | 回环监听端口，默认 8080 |
| `CTMS_PUBLIC_ACCOUNTS_FILE` | 必填，指向账号 JSON |
| `CTMS_PUBLIC_SESSION_SECONDS` | 会话秒数，默认 3600，允许 60–86400 |
| `CTMS_PUBLIC_TLS_CERT_FILE`、`CTMS_PUBLIC_TLS_KEY_FILE` | 直接启动 HTTPS 时同时配置，供本机测试使用 |
| `CTMS_PUBLIC_TRUST_PROXY` | 由同机 HTTPS 反向代理终止 TLS 时设置为 `1`，省略上述两个 TLS 文件配置 |
| `CTMS_PRESCREEN_BASE_URL` | 百炼工作空间对应区域的 HTTPS OpenAI 兼容 API 根路径 |
| `CTMS_PRESCREEN_API_KEY` 或 `DASHSCOPE_API_KEY` | 百炼服务端 Key。服务启动后缺失该配置时，登录与本地编排可用，模型接口返回 503 |
| `CTMS_PRESCREEN_MODEL` | 默认 `qwen3.8-flash`，可指定该系列版本 |

公开服务只接受配置的 HTTPS 源。请求源、目标 Host、会话和账号权限在服务端检查。反向代理应覆盖上游 Host 与转发协议，仅从 HTTPS 站点转发到回环地址。例如在目标 HTTPS 站点的已有配置中使用：

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

根文档、会话和 API 响应禁止缓存。带版本名的静态资源可缓存，发布时应把同一构建整包切换。前端数据为合成演示。运行日志仅记请求号、模式、状态、耗时、提示版本及适配器标识。

## 候补入口与回退

1. 在发布前确认目标域名、TLS 终止配置、账号权限、上一版独立目录与启动参数，保存当前 API 健康检查和资产 SHA-256。部署包只包含同一版本的 `dist`、`server`、Node 运行依赖和服务端所需的 `src` 模块。账号文件、Key 和 TLS 私钥由环境独立管理。
2. 启动候选后先访问 `/healthz`，检查状态。随后从 HTTPS 登录，核对匿名、错误密码、越权、正确登录和退出。用合成输入完成模型主链并检查拒绝请求未触发模型。浏览器查同源地址、Cookie 标志与响应，核对页面、应用 JS 和 CSS 与候选指纹一致。健康返回 `configured` 表示本地配置齐全，模型服务可达性由单独的获准实测确认。
3. 若登录、静态资源、前端路由或模型主链验收失败，将同机代理切回已验证的上一版独立进程。复核其健康、指纹、登录和拒绝路径。进程会话重新登录。如果没有可安全公开的上一版，停止该公网入口，使用本机固定演示候补。当前轮未接触目标部署环境，未执行真实切换和回退。
