<script setup>
import { resolveComponent } from 'vue'
const drawerComponent = resolveComponent('el-drawer')
defineProps({ modelValue: Boolean, page: Boolean, record: Object })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <component :is="page ? 'section' : drawerComponent" :model-value="page ? undefined : modelValue" :title="page ? undefined : '安全事件详情'" :size="page ? undefined : '680px'" :class="{ 'oversight-detail-body': page }" @close="emit('update:modelValue', false)">
    <template v-if="record">
      <div class="detail-grid safety-detail-grid">
        <div><span>事件编号</span><b>{{record.eventNo}}</b></div><div><span>事件类型</span><b>{{record.eventType}}</b></div>
        <div><span>筛选号</span><b>{{record.subjectNo}}</b></div><div><span>试验参与者</span><b>{{record.subjectName}}</b></div>
        <div class="span-2"><span>事件名称</span><b>{{record.eventName}}</b></div>
        <div><span>事件来源</span><b>{{record.source}}</b></div><div><span>发生时间</span><b>{{record.occurredAt}}</b></div>
        <div><span>严重程度</span><b>{{record.severity}}</b></div><div><span>因果关系</span><b>{{record.relationship}}</b></div>
        <div><span>流程状态（会话模拟）</span><b>{{record.status}}</b></div><div><span>模拟提醒状态</span><b>{{record.deadlineStatus}}</b></div>
        <div><span>EDC同步</span><b>{{record.edcSync}}</b></div><div><span>EDC记录号</span><b>{{record.edcRecordNo || '-'}}</b></div>
        <div class="span-2"><span>上报对象</span><b>{{record.reportTarget}}</b></div>
      </div>

      <div class="drawer-subtitle">审核与随访</div>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="报告人">{{record.reporter || '-'}}</el-descriptions-item>
        <el-descriptions-item label="CRA">{{record.cra || '-'}}</el-descriptions-item>
        <el-descriptions-item label="CRA意见">{{record.craOpinion || '-'}}</el-descriptions-item>
        <el-descriptions-item label="申办方审核人">{{record.sponsorReviewer || '-'}}</el-descriptions-item>
        <el-descriptions-item label="申办方意见">{{record.sponsorOpinion || '-'}}</el-descriptions-item>
        <el-descriptions-item label="随访信息">{{record.followup || '-'}}</el-descriptions-item>
      </el-descriptions>

      <div class="drawer-subtitle">流程记录</div>
      <el-timeline>
        <el-timeline-item v-for="item in record.history || []" :key="`${item.time}-${item.action}`" :timestamp="item.time" placement="top">
          <b>{{item.action}}</b><div class="timeline-note">操作人：{{item.user}}</div>
        </el-timeline-item>
      </el-timeline>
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
