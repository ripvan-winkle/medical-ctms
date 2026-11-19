<script setup>
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, resolveComponent } from 'vue'
const drawerComponent = resolveComponent('el-drawer')
const props = defineProps({ modelValue: Boolean, page: Boolean, record: Object, sopTemplates: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
const template = computed(() => props.sopTemplates.find(x => x.id === props.record?.sopTemplateId))
function resultType(v){return v==='符合'?'success':v==='不符合'?'danger':v==='不适用'?'info':'warning'}
</script>
<template>
  <component :is="page ? 'section' : drawerComponent" :model-value="page ? undefined : modelValue" :title="page ? undefined : '质控详情'" :size="page ? undefined : '720px'" :class="{ 'oversight-detail-body': page }" @close="emit('update:modelValue',false)">
    <template v-if="record">
      <div class="detail-grid quality-detail-grid">
        <div><span>质控编号</span><b>{{record.taskNo}}</b></div><div><span>状态</span><b>{{record.status}}</b></div>
        <div><span>来源计划</span><b>{{record.planNo || '手工任务'}}</b></div><div><span>核查阶段</span><b>{{record.checkStage}}</b></div>
        <div><span>质控类型</span><b>{{record.qualityType}}</b></div><div><span>执行频次</span><b>{{record.frequency}}</b></div>
        <div><span>质控负责人</span><b>{{record.checker}}</b></div><div><span>整改责任人</span><b>{{record.owner}}</b></div>
        <div class="span-2"><span>SOP模板</span><b>{{template ? `${template.code} · ${template.name} · ${template.version}` : '-'}}</b></div>
        <div class="span-2"><span>质控范围</span><b>{{record.scope}}</b></div>
      </div>
      <div class="drawer-subtitle">结构化 Checklist</div>
      <TableScrollRegion label="质控详情检查清单">
      <el-table data-ctms-table-id="41cfa8a0-1" :data="record.checklistResults || []" border size="small" max-height="300">
        <el-table-column prop="category" label="分类" width="100" />
        <el-table-column prop="item" label="核查项" min-width="250" />
        <el-table-column label="结果" width="90"><template #default="s"><el-tag :type="resultType(s.row.result)" effect="plain" size="small">{{s.row.result || '未核查'}}</el-tag></template></el-table-column>
        <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      </el-table>
      </TableScrollRegion>
      <div class="drawer-subtitle">质控问题</div>
      <el-descriptions :column="1" border size="small"><el-descriptions-item label="问题模板">{{record.issueCode || '-'}}</el-descriptions-item><el-descriptions-item label="问题等级">{{record.issueLevel || '-'}}</el-descriptions-item><el-descriptions-item label="问题数量">{{record.issueCount}}</el-descriptions-item><el-descriptions-item label="问题内容">{{record.issueContent || '暂未发现问题'}}</el-descriptions-item><el-descriptions-item label="建议整改">{{record.suggestedAction || '-'}}</el-descriptions-item><el-descriptions-item label="整改回复">{{record.response || '-'}}</el-descriptions-item><el-descriptions-item label="回复人">{{record.replyBy || '-'}}</el-descriptions-item><el-descriptions-item label="回复时间">{{record.replyAt || '-'}}</el-descriptions-item><el-descriptions-item label="质控报告">{{record.reportName || '尚未生成'}}</el-descriptions-item></el-descriptions>
      <div class="drawer-subtitle">跟踪记录</div>
      <el-timeline><el-timeline-item v-for="item in record.history || []" :key="`${item.time}-${item.action}`" :timestamp="item.time" placement="top"><b>{{item.action}}</b><div class="timeline-note">操作人：{{item.user}}</div></el-timeline-item></el-timeline>
    </template>
  </component>
</template>

<style scoped>
.oversight-detail-body { min-width: 0; }
@media (max-width: 767px) {
  .oversight-detail-body .detail-grid { grid-template-columns: minmax(0, 1fr); }
  .oversight-detail-body .detail-grid > div { min-width: 0; grid-template-columns: 88px minmax(0, 1fr); border-right: 0; }
  .oversight-detail-body .detail-grid > div.span-2 { grid-column: auto; }
  .oversight-detail-body .detail-grid b { min-width: 0; overflow-wrap: anywhere; }
}
</style>
