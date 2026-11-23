<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Menu, ArrowLeft, ArrowDown, Files, OfficeBuilding, HomeFilled, FolderOpened, Search, User, Tickets, FirstAidKit, Document, Finished } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { platformNavItems, projectWorkspaceModules } from '../data/modules.js'
import { projectRows } from '../data/projectManagement.js'
import InterviewScenarioSummary from './interview/InterviewScenarioSummary.vue'
import { currentInterviewProject, INTERVIEW_PROJECT } from '../data/interviewStartupSession.js'
import { isProjectApproved } from '../data/applicationToTmf.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { currentAccount, getUserRoleInProject } from '../data/platformManagement.js'
import { mvpHospitalLanding, mvpNavigation } from '../data/mvpNavigation.js'
import { roleChangeDestination } from '../utils/roleTransition.js'
import { statusType } from '../utils/projectManagement.js'
import ECollectBrand from './layout/ECollectBrand.vue'
import AppTopBar from './layout/AppTopBar.vue'
import TableColumnConfigurator from './common/TableColumnConfigurator.vue'

const sidebarOpen = ref(typeof window === 'undefined' || window.innerWidth >= 992)
const mobileOpen = ref(false)
const isMobile = ref(typeof window !== 'undefined' && window.innerWidth <= 768)
const collapsedMenuOpen = ref(false)
const collapsedMenuKey = ref('')
const collapsedMenuTop = ref(64)
const collapsedPopover = ref(null)
const sidebar = ref(null)
const viewportBand = width => width <= 768 ? 'mobile' : width < 992 ? 'compact' : 'wide'
let lastViewportBand = typeof window === 'undefined' ? 'wide' : viewportBand(window.innerWidth)
const moduleIcons = {
  'org-overview': OfficeBuilding, 'archive-completeness': Files, project: FolderOpened,
  workbench: HomeFilled, startup: Document, recruitment: Search, subject: User,
  visit: Tickets, drug: FirstAidKit, closing: Finished
}
let collapsedAnchor = null
function toggleSidebar() {
  if (isMobile.value) mobileOpen.value = !mobileOpen.value
  else {
    sidebarOpen.value = !sidebarOpen.value
    collapsedMenuOpen.value = false
  }
}
function closeCollapsedMenu(event) {
  if (event.type === 'keydown') {
    if (event.key === 'Escape' && isMobile.value && mobileOpen.value) {
      mobileOpen.value = false
      nextTick(() => document.querySelector('.menu-button')?.focus())
      return
    }
    if (event.key === 'Tab' && isMobile.value && mobileOpen.value && sidebar.value?.contains(event.target)) {
      const focusable = [...sidebar.value.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(element => element.getClientRects().length && !element.closest('[inert]'))
      if (!focusable.length) return
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus() }
      return
    }
    if (event.key === 'Escape' && collapsedMenuOpen.value) { collapsedMenuOpen.value = false; collapsedAnchor?.focus() }
  } else if (!event.target.closest('.ctms-sidebar')) collapsedMenuOpen.value = false
}
function syncSidebarViewport() {
  collapsedMenuOpen.value = false
  const band = viewportBand(window.innerWidth)
  if (band !== lastViewportBand && band !== 'mobile') sidebarOpen.value = band === 'wide'
  lastViewportBand = band
  isMobile.value = band === 'mobile'
  if (!isMobile.value) mobileOpen.value = false
}
watch(mobileOpen, async open => {
  if (open) {
    await nextTick()
    if (mobileOpen.value && isMobile.value) {
      const target = sidebar.value?.querySelector('[aria-current="page"], button:not([disabled])')
      target?.focus()
    }
  } else if (isMobile.value && sidebar.value?.contains(document.activeElement)) {
    await nextTick()
    document.querySelector('.menu-button')?.focus()
  }
})
onMounted(() => {
  document.addEventListener('click', closeCollapsedMenu)
  document.addEventListener('keydown', closeCollapsedMenu)
  window.addEventListener('resize', syncSidebarViewport)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeCollapsedMenu)
  document.removeEventListener('keydown', closeCollapsedMenu)
  window.removeEventListener('resize', syncSidebarViewport)
})

const route = useRoute()
const router = useRouter()
const deniedModuleName = computed(() => {
  const denied = route.query.denied
  if (typeof denied !== 'string' || !denied) return ''
  const projectScope = route.path.startsWith('/workspace/')
  if (projectScope) return projectWorkspaceModules.find(item => item.segment === denied)?.label || ''
  if (route.path === '/project') return platformNavItems.find(item => item.key === denied)?.label || ''
  return ''
})
function dismissDenial() {
  const { denied, ...query } = route.query
  return router.replace({ path: route.path, query, hash: route.hash })
}

// 当前登录账号：由登录页写入 localStorage，platformManagement 在模块加载时读取
// ⚠️ 不要再本地硬编码一份 —— 曾因此导致「换了账号但界面仍是 user01」
const CURRENT_ACCOUNT = currentAccount

// projectId 作为 ref 传入 composable，支持路由切换时响应式更新
const projectIdRef = computed(() => route.params.projectId ? String(route.params.projectId) : '')

const { role } = useRoleManagement(projectIdRef, CURRENT_ACCOUNT)
const activePath = computed(() => route.path)
const activeNavIndex = computed(() => navigationItems.value.findIndex(item => activePath.value === item.path || activePath.value.startsWith(item.path + '/')))
const EXPANDED_KEY = 'ctms_sidebar_expanded_v1'
function loadExpanded() {
  try {
    const value = JSON.parse(sessionStorage.getItem(EXPANDED_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}
const expanded = ref(loadExpanded())
const contextKey = computed(() => inProjectWorkspace.value ? `project:${projectIdRef.value}` : 'hospital')
function isExpanded(item) { return !!expanded.value[`${contextKey.value}:${item.key}`] }
function setExpanded(item, value) {
  expanded.value = { ...expanded.value, [`${contextKey.value}:${item.key}`]: value }
  try { sessionStorage.setItem(EXPANDED_KEY, JSON.stringify(expanded.value)) } catch { /* storage is optional */ }
}
function submenus(item) { return item?.children || [] }
function hasSubmenu(item) { return !!item && submenus(item).length > 1 }
function activateModule(item, event) {
  if (hasSubmenu(item) && (sidebarOpen.value || mobileOpen.value)) {
    setExpanded(item, !isExpanded(item))
    return
  }
  return navigate(item.path, event)
}
function navigateSub(item, sub) {
  const current = navigationItems.value.find(entry => entry.key === item?.key && entry.path === item?.path)
  if (!current || !submenus(current).some(entry => entry.key === sub?.key)) return
  mobileOpen.value = false
  collapsedMenuOpen.value = false
  const { projectNo, projectName } = route.query
  const query = { view: sub.key, ...item.query }
  if (item.path.startsWith('/workspace/')) {
    if (projectNo) query.projectNo = projectNo
    if (projectName) query.projectName = projectName
  }
  return router.push({ path: item.path, query })
}

const inProjectWorkspace = computed(() => route.path.startsWith('/workspace/'))
const hospitalSources = new Set(['/org-overview', '/project', '/my', '/recruitment', '/archive-completeness'])
const returnKey = id => `ctms_project_return:${CURRENT_ACCOUNT}:${id}`

watch(() => route.fullPath, (fullPath, previous) => {
  if (!previous || !projectIdRef.value) return
  const source = router.resolve(previous)
  if (!hospitalSources.has(source.path)) return
  try { sessionStorage.setItem(returnKey(projectIdRef.value), source.fullPath) } catch { /* storage is optional */ }
})
/** 由 projectId 从项目主数据取上下文 */
function projectContextById(id) {
  const p = projectRows.find(x => String(x.id) === String(id))
  if (!p) return null
  const interviewCase = p.projectNo === INTERVIEW_PROJECT && currentInterviewProject() === p
  return {
    id: String(p.id),
    projectNo: p.projectNo,
    projectName: p.shortName || p.name,
    shortName: p.shortName || p.name,
    name: p.name,
    interviewCase,
    phase: p.phase,
    status: interviewCase ? '' : p.status,
    approved: isProjectApproved(p)
  }
}

/**
 * 当前项目（**信息条**展示用）
 *
 * ⚠️ **以 projectId 从主数据派生**，不依赖 URL query。
 * 之前是读 `route.query.projectNo / projectName` —— 于是只要某次跳转没带上这两个参数
 * （例如工作台的所有待办 / 风险 / 快捷入口链接），项目区就整个消失，
 * 看起来像「项目丢了」。URL 参数只作为兜底补充。
 */
const currentProject = computed(() => {
  if (!inProjectWorkspace.value || !projectIdRef.value) return null
  return projectContextById(projectIdRef.value)
})

const navigationItems = computed(() => mvpNavigation(role.value, inProjectWorkspace.value ? projectIdRef.value : ''))
const collapsedMenuItem = computed(() => navigationItems.value.find(item => item.key === collapsedMenuKey.value) || null)
function isSubmenuCurrent(item, sub) {
  return activePath.value === item.path && route.query.view === sub.key
}

watch([activePath, navigationItems], () => {
  collapsedMenuOpen.value = false
  const item = navigationItems.value[activeNavIndex.value]
  if (hasSubmenu(item)) setExpanded(item, true)
}, { immediate: true })

async function navigate(path, event) {
  const item = navigationItems.value.find(entry => entry.path === path)
  if (!item) return
  const items = submenus(item)
  if (items.length === 1) return navigateSub(item, items[0])
  if (!sidebarOpen.value && !mobileOpen.value && !isMobile.value && item) {
    if (items.length > 1) {
      if (collapsedMenuOpen.value && collapsedMenuKey.value === item.key) { collapsedMenuOpen.value = false; return }
      collapsedMenuKey.value = item.key
      collapsedAnchor = event?.currentTarget || null
      const height = Math.min(items.length * 36 + 44, Math.floor(window.innerHeight * 0.7))
      collapsedMenuTop.value = Math.max(72, Math.min(collapsedAnchor?.getBoundingClientRect().top || 72, window.innerHeight - height - 12))
      collapsedMenuOpen.value = true
      await nextTick()
      collapsedPopover.value?.querySelector('button')?.focus()
      return
    }
  }
  mobileOpen.value = false
  if (path === '/recruitment' && route.query.detail) return router.push(path)
  if (activePath.value === path || activePath.value.startsWith(path + '/')) return
  if (inProjectWorkspace.value && path.startsWith('/workspace/')) {
    const { projectNo, projectName } = route.query
    return router.push({ path, query: { ...(projectNo ? { projectNo } : {}), ...(projectName ? { projectName } : {}) } })
  }
  return router.push(path)
}

function backToHospital() {
  mobileOpen.value = false
  const hospitalRole = getUserRoleInProject(CURRENT_ACCOUNT, '')
  let path
  try { path = sessionStorage.getItem(returnKey(projectIdRef.value)) } catch { /* storage is optional */ }
  if (path?.startsWith('/') && !path.startsWith('//')) {
    const source = router.resolve(path)
    if (hospitalSources.has(source.path) && !roleChangeDestination(source, hospitalRole)) {
      if (window.history.state?.back === source.fullPath) return router.back()
      return router.push(source.fullPath)
    }
  }
  return router.push(mvpHospitalLanding(hospitalRole))
}
</script>

<template>
  <div class="shell ctms-shell">
    <div class="ctms-shell-body">
      <button v-if="mobileOpen" type="button" class="ctms-sidebar-backdrop" tabindex="-1" aria-label="关闭导航菜单" @click="mobileOpen = false"></button>
      <aside id="ctms-main-navigation" ref="sidebar" class="ctms-sidebar" :class="{ 'is-collapsed': !isMobile && !sidebarOpen, 'is-mobile-open': mobileOpen }" :inert="isMobile && !mobileOpen" :aria-hidden="isMobile && !mobileOpen ? 'true' : undefined" aria-label="主导航" :role="isMobile ? 'dialog' : undefined" :aria-modal="isMobile && mobileOpen ? true : undefined">
        <ECollectBrand :compact="!isMobile && !sidebarOpen" />
        <div class="ctms-context" v-if="inProjectWorkspace">
          <button class="ctms-back" @click="backToHospital"><el-icon><ArrowLeft /></el-icon><span>返回全院</span></button>
          <div v-if="currentProject" class="ctms-context-name ctms-project-context" :class="{ 'is-formal': currentProject.approved }" :title="`${currentProject.name} ${currentProject.projectNo}`">
            <div class="ctms-project-kind">{{ currentProject.approved ? '正式项目' : '项目记录' }}</div>
            <strong>{{ currentProject.projectName }}</strong>
            <div class="ctms-project-meta">
              <span>{{ currentProject.projectNo }}</span>
              <el-tag v-if="currentProject.status" :type="statusType(currentProject.status)" effect="light" size="small">{{ currentProject.status }}</el-tag>
            </div>
            <InterviewScenarioSummary v-if="currentProject.interviewCase" compact />
            <div v-else-if="currentProject.phase" class="ctms-project-phase">{{ currentProject.phase }}</div>
          </div>
          <div v-else class="ctms-context-name">项目不存在或当前会话中不可用</div>
        </div>
        <nav class="ctms-primary-nav" :class="{ 'ctms-project-nav': inProjectWorkspace }" :aria-label="inProjectWorkspace ? '项目菜单' : '全院菜单'">
          <template v-for="(item, index) in navigationItems" :key="item.key">
            <div class="ctms-nav-row" :class="{ 'is-current': activeNavIndex === index }" :style="{ order: index * 3 + 1 }">
              <button class="ctms-nav-link" :title="item.label" :aria-label="item.label" :aria-haspopup="!sidebarOpen && !mobileOpen && submenus(item).length > 1 ? 'dialog' : undefined" :aria-controls="!sidebarOpen && !mobileOpen && submenus(item).length > 1 ? 'ctms-collapsed-popover' : undefined" :aria-expanded="hasSubmenu(item) ? (sidebarOpen || mobileOpen ? isExpanded(item) : collapsedMenuOpen && collapsedMenuKey === item.key) : undefined" :class="{ active: activeNavIndex === index && (!hasSubmenu(item) || !isExpanded(item) || (!sidebarOpen && !mobileOpen)) }" :aria-current="activeNavIndex === index && !hasSubmenu(item) ? 'page' : undefined" @click="activateModule(item, $event)">
                <el-icon><component :is="moduleIcons[item.key] || Menu" /></el-icon><span>{{ item.label }}</span>
                <el-icon v-if="hasSubmenu(item)" class="ctms-nav-chevron" :class="{ 'is-open': isExpanded(item) }"><ArrowDown /></el-icon>
              </button>
            </div>
            <div v-if="hasSubmenu(item) && isExpanded(item)" class="ctms-nav-submenu" :style="{ order: index * 3 + 2 }">
              <button v-for="sub in submenus(item)" :key="sub.key" type="button" :aria-current="isSubmenuCurrent(item, sub) ? 'page' : undefined" @click="navigateSub(item, sub)">{{ sub.label }}</button>
            </div>
          </template>

        </nav>
        <div id="ctms-submenu-target" class="is-hidden" inert></div>
        <div v-if="collapsedMenuOpen && collapsedMenuItem && !sidebarOpen && !mobileOpen" id="ctms-collapsed-popover" ref="collapsedPopover" role="dialog" class="ctms-collapsed-popover" :style="{ top: `${collapsedMenuTop}px`, maxHeight: `min(70vh, calc(100dvh - ${collapsedMenuTop}px - 12px))` }" :aria-label="`${collapsedMenuItem.label}菜单`">
          <div class="ctms-collapsed-title">{{ collapsedMenuItem.label }}</div>
          <button v-for="sub in submenus(collapsedMenuItem)" :key="sub.key" type="button" :class="{ active: isSubmenuCurrent(collapsedMenuItem, sub) }" :aria-current="isSubmenuCurrent(collapsedMenuItem, sub) ? 'page' : undefined" @click="navigateSub(collapsedMenuItem, sub)">{{ sub.label }}</button>
        </div>
        <div class="ctms-sidebar-footer">
          <button type="button" class="ctms-collapse" :aria-expanded="sidebarOpen" :aria-label="sidebarOpen ? '折叠导航' : '展开导航'" @click="toggleSidebar">
            <el-icon><ArrowLeft v-if="sidebarOpen" /><Menu v-else /></el-icon>
          </button>
        </div>
      </aside>
      <div class="ctms-workspace" :inert="isMobile && mobileOpen">
        <AppTopBar :project-id="projectIdRef" :account="CURRENT_ACCOUNT" :mobile="isMobile" :sidebar-expanded="mobileOpen" @toggle-sidebar="toggleSidebar" />
        <div v-if="deniedModuleName" :key="`${route.path}:${deniedModuleName}`" class="ctms-navigation-denied">
          <el-alert :title="`当前角色无权访问${deniedModuleName}，已返回可用页面。`"
            type="warning" show-icon close-text="知道了" @close="dismissDenial" />
        </div>
        <main class="main-area">
          <RouterView v-slot="{ Component }">
            <KeepAlive include="ProjectManagementView"><component :is="Component" :key="route.path" /></KeepAlive>
          </RouterView>
          <TableColumnConfigurator />
        </main>
      </div>
    </div>
  </div>
</template>
