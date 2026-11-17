<script setup>
import { reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, record: Object, available: { type: Boolean, default: true } })
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ response: '', responder: 'CRC / 研究者' })
const formRef = ref(null)
const { markBaseline, close } = useFormLeaveGuard(() => form, () => props.modelValue, () => emit('update:modelValue', false))

watch(() => props.modelValue, visible => {
  if (!visible) return
  Object.assign(form, {
    response: props.record?.response || '',
    responder: props.record?.replyBy || props.record?.owner || 'CRC / 研究者'
  })
  markBaseline()
})

async function submit() {
  if (!props.available) return
  const record = props.record
  const snapshot = JSON.stringify(form)
  const ok = formRef.value ? await formRef.value.validate().catch(() => false) : false
  if (!ok || !props.modelValue || !props.available || props.record !== record || JSON.stringify(form) !== snapshot) return
  emit('save', { ...form })
}
</script>

<template>
  <el-dialog :model-value="modelValue" :before-close="close" title="回复质控问题" width="680px" align-center @close="emit('update:modelValue', false)">
    <el-alert v-if="!available" title="项目、角色或问题已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" />
    <div v-show="available">
    <div v-if="record" class="compact-summary">
      <div><span>质控编号</span><b>{{ record.taskNo }}</b></div>
      <div><span>问题等级</span><b>{{ record.issueLevel || '-' }}</b></div>
      <div class="span-2"><span>问题内容</span><b>{{ record.issueContent || '暂无登记问题，可直接补充回复内容' }}</b></div>
    </div>
    <el-form ref="formRef" :model="form" label-width="88px" class="management-form">
      <el-form-item label="回复人" prop="responder" :rules="[{ required: true, message: '请输入回复人' }]">
        <el-input v-model="form.responder" placeholder="CRC / 研究者 / 其他责任人" />
      </el-form-item>
      <el-form-item label="问题回复" prop="response" :rules="[{ required: true, message: '请输入问题回复' }]">
        <el-input v-model="form.response" type="textarea" :rows="5" maxlength="1000" show-word-limit placeholder="请输入整改说明、补充材料说明或研究者回复" />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :disabled="!available" @click="submit">提交回复</el-button>
    </template>
  </el-dialog>
</template>
