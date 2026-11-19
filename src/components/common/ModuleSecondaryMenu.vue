<script setup>
import { DataAnalysis, List, Tickets, Warning, Refresh, TrendCharts, SetUp, DocumentChecked, Document,
  User, UserFilled, FirstAidKit, CircleCheck, AlarmClock, Files, PieChart, Histogram, Bell, Lock } from '@element-plus/icons-vue'

/**
 * 模块二级菜单通用组件
 * 试验参与者管理 / 安全事件 / 质控管理 的菜单结构一致，故抽成通用组件。
 * 用 iconKey 指定图标，避免各模块重复写一遍菜单。
 */
defineProps({
  title: { type: String, required: true },
  groups: { type: Array, default: () => [] },
  activeKey: { type: String, default: '' },
  /** 附加类名，便于按模块微调宽度等 */
  menuClass: { type: String, default: '' }
})
defineEmits(['change'])

const ICONS = {
  overview: DataAnalysis,
  list: List,
  plans: Tickets,
  issue: Warning,
  tracking: Refresh,
  stats: TrendCharts,
  config: SetUp,
  sop: DocumentChecked,
  audit: Warning,
  subject: User,
  subjectList: UserFilled,
  enrollment: Tickets,
  funnel: Histogram,
  exit: CircleCheck,
  safety: FirstAidKit,
  sae: AlarmClock,
  susar: Bell,
  analysis: PieChart,
  files: Files,
  template: Document,
  lock: Lock
}
</script>

<template>
  <Teleport defer to="#ctms-submenu-target">
  <aside class="platform-secondary-menu" :class="menuClass">
    <div class="platform-menu-head">
      <strong>{{ title }}</strong>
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
          <el-icon><component :is="ICONS[item.icon] || ICONS[item.key] || List" /></el-icon>
        </span>
        <span class="platform-menu-text"><b>{{ item.label }}</b></span>
        <span v-if="item.badge" class="module-menu-badge" :class="item.badgeType">{{ item.badge }}</span>
      </button>
    </template>
  </aside>
  </Teleport>
</template>

<style scoped>
.module-menu-badge {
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
.module-menu-badge.warn { background: #d69e00; }
.module-menu-badge.ok { background: var(--el-color-success); }
</style>
