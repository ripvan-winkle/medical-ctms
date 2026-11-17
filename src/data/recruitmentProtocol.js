/**
 * 项目外招募方案 —— **共享数据源**（2026-10-27）
 *
 * ## 为什么要有这个文件
 * 「方案信息」「纳排标准维护」「患者筛选工作台」三处都要读同一份方案列表。
 * 原来三处各自 `JSON.parse(localStorage)`，但只有方案信息页带了样例兜底
 * ⇒ 另外两处没存过 localStorage 时读到空数组
 * ⇒ 筛选页显示「尚未维护任何项目外方案」，明明方案信息里有两套 ✗
 *
 * 现在统一走这里：**没存过就用样例兜底**，三处口径完全一致。
 */
import { ref } from 'vue'

const KEY = 'ctms_recruit_standalone_protocol'

/**
 * 样例方案（多套）
 * 项目外招募没有项目上下文，首次进来必然是空的；空页面既看不出该有什么，
 * 也没法演示，所以给样例 —— 可编辑、可删除，不是写死数据。
 */
export const SAMPLE_PROTOS = [
  {
    id: 'p-lp012',
    protocolNo: 'LP-2026-012',
    title: '某单抗联合化疗治疗晚期实体瘤的随机对照研究',
    indication: '晚期实体瘤',
    phase: 'II 期',
    planned: 120,
    inclusion: '1. 年龄 18~75 岁，男女不限\n2. 组织学或细胞学确诊的晚期实体瘤\n3. 至少一个可测量病灶（RECIST 1.1）\n4. 主要器官功能良好',
    exclusion: '1. 既往接受过同类靶点治疗\n2. 妊娠期或哺乳期女性\n3. 首次给药前 4 周内参加其他临床试验\n4. 活动性感染需静脉抗感染治疗',
    fileName: 'LP-2026-012_方案_V2.0.pdf',
    updatedAt: '2026-10-20 10:12',
    by: '钱某'
  },
  {
    id: 'p-lp015',
    protocolNo: 'LP-2026-015',
    title: '某疫苗健康志愿者免疫原性与安全性研究',
    indication: '健康志愿者',
    phase: 'I 期',
    planned: 80,
    inclusion: '1. 年龄 18~55 岁\n2. 无重大基础疾病\n3. BMI 18.5~30\n4. 自愿签署知情同意',
    exclusion: '1. 妊娠或哺乳期\n2. 对疫苗成分过敏\n3. 免疫缺陷或长期使用免疫抑制剂',
    fileName: 'LP-2026-015_方案_V1.0.pdf',
    updatedAt: '2026-10-18 09:30',
    by: '钱某'
  }
]

/** 读一次：存过就用存的，没存过/存坏了用样例兜底 */
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (Array.isArray(v)) return v
  } catch { /* ignore */ }
  return SAMPLE_PROTOS.map(p => ({ ...p }))
}

/** 模块级单例：三处页面读同一个 ref，改一处别处立刻同步 */
export const standaloneProtos = ref(load())

export function persistProtos() {
  try { localStorage.setItem(KEY, JSON.stringify(standaloneProtos.value)); return true } catch { return false }
}

/** 按 id 取方案；id 无效时回落第一套（保证「默认选中一个」） */
export function protoById(id) {
  return standaloneProtos.value.find(p => p.id === id) || standaloneProtos.value[0] || null
}

/** 默认选中的方案 id */
export function defaultProtoId() {
  return standaloneProtos.value[0]?.id || ''
}
