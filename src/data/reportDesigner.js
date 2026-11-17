/**
 * 报表设计器 —— 数据源 / 图表块定义 / 持久化（原型 Mock）
 *
 * 形态（kind）：
 *  · kv     分类 → 单值     → 柱状图 / 折线图 / 饼图
 *  · series 分类 → 多值序列 → 柱状图 / 折线图
 *  · matrix 二维矩阵        → 热力图
 *  · table  明细            → 表格
 */

/**
 * 图表类型库
 *
 * `icon` 只是**名字**，由设计器映射成 Element Plus 图标组件（数据层不引 UI 依赖 ✓）。
 * `group` 用于左栏分组：对比 / 趋势 / 占比 / 明细。
 */
export const REPORT_BLOCK_TYPES = [
  { key: 'bar', label: '柱状图', hint: '分类对比', icon: 'Histogram', group: '对比' },
  { key: 'hbar', label: '条形图', hint: '横向排名', icon: 'Sort', group: '对比' },
  { key: 'stackedBar', label: '堆叠柱', hint: '构成对比', icon: 'Menu', group: '对比' },
  { key: 'line', label: '折线图', hint: '趋势变化', icon: 'TrendCharts', group: '趋势' },
  { key: 'area', label: '面积图', hint: '趋势 + 总量', icon: 'DataLine', group: '趋势' },
  { key: 'pie', label: '饼图', hint: '占比结构', icon: 'PieChart', group: '占比' },
  { key: 'donut', label: '环形图', hint: '占比 + 中心合计', icon: 'Odometer', group: '占比' },
  { key: 'radar', label: '雷达图', hint: '多维对比', icon: 'Aim', group: '占比' },
  { key: 'funnel', label: '漏斗图', hint: '筛选/转化', icon: 'Filter', group: '占比' },
  { key: 'stat', label: '指标卡', hint: '关键数字', icon: 'DataBoard', group: '明细' },
  { key: 'heatmap', label: '热力图', hint: '二维密度', icon: 'Grid', group: '明细' },
  { key: 'table', label: '表格', hint: '明细清单', icon: 'Tickets', group: '明细' }
]

export const REPORT_SOURCES = [
  {
    id: 'app-dept',
    name: '立项申请按科室',
    desc: '各科室立项申请数量',
    kind: 'kv',
    kinds: ['bar', 'hbar', 'line', 'area', 'pie', 'donut', 'radar', 'funnel', 'stat'],
    fields: ['科室', '数量'],
    rows: [
      { label: '肿瘤科', value: 12 },
      { label: '血液科', value: 8 },
      { label: '心内科', value: 6 },
      { label: '感染科', value: 4 },
      { label: '内分泌科', value: 3 }
    ]
  },
  {
    id: 'approval-status',
    name: '审批状态分布',
    desc: '当前各审批状态的项目数',
    kind: 'kv',
    kinds: ['bar', 'hbar', 'line', 'area', 'pie', 'donut', 'radar', 'funnel', 'stat'],
    fields: ['状态', '数量'],
    rows: [
      { label: '待受理', value: 5 },
      { label: '审批中', value: 8 },
      { label: '已通过', value: 14 },
      { label: '已退回', value: 3 }
    ]
  },
  {
    id: 'sponsor-top',
    name: '申办方立项数 TOP5',
    desc: '按申办方汇总的立项数',
    kind: 'kv',
    kinds: ['bar', 'hbar', 'line', 'area', 'pie', 'donut', 'radar', 'funnel', 'stat'],
    fields: ['申办方', '立项数'],
    rows: [
      { label: '华**医药', value: 18 },
      { label: '启**服务', value: 12 },
      { label: '恒**生物', value: 9 },
      { label: '康**药业', value: 7 },
      { label: '其他', value: 5 }
    ]
  },
  {
    id: 'cycle-dept',
    name: '各科室平均审批周期',
    desc: '单位：工作日',
    kind: 'kv',
    kinds: ['bar', 'hbar', 'line', 'area', 'pie', 'donut', 'radar', 'funnel', 'stat'],
    fields: ['科室', '周期(天)'],
    rows: [
      { label: '肿瘤科', value: 2.1 },
      { label: '血液科', value: 1.6 },
      { label: '心内科', value: 2.8 },
      { label: '感染科', value: 1.2 },
      { label: '内分泌科', value: 1.9 }
    ]
  },
  {
    id: 'monthly-trend',
    name: '月度立项趋势',
    desc: '近 6 个月立项数与通过数',
    kind: 'series',
    kinds: ['bar', 'line', 'area', 'stackedBar'],
    fields: ['月份', '立项数', '通过数'],
    rows: [
      { label: '2026-04', values: [3, 2] },
      { label: '2026-05', values: [5, 3] },
      { label: '2026-06', values: [6, 5] },
      { label: '2026-07', values: [7, 6] },
      { label: '2026-08', values: [8, 7] },
      { label: '2026-09', values: [11, 9] }
    ]
  },
  {
    id: 'dept-month-heat',
    name: '科室 × 月份立项热力',
    desc: '各科室近 4 个月立项密度',
    kind: 'matrix',
    kinds: ['heatmap'],
    fields: ['科室', '月份', '立项数'],
    rows: ['肿瘤科', '血液科', '心内科'],
    cols: ['04月', '05月', '06月', '07月'],
    matrix: [
      [2, 3, 4, 4],
      [1, 2, 2, 3],
      [1, 1, 1, 3]
    ]
  },
  {
    id: 'project-list',
    name: '立项项目清单',
    desc: '当前统计结果中的项目明细',
    kind: 'table',
    kinds: ['table'],
    fields: [
      { prop: 'applicationId', label: '申请编号', width: 130 },
      { prop: 'projectName', label: '项目名称', width: 210 },
      { prop: 'sponsor', label: '申办方', width: 130 },
      { prop: 'department', label: '科室', width: 90 },
      { prop: 'status', label: '状态', width: 90 }
    ],
    rows: []
  }
]

/** 某图表类型可用的数据源 */
export function compatibleSources(type, sources = REPORT_SOURCES) {
  return sources.filter(s => s.kinds.includes(type))
}

export function sourceById(id, sources = REPORT_SOURCES) {
  return sources.find(s => s.id === id) || null
}

const STORAGE_KEY = 'ctms_report_design_v1'

/** 默认报表：一柱一饼一折线 + 一张明细表 */
export const DEFAULT_REPORT_BLOCKS = [
  { id: 'blk-default-1', type: 'bar', title: '立项申请按科室', sourceId: 'app-dept', span: 1 },
  { id: 'blk-default-2', type: 'pie', title: '审批状态分布', sourceId: 'approval-status', span: 1 },
  { id: 'blk-default-3', type: 'line', title: '月度立项趋势', sourceId: 'monthly-trend', span: 2 },
  { id: 'blk-default-4', type: 'table', title: '立项项目清单', sourceId: 'project-list', span: 2 }
]

export function loadReportDesign() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (Array.isArray(raw) && raw.length) return raw
  } catch { /* ignore */ }
  return DEFAULT_REPORT_BLOCKS.map(b => ({ ...b }))
}

export function saveReportDesign(blocks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blocks))
    return true
  } catch { return false }
}

export function clearReportDesign() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
}

/** 新块默认标题：图表类型 + 数据源名 */
export function defaultBlockTitle(type, source) {
  const t = REPORT_BLOCK_TYPES.find(x => x.key === type)
  return source ? `${source.name}` : (t ? t.label : '图表')
}
