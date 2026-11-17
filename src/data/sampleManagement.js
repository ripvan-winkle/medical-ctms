import { reactive } from 'vue'

/**
 * 生物样本管理（Mock）
 *
 * 法规依据：《中华人民共和国人类遗传资源管理条例实施细则》
 *          （科学技术部令第 21 号，2023-07-01 施行）+ 《生物安全法》+ GCP(2020)
 *
 * 本模块围绕法规的四个抓手设计：
 *   ① 来源合法 + 知情同意（第八、九条）
 *   ② 采集 / 保藏许可的适用性判定（第二十七、二十八条）
 *   ③ 国际合作备案与信息对外提供报告 / 安全审查（第三十二、三十六、三十七条）
 *   ④ 全流程可追溯 + 剩余样本处置（第十五、五十六条）
 */

export const SAMPLE_TYPES = ['全血', '血清', '血浆', '尿液', '组织(FFPE)', '组织(新鲜)', 'DNA', 'RNA', 'PBMC']
export const STORAGE_CONDITIONS = ['-80℃', '-20℃', '2~8℃', '-196℃(液氮)']
export const SAMPLE_STATUS = ['在库', '已出库', '运输中', '已接收', '已销毁', '已返还']

/** 样本台账 */
export const samples = [
  {
    id: 'SP-2026-0001', subjectNo: 'S001-018', maskedName: '张**', visit: '筛选期 V1', type: '全血', volume: '4 mL',
    collectedAt: '2026-09-03 08:20', collectedBy: '示例受试者020(CRC)', site: '京**临床中心', status: '在库',
    condition: '-80℃', location: '-80℃冰箱 A-03', box: 'BOX-012', position: 'C5',
    processed: true, processedAt: '2026-09-03 10:05', processNote: '2h 内离心分装（符合方案时间窗）',
    purpose: 'PK 血药浓度检测', expiry: '2029-09-03', hgrc: '临床试验豁免采集许可',
    dataSource: '接口自动回传',
    custody: [
      { time: '2026-09-03 08:20', action: '采集', operator: '示例受试者020(CRC)', place: '京**临床中心 门诊采血室', note: '4 mL EDTA 抗凝管' },
      { time: '2026-09-03 10:05', action: '离心分装', operator: '王某(检验)', place: '中心实验室', note: '分出 2 管血浆' },
      { time: '2026-09-03 10:40', action: '入库', operator: '样本库管理员', place: '-80℃冰箱 A-03', note: 'BOX-012 C5' }
    ]
  },
  {
    id: 'SP-2026-0002', subjectNo: 'S001-019', maskedName: '李**', visit: '筛选期 V1', type: '组织(FFPE)', volume: '1 块',
    collectedAt: '2026-09-04 09:10', collectedBy: '周某(病理)', site: '申**临床中心', status: '已出库',
    condition: '2~8℃', location: '常温暂存柜 B-01', box: 'BOX-021', position: 'A1',
    processed: true, processedAt: '2026-09-04 15:30', processNote: '蜡块切片 5 张',
    purpose: '中心病理复核 + 基因检测', expiry: '2036-09-04', hgrc: '临床试验豁免采集许可',
    dataSource: '接口自动回传',
    custody: [
      { time: '2026-09-04 09:10', action: '采集', operator: '周某(病理)', place: '申**临床中心 病理科', note: '手术标本蜡块' },
      { time: '2026-09-04 15:30', action: '切片', operator: '病理技师', place: '病理科', note: '5 张 4μm 切片' },
      { time: '2026-09-10 09:00', action: '出库', operator: '样本库管理员', place: '常温暂存柜 B-01', note: '冷链转运至中心实验室' }
    ]
  },
  {
    id: 'SP-2026-0003', subjectNo: 'S001-020', maskedName: '王*', visit: 'C1D1 给药前', type: '血清', volume: '3 mL',
    collectedAt: '2026-09-08 07:50', collectedBy: '示例受试者020(CRC)', site: '广州**一院', status: '在库',
    condition: '-80℃', location: '-80℃冰箱 A-01', box: 'BOX-005', position: 'A3',
    processed: true, processedAt: '2026-09-08 09:20', processNote: '1.5h 内离心',
    purpose: '免疫原性检测', expiry: '2029-09-08', hgrc: '临床试验豁免采集许可',
    dataSource: '扫码登记', custody: []
  },
  {
    id: 'SP-2026-0004', subjectNo: 'S001-028', maskedName: '何**', visit: '筛选期 V1', type: 'DNA', volume: '2 μg',
    collectedAt: '2026-09-05 10:30', collectedBy: '赵某(CRC)', site: '江**临床中心', status: '已接收',
    condition: '-20℃', location: '-20℃冰箱 C-02', box: 'BOX-033', position: 'D2',
    processed: true, processedAt: '2026-09-06 11:00', processNote: 'Qubit 定量 2.4 μg，A260/280 1.86',
    purpose: '全外显子组测序（WES）', expiry: '2031-09-05', hgrc: 'WES 计入 500 例阈值',
    dataSource: '接口自动回传',
    custody: [
      { time: '2026-09-05 10:30', action: '采集', operator: '赵某(CRC)', place: '江**临床中心', note: '外周血 5 mL' },
      { time: '2026-09-06 11:00', action: '提取 DNA', operator: '中心实验室', place: '中心实验室', note: '2.4 μg' },
      { time: '2026-09-07 14:00', action: '转运', operator: '冷链承运商', place: '武汉→上海', note: '干冰 -70℃ 全程记录' },
      { time: '2026-09-08 09:30', action: '接收', operator: '中心实验室', place: '中心实验室', note: '温度记录正常，签收' }
    ]
  },
  {
    id: 'SP-2026-0005', subjectNo: 'S001-022', maskedName: '陈**', visit: 'C2D1', type: '血浆', volume: '2 mL',
    collectedAt: '2026-09-11 08:05', collectedBy: '示例受试者020(CRC)', site: '金陵临床中心', status: '在库',
    condition: '-80℃', location: '-80℃冰箱 A-02', box: 'BOX-009', position: 'B4',
    processed: true, processedAt: '2026-09-11 09:40', processNote: '2h 内离心分装',
    purpose: 'PK 血药浓度检测', expiry: '2029-09-11', hgrc: '临床试验豁免采集许可',
    dataSource: '手工录入', custody: []
  },
  {
    id: 'SP-2026-0006', subjectNo: 'S001-021', maskedName: '赵**', visit: '筛选期 V1', type: '尿液', volume: '10 mL',
    collectedAt: '2026-09-12 09:00', collectedBy: '赵某(CRC)', site: '京**临床中心', status: '已销毁',
    condition: '-80℃', location: '—', box: '—', position: '—',
    processed: false, processedAt: '', processNote: '试验参与者撤回知情同意，样本按规程销毁',
    purpose: '（已终止）', expiry: '—', hgrc: '撤回同意后销毁',
    dataSource: '接口自动回传',
    custody: [
      { time: '2026-09-12 09:00', action: '采集', operator: '赵某(CRC)', place: '京**临床中心', note: '10 mL 中段尿' },
      { time: '2026-09-14 10:20', action: '销毁', operator: '样本库管理员', place: '医疗废物处置', note: '试验参与者撤回知情同意，2 人见证销毁并留痕' }
    ]
  },
  {
    id: 'SP-2026-0007', subjectNo: 'S001-025', maskedName: '孙**', visit: '筛选期 V1', type: 'PBMC', volume: '1×10⁷',
    collectedAt: '2026-09-13 08:40', collectedBy: '周某(CRC)', site: '之**附属临床中心', status: '运输中',
    condition: '-196℃(液氮)', location: '液氮罐 LN-01', box: 'CRYO-004', position: 'R2-07',
    processed: true, processedAt: '2026-09-13 12:30', processNote: 'Ficoll 分离，程序降温',
    purpose: '免疫功能分析', expiry: '2031-09-13', hgrc: '临床试验豁免采集许可',
    dataSource: '扫码登记',
    custody: [
      { time: '2026-09-13 08:40', action: '采集', operator: '周某(CRC)', place: '之**附属临床中心', note: '肝素抗凝 8 mL' },
      { time: '2026-09-13 12:30', action: '分离冻存', operator: '中心实验室', place: '中心实验室', note: '程序降温至 -80℃ 后转液氮' },
      { time: '2026-09-16 08:00', action: '出库转运', operator: '冷链承运商', place: '杭州→上海', note: '液氮干式运输罐，温度记录仪随行' }
    ]
  },
  {
    id: 'SP-2026-0008', subjectNo: 'S001-024', maskedName: '周**', visit: '筛选期 V1', type: '血清', volume: '3 mL',
    collectedAt: '2026-09-15 09:30', collectedBy: '示例受试者020(CRC)', site: '长安临床中心', status: '在库',
    condition: '-80℃', location: '-80℃冰箱 A-03', box: 'BOX-014', position: 'E6',
    processed: true, processedAt: '2026-09-15 11:10', processNote: '离心 3000rpm 10min',
    purpose: '生化指标检测', expiry: '2029-09-15', hgrc: '临床试验豁免采集许可',
    dataSource: '接口自动回传', custody: []
  },
  {
    id: 'SP-2026-0009', subjectNo: 'S001-026', maskedName: '吴**', visit: 'C1D1', type: 'RNA', volume: '1 μg',
    collectedAt: '2026-09-16 10:00', collectedBy: '赵某(CRC)', site: '海河临床中心', status: '在库',
    condition: '-80℃', location: '-80℃冰箱 A-04', box: 'BOX-017', position: 'A2',
    processed: true, processedAt: '2026-09-16 14:20', processNote: 'RIN 8.6，符合测序要求',
    purpose: '转录组分析', expiry: '2027-09-16', hgrc: '临床试验豁免采集许可',
    dataSource: 'Excel 导入', custody: []
  },
  {
    id: 'SP-2026-0010', subjectNo: 'S001-027', maskedName: '郑**', visit: '筛选期 V1', type: '全血', volume: '4 mL',
    collectedAt: '2026-09-16 08:15', collectedBy: '周某(CRC)', site: '泉城临床中心', status: '已返还',
    condition: '—', location: '—', box: '—', position: '—',
    processed: false, processedAt: '', processNote: '筛选失败，剩余样本按方案返还试验参与者所属医院处置',
    purpose: '（已终止）', expiry: '—', hgrc: '筛选失败返还',
    dataSource: '手工录入',
    custody: [
      { time: '2026-09-16 08:15', action: '采集', operator: '周某(CRC)', place: '泉城临床中心', note: '4 mL' },
      { time: '2026-09-17 15:00', action: '返还', operator: '样本库管理员', place: '泉城临床中心', note: '筛选失败，剩余样本返还并签收' }
    ]
  }
]

/**
 * 样本流转操作定义
 * 现实架构：实物操作在样本库/LIMS 侧由**扫码**驱动，接口自动回传 CTMS；
 * 无接口的中心由 CRC **手工录入**兜底。CTMS 只做留痕与合规视图，不管理实物。
 */
export const FLOW_OPERATIONS = [
  { key: 'store', label: '入库', from: ['已采集', '已接收'], to: '在库', icon: 'Box' },
  { key: 'out', label: '出库', from: ['在库'], to: '已出库', icon: 'Upload' },
  { key: 'transfer', label: '转运', from: ['已出库'], to: '运输中', icon: 'Van' },
  { key: 'receive', label: '接收', from: ['运输中'], to: '已接收', icon: 'Download' }
]

/** 数据来源（记录怎么进到 CTMS 的） */
export const DATA_SOURCES = ['接口自动回传', '扫码登记', '手工录入', 'Excel 导入']

/** 数据接入状态（概览用）——回答"自动对接还是手工录入" */
export const dataIngestion = [
  { name: '样本库 LIMS 接口', desc: 'HL7 v2 / REST 自动回传采集、入库、出库', records: 9860, auto: true, status: '正常', lastSync: '2026-09-18 06:00' },
  { name: 'LIS 检验系统', desc: '检验完成自动关联样本', records: 1842, auto: true, status: '正常', lastSync: '2026-09-18 05:40' },
  { name: '扫码登记（护士站）', desc: '采集时扫码登记，CTMS 接收条码事件', records: 642, auto: true, status: '正常', lastSync: '2026-09-17 18:20' },
  { name: '手工录入 / Excel 导入', desc: '无接口的分中心由 CRC 手工登记', records: 142, auto: false, status: '需关注', lastSync: '2026-09-16 11:05' }
]

/**
 * 人类遗传资源合规清单
 * 每条标注法规条款依据，供稽查与监督检查追溯。
 */
export const complianceItems = reactive([
  { id: 'C1', title: '伦理审查（须经已备案的伦理委员会）', basis: '细则 第八条', status: '已通过', owner: '伦理办公室', due: '', detail: '2026-04-28 获批 · 批件号 2026-EC-0173；年度跟踪审查已安排' },
  { id: 'C2', title: '书面知情同意（含样本采集、保存与未来使用）', basis: '细则 第九条', owner: '研究护士', status: '已完成', due: '', detail: 'ICF V2.0 含生物样本采集、保存、二次利用与撤回条款' },
  { id: 'C3', title: '人类遗传资源采集行政许可', basis: '细则 第二十七条', owner: '申办方', status: '无需申请', due: '', detail: '为取得药品上市许可的临床试验涉及的采集活动不适用采集许可（第二十七条第三款）；若纳入大规模人群研究且 >3000 例，则须申请' },
  { id: 'C4', title: '人类遗传资源保藏行政许可', basis: '细则 第二十八条', owner: '样本库', status: '需评估', due: '2026-10-31', detail: '实验室检测后按方案约定的临时存储不属于保藏活动；若超出方案约定长期保存或对外提供基础平台，须申请保藏许可' },
  { id: 'C5', title: '国际合作临床试验备案', basis: '细则 第三十二条', owner: '申办方', status: '待备案', due: '2026-10-15', detail: '涉及外方申办方、不涉及材料出境 → 无需批准，但开展前须向科技部备案（多中心不得拆分申请）' },
  { id: 'C6', title: '探索性研究部分的国际科学研究合作许可', basis: '细则 第三十二条第二款', owner: '申办方', status: '需申请', due: '2026-10-31', detail: '本试验含探索性研究（转录组 / 免疫功能分析），须申请人类遗传资源国际科学研究合作行政许可' },
  { id: 'C7', title: '人类遗传资源信息对外提供事先报告 + 信息备份', basis: '细则 第三十六条', owner: '数据管理', status: '未触发', due: '', detail: '当前未向境外提供或开放使用人类遗传资源信息；如发生须事先报告并提交备份' },
  { id: 'C8', title: '对外提供安全审查（>500 例外显子组/基因组）', basis: '细则 第三十七条', owner: '数据管理', status: '关注', due: '', detail: 'WES 已入库 486 例，接近 500 例阈值；达到阈值且对外提供时须通过科技部安全审查' },
  { id: 'C9', title: '合作研究情况报告（届满后 6 个月内共同提交）', basis: '细则 第三十五条', owner: '申办方', status: '待办', due: '', detail: '取得许可或完成备案的合作双方，应在有效期届满后 6 个月内共同提交，含资源使用处置情况' },
  { id: 'C10', title: '剩余样本处置与来源合法性留痕', basis: '细则 第五十六条', owner: '样本库', status: '进行中', due: '', detail: '剩余材料处置属监督检查事项；销毁/返还须 2 人见证并留痕，接受科技部及省级科技行政部门检查' },
  { id: 'C11', title: '保藏单位年度报告（每年 1 月 31 日前）', basis: '细则 第三十条', owner: '样本库', status: '不适用', due: '', detail: '仅取得保藏许可的单位需提交；本中心当前为方案约定临时存储，不适用' }
])

/**
 * 人类遗传资源信息对外提供（第三十六条 事先报告 / 第三十七条 安全审查）
 */
export const exportRequests = [
  {
    id: 'EXP-2026-01', purpose: '国际多中心 PK 建模与群体药代分析', receiver: '×× Pharma Ltd.（英国）',
    infoType: '基因组测序数据（WES）', count: 486, outbound: '信息出境（材料不出境）',
    needReview: true, reviewBasis: '第三十七条第（三）项：人数大于 500 例的外显子组测序、基因组测序信息资源 —— 当前 486 例，接近阈值',
    prereport: '未提交', backup: '未提交', status: '待提交事先报告', owner: '数据管理', due: '2026-10-31'
  },
  {
    id: 'EXP-2026-02', purpose: '中心实验室基因检测结果回传申办方（境内）', receiver: '境内中心实验室',
    infoType: '基因突变检测结果', count: 128, outbound: '境内流转（不涉及出境）',
    needReview: false, reviewBasis: '不涉及向境外提供，无需事先报告与安全审查',
    prereport: '不适用', backup: '不适用', status: '无需报告', owner: '数据管理', due: ''
  },
  {
    id: 'EXP-2026-03', purpose: '合作方统计分析（已获国际合作许可范围内的数据交换）', receiver: '×× Pharma Ltd.（英国）',
    infoType: '去标识化临床与基因数据', count: 486, outbound: '信息出境（材料不出境）',
    needReview: true, reviewBasis: '第三十六条第二款：已取得行政许可的合作项目，如协议已约定双方使用，可不单独事先报告；本项待确认协议条款',
    prereport: '待确认', backup: '待提交', status: '评估中', owner: '申办方', due: '2026-11-15'
  }
]

/** 信息备份清单（第三十六条要求提交信息备份） */
export const backupItems = [
  { id: 'BK-01', name: 'WES 原始 fastq 与比对结果', scope: '486 例', format: '加密归档（AES-256）', location: '境内灾备存储 · 上海', updatedAt: '2026-09-15', status: '已就绪' },
  { id: 'BK-02', name: '变异注释结果（VCF）', scope: '486 例', format: '加密归档（AES-256）', location: '境内灾备存储 · 上海', updatedAt: '2026-09-15', status: '已就绪' },
  { id: 'BK-03', name: '转录组表达矩阵', scope: '42 例', format: '加密归档', location: '中心实验室', updatedAt: '2026-09-10', status: '已就绪' },
  { id: 'BK-04', name: '去标识化临床数据集', scope: '486 例', format: 'CSV（去标识化）', location: 'CTMS 数据仓库', updatedAt: '2026-09-17', status: '生成中' }
]

/** 安全审查判定规则（第三十七条） */
export const reviewTriggers = [
  { key: 'family', label: '重要遗传家系的人类遗传资源信息', hit: false, basis: '第三十七条第（一）项' },
  { key: 'region', label: '特定地区的人类遗传资源信息', hit: false, basis: '第三十七条第（二）项' },
  { key: 'seq500', label: '人数大于 500 例的外显子组测序、基因组测序信息资源', hit: false, near: true, detail: '当前 WES 486 例，距阈值 14 例', basis: '第三十七条第（三）项' },
  { key: 'other', label: '可能影响公众健康、国家安全和社会公共利益的其他情形', hit: false, basis: '第三十七条第（四）项' }
]

/**
 * 保藏单位年度报告（第三十条：每年 1 月 31 日前向科技部提交上一年度报告）
 * 注：仅取得保藏行政许可的单位需提交；方案约定的临时存储不适用。
 */
export const annualReports = reactive([
  { year: '2025', due: '2026-01-31', submittedAt: '2026-01-20', status: '已提交', by: '样本库管理员', note: '全年保藏 11,240 管，无重大事项变更' },
  { year: '2024', due: '2025-01-31', submittedAt: '2025-01-18', status: '已提交', by: '样本库管理员', note: '全年保藏 8,360 管' },
  { year: '2026', due: '2027-01-31', submittedAt: '', status: '待生成', by: '', note: '本年度尚未结束，报告需载明保藏情况、来源与使用信息、制度执行、场所设施变动、管理人员变动' }
])

/** 年度报告应载明事项（第三十条） */
export const annualReportItems = [
  '保藏的人类遗传资源情况',
  '人类遗传资源来源信息和使用信息',
  '人类遗传资源保藏相关管理制度的执行情况',
  '本单位用于保藏人类遗传资源的场所、设施、设备的维护和变动情况',
  '本单位负责保藏工作的主要管理人员变动情况'
]

/** 概览指标 */
export const sampleKpis = [
  { label: '样本总数', value: 12486, unit: '管', delta: '▲ 386 本月' },
  { label: '在库样本', value: 11842, unit: '管', delta: '占 94.8%' },
  { label: '待处理（未离心/未入库）', value: 23, unit: '管', delta: '需 2h 内处理' },
  { label: '对外提供待办', value: 3, unit: '项', delta: '事先报告 / 安全审查', warn: true },
  { label: '合规待办', value: 4, unit: '项', delta: '备案 / 许可 / 报告', warn: true }
]

/** 样本类型分布（概览用） */
export const sampleTypeDist = [
  { name: '全血', value: 3860, color: '#2f6bed' },
  { name: '血清', value: 2980, color: '#4a80ef' },
  { name: '血浆', value: 2410, color: '#6f9bf5' },
  { name: '组织', value: 1240, color: '#0fb5a4' },
  { name: 'DNA/RNA', value: 1186, color: '#7c5cf0' },
  { name: '其他', value: 810, color: '#93b4f8' }
]

/** 采集 / 处理 / 流转 / 处置 统计（概览漏斗） */
export const sampleFlow = [
  { name: '已采集', value: 12486, color: '#93b4f8' },
  { name: '已处理', value: 12104, color: '#6f9bf5' },
  { name: '已入库', value: 11842, color: '#2f6bed' },
  { name: '已出库/转运', value: 1860, color: '#4a80ef' },
  { name: '已处置(销毁/返还)', value: 642, color: '#0fb5a4' }
]
