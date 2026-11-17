<script setup>
import { ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: { type: Boolean, default: true }, projectNo: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'import'])
const fileName = ref('')
const { markBaseline, close } = useFormLeaveGuard(() => fileName.value, () => props.modelValue, () => emit('update:modelValue', false))
defineExpose({ markBaseline })

watch(() => props.modelValue, (value) => { if (value) { fileName.value = ''; markBaseline() } })
function onFileChange(file) { fileName.value = file.name }
</script>

<template>
  <el-dialog :model-value="modelValue" :before-close="close" @update:model-value="emit('update:modelValue', $event)" title="试验参与者数据导入" width="580px" destroy-on-close>
    <el-alert v-if="!available" title="项目或角色已变化，草稿已保留" type="warning" :closable="false" />
    <div v-show="available">
    <el-alert type="info" :closable="false" show-icon>
      <template #title>模拟导入 · {{ projectNo }}</template>
      不会上传或读取所选文件；确认后将在当前项目生成 2 条模拟参与者记录，会话刷新后重置。
    </el-alert>
    <div class="upload-box">
      <el-upload drag :auto-upload="false" :limit="1" accept=".xlsx,.xls,.csv" :on-change="onFileChange" :on-remove="() => fileName = ''">
        <div class="upload-main">拖拽文件到此处，或点击选择文件</div>
        <template #tip><div class="el-upload__tip">支持 .xlsx / .xls / .csv</div></template>
      </el-upload>
      <div v-if="fileName" class="selected-file">已选择：{{ fileName }}</div>
    </div>
    </div>
    <template #footer>
      <el-button @click="close()">取消</el-button>
      <el-button type="primary" :disabled="!available || !fileName" @click="$emit('import', fileName)">模拟导入 2 条</el-button>
    </template>
  </el-dialog>
</template>
