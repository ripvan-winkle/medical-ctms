<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { safetyAuditStore } from '../../../data/safetyAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '上报 / 递交', key: 'reported', unit: '次', tone: 'ok' },
  { label: '判定变更', key: 'judged', unit: '次', tone: 'warn' },
  { label: '隐私访问 / 导出', key: 'privacy', unit: '次', tone: 'warn' }
]

const NOTE = `
  安全事件是核查第一顺位关注模块：依据 GCP、ICH E6(R3) 与 21 CFR Part 11，
  <b>SAE 上报时间、上报人、接收方，以及 SUSAR 报告生成与递交应留痕；此处为模拟记录，不提供真实防篡改保障</b>。
  严重程度与「与试验药物相关性」判定若被修改，本页记录<b>变更前后值</b>；
  事件相关试验参与者信息的查看属隐私访问，同样记录在案。
  记录含操作人、角色、时间、事件对象、动作详情与来源 IP，供药监核查与申办方稽查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="安全事件审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="safetyAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="安全事件审计留痕"
    />
  </PageFrame>
</template>
