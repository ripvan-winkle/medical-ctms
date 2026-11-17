import { ref } from 'vue'
import { samples } from './sampleManagement.js'
// Session-only mock shared by the inventory and custody views.
export const sampleStore = ref(samples.map(sample => ({ ...sample, custody: (sample.custody || []).map(item => ({ ...item })) })))

export const sampleDisposalCandidates = ref([
  { id: 'SP-2026-0011', subjectNo: 'S-10555', maskedName: '马**', type: '血清', reason: '筛选失败', suggestion: '返还', basis: '方案约定：筛选失败样本返还试验参与者所属医院', expiry: '2029-10-01' },
  { id: 'SP-2026-0012', subjectNo: 'S-10561', maskedName: '黄**', type: 'DNA', reason: '试验参与者撤回知情同意', suggestion: '销毁', basis: '《细则》第九条：尊重提供者权益，撤回同意后不得继续使用', expiry: '2031-10-01' },
  { id: 'SP-2026-0013', subjectNo: 'S-10482', maskedName: '张**', type: '血浆', reason: '检测完成且超过保存期', suggestion: '销毁', basis: '方案约定保存期 3 年，到期后销毁', expiry: '2026-09-03' }
])
