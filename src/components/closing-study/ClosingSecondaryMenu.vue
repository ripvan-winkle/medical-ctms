<script setup>
import { List, Warning, TrendCharts } from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})
defineEmits(['change'])

// 只保留当前子菜单用得到的图标：原 closing / archive 两个子菜单已并入「项目阶段管理」的页签
const iconMap = {
  stage: TrendCharts,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu closing-secondary-menu">
    <div class="platform-menu-head">
      <strong>阶段管理</strong>
    </div>
    <button
      v-for="item in items"
      :key="item.key"
      class="platform-menu-item"
      :class="{ active: item.key === activeKey }"
      @click="$emit('change', item.key)"
    >
      <span class="platform-menu-icon">
        <el-icon><component :is="iconMap[item.key] || iconMap[item.icon] || List" /></el-icon>
      </span>
      <span class="platform-menu-text">
        <b>{{ item.label }}</b>
      </span>
    </button>
  </aside>
  </Teleport>
</template>
