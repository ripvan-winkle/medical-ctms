<script setup>
import { Document, Coin, Warning, List, Plus, Minus, DataAnalysis } from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})

defineEmits(['change'])

const iconMap = {
  contract: Document,
  fund: Coin,
  audit: Warning,
  statistics: DataAnalysis,
  'contract-new': Plus,
  'fund-income': Plus,
  'fund-expense': Minus
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu finance-secondary-menu">
    <div class="platform-menu-head">
      <strong>财务管理</strong>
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
        <i v-if="item.action" class="finance-menu-badge">维护</i>
      </span>
    </button>
  </aside>
  </Teleport>
</template>

<style scoped>
.finance-menu-badge {
  font-style: normal; margin-left: 6px; padding: 0 5px;
  border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  background: #f0f6ff; color: #185FA5;
}
</style>
