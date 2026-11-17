/**
 * 方案与研究设计 —— 版本历史（jack 2026-10-21 新增）
 *
 * ## 为什么单独一个文件
 * 「方案与研究设计」页面同时管两类东西：
 *   ① **方案文档**（方案/IB/CRF/ICF/SAP…，有 version 字段但只有一个当前版本在列表里）
 *   ② **分组与随机化设计**（groupDesign.js 的配置，原来完全无版本痕迹）
 * 两边都需要「查看版本历史 + 历史对比」，所以版本模型抽到这里共用 ✓
 *
 * ## 快照口径
 * 每次保存设计/上传文档，把**改动前的那份**压栈成历史版本 ✓
 * —— 历史版本是"当时的样子"，不是"和现在的差" ✓（对比时再按 key 逐项 diff ✓）
 *
 * ⚠️ 原型内存态（reactive）：刷新页面回到种子数据 ✓
 *    真实系统应由后端版本表 + 审计承载 ✓
 */
import { reactive } from 'vue'

/**
 * 方案文档版本历史
 * key = 文档 id；value = 版本数组（新→旧）
 * 每个版本：version / size / owner / updated / status / stage / remark / files(内容快照摘要)
 */
/**
 * 🔴 每个版本都带 `content`（文件正文快照）✓
 *    正文是**分节多行文本**，差异严格对齐 `changed` 说明 —— 这样"文件内容对比"
 *    展示的是真实改了哪几段，而不是假的字节差 ✓
 *    （原型没有真实 PDF 内容，这里用结构化文本充当正文，足以支撑"内容级对比"演示 ✓）
 */
export const docVersionHistory = reactive({
  1: [
    {
      version: 'V3.2', size: '4.8 MB', owner: '赵某', updated: '2026-08-28 14:33', status: '生效', stage: '申办方已确认', changed: ['修改入排标准 3 条', '新增 AE 分级表'], by: '赵某',
      content: `1. 研究背景与目的
评价 CT-101 在晚期实体瘤试验参与者中的安全性和耐受性，确定最大耐受剂量（MTD）。
2. 入选标准
（1）年龄 18–75 岁，性别不限；（2）经组织学/细胞学确诊的晚期实体瘤；（3）ECOG 评分 0–2；（4）至少一处可测量病灶。
3. 排除标准
（1）既往接受过 CT-101 同类靶向治疗；（2）未控制的中重度心功能不全；（3）活动性中枢神经系统转移；（4）妊娠或哺乳期。
4. 给药方案
每 21 天为一个周期；第 1–14 天每日给药，第 15–21 天停药观察。
5. 安全性评价
按 CTCAE 5.0 记录不良事件，新增 AE 分级表：1 级轻度、2 级中度、3 级重度、4 级危及生命、5 级死亡。
6. 统计分析
采用描述性统计，计划入组 30 例。
7. 知情同意
须在筛选前完成签署，并留存伦理委员会备案版本。`
    },
    {
      version: 'V3.1', size: '4.6 MB', owner: '赵某', updated: '2026-08-11 09:40', status: '生效', stage: '申办方已确认', changed: ['修正给药周期描述'], by: '赵某',
      content: `1. 研究背景与目的
评价 CT-101 在晚期实体瘤试验参与者中的安全性和耐受性，确定最大耐受剂量（MTD）。
2. 入选标准
（1）年龄 18–70 岁，性别不限；（2）经病理确诊的晚期实体瘤；（3）ECOG 评分 0–1。
3. 排除标准
（1）既往接受过同类靶向治疗；（2）严重心功能不全。
4. 给药方案
每 21 天为一个周期；第 1–14 天每日给药，第 15–21 天停药观察（修正周期描述，明确停药窗）。
5. 安全性评价
按 CTCAE 4.03 记录不良事件。
6. 统计分析
采用描述性统计，计划入组 30 例。
7. 知情同意
须在筛选前完成签署，并留存伦理委员会备案版本。`
    },
    {
      version: 'V3.0', size: '4.5 MB', owner: '赵某', updated: '2026-07-22 11:05', status: '生效', stage: '申办方已确认', changed: ['按伦理意见修订知情同意流程'], by: '赵某',
      content: `1. 研究背景与目的
评价 CT-101 在晚期实体瘤试验参与者中的安全性和耐受性，确定最大耐受剂量（MTD）。
2. 入选标准
（1）年龄 18–70 岁，性别不限；（2）经病理确诊的晚期实体瘤；（3）ECOG 评分 0–1。
3. 排除标准
（1）既往接受过同类靶向治疗；（2）严重心功能不全。
4. 给药方案
每 21 天为一个周期，连续给药 14 天后停药 7 天。
5. 安全性评价
按 CTCAE 4.03 记录不良事件。
6. 统计分析
采用描述性统计，计划入组 30 例。
7. 知情同意
按伦理意见修订知情同意流程：须在筛选前完成签署，并留存伦理委员会备案版本。`
    },
    {
      version: 'V2.0', size: '4.2 MB', owner: '钱某', updated: '2026-07-01 10:00', status: '已归档', stage: '历史版本', changed: ['修订统计方法'], by: '钱某',
      content: `1. 研究背景与目的
评价 CT-101 在晚期实体瘤试验参与者中的安全性和耐受性，确定最大耐受剂量（MTD）。
2. 入选标准
（1）年龄 18–70 岁，性别不限；（2）经病理确诊的晚期实体瘤；（3）ECOG 评分 0–1。
3. 排除标准
（1）既往接受过同类靶向治疗；（2）严重心功能不全。
4. 给药方案
每 21 天为一个周期，连续给药 14 天后停药 7 天。
5. 安全性评价
按 CTCAE 4.03 记录不良事件。
6. 统计分析
修订统计方法：采用描述性统计，计划入组 30 例。`
    }
  ],
  2: [
    {
      version: 'V5.0', size: '8.2 MB', owner: '褚某', updated: '2026-08-20 09:16', status: '生效', stage: '申办方已确认', changed: ['更新药理毒理数据'], by: '褚某',
      content: `1. 药物概述
CT-101 为小分子酪氨酸激酶抑制剂。
2. 药理作用
选择性抑制 VEGFR/PDGFR 信号通路。
3. 毒理研究
更新长期给药毒理数据：26 周大鼠试验中未见新的靶器官毒性；犬 13 周试验显示可逆性心肌改变。
4. 药物相互作用
与强效 CYP3A4 抑制剂合用时暴露量增加 1.8 倍（基于新一批临床数据修订）。`
    },
    {
      version: 'V4.3', size: '8.0 MB', owner: '褚某', updated: '2026-08-02 15:20', status: '生效', stage: '申办方已确认', changed: ['补充药物相互作用章节'], by: '褚某',
      content: `1. 药物概述
CT-101 为小分子酪氨酸激酶抑制剂。
2. 药理作用
选择性抑制 VEGFR/PDGFR 信号通路。
3. 毒理研究
临床前毒理提示主要靶器官为肝脏与甲状腺。
4. 药物相互作用
（V4.3 新增）与强效 CYP3A4 抑制剂合用时暴露量增加 2.1 倍，须调整剂量。`
    }
  ],
  6: [
    {
      version: 'V2.0', size: '1.5 MB', owner: '统计师', updated: '2026-07-15 14:30', status: '待审核', stage: '统计审核中', changed: ['主要终点定义澄清'], by: '统计师',
      content: `1. 分析人群
全分析集（FAS）与符合方案集（PPS）。
2. 主要终点
客观缓解率（ORR），依据 RECIST 1.1 由独立影像评估委员会（IRC）盲态复核确认。
3. 样本量
基于两样本率比较（α=0.05，power=80%），估算每组需 64 例，共 128 例。
4. 统计方法
采用卡方检验比较组间 ORR。`
    },
    {
      version: 'V1.2', size: '1.4 MB', owner: '统计师', updated: '2026-06-30 10:12', status: '已归档', stage: '历史版本', changed: ['修正样本量估算'], by: '统计师',
      content: `1. 分析人群
全分析集（FAS）与符合方案集（PPS）。
2. 主要终点
客观缓解率（ORR）。
3. 样本量
基于两样本率比较（α=0.05，power=80%），估算每组需 64 例，共 128 例（较初稿上调）。
4. 统计方法
采用卡方检验比较组间 ORR。`
    },
    {
      version: 'V1.0', size: '1.3 MB', owner: '统计师', updated: '2026-06-20 09:00', status: '已归档', stage: '历史版本', changed: ['初稿'], by: '统计师',
      content: `1. 分析人群
全分析集（FAS）与符合方案集（PPS）。
2. 主要终点
客观缓解率（ORR）。
3. 样本量
基于历史数据估算，计划入组 120 例。
4. 统计方法
采用卡方检验比较组间 ORR。`
    }
  ]
})

/** 取某文档的版本历史（新→旧；没有则返回空数组 ✓） */
export function docVersionsOf(docId) {
  return docVersionHistory[docId] || []
}

/** 新上传/新保存文档：把当前版本压进历史 */
export function pushDocVersion(docId, snapshot) {
  if (!docVersionHistory[docId]) docVersionHistory[docId] = []
  // 🔴 新版本取代回滚状态 ⇒ 清旧「已回滚至此」标记
  docVersionHistory[docId].forEach(v => { v.rollbackTo = false })
  docVersionHistory[docId].unshift(snapshot)
}

/**
 * 分组与随机化设计的版本历史
 * key = projectNo；value = 版本数组（新→旧）
 * 每个版本存**完整设计快照**（arms 深拷贝 ✓ 不然历史会被后续编辑改掉 ✗）
 */
export const designVersionHistory = reactive({
  'CTMS-2026-001': [
    {
      version: 'V1.2', savedAt: '2026-08-30 16:10', by: '赵某', changed: '调整 100mg 组计划例数 12 → 14',
      design: {
        designType: '单臂剂量爬坡',
        arms: [
          { name: 'CT-101 50mg', type: '剂量组', planned: 6, ratio: 1, note: '起始剂量组' },
          { name: 'CT-101 100mg', type: '剂量组', planned: 14, ratio: 1, note: '' },
          { name: 'CT-101 150mg', type: '剂量组', planned: 12, ratio: 1, note: '' }
        ],
        randomization: '非随机（单臂/剂量爬坡）', blinding: '开放', unblinding: '不适用', note: 'Ⅰ 期剂量爬坡，采用 3+3 设计，开放标签'
      }
    },
    {
      version: 'V1.1', savedAt: '2026-07-05 10:22', by: '钱某', changed: '补充 150mg 剂量组',
      design: {
        designType: '单臂剂量爬坡',
        arms: [
          { name: 'CT-101 50mg', type: '剂量组', planned: 6, ratio: 1, note: '起始剂量组' },
          { name: 'CT-101 100mg', type: '剂量组', planned: 12, ratio: 1, note: '' }
        ],
        randomization: '非随机（单臂/剂量爬坡）', blinding: '开放', unblinding: '不适用', note: 'Ⅰ 期剂量爬坡，采用 3+3 设计'
      }
    },
    {
      version: 'V1.0', savedAt: '2026-06-16 09:05', by: '钱某', changed: '初稿',
      design: {
        designType: '单臂剂量爬坡',
        arms: [{ name: 'CT-101 50mg', type: '剂量组', planned: 6, ratio: 1, note: '起始剂量组' }],
        randomization: '非随机（单臂/剂量爬坡）', blinding: '开放', unblinding: '不适用', note: 'Ⅰ 期剂量爬坡'
      }
    }
  ],
  'CTMS-2026-002': [
    {
      version: 'V2.1', savedAt: '2026-09-02 11:30', by: '赵某', changed: '对照组例数 70 → 75',
      design: {
        designType: '随机双盲对照',
        arms: [
          { name: '试验组（ABX-102 联合标准治疗）', type: '试验组', planned: 140, ratio: 2, note: '' },
          { name: '对照组（安慰剂联合标准治疗）', type: '对照组', planned: 75, ratio: 1, note: '' }
        ],
        randomization: '中央随机（分层区组随机）',
        blinding: '双盲',
        unblinding: '紧急揭盲由研究者提出，机构办确认后执行；锁库后按流程揭盲',
        note: '分层因素：年龄、基线评分'
      }
    },
    {
      version: 'V2.0', savedAt: '2026-08-27 09:15', by: '赵某', changed: '初稿',
      design: {
        designType: '随机双盲对照',
        arms: [
          { name: '试验组（ABX-102 联合标准治疗）', type: '试验组', planned: 140, ratio: 2, note: '' },
          { name: '对照组（安慰剂联合标准治疗）', type: '对照组', planned: 70, ratio: 1, note: '' }
        ],
        randomization: '中央随机（分层区组随机）',
        blinding: '双盲',
        unblinding: '紧急揭盲由研究者提出，机构办确认后执行；锁库后按流程揭盲',
        note: '分层因素：年龄、基线评分'
      }
    }
  ]
})

/** 取某项目的设计版本历史（新→旧） */
export function designVersionsOf(projectNo) {
  return designVersionHistory[projectNo] || []
}

/** 把当前设计压栈为历史版本（保存前调用 ✓） */
export function pushDesignVersion(projectNo, snapshot) {
  if (!designVersionHistory[projectNo]) designVersionHistory[projectNo] = []
  // 🔴 新版本取代回滚状态 ⇒ 清旧「已回滚至此」标记
  designVersionHistory[projectNo].forEach(v => { v.rollbackTo = false })
  designVersionHistory[projectNo].unshift(snapshot)
}

/**
 * 设计快照 → 可对比的字段行（**对比的核心**）
 *
 * 把两份设计按同一组 key 摊平成 [{ key, label, old, next }]，
 * old/next 是 `{ text, dirty }` —— dirty 标记这一行是否变化 ✓
 * 这样 UI 只要渲染三列（字段 / 旧值 / 新值）并高亮 dirty 行 ✓
 */
export function diffDesigns(oldD, nextD) {
  const a = oldD || {}
  const b = nextD || {}
  const rows = []

  const scalar = (key, label, fmt) => {
    const v1 = a[key]
    const v2 = b[key]
    const t1 = fmt ? fmt(v1) : String(v1 ?? '—')
    const t2 = fmt ? fmt(v2) : String(v2 ?? '—')
    rows.push({ key, label, old: t1, next: t2, dirty: t1 !== t2 })
  }

  scalar('designType', '设计类型')
  scalar('randomization', '随机化方式')
  scalar('blinding', '盲态类型')
  scalar('unblinding', '揭盲规则')
  scalar('note', '备注')

  const arms1 = Array.isArray(a.arms) ? a.arms : []
  const arms2 = Array.isArray(b.arms) ? b.arms : []
  const max = Math.max(arms1.length, arms2.length)
  for (let i = 0; i < max; i++) {
    const x = arms1[i]
    const y = arms2[i]
    const tx = x ? `${x.name}（${x.type}，${Number(x.planned) || 0} 例${x.note ? '，' + x.note : ''}）` : '—'
    const ty = y ? `${y.name}（${y.type}，${Number(y.planned) || 0} 例${y.note ? '，' + y.note : ''}）` : '—'
    rows.push({ key: 'arm' + i, label: `组别 ${i + 1}`, old: tx, next: ty, dirty: tx !== ty })
  }

  const total = (d) => (Array.isArray(d.arms) ? d.arms : []).reduce((s, x) => s + (Number(x.planned) || 0), 0)
  const t1 = String(total(a))
  const t2 = String(total(b))
  rows.push({ key: 'total', label: '计划例数合计', old: t1, next: t2, dirty: t1 !== t2 })

  return rows
}

/** Recover legacy seed content only from one snapshot with the same version and timestamp. */
export function matchingDocumentSnapshotContent(document, history) {
  if (typeof document?.content === 'string' && document.content.length) return document.content
  if (!document?.version || !document?.updated) return null
  const matches = history.filter(snapshot => snapshot?.version === document.version && snapshot?.updated === document.updated)
  return matches.length === 1 && typeof matches[0].content === 'string' && matches[0].content.length ? matches[0].content : null
}

export function sameDocumentVersion(a, b) {
  return ['version', 'updated', 'size', 'owner', 'status', 'stage', 'content'].every(key => String(a?.[key] || '') === String(b?.[key] || ''))
}

/** Include the current document and every retained snapshot without hiding the former latest version. */
export function documentVersionChoices(document, history) {
  const current = { version: document.version || '', updated: document.updated || '', size: document.size || '', owner: document.owner || '', status: document.status || '', stage: document.stage || '', content: document.content ?? null, changed: ['当前文档'] }
  const seen = new Set()
  return [current, ...history].filter(version => {
    const key = JSON.stringify(['version', 'updated', 'size', 'owner', 'status', 'stage', 'content'].map(field => version[field] || ''))
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Save the current state if it is not already represented by a retained snapshot. */
export function retainCurrentDocumentVersion(docId, document) {
  const current = { version: document.version || '', updated: document.updated || '', size: document.size || '', owner: document.owner || '', status: document.status || '', stage: document.stage || '', content: document.content || '' }
  const history = docVersionsOf(docId)
  if (history.some(snapshot => sameDocumentVersion(snapshot, current))) return false
  pushDocVersion(docId, { ...current, changed: ['回滚前快照'], by: document.owner || '未记录' })
  return true
}
