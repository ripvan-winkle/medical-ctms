<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
const props = defineProps({
  contract: { type: Object, default: null },
  incomes: { type: Array, default: () => [] },
  expenses: { type: Array, default: () => [] },
  canViewFund: { type: Boolean, default: false }
})
defineEmits(['view-fund'])
const money = (v) => `¥${Number(v || 0).toLocaleString('zh-CN')}`
const statusType = (v) => v === '已生效' ? 'success' : v === '待机构审批' ? 'warning' : v === '已驳回' ? 'danger' : 'info'
</script>

<template>
  <div class="finance-contract-detail">
    <template v-if="contract">
      <div class="finance-contract-overview">
        <div><span>合同编号</span><b>{{ contract.contractNo }}</b></div>
        <div><span>合同类型</span><b>{{ contract.contractType || '主合同' }}</b></div>
        <div><span>合同金额</span><b>{{ money(contract.amount) }}</b></div>
        <div><span>合同状态</span><el-tag :type="statusType(contract.status)" effect="plain">{{ contract.status }}</el-tag></div>
        <div><span>发起方</span><b>{{ contract.initiator }}</b></div>
        <div><span>机构归档</span><b>{{ contract.archiveStatus || '未归档' }}</b></div>
      </div>

      <section v-if="contract.approvalOpinion || contract.approvedAt" class="finance-contract-approval" aria-label="合同审批结果">
        <div class="drawer-subtitle">审批结果</div>
        <p v-if="contract.approvedAt"><span>审批时间：</span>{{ contract.approvedAt }}</p>
        <p v-if="contract.approvalOpinion"><span>审批意见：</span>{{ contract.approvalOpinion }}</p>
      </section>

      <div class="drawer-subtitle">合同预算</div>
      <p v-if="contract.status !== '已生效'" class="finance-budget-note">该合同尚未生效，以下预算不计入合同预算基线。</p>
      <TableScrollRegion label="合同预算">
      <el-table data-ctms-table-id="6ea9908b-1" :data="contract.budgetItems || []" border size="small">
        <el-table-column prop="code" label="科目编码" width="110" />
        <el-table-column prop="name" label="预算科目" min-width="170" />
        <el-table-column label="预算金额" width="150" align="right"><template #default="s">{{ money(s.row.amount) }}</template></el-table-column>
        <el-table-column prop="remark" label="说明" min-width="220" show-overflow-tooltip />
      </el-table>
      </TableScrollRegion>

      <div class="drawer-subtitle">付款计划</div>
      <TableScrollRegion label="合同付款计划">
      <el-table data-ctms-table-id="6ea9908b-2" :data="contract.paymentPlans || []" border size="small">
        <el-table-column prop="stage" label="付款节点" width="150" />
        <el-table-column prop="condition" label="触发条件" min-width="220" />
        <el-table-column label="计划金额" width="140" align="right"><template #default="s">{{ money(s.row.amount) }}</template></el-table-column>
        <el-table-column prop="plannedDate" label="计划日期" width="120" />
        <el-table-column prop="status" label="状态" width="100" />
      </el-table>
      </TableScrollRegion>

      <div class="drawer-subtitle">合同附件</div>
      <TableScrollRegion label="合同附件">
      <el-table data-ctms-table-id="6ea9908b-3" :data="contract.attachments || []" border size="small">
        <el-table-column prop="name" label="文件名称" min-width="240" />
        <el-table-column prop="type" label="文件类型" width="130" />
        <el-table-column prop="uploadedAt" label="上传时间" width="160" />
        <el-table-column label="操作" width="90"><template #default><el-button type="primary" text   disabled>预览未连接</el-button></template></el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="drawer-subtitle">该合同经费执行</div>
      <div class="finance-contract-execution">
        <div><span>已到账</span><b>{{ money(incomes.reduce((s, x) => s + Number(x.amount || 0), 0)) }}</b></div>
        <div><span>已支出</span><b>{{ money(expenses.filter(x => ['审批通过','已支付'].includes(x.status)).reduce((s, x) => s + Number(x.amount || 0), 0)) }}</b></div>
        <div><span>入账笔数</span><b>{{ incomes.length }}</b></div>
        <div><span>支出笔数</span><b>{{ expenses.length }}</b></div>
      </div>
      <el-button v-if="canViewFund" class="finance-contract-fund-link" link type="primary" :aria-label="`查看合同经费流水 ${contract.contractNo}`" @click="$emit('view-fund')">查看该合同的经费流水 →</el-button>
    </template>
  </div>
</template>

<style scoped>
.finance-contract-detail { padding: 20px; background: #fff; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.finance-contract-approval p, .finance-budget-note { color: var(--ctms-text-2); font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.finance-contract-approval p { margin: 6px 0; white-space: pre-wrap; }
.finance-contract-approval p span { color: var(--ctms-text-1); }
.finance-budget-note { margin: 0 0 10px; }
.finance-contract-execution { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.finance-contract-execution > div { min-width: 0; padding: 12px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); }
.finance-contract-execution span, .finance-contract-execution b { display: block; overflow-wrap: anywhere; }
.finance-contract-execution span { color: var(--ctms-text-2); font-size: 12px; margin-bottom: 6px; }
.finance-contract-execution b { color: var(--ctms-text-1); font-size: 16px; }
.finance-contract-fund-link { margin-top: 8px; }
@media (max-width: 767px) { .finance-contract-detail { padding: 12px; } .finance-contract-execution { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
