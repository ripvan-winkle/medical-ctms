// 全部内容均为虚构的合成演示数据，不读取实际候选或病历。
export const demoProtocol = Object.freeze({ project: 'DEMO-PROJECT-01', version: 'DEMO-PROTOCOL V1.0' })
export const demoCases = Object.freeze([
  { id: 'DEMO-01', label: '资料齐全', lab: 12, exclusion: 'absent' },
  { id: 'DEMO-02', label: '有明确排除证据', lab: 12, exclusion: 'present' },
  { id: 'DEMO-03', label: '检验值缺失', lab: null, exclusion: 'absent' },
  { id: 'DEMO-04', label: '病史未记录', lab: 12, exclusion: 'unrecorded' }
].map(Object.freeze))
export const supplementalEvidence = Object.freeze({ id: 'DEMO-DOC-04-FOLLOWUP', type: '后续评估记录', date: '2026-11-12', location: '第 1 页 · 复核段落', excerpt: '后续评估明确记载：未见排除项 B。' })
const evidence = (id, type, date, location, excerpt) => ({ id, type, date, location, excerpt })
export function evaluateDemoCase(item, confirmed = false) {
  const lab = item.lab == null
    ? { clause: 'INC-01', text: '检验项 A ≥ 10 演示单位', result: '待复核', value: '未记录', reason: '缺少检验值', evidence: null }
    : { clause: 'INC-01', text: '检验项 A ≥ 10 演示单位', result: item.lab >= 10 ? '支持该条款' : '不支持该条款', value: `A = ${item.lab} 演示单位`, reason: item.lab >= 10 ? '记录值达到示例下限' : '记录值低于示例下限', evidence: evidence(`DEMO-LAB-${item.id}`, '合成检验报告', '2026-11-10', '第 1 页 · 检验结果', `检验项 A：${item.lab} 演示单位。`) }
  const effectiveB = item.exclusion === 'unrecorded' && confirmed ? 'absent' : item.exclusion
  const b = effectiveB === 'unrecorded'
    ? { clause: 'EXC-01', text: '排除项 B：存在时触发排除', result: '待复核', value: '未记录', reason: '评估记录未填写此项', evidence: null }
    : { clause: 'EXC-01', text: '排除项 B：存在时触发排除', result: effectiveB === 'present' ? '不支持该条款' : '支持该条款', value: effectiveB === 'present' ? '触发排除' : '未触发排除', reason: effectiveB === 'present' ? '评估记录明确记载存在 B' : '评估记录明确记载未见 B', evidence: item.exclusion === 'unrecorded' ? supplementalEvidence : evidence(`DEMO-ASSESS-${item.id}`, '合成评估记录', '2026-11-11', '第 2 页 · 病史评估', effectiveB === 'present' ? '评估记录：明确存在排除项 B。' : '评估记录：明确未见排除项 B。') }
  const clauses = [lab, b]
  const summary = clauses.some(c => c.result === '不支持该条款') ? '发现示例规则冲突' : clauses.some(c => c.result === '待复核') ? '待复核' : '未发现示例规则冲突'
  return { clauses, summary }
}
