<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { demoTodayPlus } from '../../../data/remoteMonitoring.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, scopeCategory: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'save'])
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })

const form = reactive({ category: '', severity: 'Minor', subject: '-', description: '', action: '', owner: '赵某', due: demoTodayPlus(5) })
const { markBaseline, dirty } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ dirty, markBaseline })
watch(() => props.modelValue, value => {
  if (!value) return
  Object.assign(form, { category: props.scopeCategory || '知情同意', severity: 'Minor', subject: '-', description: '', action: '', owner: '赵某', due: demoTodayPlus(5) })
  markBaseline()
}, { immediate: true })

function save() {
  if (!props.available) return ElMessage.warning('访视、项目或角色已变化，请重新打开')
  if (!form.description.trim() || !form.action.trim()) {
    ElMessage.warning('请填写 Finding 描述和整改要求')
    return
  }
  emit('save', { ...form })
}
</script>

<template>
  <PageFrame kind="workspace" class="finding-page">
    <PageHeader title="新增 Finding"><template #back><PageBackButton @click="visible = false">返回监查工作台</PageBackButton></template></PageHeader>
    <el-alert v-if="!available" title="访视、项目、角色或监查范围已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="available">
    <el-form label-width="96px" class="management-form">
      <div class="form-grid-2">
        <el-form-item label="分类" required><el-select v-model="form.category" style="width:100%"><el-option v-for="item in ['知情同意','入排标准','AE/SAE','方案偏离','试验用药','研究者文件','其他']" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="严重程度" required><el-select v-model="form.severity" style="width:100%"><el-option label="Critical" value="Critical" /><el-option label="Major" value="Major" /><el-option label="Minor" value="Minor" /></el-select></el-form-item>
        <el-form-item label="试验参与者"><el-input v-model="form.subject" placeholder="无试验参与者关联可填 -" /></el-form-item>
        <el-form-item label="责任人"><el-input v-model="form.owner" /></el-form-item>
        <el-form-item label="整改期限"><el-date-picker v-model="form.due" type="date" value-format="YYYY-MM-DD" style="width:100%" /></el-form-item>
        <el-form-item label="初始状态"><el-input model-value="Open" disabled /></el-form-item>
        <el-form-item label="问题描述" class="span-2" required><el-input v-model="form.description" type="textarea" :rows="4" placeholder="描述观察事实，避免写入不必要的直接身份信息" /></el-form-item>
        <el-form-item label="整改要求" class="span-2" required><el-input v-model="form.action" type="textarea" :rows="3" placeholder="明确中心需要完成的 Action / Evidence" /></el-form-item>
      </div>
    </el-form>
    <footer class="finding-actions"><el-button @click="visible = false">取消</el-button><el-button type="primary" @click="save">保存 Finding</el-button></footer>
    </div>
  </PageFrame>
</template>

<style scoped>
.finding-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .finding-page :deep(.form-grid-2) { grid-template-columns: 1fr; } .finding-page :deep(.span-2) { grid-column: auto; } .finding-page :deep(.el-form-item) { display: block; } .finding-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .finding-page :deep(.el-form-item__content) { margin-left: 0 !important; } }
</style>
