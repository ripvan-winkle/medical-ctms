<script setup>
import AuditTrailView from '../common/AuditTrailView.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { startupAuditStore } from '../../data/startupAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '批件与审查', key: 'approvals', unit: '次' },
  { label: '有效期预警', key: 'warnings', unit: '次', tone: 'warn' },
  { label: '清单导出', key: 'exportCount', unit: '次' }
]

const NOTE = `
  依据 GCP 与《人类遗传资源管理条例》，<b>伦理批件与机构批件的有效期是启动的前置条件</b>，
  过期后继续入组属重大合规问题；遗传办（HGRAC）审批未通过不得开展相关活动。
  批件登记、有效期预警、方案版本发布、研究团队授权与合同预算变更全部留痕。
  记录含操作人、角色、时间、批件/中心对象、动作详情与来源 IP，供稽查与药监核查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="startup-audit-page">
    <PageHeader title="启动审计留痕" />
    <AuditTrailView
      title="启动审计留痕"
      :store="startupAuditStore"
      :metrics="METRICS"
      :note="NOTE"
      export-name="启动审计留痕"
    />
  </PageFrame>
</template>

<style scoped>
.startup-audit-page { height: 100%; overflow: auto; }
.startup-audit-page :deep(.audit-trail-view) { flex: 1; height: auto; overflow: visible; gap: var(--space-3); }
.startup-audit-page :deep(.audit-kpi) { border-color: var(--ctms-border); border-radius: var(--ctms-radius-card); padding: var(--space-3); }
.startup-audit-page :deep(.audit-kpi :is(span, em)) { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.startup-audit-page :deep(.audit-kpi b) { font-size: var(--ctms-fs-page-title); line-height: 32px; }
.startup-audit-page :deep(.audit-note), .startup-audit-page :deep(.audit-role-tip) { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.startup-audit-page :deep(.list-table-scroll) { flex: 1 0 180px; }
</style>
