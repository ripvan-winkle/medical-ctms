<script setup>
import { ref, onActivated, onDeactivated } from 'vue'
const menuMounted = ref(true)
onActivated(() => { menuMounted.value = true })
onDeactivated(() => { menuMounted.value = false })
import {
  Odometer, ChatLineRound, DocumentAdd, Stamp, RefreshLeft, FolderOpened,
  Files, Medal, SetUp, PieChart, Tickets
} from '@element-plus/icons-vue'

defineProps({
  items: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' }
})

defineEmits(['change'])

/** 菜单图标映射（与 ProjectManagementView 的 projectMenus 一一对应） */
const iconMap = {
  overview: Odometer,        // 项目概览
  intention: ChatLineRound,  // 材料评审
  application: DocumentAdd,  // 立项申请
  approval: Stamp,           // 立项审批
  returned: RefreshLeft,     // 退回修改
  project: FolderOpened,     // 项目
  documents: Files,          // 立项资料
  certificate: Medal,        // 立项批件
  workflow: SetUp,           // 流程配置
  report: PieChart           // 统计报表
}

/** 兜底图标：菜单项新增而忘记配图标时，至少不会渲染成空白 */
const fallbackIcon = Tickets

function iconOf(key) {
  return iconMap[key] || fallbackIcon
}
</script>

<template>
  <Teleport v-if="menuMounted" defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu project-secondary-menu">
    <div class="platform-menu-head">
      <strong>项目管理</strong>
    </div>
    <button
      v-for="item in items"
      :key="item.key"
      class="platform-menu-item"
      :class="{ active: item.key === activeKey }"
      @click="$emit('change', item.key)"
    >
      <span class="platform-menu-icon">
        <el-icon><component :is="iconOf(item.key)" /></el-icon>
      </span>
      <span class="platform-menu-text">
        <b>{{ item.label }}</b>
      </span>
    </button>
  </aside>
  </Teleport>
</template>
