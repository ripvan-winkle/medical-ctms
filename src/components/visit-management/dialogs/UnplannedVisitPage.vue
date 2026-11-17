<script setup>
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ available: Boolean, project: { type: Object, default: null }, subjects: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'save'])
const form = reactive({ projectNo: props.project?.projectNo || '', projectName: props.project?.shortName || props.project?.name || '', screenNo: '', subjectName: '', date: '2026-09-03', task: '', owner: '', reason: '' })
const { markBaseline } = useFormLeaveGuard(() => form, () => true, () => {})
markBaseline()
defineExpose({ markSaved: markBaseline })
function selectSubject(screenNo) { form.subjectName = props.subjects.find(subject => subject.screenNo === screenNo)?.name || '' }
function save() {
  if (!props.available) return ElMessage.warning('项目或权限已变化，请恢复原上下文后继续')
  if (!props.subjects.some(subject => subject.screenNo === form.screenNo)) return ElMessage.warning('请选择当前项目的试验参与者')
  if (!form.date || !form.task.trim() || !form.owner.trim() || !form.reason.trim()) return ElMessage.warning('请完整填写日期、访视任务、责任人和原因')
  emit('save', { ...form, task: form.task.trim(), owner: form.owner.trim(), reason: form.reason.trim() })
}
</script>

<template>
  <section class="unplanned-visit-page">
    <header><el-button link type="primary" @click="emit('close')">← 返回访视计划</el-button><h1>新增计划外访视</h1></header>
    <el-alert v-if="!available" title="项目或权限已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="available" class="unplanned-visit-content">
      <el-form label-width="94px">
        <div class="form-grid-2">
          <el-form-item label="筛选号" required><el-select v-model="form.screenNo" filterable placeholder="选择当前项目参与者" @change="selectSubject"><el-option v-for="subject in subjects" :key="subject.screenNo" :label="`${subject.screenNo} · ${subject.name || '—'}`" :value="subject.screenNo" /></el-select></el-form-item>
          <el-form-item label="试验参与者"><el-input :model-value="form.subjectName" disabled /></el-form-item>
          <el-form-item label="访视日期" required><el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
          <el-form-item label="责任人" required><el-input v-model="form.owner" /></el-form-item>
          <el-form-item label="访视任务" class="span-2" required><el-input v-model="form.task" placeholder="如：出血评估 / 补充实验室检查" /></el-form-item>
          <el-form-item label="访视原因" class="span-2" required><el-input v-model="form.reason" type="textarea" :rows="3" /></el-form-item>
        </div>
      </el-form>
      <footer><el-button @click="emit('close')">取消</el-button><el-button type="primary" @click="save">保存并生成任务</el-button></footer>
    </div>
  </section>
</template>

<style scoped>
.unplanned-visit-page { height: 100%; min-height: 0; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.unplanned-visit-page h1 { margin: 8px 0 20px; font-size: 24px; color: var(--ctms-text-1); }
.unplanned-visit-content { max-width: 920px; }
.unplanned-visit-content footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
@media (max-width: 767px) { .unplanned-visit-page { padding: 12px; } .unplanned-visit-page .form-grid-2 { grid-template-columns: minmax(0, 1fr); } .unplanned-visit-page .form-grid-2 .span-2 { grid-column: auto; } .unplanned-visit-page :deep(.el-form-item) { display: block; } .unplanned-visit-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .unplanned-visit-page :deep(.el-form-item__content) { margin-left: 0 !important; } }
</style>
