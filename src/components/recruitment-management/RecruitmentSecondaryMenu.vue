<script setup>
import { Search, CircleCheck, User, Document, Files, MagicStick, DataAnalysis, DocumentChecked, List } from '@element-plus/icons-vue'

defineProps({
  groups: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' },
})
defineEmits(['change'])

const iconMap = {
  screening: Search,
  review: CircleCheck,
  mine: User,
  protocol: Document,
  criteria: Files,
  engine: MagicStick,
  overview: DataAnalysis,
  audit: DocumentChecked
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu recruitment-secondary-menu">
    <div class="platform-menu-head">
      <strong>智能招募</strong>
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
        <span v-if="item.badge" class="recruitment-menu-badge">{{ item.badge }}</span>
      </button>
    </template>
  </aside>
  </Teleport>
</template>

<style scoped>
.recruitment-menu-badge {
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
