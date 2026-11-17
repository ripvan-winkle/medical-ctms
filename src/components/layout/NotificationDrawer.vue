<script setup>
/**
 * 提醒信息（顶栏铃铛打开）
 *
 * 汇总各模块的待处理事项；点条目即标为已读，带 target 的「去处理」跳到对应模块。
 * 已读状态写在 data/notifications.js 的模块级 reactive 单例里，跨页面共享。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Bell } from '@element-plus/icons-vue'
import { navigateNotification, notificationActionLabel } from '../../utils/notificationNavigation.js'
import { projectRows } from '../../data/projectManagement.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import {
  notifications, notificationCategories, notificationUnread,
  markNotificationRead, markAllNotificationsRead
} from '../../data/notifications.js'

const props = defineProps({
  modelValue: Boolean,
  projectId: { type: [String, Object], default: '' }
})
const emit = defineEmits(['update:modelValue'])

const router = useRouter()
const { role } = useRoleManagement()
const activeCategory = ref('全部')

const pid = computed(() =>
  props.projectId && typeof props.projectId === 'object' && 'value' in props.projectId
    ? props.projectId.value
    : String(props.projectId || ''))

const rows = computed(() =>
  activeCategory.value === '全部'
    ? notifications
    : notifications.filter(x => x.category === activeCategory.value))

function levelTagType(level) {
  if (level === 'danger') return 'danger'
  if (level === 'warning') return 'warning'
  return 'info'
}

function markAll() {
  markAllNotificationsRead()
  ElMessage.success('已全部标记为已读')
}

/** 点条目：标记已读 + （有落点时）跳到对应模块 */
async function go(item) {
  const result = await navigateNotification(router, item.target, pid.value, role.value)
  if (result === 'project-required') return ElMessage.info(item.target?.projectNo ? `请先进入项目 ${item.target.projectNo}，再处理该提醒` : '请先选择项目，再查看该提醒')
  if (result === 'project-mismatch') return ElMessage.warning(`该提醒属于项目 ${item.target.projectNo}，请切换至该项目后处理`)
  if (result === 'project-unavailable') return ElMessage.warning('项目不存在或编号不唯一，无法定位该提醒')
  if (result === 'unavailable') return ElMessage.warning('当前角色无法访问该提醒的处理页面')
  if (result === 'cancelled') return
  markNotificationRead(item.id)
  if (result === 'navigated') emit('update:modelValue', false)
}
</script>

<template>
  <el-drawer :model-value="modelValue" :size="'min(540px, 100vw)'" title="提醒信息" append-to-body @close="emit('update:modelValue', false)">
    <p class="nt-demo">演示提醒：已读状态仅在当前会话保留，提醒时效和处理状态不会同步业务数据。</p>
    <div class="nt-toolbar">
      <el-radio-group v-model="activeCategory" size="small" aria-label="提醒分类">
        <el-radio-button v-for="c in notificationCategories" :key="c" :label="c" />
      </el-radio-group>
      <el-button link type="primary" :disabled="notificationUnread === 0" @click="markAll">全部已读</el-button>
    </div>

    <div v-if="!rows.length" class="nt-empty">
      <el-icon><Bell /></el-icon>
      暂无提醒
    </div>

    <ul v-else class="nt-list">
      <li
        v-for="n in rows"
        :key="n.id"
        class="nt-item"
        :class="{ unread: !n.read }"
      >
        <button type="button" class="nt-button" @click="go(n)">
        <span class="nt-dot" :class="{ on: !n.read }" />
        <div class="nt-main">
          <div class="nt-title">
            <el-tag :type="levelTagType(n.level)" effect="plain" size="small">{{ n.category }}</el-tag>
            <b>{{ n.title }}</b>
            <span class="nt-read-state">{{ n.read ? '已读' : '未读' }}</span>
          </div>
          <div class="nt-detail">{{ n.detail }}</div>
          <div class="nt-foot">
            <span class="nt-time">{{ n.time }}</span>
            <span v-if="n.target" class="nt-go">{{ notificationActionLabel(n.target, pid, projectRows, router, role) }} →</span>
          </div>
        </div>
        </button>
        <button v-if="!n.read" type="button" class="nt-mark-read" :aria-label="`将${n.title}标记为已读`" @click="markNotificationRead(n.id)">标记已读</button>
      </li>
    </ul>
  </el-drawer>
</template>

<style scoped>
.nt-toolbar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  margin-bottom: 12px; flex-wrap: wrap;
}
.nt-demo { margin: 0 0 12px; color: var(--ctms-text-secondary, #64748b); font-size: 12px; line-height: 1.6; }
.nt-empty {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 60px 0; color: #898c95; font-size: 13px;
}
.nt-list { list-style: none; margin: 0; padding: 0; }
.nt-item {
  display: flex; align-items: flex-start;
  border-bottom: 1px solid #f1f1f2;
  transition: background .15s;
}
.nt-button { display: flex; flex: 1; min-width: 0; gap: 10px; padding: 12px 10px; border: 0; color: inherit; background: transparent; text-align: left; cursor: pointer; }
.nt-button:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: -2px; }
.nt-mark-read { flex: none; margin: 12px 10px 0 0; padding: 4px 6px; border: 0; border-radius: 4px; color: #1a5fb4; background: transparent; cursor: pointer; font-size: 12px; }
.nt-mark-read:hover { background: #e5effb; }
.nt-mark-read:focus-visible { outline: 2px solid var(--ctms-primary); outline-offset: 1px; }
.nt-item:hover { background: #f7f9fc; }
.nt-item.unread { background: #f5f9ff; }
.nt-dot { width: 7px; height: 7px; border-radius: 50%; margin-top: 6px; flex: none; background: transparent; }
.nt-dot.on { background: #a01838; }
.nt-main { min-width: 0; flex: 1; }
.nt-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.nt-title b { min-width: 0; overflow-wrap: anywhere; font-size: 13.5px; color: #24242d; font-weight: 500; }
.nt-read-state { color: #686e7b; font-size: 12px; }
.nt-item.unread .nt-title b { font-weight: 600; }
.nt-detail { margin-top: 4px; overflow-wrap: anywhere; font-size: 12.5px; color: #50505b; line-height: 1.6; }
.nt-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.nt-time { font-size: 11.5px; color: #a0a3ab; }
.nt-go { min-width: 0; overflow-wrap: anywhere; font-size: 11.5px; color: #1a5fb4; }
</style>
