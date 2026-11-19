<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { financeAuditStore } from '../../../data/financeAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '付款与入账', key: 'payment', unit: '次' },
  { label: '合同变更/审批', key: 'contractChanged', unit: '次', tone: 'warn' },
  { label: '报表导出', key: 'exportCount', unit: '次' }
]

const NOTE = `
  合同金额、付款节点与发票的<b>一致性与审批链</b>须可追溯；经费收支流水的凭证/报销单
  必须与流水一一对应。<b>合同变更（金额、期限、范围）记录变更前后值</b>，付款申请、
  审批与执行分步留痕。
  记录含操作人、角色、时间、合同/流水对象、动作详情与来源 IP，供稽查与财务审计追溯。
  <b>本页数据与来源 IP 均为前端演示</b>：本会话中的登记、审批、科目维护和报销单导出会追加记录，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="财务审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="financeAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="财务审计留痕"
    />
  </PageFrame>
</template>
