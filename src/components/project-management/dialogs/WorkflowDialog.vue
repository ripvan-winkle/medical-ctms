<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  form: { type: Object, required: true }
})
const emit = defineEmits(['update:modelValue', 'submit'])
const visible = computed({ get: () => props.modelValue, set: value => emit('update:modelValue', value) })
</script>

<template>
  <el-dialog v-model="visible" title="新建流程模板" width="650px">
    <el-form label-width="100px">
      <el-form-item label="流程名称"><el-input v-model="form.name" /></el-form-item>
      <el-form-item label="项目类型"><el-select v-model="form.projectType" style="width:100%"><el-option label="注册类药物临床试验" value="注册类药物临床试验" /><el-option label="上市后研究" value="上市后研究" /></el-select></el-form-item>
      <el-form-item label="绑定SOP"><el-input v-model="form.sopVersion" placeholder="如 SOP-CTMS-01 V3.3" /></el-form-item>
      <el-form-item label="材料评审阶段"><el-switch v-model="form.reviewRequired" active-text="需要" inactive-text="跳过" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="visible = false">取消</el-button><el-button type="primary" @click="emit('submit')">创建</el-button></template>
  </el-dialog>
</template>
