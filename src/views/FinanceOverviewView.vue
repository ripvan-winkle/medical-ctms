<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { resolveProjectContracts, resolveProjectContract } from '../data/financeOverviewDrilldown.js'
import { DataAnalysis, Download } from '@element-plus/icons-vue'
import { downloadCsv } from '../utils/csvExport.js'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { financeSessionProjects, financeSessionContracts, financeSessionIncomes, financeSessionExpenses, financeProjectSummary } from '../data/financeSessionStore.js'

/**
 * 全院财务总览（项目外顶级模块）
 *
 * 与「财务管理」内部按项目统计不同，这里是**跨项目**视图：
 * 一张表列出全部在研项目的合同 / 到账 / 支出 / 结余（含「所属项目」列），
 * 用于机构层面掌握全院临床试验经费总貌。
 */
const perProject = computed(() =>
  financeSessionProjects.value.map(p => {
    const s = financeProjectSummary(p.projectNo, financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value)
    const progressValue = s.contractAmount ? Math.min(100, Math.round(s.received / s.contractAmount * 100)) : 0
    return { ...p, ...s, progressValue, progress: `${progressValue}%` }
  })
)

const totals = computed(() =>
  perProject.value.reduce((acc, p) => ({
    contractAmount: acc.contractAmount + p.contractAmount,
    received: acc.received + p.received,
    expense: acc.expense + p.expense,
    balance: acc.balance + p.balance
  }), { contractAmount: 0, received: 0, expense: 0, balance: 0 })
)

const route = useRoute(), router = useRouter()
const projectNo = computed(() => typeof route.query.project === 'string' ? route.query.project : '')
const contractId = computed(() => typeof route.query.contract === 'string' ? route.query.contract : '')
const status = computed(() => typeof route.query.status === 'string' ? route.query.status : '')
const invalidQuery = computed(() => ['project', 'contract', 'status'].some(key => key in route.query && (typeof route.query[key] !== 'string' || !route.query[key])) || (!projectNo.value && ('contract' in route.query || 'status' in route.query)))
const projectResult = computed(() => resolveProjectContracts(projectNo.value, financeSessionProjects.value, financeSessionContracts.value))
const detailResult = computed(() => {
  const result = resolveProjectContract(projectNo.value, contractId.value, financeSessionProjects.value, financeSessionContracts.value)
  return result.contract && status.value && result.contract.status !== status.value ? { ...result, contract: null, error: '合同不符合当前状态筛选。' } : result
})
const filteredContracts = computed(() => projectResult.value.contracts.filter(c => !status.value || c.status === status.value))
const statuses = computed(() => [...new Set(projectResult.value.contracts.map(c => c.status))])
const selectedSummary = computed(() => financeProjectSummary(projectNo.value, financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value))
function navigate(query, replace = false) { router[replace ? 'replace' : 'push']({ path: '/finance-overview', query }) }
function setStatus(value) { navigate({ project: projectNo.value, ...(value ? { status: value } : {}) }, true) }
function goBack() {
  const query = contractId.value && projectNo.value && !projectResult.value.error ? { project: projectNo.value, ...(status.value ? { status: status.value } : {}) } : {}
  const target = router.resolve({ path: '/finance-overview', query }).fullPath
  if (window.history.state?.back === target) router.back()
  else navigate(query, true)
}

const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`

function exportOverview() {
  const header = ['项目编号', '项目名称', '申办方', '合同金额', '累计到账', '累计支出', '可用余额', '到账进度']
  const body = perProject.value.map(x => [
    x.projectNo, x.projectName, x.sponsor, x.contractAmount, x.received, x.expense, x.balance, x.progress
  ])
  downloadCsv('全院财务总览.csv', header, body)
}
</script>

<template>
  <PageFrame class="finance-overview-shell">
    <template v-if="projectNo || invalidQuery">
      <PageHeader :title="contractId ? '合同详情' : '项目合同'">
        <template #description>会话模拟数据 · 只读 · 合同总额仅计已生效合同；到账与支出沿用财务总览口径。</template>
        <template #back><PageBackButton @click="goBack">返回{{ contractId && projectNo && !projectResult.error ? '合同列表' : '财务总览' }}</PageBackButton></template>
      </PageHeader>
      <div v-if="invalidQuery" class="ctms-surface drill-panel"><el-empty description="链接参数无效或重复，无法定位合同。" /></div>
      <div v-else-if="contractId && detailResult.error" class="ctms-surface drill-panel"><el-empty :description="detailResult.error" /></div>
      <div v-else-if="projectResult.error" class="ctms-surface drill-panel"><el-empty :description="projectResult.error" /></div>
      <div v-else-if="contractId" class="ctms-surface drill-panel"><h3>{{ detailResult.contract.contractName }}</h3><p>项目：{{ projectResult.project.projectNo }} · {{ projectResult.project.projectName }}</p><p>合同编号：{{ detailResult.contract.contractNo }}</p><p>状态：{{ detailResult.contract.status }}</p><p>合同金额：{{ money(detailResult.contract.amount) }}</p><p>合同类型：{{ detailResult.contract.contractType }}</p><p>发起方：{{ detailResult.contract.initiator }}</p></div>
      <template v-else><div class="ctms-surface drill-panel"><h3>{{ projectResult.project.projectNo }} · {{ projectResult.project.projectName }}</h3><p>已生效合同总额：{{ money(selectedSummary.contractAmount) }}；待审批等其他状态不计入。</p><label>合同状态 <el-select :model-value="status" aria-label="合同状态" placeholder="全部状态" clearable style="width: 180px" @update:model-value="setStatus"><el-option v-for="item in statuses" :key="item" :label="item" :value="item" /></el-select></label></div><TableScrollRegion class="list-table-scroll" label="项目合同"><el-table data-ctms-table-id="finance-overview-contracts" :data="filteredContracts" border><el-table-column label="项目" min-width="190"><template #default>{{ projectResult.project.projectNo }}</template></el-table-column><el-table-column prop="contractNo" label="合同编号" min-width="190" /><el-table-column prop="contractName" label="合同名称" min-width="220" /><el-table-column prop="status" label="状态" min-width="130" /><el-table-column label="合同金额" min-width="140" align="right"><template #default="scope">{{ money(scope.row.amount) }}</template></el-table-column><el-table-column label="操作" width="90" fixed="right"><template #default="scope"><el-button type="primary" text @click="navigate({ project: projectNo, ...(status ? { status } : {}), contract: String(scope.row.id) })">查看</el-button></template></el-table-column><template #empty>当前条件下没有合同</template></el-table></TableScrollRegion></template>
    </template>
    <template v-else>
    <PageHeader title="全院财务总览">
      <template #description>按项目查看临床试验合同、到账、支出及结余。</template>
      <template #actions><el-button :icon="Download" @click="exportOverview">导出总览</el-button></template>
    </PageHeader>

    <div class="finance-overview-cards">
      <div class="finance-overview-card">
        <span>全院合同总额</span>
        <b>{{ money(totals.contractAmount) }}</b>
        <small>按已生效合同自动汇总</small>
      </div>
      <div class="finance-overview-card">
        <span>全院已到账</span>
        <b class="income-money-cell">{{ money(totals.received) }}</b>
        <small>各项目申办方 / CRO 实际到款</small>
      </div>
      <div class="finance-overview-card">
        <span>全院累计支出</span>
        <b class="expense-money-cell">{{ money(totals.expense) }}</b>
        <small>已审批通过或已支付</small>
      </div>
      <div class="finance-overview-card">
        <span>全院可用余额</span>
        <b :class="totals.balance < 0 ? 'balance-negative' : 'balance-positive'">{{ money(totals.balance) }}</b>
        <small>累计到账 − 累计支出</small>
      </div>
    </div>

    <div class="project-table-toolbar finance-toolbar">
      <div class="project-table-toolbar-left">
        <el-icon><DataAnalysis /></el-icon>
        <strong>各项目经费执行</strong>
        <span>共 {{ perProject.length }} 个在研项目</span>
      </div>
      <div class="project-table-toolbar-right"><span data-ctms-tools-slot></span></div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="全院项目经费执行">
      <el-table data-ctms-table-id="d0cd2022-1" :data="perProject" border stripe size="small" class="project-display-table finance-table" height="100%">
        <el-table-column prop="projectNo" label="项目编号" width="150" fixed="left"><template #default="scope"><el-button link type="primary" @click="navigate({ project: scope.row.projectNo })">{{ scope.row.projectNo }}</el-button></template></el-table-column>
        <el-table-column prop="projectName" label="所属项目" min-width="240" fixed="left" show-overflow-tooltip />
        <el-table-column prop="sponsor" label="申办方" min-width="170" show-overflow-tooltip />
        <el-table-column label="合同金额" width="140" align="right">
          <template #default="scope"><b class="money-cell">{{ money(scope.row.contractAmount) }}</b></template>
        </el-table-column>
        <el-table-column label="累计到账" width="140" align="right">
          <template #default="scope"><span class="income-money-cell">{{ money(scope.row.received) }}</span></template>
        </el-table-column>
        <el-table-column label="累计支出" width="140" align="right">
          <template #default="scope"><span class="expense-money-cell">{{ money(scope.row.expense) }}</span></template>
        </el-table-column>
        <el-table-column label="可用余额" width="140" align="right" fixed="right">
          <template #default="scope">
            <b :class="scope.row.balance < 0 ? 'balance-negative' : 'balance-positive'">{{ money(scope.row.balance) }}</b>
          </template>
        </el-table-column>
        <el-table-column label="到账进度" min-width="200" fixed="right">
          <template #default="scope">
            <el-progress
              :percentage="scope.row.progressValue"
              :stroke-width="12"
              :color="scope.row.progressValue >= 90 ? '#2e7d52' : scope.row.progressValue >= 60 ? '#d99a29' : '#185FA5'"
            ><span class="ctms-progress-value">{{ scope.row.progress }}</span></el-progress>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>
    </template>
  </PageFrame>
</template>

<style scoped>
.finance-overview-shell { display: flex; flex-direction: column; height: 100%; }
.finance-overview-shell .finance-overview-cards { flex: 0 0 auto; grid-template-columns: repeat(4, minmax(0, 1fr)); overflow: visible; }
.finance-overview-shell .finance-overview-card > b, .finance-overview-shell .finance-overview-card > small { white-space: normal; overflow-wrap: anywhere; }
.finance-overview-shell .finance-toolbar { flex: 0 0 auto; }
.finance-overview-shell .list-table-scroll { flex: 1 1 auto; min-height: 0; }
.drill-panel { padding: var(--space-4); }
.drill-panel p { color: var(--ctms-text-2); }
.balance-positive { color: #2e7d52 !important; }
.balance-negative { color: #d64545 !important; }
@media (max-width: 767px) {
  .finance-overview-shell { overflow-y: auto; }
  .finance-overview-shell .finance-overview-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .finance-overview-shell .list-table-scroll { flex: 0 0 300px; }
}
</style>
