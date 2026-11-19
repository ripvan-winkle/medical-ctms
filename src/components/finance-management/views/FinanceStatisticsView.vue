<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed } from 'vue'
import { DataAnalysis } from '@element-plus/icons-vue'
import { financeProgress, financeSubjectStats } from '../../../utils/financeStatistics.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
const props = defineProps({
  contracts: { type: Array, default: () => [] },
  incomes: { type: Array, default: () => [] },
  expenses: { type: Array, default: () => [] },
  subjects: { type: Array, default: () => [] }
})
const contracts = computed(() => props.contracts)
const incomes = computed(() => props.incomes)
const expenses = computed(() => props.expenses)
const subjects = computed(() => props.subjects)

const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`
const isPaid = s => ['审批通过', '已支付'].includes(s)

const summary = computed(() => {
  const effectiveContracts = contracts.value.filter(x => x.status === '已生效')
  const contractAmount = effectiveContracts.reduce((s, x) => s + Number(x.amount || 0), 0)
  const receivedAmount = incomes.value.reduce((s, x) => s + Number(x.amount || 0), 0)
  const paidExpenses = expenses.value.filter(x => isPaid(x.status))
  const expenseAmount = paidExpenses.reduce((s, x) => s + Number(x.amount || 0), 0)
  const balance = receivedAmount - expenseAmount
  const { rate, barRate: progressValue } = financeProgress(receivedAmount, contractAmount)
  return {
    contractAmount,
    receivedAmount,
    expenseAmount,
    balance,
    progressValue,
    progress: rate === null ? '—' : `${rate}%`,
    progressAvailable: rate !== null
  }
})

/** 按费用科目统计：预算 / 已执行（已审批）/ 待审批 / 剩余 / 执行率 */
const bySubject = computed(() => financeSubjectStats(subjects.value, expenses.value))

/** 按月收支趋势（仅纳入已审批/已支付的支出） */
const byMonth = computed(() => {
  const map = new Map()
  const push = (date, type, amount) => {
    const m = String(date || '').slice(0, 7)
    if (!m) return
    if (!map.has(m)) map.set(m, { month: m, income: 0, expense: 0 })
    map.get(m)[type] += Number(amount || 0)
  }
  incomes.value.forEach(i => push(i.date, 'income', i.amount))
  expenses.value.forEach(e => { if (isPaid(e.status)) push(e.date, 'expense', e.amount) })
  return [...map.values()]
    .map(r => ({ ...r, net: r.income - r.expense }))
    .sort((a, b) => a.month.localeCompare(b.month))
})

/** 月度趋势的柱条比例基准（取收入/支出最大值） */
const monthMax = computed(() => {
  const v = byMonth.value.flatMap(m => [m.income, m.expense])
  return Math.max(1, ...v)
})
</script>

<template>
  <PageFrame class="management-table-wrap finance-panel-wrap finance-stats-panel">
    <PageHeader title="财务统计" />
    <!-- KPI 概览 -->
    <div class="finance-overview-cards">
      <div class="finance-overview-card">
        <span>合同总额</span>
        <b>{{ money(summary.contractAmount) }}</b>
        <small>按已生效合同自动汇总</small>
      </div>
      <div class="finance-overview-card">
        <span>已到账</span>
        <b class="income-money-cell">{{ money(summary.receivedAmount) }}</b>
        <small>申办方 / CRO 实际到款</small>
      </div>
      <div class="finance-overview-card">
        <span>累计支出</span>
        <b class="expense-money-cell">{{ money(summary.expenseAmount) }}</b>
        <small>已审批通过或已支付</small>
      </div>
      <div class="finance-overview-card">
        <span>可用余额</span>
        <b :class="summary.balance < 0 ? 'balance-negative' : 'balance-positive'">{{ money(summary.balance) }}</b>
        <small>累计到账 − 累计支出</small>
      </div>
      <div class="finance-overview-card finance-progress-card">
        <span>到账进度</span>
        <b>{{ summary.progress }}</b>
        <el-progress v-if="summary.progressAvailable" :percentage="summary.progressValue" :stroke-width="8" :show-text="false" />
      </div>
    </div>

    <div class="finance-stats-grid">
      <!-- 按费用科目执行 -->
      <div class="finance-stats-block">
        <div class="project-table-toolbar finance-toolbar">
          <div class="project-table-toolbar-left">
            <el-icon><DataAnalysis /></el-icon>
            <strong>按费用科目执行统计</strong>
            <span>共 {{ bySubject.length }} 个科目 · 未登记预算时显示 —</span>
          </div>
        </div>
        <TableScrollRegion class="list-table-scroll" label="费用科目执行统计">
          <el-table data-ctms-table-id="fcdba643-1" :data="bySubject" border stripe size="small" class="project-display-table finance-table">
            <el-table-column prop="name" label="费用科目" min-width="150" fixed="left" />
            <el-table-column label="预算" width="120" align="right">
              <template #default="scope"><b class="money-cell">{{ scope.row.budget === null ? '—' : money(scope.row.budget) }}</b></template>
            </el-table-column>
            <el-table-column label="已执行" width="120" align="right">
              <template #default="scope"><span class="expense-money-cell">{{ money(scope.row.used) }}</span></template>
            </el-table-column>
            <el-table-column label="待审批" width="120" align="right">
              <template #default="scope"><span>{{ money(scope.row.pending) }}</span></template>
            </el-table-column>
            <el-table-column label="剩余预算" width="120" align="right">
              <template #default="scope"><span :class="scope.row.remain === null ? '' : scope.row.remain < 0 ? 'balance-negative' : 'balance-positive'">{{ scope.row.remain === null ? '—' : money(scope.row.remain) }}</span></template>
            </el-table-column>
            <el-table-column label="执行率" min-width="180">
              <template #default="scope">
                <el-progress v-if="scope.row.rate !== null"
                  :percentage="scope.row.barRate"
                  :stroke-width="12"
                  :color="scope.row.rate >= 90 ? '#d64545' : scope.row.rate >= 70 ? '#d99a29' : '#2e7d52'"
                ><span class="ctms-progress-value">{{ scope.row.rate }}%</span></el-progress>
                <span v-else>—</span>
              </template>
            </el-table-column>
          </el-table>
        </TableScrollRegion>
      </div>

      <!-- 按月收支趋势 -->
      <div class="finance-stats-block">
        <div class="project-table-toolbar finance-toolbar">
          <div class="project-table-toolbar-left">
            <el-icon><DataAnalysis /></el-icon>
            <strong>月度收支趋势</strong>
            <span>共 {{ byMonth.length }} 个月</span>
          </div>
        </div>
        <div class="finance-month-chart">
          <div v-if="!byMonth.length" class="finance-empty-hint">暂无已入账 / 已支付的流水数据</div>
          <div v-for="m in byMonth" :key="m.month" class="finance-month-row">
            <div class="finance-month-label">{{ m.month }}</div>
            <div class="finance-month-bars">
              <div class="finance-month-bar-wrap">
                <span class="finance-month-bar-tag income">入 {{ money(m.income) }}</span>
                <div class="finance-month-bar-track">
                  <div class="finance-month-bar income" :style="{ width: (m.income / monthMax * 100) + '%' }" />
                </div>
              </div>
              <div class="finance-month-bar-wrap">
                <span class="finance-month-bar-tag expense">支 {{ money(m.expense) }}</span>
                <div class="finance-month-bar-track">
                  <div class="finance-month-bar expense" :style="{ width: (m.expense / monthMax * 100) + '%' }" />
                </div>
              </div>
            </div>
            <div class="finance-month-net" :class="m.net < 0 ? 'balance-negative' : 'balance-positive'">
              {{ m.net >= 0 ? '+' : '' }}{{ money(m.net) }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </PageFrame>
</template>

<style scoped>
.finance-stats-panel { display: flex; flex-direction: column; }
.finance-stats-grid {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 4px;
}
.finance-stats-block {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #fff;
  border: 1px solid #e8ebf0;
  border-radius: 8px;
  overflow: hidden;
}
.finance-stats-block .finance-toolbar { border-bottom: 1px solid #eef0f4; padding: 10px 14px; }
.finance-stats-block .finance-toolbar strong { margin: 0 4px; }
.finance-month-chart {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 12px 16px;
}
.finance-month-row {
  display: grid;
  grid-template-columns: 70px 1fr 120px;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px dashed #eef0f4;
}
.finance-month-label { font-weight: 600; color: #4a4f5a; font-size: 13px; }
.finance-month-bars { display: flex; flex-direction: column; gap: 5px; }
.finance-month-bar-wrap { display: flex; align-items: center; gap: 8px; }
.finance-month-bar-tag { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); width: 96px; color: #6b7280; flex: 0 0 auto; }
.finance-month-bar-track { flex: 1 1 auto; background: #f3f5f8; border-radius: 4px; height: 14px; overflow: hidden; }
.finance-month-bar { height: 100%; border-radius: 4px; transition: width .3s; }
.finance-month-bar.income { background: linear-gradient(90deg, #4caf8f, #2e7d52); }
.finance-month-bar.expense { background: linear-gradient(90deg, #ef9a9a, #d64545); }
.finance-month-net { text-align: right; font-weight: 600; font-size: 13px; }
.finance-empty-hint { color: #9aa0ab; font-size: 13px; padding: 24px; text-align: center; }
@media (max-width: 1100px) {
  .finance-stats-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
  .finance-stats-panel { overflow-y: auto; }
  .finance-overview-cards { flex: none; min-height: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .finance-overview-card > b, .finance-overview-card > small { white-space: normal; overflow-wrap: anywhere; }
  .finance-stats-grid { flex: none; }
  .finance-stats-block { min-width: 0; overflow: visible; }
  .finance-stats-block .list-table-scroll { flex: none; }
  .finance-toolbar .project-table-toolbar-left { flex-wrap: wrap; min-width: 0; width: 100%; }
  .finance-toolbar .project-table-toolbar-left span { white-space: normal; overflow-wrap: anywhere; }
  .finance-month-row { grid-template-columns: minmax(0, 1fr) auto; gap: 8px 10px; }
  .finance-month-bars { grid-column: 1 / -1; grid-row: 2; min-width: 0; }
  .finance-month-net { grid-column: 2; grid-row: 1; overflow-wrap: anywhere; }
  .finance-month-bar-wrap { min-width: 0; }
  .finance-month-bar-tag { width: 108px; flex-basis: 108px; overflow-wrap: anywhere; }
}
</style>
