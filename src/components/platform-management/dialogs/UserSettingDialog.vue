<script setup>
import PlatformEditorFrame from '../PlatformEditorFrame.vue'
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { userRows, getUserProjectRoles, currentAccount } from '../../../data/platformManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({
  modelValue: Boolean,
  row: Object,
  allowed: { type: Boolean, default: true },
  mode: { type: String, default: 'edit' },
  roleOptions: { type: Array, default: () => [] },
  organizationOptions: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const visible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
})

const form = reactive({
  name: '',
  account: '',
  company: '',
  projects: 0,
  status: '启用',
  projectRoles: []
})
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

watch(() => props.modelValue, (value) => {
  if (!value) return
  const source = props.row || {}
  form.name = source.name || ''
  form.account = source.account || ''
  form.company = source.company || props.organizationOptions[0] || ''
  form.projects = Number(source.projects || 0)
  form.status = source.status || '启用'
  form.projectRoles = Array.isArray(source.projectRoles)
    ? source.projectRoles.map(pr => ({
        projectId: pr.projectId,
        roles: Array.isArray(pr.roles) ? [...pr.roles] : (pr.role ? [pr.role] : []),
        centerIds: pr.centerIds ? [...pr.centerIds] : []
      }))
    : [{ projectId: '', roles: [], centerIds: [] }]
  markBaseline()
}, { immediate: true })

function addProjectRole() {
  form.projectRoles.push({ projectId: '', roles: [], centerIds: [] })
}

function removeProjectRole(index) {
  form.projectRoles.splice(index, 1)
}

const allProjectIds = ['CTMS-2026-001', 'CTMS-2026-002', 'CTMS-2026-003', 'CTMS-2026-004', 'CTMS-2026-005']

// 根据角色类型决定中心选择的行为
function centerSelectionType(roles) {
  if (!roles || roles.length === 0) return 'none'
  if (roles.includes('PI') || roles.includes('CRC')) return 'required'
  if (roles.includes('CRA')) return 'optional'
  return 'none'
}

function save() {
  if (!props.allowed) return ElMessage.warning('当前角色无权修改此设置')
  if (!String(form.name || '').trim() || !String(form.account || '').trim()) {
    return ElMessage.warning('请填写：姓名、登录账号')
  }
  emit('save', { record: { ...form } })
}
</script>

<template>
  <PlatformEditorFrame :title="mode === 'create' ? '新建用户' : '用户设置'" back-label="返回用户管理" @back="visible = false">
    <el-alert v-if="!allowed" title="当前角色无权编辑，草稿已保留" type="warning" :closable="false" />
    <el-form v-show="allowed" label-position="top" @submit.prevent class="platform-setting-form">
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <el-form-item label="姓名" required><el-input v-model="form.name" /></el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item label="登录账号" required><el-input v-model="form.account" /></el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="所属机构">
        <el-select v-model="form.company" filterable placeholder="请选择所属机构" style="width: 100%">
          <el-option v-for="item in organizationOptions" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="项目数"><el-input-number v-model="form.projects" :min="0" /></el-form-item>
      <el-form-item label="状态">
        <el-radio-group v-model="form.status">
          <el-radio value="启用">启用</el-radio>
          <el-radio value="停用">停用</el-radio>
        </el-radio-group>
      </el-form-item>

      <!-- 项目角色不在本弹窗配置 —— 项目内授权是 PI 的职责，统一到「启动管理 · 研究团队」，
           避免同一件事两处都能设（数据仍写在 userRows.projectRoles，读取路径不变） -->
      <el-form-item label="项目角色">
        <el-alert type="info" :closable="false" show-icon class="role-moved-tip">
          <template #title>项目内角色请到「启动管理 · 研究团队」授权</template>
          <span>
            研究团队维护的是 PI 授权的<b>授权分工表</b>：为成员指定项目职责与授权活动，
            并同步该账号在本项目下的角色。本页只负责账号本身与全局角色。
          </span>
        </el-alert>
      </el-form-item>
    </el-form>
    <footer class="platform-role-editor-actions">
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!allowed" @click="save">保存</el-button>
    </footer>
  </PlatformEditorFrame>
</template>

<style scoped>
.project-role-section :deep(.el-form-item__content) { width: 100%; }
.project-role-hint { font-size: 12px; color: var(--ctms-text-2); margin-bottom: 8px; }
.project-role-list { display: flex; flex-direction: column; gap: 12px; }
.project-role-block { border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px; background: #fafafa; }
.project-role-row { display: flex; align-items: center; gap: 8px; }
.role-sep { color: #b4b7be; font-size: 14px; flex-shrink: 0; }
.project-center-row { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.center-label { font-size: 12px; color: #50505b; }
.center-required-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #a01838; }
.add-role-btn { margin-top: 4px; }
</style>
