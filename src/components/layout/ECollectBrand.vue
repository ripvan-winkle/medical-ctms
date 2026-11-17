<script setup>
import { FirstAidKit } from '@element-plus/icons-vue'

defineProps({ compact: Boolean })
</script>

<template>
  <div class="ctms-brand" aria-label="CTMS">
    <span class="ctms-brand-mark" aria-hidden="true"><el-icon><FirstAidKit /></el-icon></span>
    <span v-if="!compact">CTMS</span>
  </div>
</template>
