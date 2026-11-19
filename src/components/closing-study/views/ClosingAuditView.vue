<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { closingAuditStore } from '../../../data/closingAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '遗留问题清理', key: 'cleanup', unit: '次', tone: 'warn' },
  { label: '不可逆操作', key: 'irreversible', unit: '次', tone: 'danger' },
  { label: '清单导出', key: 'exportCount', unit: '次' }
]

const NOTE = `
  关中心前的<b>遗留问题清理</b>（未关闭质疑、方案偏离、SAE 随访、药品回收）必须逐项确认，
  是关中心放行的前置条件；研究者文件夹与试验参与者文件的完整性核对同样留痕。
  <b>数据锁库、揭盲、归档等不可逆操作</b>单独标记，须经授权并双签确认，全部记录在案。
  记录含操作人、角色、时间、中心/资料对象、动作详情与来源 IP，供稽查与药监核查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="结项审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="closingAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="结项审计留痕"
    />
  </PageFrame>
</template>
