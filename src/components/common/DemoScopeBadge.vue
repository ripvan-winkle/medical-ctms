<script setup>
defineProps({ label: { type: String, required: true } })
</script>

<template>
  <el-tag type="info" effect="plain" size="small" class="demo-scope-badge">{{ label }}</el-tag>
</template>

<style scoped>
.demo-scope-badge { margin-right: 8px; vertical-align: baseline; }
</style>
