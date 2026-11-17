# J · D3 系统首页模拟规模

2026-11-17 · 静态范围已通过独立验收。新增全院「系统首页」 / `#/system-home`，仅系统管理员可见；其他角色的导航、直接地址和角色切换由同一路由规则拒绝。项目样本卡片进入只读明细，返回首页；未改变角色权限矩阵或既有机构及系统平台入口。

## 口径与边界

`projectRows`、`userRows`、`roleRows`、`companyRows`、`logRows` 的前端集合分别按全部行数计数，不去重或按状态筛选；账号与角色包含停用记录，日志为样本条数。项目卡片和明细共用项目集合；编号缺失和重复时仍按行计入，并显示待核对数量，不把行数称为去重后的项目数。首页显示健康监控「未接入」，不推断在线数、服务健康或生产业务规模。数据为前端模拟，页面载入时读取，不构成真实监控。

## 开发验证

- `scripts/verify/system-home.mjs` 检查同源行数、空集合、重复或缺失项目编号、停用账号及角色计数，验证管理员、CRA、PI、保留角色和空角色的导航及深链边界，检查角色切换回退。
- 本地 5228 服务 Ego 浏览器：系统管理员看到 5 项目、9 账号、27 角色、3 公司、20 日志样本；项目明细 5 行并可返回。机构总览和系统平台原入口正常。切 CRA 后首页及导航消失，直达项目明细被拒绝；随后恢复系统管理员。
- 390、414、768、1440px 下首页和项目明细根页面无横向溢出，明细 5 行可见；390px 打开与返回通过。截图 `ui-screenshots/j-system-home-mobile.png`、`ui-screenshots/j-system-home-desktop.png`。
- `npm run build` 通过；保留大 chunk 警告。完整验证结果另记。此为开发自测，需独立验收。

## 文件

新增 `src/views/SystemHomeView.vue`、`src/data/systemHomeSummary.js`、`scripts/verify/system-home.mjs`、本记录及截图；修改 `src/data/modules.js`、`src/router/index.js`、`src/router/permissionGuard.js`、`src/components/MainLayout.vue`、`scripts/verify/run-all.cjs`、`README.md`。多个文件包含原有未提交改动，均保留。本包未提交或推送。

`npm run verify` 全部通过，包含 177 个表格标识和权限矩阵校验。构建与完整验证为开发自测，不替代独立验收。

## 独立验收

用与 Dev 源码一致的隔离副本 5263 服务复验。首页 5/9/27/3/20 与模拟集合相符，健康显示未接入。项目号与五行明细一致；在独立浏览器内临时测试空集合及两重复行加一缺号行，首页计数、明细空态与缺号提示一致，随后恢复。390 px 下查看和返回无整页横向溢出；重复视图参数拒绝且可返回。CRA 切换和直达均重定向，不显示导航或明细；恢复管理员后原机构总览和系统平台可达。隔离副本独立构建和完整 `npm run verify` 通过，构建保留大分包提示。
