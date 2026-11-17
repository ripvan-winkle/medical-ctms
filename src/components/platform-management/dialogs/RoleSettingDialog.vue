<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ROLE_SCOPES } from '../../../data/platformManagement.js'
import { ElMessage } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import {
  defaultRolePermissionKeys,
  getPermissionSummary,
  rolePermissionTree
} from '../../../data/platformManagement.js'

const props = defineProps({
  modelValue: Boolean,
  row: Object,
  allowed: { type: Boolean, default: true },
  mode: { type: String, default: 'edit' }
})
const emit = defineEmits(['update:modelValue', 'save'])

const visible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
})

const treeRef = ref(null)
const form = reactive({
  name: '',
  scope: '项目级',
  users: 0,
  permissionKeys: [],
  permissions: '未配置权限',
  enabled: true
})
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

const treeProps = { children: 'children', label: 'label' }
const rootKeys = rolePermissionTree.map(item => item.key)

const selectedStats = computed(() => {
  const keys = new Set(form.permissionKeys || [])
  const menuCount = rolePermissionTree.filter(item => keys.has(`${item.key}.access`)).length
  const operationCount = rolePermissionTree.reduce((total, item) => (
    total + item.children.filter(child => child.permissionType === 'operation' && keys.has(child.key)).length
  ), 0)
  return { menuCount, operationCount }
})

function normalizeCheckedKeys(keys = []) {
  const checked = new Set(keys)
  rolePermissionTree.forEach((module) => {
    const actionSelected = module.children.some(child => child.permissionType === 'operation' && checked.has(child.key))
    if (actionSelected) checked.add(`${module.key}.access`)
  })
  return [...checked]
}

function syncFormFromTree() {
  if (!treeRef.value) return
  const keys = treeRef.value.getCheckedKeys(false)
  form.permissionKeys = normalizeCheckedKeys(keys.filter(key => !rootKeys.includes(key)))
  form.permissions = getPermissionSummary(form.permissionKeys)
}

function setTreeKeys(keys = []) {
  nextTick(() => {
    treeRef.value?.setCheckedKeys(keys, false)
    syncFormFromTree()
    markBaseline()
  })
}

watch(() => props.modelValue, (value) => {
  if (!value) return
  const source = props.row || {}
  const initialKeys = source.permissionKeys?.length
    ? source.permissionKeys
    : (defaultRolePermissionKeys[source.name] || [])
  Object.assign(form, {
    name: source.name || '',
    scope: source.scope || '项目级',
    users: Number(source.users || 0),
    permissionKeys: [...initialKeys],
    permissions: getPermissionSummary(initialKeys),
    enabled: source.enabled ?? true
  })
  setTreeKeys(initialKeys)
}, { immediate: true })

function handleCheck(data, state) {
  // A concrete action cannot exist without access to its top-level menu.
  if (data.permissionType === 'operation' && state.checkedKeys.includes(data.key)) {
    const moduleKey = data.key.split('.')[0]
    treeRef.value?.setChecked(`${moduleKey}.access`, true, false)
  }

  // Removing menu access also removes all concrete actions below that menu.
  if (data.permissionType === 'access' && !state.checkedKeys.includes(data.key)) {
    const moduleKey = data.key.split('.')[0]
    const module = rolePermissionTree.find(item => item.key === moduleKey)
    module?.children.forEach(child => treeRef.value?.setChecked(child.key, false, false))
  }

  nextTick(syncFormFromTree)
}

function selectAll() {
  const allLeafKeys = rolePermissionTree.flatMap(item => item.children.map(child => child.key))
  treeRef.value?.setCheckedKeys(allLeafKeys, false)
  syncFormFromTree()
}

function clearAll() {
  treeRef.value?.setCheckedKeys([], false)
  syncFormFromTree()
}

function save() {
  if (!props.allowed) return ElMessage.warning('当前角色无权修改此设置')
  if (!String(form.name || '').trim()) {
    return ElMessage.warning('请填写：角色名称')
  }
  syncFormFromTree()
  emit('save', {
    record: {
      ...form,
      permissionKeys: [...form.permissionKeys],
      permissions: getPermissionSummary(form.permissionKeys)
    }
  })
}
</script>

<template>
  <section class="platform-role-editor">
    <header class="platform-role-editor-head">
      <el-button link type="primary" @click="visible = false">← 返回角色管理</el-button>
      <h1>{{ mode === 'create' ? '新建角色' : '角色设置' }}</h1>
    </header>
    <el-alert v-if="!allowed" title="当前角色无权编辑，草稿已保留" type="warning" :closable="false" />
    <el-form v-show="allowed" label-width="92px" class="platform-setting-form role-setting-form">
      <div class="role-setting-base-grid">
        <el-form-item label="角色名称" required>
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="权限范围">
          <el-radio-group v-model="form.scope">
            <el-radio v-for="s in ROLE_SCOPES" :key="s" :value="s">{{ s }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="用户数">
          <el-input-number v-model="form.users" :min="0" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </div>

      <el-form-item label="功能权限" class="role-permission-form-item">
        <div class="role-permission-panel">
          <div class="role-permission-toolbar">
            <div>
              <strong>菜单与操作权限</strong>
              <span>
                已授权 {{ selectedStats.menuCount }} 个顶部菜单，{{ selectedStats.operationCount }} 项具体操作
              </span>
            </div>
            <div class="role-permission-actions">
              <el-button size="small" @click="selectAll">全部选择</el-button>
              <el-button size="small" @click="clearAll">全部清空</el-button>
            </div>
          </div>

          <div class="role-permission-hint">
            一级节点对应系统顶部菜单；展开后可分别配置菜单访问权限和该菜单内的具体操作权限。勾选具体操作时会自动授予对应菜单访问权限。
          </div>

          <div class="role-permission-tree-wrap">
            <el-tree
              ref="treeRef"
              :data="rolePermissionTree"
              :props="treeProps"
              node-key="key"
              show-checkbox
              default-expand-all
              :expand-on-click-node="false"
              @check="handleCheck"
            >
              <template #default="{ data }">
                <div class="role-permission-node" :class="[`type-${data.permissionType || 'module'}`]">
                  <span class="role-permission-node-label">{{ data.label }}</span>
                  <span v-if="!data.permissionType" class="role-permission-node-type">顶部菜单</span>
                  <span v-else-if="data.permissionType === 'access'" class="role-permission-node-type access">访问</span>
                  <span v-else class="role-permission-node-type operation">操作</span>
                </div>
              </template>
            </el-tree>
          </div>
        </div>
      </el-form-item>
    </el-form>

    <footer class="platform-role-editor-actions">
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!allowed" @click="save">保存</el-button>
    </footer>
  </section>
</template>
