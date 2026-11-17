<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props = defineProps({ modelValue: Boolean, record: Object, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ reason: '' })
const { markBaseline, close } = useFormLeaveGuard(() => form, () => props.modelValue, () => emit('update:modelValue', false))
watch(() => props.modelValue, visible => { if (visible) { form.reason = ''; markBaseline() } })
function submit() { if (!props.available || !form.reason.trim()) return; emit('save', { ...form }) }
</script>
<template>
  <el-dialog :model-value="modelValue" :before-close="close" title="退回质控任务" width="620px" align-center @close="emit('update:modelValue', false)">
    <el-alert v-if="!available" title="项目、角色或任务已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" />
    <div v-show="available">
    <div v-if="record" class="compact-summary">
      <div><span>质控编号</span><b>{{ record.taskNo }}</b></div>
      <div><span>当前状态</span><b>{{ record.status }}</b></div>
    </div>
    <el-form label-width="88px" class="management-form">
      <el-form-item label="退回原因" :rules="[{ required: true, message: '请填写退回原因' }]">
        <el-input v-model="form.reason" type="textarea" :rows="4" placeholder="请说明退回原因，例如范围不清、责任人未落实、需重新执行等" />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :disabled="!available || !form.reason.trim()" @click="submit">确认退回</el-button>
    </template>
  </el-dialog>
</template>
