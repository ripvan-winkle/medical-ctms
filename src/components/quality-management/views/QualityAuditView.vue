<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { qualityAuditStore } from '../../../data/qualityAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '质控结论（关闭/完成）', key: 'closed', unit: '次', tone: 'ok' },
  { label: '计划与目录变更', key: 'changed', unit: '次', tone: 'warn' }
]

const NOTE = `
  依据 GCP 与 21 CFR Part 11，<b>质控结论（无问题关闭 / 登记问题）、问题等级判定与整改关闭均须留痕且不可篡改</b>；
  质控计划与问题目录的变更会影响后续任务的核查口径，同样记录在案。
  记录含操作人、角色、时间、质控对象、动作详情与来源 IP，供稽查与监查追溯。
  <b>本页数据为前端内存态</b>：本会话中执行质控动作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="质控审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="qualityAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="质控审计留痕"
    />
  </PageFrame>
</template>
