<script setup>
import { DataAnalysis, List, Tickets, Warning, Refresh, TrendCharts, SetUp, DocumentChecked, View, Search } from '@element-plus/icons-vue'

defineProps({
  groups: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' },
})
defineEmits(['change'])

const iconMap = {
  overview: DataAnalysis,
  tasks: List,
  plans: Tickets,
  issues: Warning,
  tracking: Refresh,
  stats: TrendCharts,
  problemConfig: SetUp,
  sop: DocumentChecked,
  auditRecord: Search,
  monitoring: View,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu quality-secondary-menu">
    <div class="platform-menu-head">
      <strong>质控管理</strong>
    </div>
    <template v-for="group in groups" :key="group.label">
      <button
        v-for="item in group.items"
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
        <span v-if="item.badge" class="quality-menu-badge" :class="{ warn: item.badgeType === 'warn' }">
          {{ item.badge }}
        </span>
      </button>
    </template>
  </aside>
  </Teleport>
</template>

<style scoped>
.quality-menu-badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #a01838;
  color: #fff;
  font-size: var(--ctms-fs-aux);
  line-height: var(--ctms-lh-aux);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.quality-menu-badge.warn { background: #d69e00; }
</style>
