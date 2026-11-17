<script setup>
import { computed, reactive, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { subjectStatusOptions } from '../../../data/subjectManagement.js'

const props = defineProps({ modelValue: Boolean, available: { type: Boolean, default: true }, subject: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue', 'save'])
const form = reactive({ status: '', reason: '' })
const { markBaseline, close } = useFormLeaveGuard(form, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline })
const availableStatuses = computed(() => subjectStatusOptions.filter(item => item !== props.subject?.status))

watch(() => props.modelValue, (value) => {
  if (value) { Object.assign(form, { status: '', reason: '' }); markBaseline() }
})

function save() {
  if (!props.available || !form.status || !form.reason.trim()) return
  emit('save', { ...form })
}
</script>

<template>
  <el-dialog :model-value="modelValue" :before-close="close" @update:model-value="emit('update:modelValue', $event)" title="试验参与者状态变更" width="560px">
    <el-alert v-if="!available" title="项目、角色或参与者状态已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="available">
    <div class="compact-summary" v-if="subject">
      <div><span>筛选号</span><b>{{ subject.screenNo }}</b></div>
      <div><span>姓名</span><b>{{ subject.name }}</b></div>
      <div><span>当前状态</span><b>{{ subject.status }}</b></div>
      <div><span>当前访视</span><b>{{ subject.currentVisit }}</b></div>
    </div>
    <el-form label-width="90px">
      <el-form-item label="变更为" required>
        <el-select v-model="form.status" style="width:100%" placeholder="请选择目标状态">
          <el-option v-for="item in availableStatuses" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="变更原因" required>
        <el-input v-model="form.reason" type="textarea" :rows="4" maxlength="300" show-word-limit placeholder="请输入状态变更原因，保存后将记录在状态历史中" />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="close()">取消</el-button>
      <el-button type="primary" :disabled="!available" @click="save">确认变更</el-button>
    </template>
  </el-dialog>
</template>
