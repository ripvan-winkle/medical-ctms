<script setup>
import AuditTrailView from '../../common/AuditTrailView.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { subjectAuditStore } from '../../../data/subjectAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '隐私访问 / 导出', key: 'privacy', unit: '次', tone: 'warn' },
  { label: '状态变更', key: 'changed', unit: '次' },
  { label: '退出 / 筛败', key: 'exited', unit: '例', tone: 'danger' }
]

const NOTE = `
  依据 GCP 与 21 CFR Part 11，<b>试验参与者状态变更（入组 / 退出 / 筛败）直接影响入组数据与统计口径，须留痕且不可篡改</b>；
  退出与脱落必须记录具体原因，是方案偏离与安全性评价的依据。
  盲法项目的分组信息访问、以及试验参与者身份信息（身份证号 / 住院号）的查看属<b>隐私访问</b>，同样记录在案。
  记录含操作人、角色、时间、试验参与者对象、动作详情与来源 IP，供稽查与监查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="subject-audit-page">
    <PageHeader title="试验参与者审计留痕" />
    <AuditTrailView
      title="审计记录"
      :store="subjectAuditStore"
      :metrics="METRICS"
      :note="NOTE"
      export-name="试验参与者审计留痕"
    />
  </PageFrame>
</template>

<style scoped>
.subject-audit-page { height: 100%; overflow: auto; }
.subject-audit-page :deep(.audit-trail-view) { flex: 1; height: auto; overflow: visible; gap: var(--space-3); }
.subject-audit-page :deep(.audit-kpi) { border-color: var(--ctms-border); border-radius: var(--ctms-radius-card); padding: var(--space-3); }
.subject-audit-page :deep(.audit-kpi :is(span, em)) { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.subject-audit-page :deep(.audit-kpi b) { font-size: var(--ctms-fs-page-title); line-height: 32px; }
.subject-audit-page :deep(.list-table-scroll) { flex: 1 0 180px; }
</style>
