<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { drugAuditStore } from '../../../data/drugAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '收发/回收/销毁', key: 'movement', unit: '次' },
  { label: '温控与隔离', key: 'coldchain', unit: '次', tone: 'warn' },
  { label: '台账导出', key: 'exportCount', unit: '次' }
]

const NOTE = `
  依据 GCP 2020 试验用药品管理要求，<b>药品接收、发放、回收、退回与销毁的数量和批号必须账物一致，
  任一环节差异都是稽查重点</b>，全部记录在案。冷链温控记录与异常处理、近效期隔离与解除、
  盲法项目的药品分配同样留痕。
  记录含操作人、角色、时间、批次/试验参与者对象、动作详情与来源 IP，供稽查与监查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="药品审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="drugAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="药品审计留痕"
    />
  </PageFrame>
</template>
