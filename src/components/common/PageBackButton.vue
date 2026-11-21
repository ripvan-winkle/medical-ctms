<script setup>
import { ArrowLeft } from '@element-plus/icons-vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <el-button v-bind="$attrs" class="ctms-page-back" circle :icon="ArrowLeft">
    <span class="ctms-visually-hidden"><slot /></span>
  </el-button>
</template>

<style scoped>
.ctms-page-back.el-button {
  --el-button-text-color: var(--ctms-primary);
  --el-button-bg-color: var(--color-bg);
  --el-button-border-color: var(--border-default);
  flex: none;
  width: 36px;
  height: 36px;
  padding: 0;
  box-shadow: var(--ctms-shadow-card);
}
.ctms-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
