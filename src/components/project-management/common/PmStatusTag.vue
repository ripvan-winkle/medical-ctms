<script setup>
import { statusType } from '../../../utils/projectManagement.js'

defineProps({
  value: { type: [String, Number], default: '' },
  forceType: { type: String, default: '' }
})
</script>

<template>
  <el-tag :type="forceType || statusType(value)" effect="plain" size="small">{{ value }}</el-tag>
</template>
