<script setup>
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useInitialView } from '../../composables/useInitialView.js'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { centerRows } from '../../data/centerManagement.js'
import {
  platformMenus,
  roleRows,
  userRows,
  companyRows,
  dictionaryRows,
  messageRows,
  logRows
} from '../../data/platformManagement.js'
import PlatformSecondaryMenu from './PlatformSecondaryMenu.vue'
import PlatformOptionList from './PlatformOptionList.vue'
import PlatformLogView from './views/PlatformLogView.vue'
import RoleSettingDialog from './dialogs/RoleSettingDialog.vue'
import UserSettingDialog from './dialogs/UserSettingDialog.vue'
import CompanySettingDialog from './dialogs/CompanySettingDialog.vue'
import DictionarySettingDialog from './dialogs/DictionarySettingDialog.vue'
import MessageSettingDialog from './dialogs/MessageSettingDialog.vue'
import LogSettingDialog from './dialogs/LogSettingDialog.vue'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useMenuAccessFlat } from '../../composables/useMenuAccess.js'
import { platformEditorContextValid } from '../../utils/platformEditorContext.js'

const router = useRouter()
const route = useRoute()
// 兼容两种深链参数：?menu=（原有）与 ?view=（工作台等统一用的），便于外部直接定位子页
const activeKey = useInitialView('role', platformMenus.map(item => item.key), { legacyQueryKey: 'menu' })
/** 子菜单可见性 —— 由权限矩阵派生（系统平台 8 个菜单） */
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'platform', platformMenus, {}, activeKey)
const selectedRow = ref(null)
const dialogVisible = ref(false)
const dialogMode = ref('edit')
const roleEditorOpen = computed(() => activeKey.value === 'role' && route.query.detail === 'platform-role')
const userEditorOpen = computed(() => activeKey.value === 'user' && route.query.detail === 'platform-user')
const settingEditorOpen = computed(() => ['company', 'dictionary', 'message'].includes(activeKey.value) && route.query.detail === `platform-${activeKey.value}`)
const editorOpen = computed(() => roleEditorOpen.value || userEditorOpen.value || settingEditorOpen.value)
const roleRecord = computed(() => {
  const id = route.query.record
  if (id == null || Array.isArray(id) || id === '' || id === 'new') return null
  const matches = tableData.role.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
const roleCreate = computed(() => route.query.record === 'new')
const userRecord = computed(() => {
  const id = route.query.record
  if (id == null || Array.isArray(id) || id === '' || id === 'new') return null
  const matches = tableData.user.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})

const tableData = reactive({
  role: roleRows.map((x, index) => ({ id: x.id || index + 1, ...x })),
  // 用户表要展示「角色/中心」与「项目数」，但数据源里只有 projectRoles（三元模型）——
  // 在这里派生，避免往数据里再塞一份会漂移的冗余字段。
  user: userRows.map((x, index) => {
    const prs = Array.isArray(x.projectRoles) ? x.projectRoles : []
    const first = prs[0] || {}
    const roles = Array.isArray(first.roles) ? first.roles : (first.role ? [first.role] : [])
    const centers = Array.isArray(first.centerIds) ? first.centerIds : []
    // 角色可能很多（演示账号在项目 1 有全部 13 个），列表里只展示前 2 个
    const shown = roles.slice(0, 2).join(' / ')
    const more = roles.length > 2 ? ` 等 ${roles.length} 个角色` : ''
    return {
      id: x.id || index + 1,
      ...x,
      role: (shown + more + (centers.length ? `（${centers.join('/')}）` : '')) || '-',
      projects: prs.length
    }
  }),
  company: companyRows.map((x, index) => ({ id: x.id || index + 1, ...x })),
  dictionary: dictionaryRows.map((x, index) => ({ id: x.id || index + 1, ...x })),
  message: messageRows.map(x => ({ ...x })),
  log: logRows.map((x, index) => ({ id: index + 1, ...x }))
})
const settingRecord = computed(() => {
  const id = route.query.record
  if (id == null || Array.isArray(id) || id === '' || id === 'new') return null
  const matches = (tableData[activeKey.value] || []).filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
})
const settingEditor = ref(null)
const settingContext = shallowRef(null)
const coreEditor = ref(null)
const coreContext = shallowRef(null)

const activeMenu = computed(() => visibleMenus.value.find(x => x.key === activeKey.value) || visibleMenus.value[0])
const activeAllowed = computed(() => visibleMenus.value.some(item => item.key === activeKey.value))
const rows = computed(() => tableData[activeKey.value] || [])
const roleOptions = computed(() => tableData.role
  .filter(item => item.enabled)
  .map(item => item.name)
  .filter(Boolean))
const organizationOptions = computed(() => [...new Set([
  ...tableData.user.map(item => item.company),
  ...tableData.company.map(item => item.name)
].filter(Boolean))])
const dialogExtraProps = computed(() => activeKey.value === 'user'
  ? { roleOptions: roleOptions.value, organizationOptions: organizationOptions.value, centerRows: centerRows }
  : {})
const dialogComponent = computed(() => ({
  role: RoleSettingDialog,
  user: UserSettingDialog,
  company: CompanySettingDialog,
  dictionary: DictionarySettingDialog,
  message: MessageSettingDialog,
  log: LogSettingDialog
}[activeKey.value] || RoleSettingDialog))
watch([settingEditorOpen, () => route.query.record, activeKey], ([open]) => {
  const source = settingRecord.value
  settingContext.value = open && activeAllowed.value && (roleCreate.value || source)
    ? { key: activeKey.value, role: role.value, creating: roleCreate.value, source, snapshot: source ? JSON.stringify(source) : '' }
    : null
}, { immediate: true, flush: 'sync' })
const settingAllowed = computed(() => platformEditorContextValid(settingContext.value, { allowed: activeAllowed.value, role: role.value, key: activeKey.value, creating: roleCreate.value, source: settingRecord.value }))
watch([roleEditorOpen, userEditorOpen, () => route.query.record], ([roleOpen, userOpen]) => {
  const source = roleOpen ? roleRecord.value : userOpen ? userRecord.value : null
  coreContext.value = (roleOpen || userOpen) && activeAllowed.value && (roleCreate.value || source)
    ? { key: activeKey.value, role: role.value, creating: roleCreate.value, source, snapshot: source ? JSON.stringify(source) : '' }
    : null
}, { immediate: true, flush: 'sync' })
const coreAllowed = computed(() => platformEditorContextValid(coreContext.value, { allowed: activeAllowed.value, role: role.value, key: activeKey.value, creating: roleCreate.value, source: roleEditorOpen.value ? roleRecord.value : userRecord.value }))

function changeMenu(key) {
  if (key === 'drugDictionary') {
    router.push('/platform/drug-dictionary')
    return
  }
  activeKey.value = key
}
watch(activeKey, () => {
  selectedRow.value = null
  dialogVisible.value = false
})

function openRow(row) {
  if (['role', 'user', 'company', 'dictionary', 'message'].includes(activeKey.value)) {
    if (row.id == null || String(row.id) === '' || String(row.id) === 'new' || tableData[activeKey.value].filter(item => String(item.id) === String(row.id)).length !== 1) return ElMessage.warning('记录编号无效或不唯一，无法打开')
    router.push({ query: { ...route.query, detail: `platform-${activeKey.value}`, record: String(row.id) } })
    return
  }
  selectedRow.value = { ...row }
  dialogMode.value = activeKey.value === 'log' ? 'view' : 'edit'
  dialogVisible.value = true
}

function createRow() {
  if (['role', 'user', 'company', 'dictionary', 'message'].includes(activeKey.value)) {
    router.push({ query: { ...route.query, detail: `platform-${activeKey.value}`, record: 'new' } })
    return
  }
  selectedRow.value = null
  dialogMode.value = 'create'
  dialogVisible.value = true
}

function closeRoleEditor(value) {
  if (value !== false) return
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
function saveRole(payload) {
  if (!coreAllowed.value) return ElMessage.warning('角色或原记录已变化，请重新打开')
  const record = payload?.record || payload
  if (roleCreate.value) {
    const id = Math.max(0, ...tableData.role.map(x => Number(x.id) || 0)) + 1
    tableData.role.unshift({ ...record, id })
    ElMessage.success('已新建（Mock）')
  } else if (roleRecord.value) {
    Object.assign(roleRecord.value, record)
    ElMessage.success('设置已保存（Mock）')
  }
  coreEditor.value?.markBaseline()
  closeRoleEditor(false)
}
function saveUser(payload) {
  if (!coreAllowed.value) return ElMessage.warning('角色或原记录已变化，请重新打开')
  const record = payload?.record || payload
  if (roleCreate.value) {
    const id = Math.max(0, ...tableData.user.map(x => Number(x.id) || 0)) + 1
    tableData.user.unshift({ ...record, id })
    ElMessage.success('已新建（Mock）')
  } else if (userRecord.value) {
    Object.assign(userRecord.value, record)
    ElMessage.success('设置已保存（Mock）')
  }
  coreEditor.value?.markBaseline()
  closeRoleEditor(false)
}

function saveSetting(payload) {
  if (!settingAllowed.value) return ElMessage.warning('角色或原记录已变化，请重新打开')
  const list = tableData[activeKey.value]
  const record = payload?.record || payload
  if (roleCreate.value) {
    const id = Math.max(0, ...list.map(x => Number(x.id) || 0)) + 1
    list.unshift({ ...record, id })
  } else Object.assign(settingRecord.value, record)
  settingEditor.value?.markBaseline()
  closeRoleEditor(false)
  ElMessage.success(roleCreate.value ? '已新建（Mock）' : '设置已保存（Mock）')
}

function handleSave(payload) {
  if (!activeAllowed.value) return ElMessage.warning('当前角色无权修改此设置')
  const list = tableData[activeKey.value]
  if (!list) return
  const record = payload?.record || payload

  if (dialogMode.value === 'create') {
    const nextId = Math.max(0, ...list.map(x => Number(x.id) || 0)) + 1
    list.unshift({ id: nextId, ...record })
    ElMessage.success('已新建（Mock）')
    return
  }

  const id = selectedRow.value?.id
  const index = list.findIndex(x => x.id === id)
  if (index >= 0) list[index] = { ...list[index], ...record }
  ElMessage.success('设置已保存（Mock）')
}
</script>

<template>
  <div class="platform-settings-shell">
    <PlatformSecondaryMenu :items="visibleMenus" :active-key="activeKey" @change="changeMenu" />
    <!-- 日志管理用专用视图（系统级技术日志），不走通用列表 -->
    <el-empty v-if="!activeAllowed" v-show="!editorOpen" description="当前角色无权访问此设置" />
    <KeepAlive>
    <PlatformLogView v-if="activeAllowed && activeKey === 'log'" key="log" />
    <PlatformOptionList
      v-else-if="activeAllowed && activeKey !== 'drugDictionary'"
      :key="activeKey"
      v-show="!editorOpen"
      :title="activeMenu?.label || ''"
      :menu-key="activeKey"
      :rows="rows"
      @open="openRow"
      @create="createRow"
    />
    </KeepAlive>

    <RoleSettingDialog
      v-if="roleEditorOpen && (roleCreate || roleRecord || coreContext)"
      :key="String(route.query.record)"
      ref="coreEditor"
      :model-value="true"
      :row="coreContext?.source || roleRecord"
      :mode="roleCreate ? 'create' : 'edit'"
      :allowed="coreAllowed"
      @update:model-value="closeRoleEditor"
      @save="saveRole"
    />
    <section v-else-if="roleEditorOpen && activeAllowed" class="platform-role-editor">
      <el-button link type="primary" @click="closeRoleEditor(false)">← 返回角色管理</el-button>
      <el-empty description="角色不存在或编号不唯一" />
    </section>

    <UserSettingDialog
      v-if="userEditorOpen && (roleCreate || userRecord || coreContext)"
      :key="String(route.query.record)"
      ref="coreEditor"
      :model-value="true"
      :row="coreContext?.source || userRecord"
      :mode="roleCreate ? 'create' : 'edit'"
      :allowed="coreAllowed"
      :organization-options="organizationOptions"
      @update:model-value="closeRoleEditor"
      @save="saveUser"
    />
    <section v-else-if="userEditorOpen && activeAllowed" class="platform-role-editor">
      <el-button link type="primary" @click="closeRoleEditor(false)">← 返回用户管理</el-button>
      <el-empty description="用户不存在或编号不唯一" />
    </section>

    <component
      v-if="settingEditorOpen && (roleCreate || settingRecord || settingContext)"
      :is="dialogComponent"
      :key="`${activeKey}:${route.query.record}`"
      ref="settingEditor"
      :model-value="true"
      :row="settingContext?.source || settingRecord"
      :mode="roleCreate ? 'create' : 'edit'"
      :allowed="settingAllowed"
      @update:model-value="closeRoleEditor"
      @save="saveSetting"
    />
    <section v-else-if="settingEditorOpen && activeAllowed" class="platform-role-editor">
      <el-button link type="primary" @click="closeRoleEditor(false)">← 返回列表</el-button>
      <el-empty description="记录不存在或编号不唯一" />
    </section>

    <component
      v-if="!editorOpen && activeKey === 'log'"
      :is="dialogComponent"
      v-model="dialogVisible"
      :row="selectedRow"
      :mode="dialogMode"
      :allowed="activeAllowed"
      v-bind="dialogExtraProps"
      @save="handleSave"
    />
  </div>
</template>
