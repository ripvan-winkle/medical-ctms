<script setup>
import { Menu, ArrowLeft } from '@element-plus/icons-vue'
import TopTools from './TopTools.vue'

defineProps({
  items: { type: Array, default: () => [] },
  activePath: { type: String, default: '' },
  // 顶级页（项目管理 / 系统平台）上，用「最近进入过的项目」提供返回入口，
  // 避免从工作台跳过来之后项目上下文彻底丢失。
  // ⚠️ 项目工作区（/workspace/:id/*）**不在顶栏显示项目名** ——
  //    那里由「课题信息条」承载标题与信息（对齐《RP - 科研项目管理》规范），
  //    顶栏再显示一次就成了重复。
  lastProject: { type: Object, default: null },
  projectId: { type: String, default: '' },
  account: { type: String, default: '' },
  mobile: Boolean,
  sidebarExpanded: { type: Boolean, default: false }
})
const emit = defineEmits(['navigate', 'back-to-workspace', 'toggle-sidebar'])
</script>

<template>
  <header class="topbar integrated-topbar">
    <div class="topbar-left">
      <button v-if="mobile" type="button" class="menu-button" aria-label="切换导航菜单" aria-controls="ctms-main-navigation" :aria-expanded="sidebarExpanded" @click="emit('toggle-sidebar')"><el-icon><Menu /></el-icon></button>
      <span class="ctms-workspace-title">{{ projectId ? '项目工作台' : '全院空间' }}</span>

      <!-- 顶级页：显示「返回项目工作区」，避免项目上下文丢失 -->
      <div v-if="lastProject" class="project-context-entry">
        <button class="project-context-back" @click="emit('back-to-workspace')">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回项目</span>
        </button>
        <span class="project-context-divider"></span>
        <div class="project-context-meta" :title="`${lastProject.projectName || ''} ${lastProject.projectNo || ''}`">
          <strong>{{ lastProject.projectName || '最近项目' }}</strong>
          <span>{{ lastProject.projectNo }}</span>
        </div>
      </div>

    </div>
    <div class="ctms-header-actions">
      <span class="ctms-header-divider" aria-hidden="true"></span>
      <TopTools :project-id="projectId" :account="account" />
    </div>
  </header>
</template>
