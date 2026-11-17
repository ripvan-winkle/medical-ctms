<script setup>
import {
  UserFilled,
  User,
  OfficeBuilding,
  Collection,
  Connection,
  Bell,
  Document,
  List
} from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})
defineEmits(['change'])

const iconMap = {
  role: UserFilled,
  user: User,
  company: OfficeBuilding,
  dictionary: Collection,
  drugDictionary: Collection,
  workflow: Connection,
  message: Bell,
  log: Document
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu">
    <div class="platform-menu-head">
      <strong>系统平台</strong>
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
