<script setup>
import { Box, Van, DocumentChecked, Promotion, RemoveFilled, SwitchButton, WarningFilled, Lock, Finished, Warning, List, TakeawayBox, Hide, Goods } from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})
defineEmits(['change'])

const iconMap = {
  overview: Box,
  packaging: TakeawayBox,
  trialdrugs: Goods,
  blinding: Hide,
  receive: Van,
  inventory: DocumentChecked,
  dispense: Promotion,
  recover: RemoveFilled,
  return: SwitchButton,
  warning: WarningFilled,
  isolate: Lock,
  report: Finished,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu drug-secondary-menu">
    <div class="platform-menu-head">
      <strong>药品管理</strong>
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
