<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 表单设计（业务表单维护）
 *
 * 流程节点上绑的 `flowable:formKey`（如 form://formal-review）在这里维护：
 * 字段、必填、占列、布局。保存后审批面板按这份 schema 渲染。
 *
 * ⚠️ 迁移到正式项目时：本页 + FormDesigner + FormRenderer 可直接拷过去，
 *    只需把 data/formSchema.js 的 store 换成后端接口（契约见该文件头部注释）。
 */
import { computed, ref, watch, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Delete, RefreshLeft } from '@element-plus/icons-vue'
import {
  formSchemas, getFormSchema, saveFormSchema, deleteFormSchema, resetFormSchemas, blankSchema
} from '../../../data/formSchema.js'
import FormDesigner from '../../common/FormDesigner.vue'

const props = defineProps({ role: { type: String, default: '' } })
const selectedKey = ref(formSchemas[0]?.key || '')
const isNew = ref(false)
const newGeneration = ref(0)
const designer = ref(null)
const router = useRouter()
const active = ref(true)
onActivated(() => { active.value = true })
onDeactivated(() => { active.value = false; designer.value?.reset() })
const designerKey = computed(() => isNew.value ? `new-${newGeneration.value}` : selectedKey.value)

const selectedSchema = ref(null)
const sourceSnapshot = ref('')
const editorRole = ref(props.role)
function loadSchema() {
  const matches = formSchemas.filter(form => form.key === selectedKey.value)
  const source = isNew.value || matches.length !== 1 ? null : matches[0]
  selectedSchema.value = source ? JSON.parse(JSON.stringify(source)) : blankSchema()
  sourceSnapshot.value = JSON.stringify(source)
  editorRole.value = props.role
}
loadSchema()
const sourceCurrent = computed(() => {
  if (isNew.value || (!selectedKey.value && !formSchemas.length)) return true
  const matches = formSchemas.filter(form => form.key === selectedKey.value)
  return matches.length === 1 && JSON.stringify(matches[0]) === sourceSnapshot.value
})
const canModify = computed(() => props.role === editorRole.value && sourceCurrent.value)
watch(() => props.role, role => { if (!designer.value?.isDirty) editorRole.value = role })

async function confirmDiscard() {
  if (!designer.value?.isDirty) return true
  try {
    await ElMessageBox.confirm('表单设计尚未保存，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '放弃修改', cancelButtonText: '继续编辑', type: 'warning' })
    return true
  } catch { return false }
}
async function selectForm(key) {
  if (!isNew.value && key === selectedKey.value) return
  if (designer.value?.isDirty && !canModify.value) return ElMessage.warning('角色或源表单已变化，草稿已保留')
  const context = JSON.stringify([props.role, isNew.value, selectedKey.value, sourceSnapshot.value])
  if (!await confirmDiscard()) return
  if (context !== JSON.stringify([props.role, isNew.value, selectedKey.value, sourceSnapshot.value]) || (designer.value?.isDirty && !sourceCurrent.value)) return
  isNew.value = false
  selectedKey.value = key
  loadSchema()
}

async function addForm() {
  if (designer.value?.isDirty && !canModify.value) return ElMessage.warning('角色或源表单已变化，草稿已保留')
  const context = JSON.stringify([props.role, isNew.value, selectedKey.value, sourceSnapshot.value])
  if (!await confirmDiscard()) return
  if (context !== JSON.stringify([props.role, isNew.value, selectedKey.value, sourceSnapshot.value]) || (designer.value?.isDirty && !sourceCurrent.value)) return
  isNew.value = true
  selectedKey.value = ''
  newGeneration.value++
  loadSchema()
}
const removeGuard = router.beforeEach((to, from) => {
  if (!active.value || (to.path === from.path && to.query.view === from.query.view)) return true
  return confirmDiscard()
})
function warnBeforeUnload(event) {
  if (!active.value || !designer.value?.isDirty) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', warnBeforeUnload) })

function handleSave(schema) {
  if (!canModify.value) return ElMessage.warning('角色或源表单已变化，无法保存；草稿已保留')
  if (isNew.value && getFormSchema(schema.key)) { ElMessage.warning('表单标识已存在，请使用其他标识'); return }
  saveFormSchema(schema)
  isNew.value = false
  selectedKey.value = schema.key
  loadSchema()
  ElMessage.success('表单已保存')
}

async function removeForm() {
  if (!canModify.value || isNew.value || !selectedKey.value) return
  const f = getFormSchema(selectedKey.value)
  if (!f) return
  const context = JSON.stringify([props.role, selectedKey.value, f])
  try {
    await ElMessageBox.confirm(`确认删除表单「${f.name}」？未保存的修改也会丢失；流程节点若仍绑定 ${f.key}，审批时将取不到表单。`, '删除表单', { type: 'warning' })
  } catch { return }
  if (!canModify.value || context !== JSON.stringify([props.role, selectedKey.value, getFormSchema(selectedKey.value)])) return ElMessage.warning('角色或源表单已变化，请重新操作')
  deleteFormSchema(selectedKey.value)
  selectedKey.value = formSchemas[0]?.key || ''
  loadSchema()
  ElMessage.success('表单已删除')
}

async function resetAll() {
  if (!canModify.value) return
  const context = JSON.stringify([props.role, formSchemas])
  try {
    await ElMessageBox.confirm('恢复默认会丢弃所有自定义表单和未保存的修改，是否继续？', '恢复默认', { type: 'warning' })
  } catch { return }
  if (!canModify.value || context !== JSON.stringify([props.role, formSchemas])) return ElMessage.warning('角色或表单列表已变化，请重新操作')
  resetFormSchemas()
  isNew.value = false
  selectedKey.value = formSchemas[0]?.key || ''
  loadSchema()
  ElMessage.success('已恢复默认表单')
}
</script>

<template>
  <PageFrame kind="workspace" class="form-design-section">
    <PageHeader title="业务表单设计">
      <template #description>维护流程节点绑定的表单字段、必填项和布局。保存后审批面板按此渲染。</template>
      <template #actions>
        <el-button :icon="Delete" :disabled="!canModify || isNew || !selectedKey" @click="removeForm">删除当前</el-button>
        <el-button :icon="RefreshLeft" :disabled="!canModify" @click="resetAll">恢复默认</el-button>
        <el-button type="primary" :icon="Plus" :disabled="!canModify" @click="addForm">新增表单</el-button>
      </template>
    </PageHeader>

    <div class="fds-body">
      <aside class="fds-list">
        <el-button
          v-for="f in formSchemas"
          :key="f.key"
          text
          class="fds-item"
          :class="{ active: !isNew && f.key === selectedKey }"
          :aria-pressed="!isNew && f.key === selectedKey"
          @click="selectForm(f.key)"
        >
          <b>{{ f.name }}</b>
          <span>{{ f.key }}</span>
          <em>{{ f.fields.length }} 个字段 · v{{ f.version }}</em>
        </el-button>
        <div v-if="!formSchemas.length" class="fds-empty">还没有表单，点「新增表单」</div>
      </aside>

      <div class="fds-designer">
        <el-alert v-if="!canModify" title="角色或源表单已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon />
        <el-button v-if="!canModify && !designer?.isDirty" @click="loadSchema">重新载入表单</el-button>
        <FormDesigner v-show="canModify" :key="designerKey" ref="designer" :schema="selectedSchema" @save="handleSave" />
      </div>
    </div>
  </PageFrame>
</template>

<style scoped>
.form-design-section { display: flex; flex-direction: column; height: 100%; min-height: 0; background: #fff; }
.fds-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 250px minmax(0, 1fr); }
.fds-list { border-right: 1px solid var(--ctms-border-light); padding: 8px; overflow: auto; }
.fds-item { width: 100%; height: auto; white-space: normal; text-align: left; padding: var(--space-2); margin: 0 0 var(--space-2); border: 1px solid var(--ctms-border); justify-content: flex-start; }
.fds-item :deep(> span) { display: grid; gap: var(--space-1); min-width: 0; }
.fds-item:hover { border-color: var(--ctms-primary-light); background: var(--ctms-primary-lighter); }
.fds-item.active { border-color: var(--ctms-primary); background: var(--ctms-primary-lighter); }
.fds-item b { display: block; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: var(--ctms-text-1); }
.fds-item span { display: block; margin-top: 2px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-3); word-break: break-all; }
.fds-item em { display: block; margin-top: 3px; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-4); }
.fds-empty { padding: 20px 8px; text-align: center; font-size: 12px; color: var(--ctms-text-3); }
.fds-designer { min-width: 0; min-height: 0; }
@media (max-width: 1100px) {
  .fds-body { display: flex; flex-direction: column; overflow: auto; }
  .fds-list { flex: 0 0 auto; max-height: 180px; border-right: 0; border-bottom: 1px solid var(--ctms-border-light); }
  .fds-designer { flex: 0 0 auto; }
}
</style>
