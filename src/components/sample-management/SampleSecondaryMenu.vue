<script setup>
import { DataAnalysis, Files, Van, Delete, DocumentChecked, Warning, List, Share } from '@element-plus/icons-vue'

defineProps({
  groups: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' },
})
defineEmits(['change'])

const iconMap = {
  overview: DataAnalysis,
  inventory: Files,
  chain: Van,
  disposal: Delete,
  compliance: DocumentChecked,
  export: Share,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu sample-secondary-menu">
    <div class="platform-menu-head">
      <strong>生物样本管理</strong>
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
        <span v-if="item.badge" class="sample-menu-badge">{{ item.badge }}</span>
      </button>
    </template>
  </aside>
  </Teleport>
</template>

<style scoped>
.sample-menu-badge {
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
</style>
