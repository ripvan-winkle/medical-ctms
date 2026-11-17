<script setup>
import { reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
const props = defineProps({ modelValue: Boolean, record: Object, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue','save'])
const form = reactive({ response: '', status: '整改中' })
const { markBaseline, close } = useFormLeaveGuard(() => form, () => props.modelValue, () => emit('update:modelValue', false))
watch(() => props.modelValue, visible => { if (visible) { Object.assign(form, { response: props.record?.response || '', status: props.record?.status === '已关闭' ? '已关闭' : '整改中' }); markBaseline() } })
function submit(){ if(!props.available || !form.response.trim()) return; emit('save',{...form}) }
</script>
<template>
  <el-dialog :model-value="modelValue" :before-close="close" title="问题跟踪 / 整改回复" width="680px" align-center @close="emit('update:modelValue',false)">
    <el-alert v-if="!available" title="项目、角色或问题已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" />
    <div v-show="available">
    <div v-if="record" class="compact-summary"><div><span>质控编号</span><b>{{record.taskNo}}</b></div><div><span>问题等级</span><b>{{record.issueLevel || '-'}}</b></div><div class="span-2"><span>问题内容</span><b>{{record.issueContent || '暂无登记问题'}}</b></div></div>
    <el-form label-width="88px"><el-form-item label="整改回复"><el-input v-model="form.response" type="textarea" :rows="5" placeholder="请输入整改说明或研究者/CRC回复" /></el-form-item><el-form-item label="处理结果"><el-radio-group v-model="form.status"><el-radio-button label="整改中" /><el-radio-button label="已关闭" /></el-radio-group></el-form-item></el-form>
    </div>
    <template #footer><el-button @click="close">取消</el-button><el-button type="primary" :disabled="!available || !form.response.trim()" @click="submit">保存</el-button></template>
  </el-dialog>
</template>
