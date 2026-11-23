<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Menu, ArrowLeft, ArrowDown, House, List, Files, Reading, OfficeBuilding, UserFilled, HomeFilled, FolderOpened, Calendar, Search, User, Tickets, Clock, FirstAidKit, Collection, Coin, CircleCheck, Monitor, WarningFilled, Document, Finished, Setting, DataAnalysis, Box } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { getFilteredModules, getFilteredPlatformNav, platformNavItems, projectWorkspaceModules } from '../data/modules.js'
import { projectRows } from '../data/projectManagement.js'
import { isProjectApproved } from '../data/applicationToTmf.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { currentAccount, platformMenus } from '../data/platformManagement.js'
import { sidebarMenuDefinitions } from '../data/sidebarMenus.js'
import { keepItem } from '../composables/useMenuAccess.js'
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
const moduleIcons = { 'system-home': House, 'access-scope-demo': UserFilled, 'org-overview': OfficeBuilding, my: List, audit: Tickets, 'institution-templates': Reading, 'archive-completeness': Files, project: FolderOpened, platform: Setting, 'drug-batch': Box, 'finance-overview': DataAnalysis,
  workbench: HomeFilled, startup: Document, meeting: Calendar, recruitment: Search, subject: User, visit: Tickets,
  followup: Clock, drug: FirstAidKit, sample: Collection, finance: Coin, quality: CircleCheck, remote: Monitor,
  safety: WarningFilled, document: FolderOpened, closing: Finished }
const projectNavGroups = [
  { label: '项目空间', keys: ['workbench'] },
  { label: '试验启动', keys: ['startup', 'meeting'] },
  { label: '研究执行', keys: ['recruitment', 'subject', 'visit', 'followup', 'drug', 'sample'] },
  { label: '监督与协作', keys: ['finance', 'quality', 'remote', 'safety', 'document'] },
  { label: '项目收尾', keys: ['closing'] }
]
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
function submenus(item) {
  if (item.path === '/recruitment') return []
  const definition = item.key === 'platform' ? { items: platformMenus } : sidebarMenuDefinitions[item.key]
  if (!definition) return []
  const all = definition.items || definition.groups.flatMap(group => group.items)
  return all.filter(sub => keepItem(role.value, item.key, sub, definition.roles || {}))
}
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
  if ((item.key === 'drug' && sub.key === 'dictionary') || (item.key === 'platform' && sub.key === 'drugDictionary')) return router.push('/platform/drug-dictionary')
  const { projectNo, projectName } = route.query
  const query = { view: sub.key }
  if (item.path.startsWith('/workspace/')) {
    if (projectNo) query.projectNo = projectNo
    if (projectName) query.projectName = projectName
  }
  return router.push({ path: item.path, query })
}

/**
 * 记住最近进入过的项目
 *
 * 「项目管理」「系统平台」是**顶级路由**（不在 /workspace/:projectId 下），
 * 从工作台跳过去时项目上下文会丢 —— 顶栏没有项目、也没有回去的入口。
 * 这里把最近的项目 id 存起来，顶级页据此显示「返回项目工作区」。
 */
const LAST_PROJECT_KEY = 'ctms_last_project'
const lastProjectId = ref(localStorage.getItem(LAST_PROJECT_KEY) || '')

function rememberProject(id) {
  lastProjectId.value = id
  if (id) localStorage.setItem(LAST_PROJECT_KEY, id)
  else localStorage.removeItem(LAST_PROJECT_KEY)
}

/** 进入项目 → 记住 */
watch(projectIdRef, (id) => {
  if (id) rememberProject(id)
}, { immediate: true })

/**
 * 「项目管理」是**项目列表页**，本身不属于任何项目 ——
 * 进入它就等于「离开了项目」，必须清掉上下文，
 * 否则顶栏会一直挂着上一个项目，看起来像还停留在那个项目里。
 */
watch(() => route.path, (p) => {
  if (String(p).startsWith('/project')) rememberProject('')
}, { immediate: true })

/** 顶级页显示「返回项目」用的上下文（带项目名，读缓存里的项目数据） */
const lastProjectContext = computed(() => {
  if (inProjectWorkspace.value || !lastProjectId.value) return null
  if (String(route.path).startsWith('/project')) return null   // 项目列表页不显示
  return projectContextById(lastProjectId.value)
})

const inProjectWorkspace = computed(() => route.path.startsWith('/workspace/'))

/** 由 projectId 从项目主数据取上下文 */
function projectContextById(id) {
  const p = projectRows.find(x => String(x.id) === String(id))
  if (!p) return null
  return {
    id: String(p.id),
    projectNo: p.projectNo,
    projectName: p.shortName || p.name,
    shortName: p.shortName || p.name,
    name: p.name,
    phase: p.phase,
    status: p.status,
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

// 模块过滤基于当前角色（响应式）
const workspaceModules = computed(() => getFilteredModules(role.value))

const navigationItems = computed(() => {
  // 项目外（项目管理 / 系统平台）也要按角色过滤 —— 见 modules.js 的 getFilteredPlatformNav
  if (!inProjectWorkspace.value) return getFilteredPlatformNav(role.value).filter(item => item.key !== 'access-scope-demo')
  return workspaceModules.value.map((item) => ({
    ...item,
    group: projectNavGroups.find(group => group.keys.includes(item.key))?.label,
    path: `/workspace/${projectIdRef.value}/${item.segment}`
  }))
})
const collapsedMenuItem = computed(() => navigationItems.value.find(item => item.key === collapsedMenuKey.value) || null)
function isCollapsedCurrent(item, sub) {
  const current = item.key === 'platform' && activePath.value === '/platform/drug-dictionary'
    ? 'drugDictionary'
    : typeof route.query.view === 'string' ? route.query.view : submenus(item)[0]?.key
  return (activePath.value === item.path || activePath.value.startsWith(item.path + '/')) && current === sub.key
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

function backToProjects() {
  mobileOpen.value = false
  router.push({ path: '/project', query: { view: 'project' } })
}

/** 从顶级页返回最近的项目工作区 */
function backToWorkspace() {
  if (!lastProjectId.value) { router.push('/project'); return }
  router.push({ path: `/workspace/${lastProjectId.value}/workbench` })
}
</script>

<template>
  <div class="shell ctms-shell">
    <div class="ctms-shell-body">
      <button v-if="mobileOpen" type="button" class="ctms-sidebar-backdrop" tabindex="-1" aria-label="关闭导航菜单" @click="mobileOpen = false"></button>
      <aside id="ctms-main-navigation" ref="sidebar" class="ctms-sidebar" :class="{ 'is-collapsed': !isMobile && !sidebarOpen, 'is-mobile-open': mobileOpen }" :inert="isMobile && !mobileOpen" :aria-hidden="isMobile && !mobileOpen ? 'true' : undefined" aria-label="主导航" :role="isMobile ? 'dialog' : undefined" :aria-modal="isMobile && mobileOpen ? true : undefined">
        <ECollectBrand :compact="!isMobile && !sidebarOpen" />
        <div class="ctms-context" v-if="inProjectWorkspace">
          <button class="ctms-back" @click="backToProjects"><el-icon><ArrowLeft /></el-icon><span>返回项目列表</span></button>
          <div v-if="currentProject" class="ctms-context-name ctms-project-context" :class="{ 'is-formal': currentProject.approved }" :title="`${currentProject.name} ${currentProject.projectNo}`">
            <div class="ctms-project-kind">{{ currentProject.approved ? '正式项目' : '项目记录' }}</div>
            <strong>{{ currentProject.projectName }}</strong>
            <div class="ctms-project-meta">
              <span>{{ currentProject.projectNo }}</span>
              <el-tag v-if="currentProject.status" :type="statusType(currentProject.status)" effect="light" size="small">{{ currentProject.status }}</el-tag>
            </div>
            <div v-if="currentProject.phase" class="ctms-project-phase">{{ currentProject.phase }}</div>
          </div>
          <div v-else class="ctms-context-name">项目不存在或当前会话中不可用</div>
        </div>
        <nav class="ctms-primary-nav" :class="{ 'ctms-project-nav': inProjectWorkspace }" :aria-label="inProjectWorkspace ? '项目菜单' : '全院菜单'">
          <template v-for="(item, index) in navigationItems" :key="item.key">
            <div v-if="item.group && item.group !== navigationItems[index - 1]?.group" class="ctms-nav-group" :style="{ order: index * 3 }">{{ item.group }}</div>
            <div class="ctms-nav-row" :class="{ 'is-current': activeNavIndex === index }" :style="{ order: index * 3 + 1 }">
              <button class="ctms-nav-link" :title="item.label" :aria-label="item.label" :aria-haspopup="!sidebarOpen && !mobileOpen && submenus(item).length > 1 ? 'dialog' : undefined" :aria-controls="!sidebarOpen && !mobileOpen && submenus(item).length > 1 ? 'ctms-collapsed-popover' : undefined" :aria-expanded="hasSubmenu(item) ? (sidebarOpen || mobileOpen ? isExpanded(item) : collapsedMenuOpen && collapsedMenuKey === item.key) : undefined" :class="{ active: activeNavIndex === index && (!hasSubmenu(item) || !isExpanded(item) || (!sidebarOpen && !mobileOpen)) }" :aria-current="activeNavIndex === index && !hasSubmenu(item) ? 'page' : undefined" @click="activateModule(item, $event)">
                <el-icon><component :is="moduleIcons[item.key] || Menu" /></el-icon><span>{{ item.label }}</span>
                <el-icon v-if="hasSubmenu(item)" class="ctms-nav-chevron" :class="{ 'is-open': isExpanded(item) }"><ArrowDown /></el-icon>
              </button>
            </div>
            <div v-if="activeNavIndex !== index && hasSubmenu(item) && isExpanded(item)" class="ctms-inactive-submenu" :style="{ order: index * 3 + 2 }">
              <button v-for="sub in submenus(item)" :key="sub.key" @click="navigateSub(item, sub)">{{ sub.label }}</button>
            </div>
          </template>
          <div id="ctms-submenu-target" :style="{ order: activeNavIndex * 3 + 2 }" :class="{ 'is-hidden': activeNavIndex < 0 || (!sidebarOpen && !mobileOpen) || !hasSubmenu(navigationItems[activeNavIndex]) || !isExpanded(navigationItems[activeNavIndex]) }" @click="mobileOpen = false; collapsedMenuOpen = false"></div>
        </nav>
        <div v-if="collapsedMenuOpen && collapsedMenuItem && !sidebarOpen && !mobileOpen" id="ctms-collapsed-popover" ref="collapsedPopover" role="dialog" class="ctms-collapsed-popover" :style="{ top: `${collapsedMenuTop}px`, maxHeight: `min(70vh, calc(100dvh - ${collapsedMenuTop}px - 12px))` }" :aria-label="`${collapsedMenuItem.label}菜单`">
          <div class="ctms-collapsed-title">{{ collapsedMenuItem.label }}</div>
          <button v-for="sub in submenus(collapsedMenuItem)" :key="sub.key" type="button" :class="{ active: isCollapsedCurrent(collapsedMenuItem, sub) }" :aria-current="isCollapsedCurrent(collapsedMenuItem, sub) ? 'page' : undefined" @click="navigateSub(collapsedMenuItem, sub)">{{ sub.label }}</button>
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
