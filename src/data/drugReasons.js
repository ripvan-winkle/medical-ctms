/**
 * 药品隔离 / 退回原因（2026-10-27，按 GCP 药品管理口径梳理）
 *
 * ## 关键分野：**系统能不能判**
 * · `auto: true`  —— 系统有数据可判（验收结论、效期、批号比对、受试者/项目状态）
 *                   ⇒ 可以**自动建单**，人只做确认
 * · `auto: false` —— 只能人判（外观变质、破损污染、召回、温湿度是否影响药品质量）
 *                   ⇒ **必须填理由**，系统只做提示
 *
 * ## 为什么这么分
 * 全自动站不住（系统没法替 QA 判断药品能不能用）；
 * 全手工也站不住（效期、拒收、受试者退出这些明明有数据，还要人一条条敲）。
 * 所以：**能判的自动建单，判不了的强制填理由**。
 */

export const ISOLATE_REASONS = [
  { value: '验收不合格', auto: true, hint: '收货验收结论即不合格，系统可直接据结论建隔离单' },
  { value: '效期届满 / 过期', auto: true, hint: '系统按效期自动识别（与近效期阈值同一套日期逻辑）' },
  { value: '批号 / 规格与发货单不符', auto: true, hint: '系统比对发货单与实物信息即可判定' },
  { value: '验收拒收', auto: true, hint: '拒收即隔离，系统可据收货结论建单' },
  { value: '温湿度超标（记录异常）', auto: false, hint: '系统能按温度记录触发隔离，但「药品还能不能用」必须 QA 判定' },
  { value: '变质 / 性状异常嫌疑', auto: false, hint: '外观、性状只能人工判断' },
  { value: '破损 / 污染', auto: false, hint: '运输或存储造成的破损需人工登记' },
  { value: '申办方召回 / 暂停使用', auto: false, hint: '按申办方通知人工隔离' },
  { value: '其他', auto: false, hint: '需填写具体原因' }
]

export const RETURN_REASONS = [
  { value: '试验结束剩余', auto: true, hint: '项目状态=已结束/结题，系统可自动生成退回任务' },
  { value: '受试者退出 / 停药剩余', auto: true, hint: '受试者状态=退出/完成，系统可按其剩余库存生成退回任务' },
  { value: '隔离药品经 QA 确认不可用', auto: true, hint: '隔离单 + QA 结论，系统可据结论建退回单' },
  { value: '验收拒收退回', auto: true, hint: '拒收结论直接转退回' },
  { value: '破损 / 污染需销毁', auto: false, hint: '需人工登记并走销毁流程' },
  { value: '其他', auto: false, hint: '需填写具体原因' }
]

/** 按 auto 分组，给下拉做 optgroup */
export function groupReasons(list) {
  return [
    { label: '系统可判定（自动建单，人确认）', items: list.filter(r => r.auto) },
    { label: '需人工判断（必须填理由）', items: list.filter(r => !r.auto) }
  ].filter(g => g.items.length)
}
