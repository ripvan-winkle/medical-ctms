<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import AuditTrailView from '../../common/AuditTrailView.vue'
import { documentAuditStore } from '../../../data/documentAudit.js'

const METRICS = [
  { label: '审计记录总数', key: 'total', unit: '条' },
  { label: '今日操作', key: 'today', unit: '条' },
  { label: '增删改（TMF 完整性）', key: 'mutations', unit: '次' },
  { label: '下载/外发/导出', key: 'external', unit: '次', tone: 'warn' },
  { label: '版本与归档', key: 'versioned', unit: '次' }
]

const NOTE = `
  依据 TMF / ISF 完整性要求，研究文件的<b>新增、修改、删除与版本替换须可追溯</b>，
  是关键文件（方案、知情同意、批件、授权表）版本正确性的核心证据。
  <b>文件的下载、外发与导出属数据外带行为</b>，单独标记并记录对象与用途。
  文件删除保留记录可追溯，旧版本替换保留为历史版本而非删除。
  记录含操作人、角色、时间、文件对象、动作详情与来源 IP，供稽查与药监核查追溯。
  <b>本页数据为前端内存态</b>：本会话中的操作会实时追加到列表顶部，刷新页面重置。
`
</script>

<template>
  <PageFrame class="audit-workspace">
    <PageHeader title="文档审计留痕" />
    <AuditTrailView class="audit-workspace-body"
    title="审计记录"
    :store="documentAuditStore"
    :metrics="METRICS"
    :note="NOTE"
    export-name="文档审计留痕"
    />
  </PageFrame>
</template>
