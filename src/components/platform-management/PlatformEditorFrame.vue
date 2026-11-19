<script setup>
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'

defineProps({
  title: { type: String, required: true },
  backLabel: { type: String, required: true }
})
defineEmits(['back'])
</script>

<template>
  <PageFrame kind="workspace" class="platform-editor-frame">
    <PageHeader :title="title">
      <template #actions>
        <el-button link type="primary" @click="$emit('back')">{{ backLabel }}</el-button>
      </template>
    </PageHeader>
    <slot />
  </PageFrame>
</template>

<style scoped>
.platform-editor-frame { min-height: 0; overflow: auto; }
</style>
