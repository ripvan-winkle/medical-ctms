<script setup>
import { DataAnalysis, Calendar, List, TrendCharts, Timer, DocumentChecked, Files, SetUp, Warning, Clock } from '@element-plus/icons-vue'

defineProps({
  groups: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' },
})
defineEmits(['change'])

const iconMap = {
  overview: DataAnalysis,
  schedule: List,
  calendar: Calendar,
  timeline: TrendCharts,
  compliance: DocumentChecked,
  windowRule: Timer,
  activity: Files,
  config: SetUp,
  phase1: Clock,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu visit-secondary-menu">
    <div class="platform-menu-head">
      <strong>访视管理</strong>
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
        <span v-if="item.badge" class="visit-menu-badge" :class="{ warn: item.badgeType === 'warn' }">
          {{ item.badge }}
        </span>
      </button>
    </template>
  </aside>
  </Teleport>
</template>

<style scoped>
.visit-menu-badge {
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
.visit-menu-badge.warn { background: #d69e00; }
</style>
