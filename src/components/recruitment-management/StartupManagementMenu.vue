<script setup>
import { FolderOpened, Document, Setting, Search, Link, Files, UserFilled, Stamp, List, Warning, Switch } from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})
defineEmits(['change'])

const iconMap = {
  'project-archive': FolderOpened,
  'protocol-design': Document,
  'institution-review': Setting,
  'ethics-review': Search,
  'contract-budget': Link,
  'startup-prep': Files,
  'study-team': UserFilled,
  'personnel-change': Switch,
  'hgrac-approval': Stamp,
  audit: Warning
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu startup-secondary-menu">
    <div class="platform-menu-head">
      <strong>启动管理</strong>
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
