<script setup>
defineProps({ modelValue: Boolean, file: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <el-dialog :model-value="modelValue" :title="file?.name || '文档预览'" class="document-preview-dialog" width="820px" align-center @close="emit('update:modelValue', false)">
    <div v-if="file" class="document-preview">
      <div class="document-preview-paper">
        <div class="preview-file-icon">{{ (file.ext || 'FILE').toUpperCase() }}</div>
        <h3>{{ file.name }}</h3>
        <p>当前为前端 Mock 文档预览区域。</p>
        <div class="preview-meta">
          <span>版本：{{ file.version }}</span><span>版本日期：{{ file.versionDate }}</span><span>维护人：{{ file.owner }}</span><span>状态：{{ file.status }}</span>
        </div>
        <div class="preview-lines"><i v-for="i in 11" :key="i"></i></div>
      </div>
    </div>
    <template #footer><el-button @click="emit('update:modelValue', false)">关闭</el-button></template>
  </el-dialog>
</template>
