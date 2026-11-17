/**
 * 原型统一时间格式：`YYYY-MM-DD HH:mm[:ss]`（**补零**）
 *
 * ⚠️ **不要用 `toLocaleString('zh-CN')`** —— 它产出 `2026/9/23 12:30:45`
 *    （斜杠 + 月/日不补零），与本仓库 mock 数据的 `2026-09-18 09:12:41` 不一致：
 *    ① 列表里新旧记录格式混排，一眼可见；
 *    ② 任何 `startsWith('YYYY-MM-DD')` / `slice(0, 10)` 的日期比较**静默失效**。
 *    已踩：招募「审计留痕」页的「今日操作」KPI 恒为 0
 *    （`startsWith('2026/9/23')` 永远匹配不上 `2026-09-18 ...`）。
 *
 * 也不用 `toLocaleString(...).replace(/\//g, '-')` —— 斜杠换了，**补零还是没做**，
 * 产出 `2026-9-23 12:30:45`，与 `2026-09-18` 仍然不等。
 */

const pad = n => String(n).padStart(2, '0')

/** `YYYY-MM-DD` */
export function dayText(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * `YYYY-MM-DD HH:mm`（**默认精度**）
 *
 * 本仓库 mock 数据以「不带秒」为主（不带秒 412 处 vs 带秒 42 处），
 * 且 `auditFactory.js` 的 `nowText()` 也是这个精度 ⇒ 默认对齐它。
 *
 * @param {string} [datePart] 固定「日期」部分（`YYYY-MM-DD`）。
 *   ⚠️ mock 数据的日期是冻结的（如 `2026-09-18`），若新写入的记录用真实今天，
 *   就会与数据不在同一个「演示世界」里 —— 按日期聚合的统计会算不到新记录。
 *   需要「演示当天」语义时传入基准日，时分仍取真实时间。
 */
export function nowText(datePart) {
  const d = new Date()
  return `${datePart || dayText(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * `YYYY-MM-DD HH:mm:ss`（**带秒**）
 *
 * 仅用于种子数据本身就是带秒的文件（如 `recruitmentAudit.js` 的 `2026-09-18 09:12:41`），
 * 否则同一个列表里新旧记录会格式混排。
 */
export function nowTextSec(datePart) {
  const d = new Date()
  return `${nowText(datePart)}:${pad(d.getSeconds())}`
}

/** `HH:mm` */
export function timeText(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
