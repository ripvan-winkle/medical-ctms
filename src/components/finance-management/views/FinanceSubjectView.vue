<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const props = defineProps({
  subjects: { type: Array, default: () => [] },
  expenses: { type: Array, default: () => [] },
  projectNo: { type: String, default: '' },
  role: { type: String, default: '' },
  allowed: Boolean,
  editable: Boolean,
  canEdit: { type: Function, default: () => false },
  saveSubjects: { type: Function, default: () => false },
  referencedSubjectCodes: { type: Array, default: () => [] },
  referencedSubjectNames: { type: Array, default: () => [] }
})
/** 本地副本：编辑后统一保存，避免逐字写回父级 */
const rows = ref(props.subjects.map(item => ({ ...item })))
const form = ref({ name: '', remark: '' })
const { markBaseline } = useFormLeaveGuard(() => ({ rows: rows.value, form: form.value }), () => true, () => {})
markBaseline()
const context = reactive({ projectNo: props.projectNo, role: props.editable ? props.role : '', snapshot: JSON.stringify(props.subjects) })
const dirty = ref(false)
const canEdit = computed(() => !!props.allowed && !!props.editable && !!props.projectNo && props.projectNo === context.projectNo && props.role === context.role && JSON.stringify(props.subjects) === context.snapshot)
// Only initialize a page first mounted without a valid project. Once editing begins,
// temporary scope or role changes must not replace the existing draft.
watch([() => props.projectNo, () => props.allowed, () => props.editable, () => props.role], ([projectNo, allowed, editable, role]) => {
  if (!projectNo || !allowed || !editable || dirty.value || form.value.name || form.value.remark || (context.projectNo === projectNo && context.role === role)) return
  rows.value = props.subjects.map(item => ({ ...item }))
  Object.assign(context, { projectNo, role: props.role, snapshot: JSON.stringify(props.subjects) })
  markBaseline()
})

/** 各科目的使用次数（被多少条支出引用），用于判断能否停用 */
const usageOf = name => props.expenses.filter(e => e.subject === name).length

function markDirty() { dirty.value = true }

function addSubject() {
  if (!canEdit.value || !props.canEdit()) return ElMessage.warning('项目、角色或科目已变化，请恢复原上下文')
  const name = String(form.value.name || '').trim()
  if (!name) return ElMessage.warning('请输入经费科目名称')
  if (rows.value.some(item => item.name === name)) return ElMessage.warning('该经费科目已存在')
  let idx = 1
  while (rows.value.some(item => item.code === `FEE-${String(idx).padStart(3, '0')}`)) idx++
  let id = Date.now()
  while (rows.value.some(item => item.id === id)) id++
  rows.value.push({
    id,
    code: `FEE-${String(idx).padStart(3, '0')}`,
    name,
    enabled: true,
    remark: String(form.value.remark || '').trim()
  })
  form.value = { name: '', remark: '' }
  markDirty()
}

function removeSubject(row) {
  if (!canEdit.value || !props.canEdit()) return ElMessage.warning('项目、角色或科目已变化，请恢复原上下文')
  if (props.referencedSubjectCodes.includes(row.code) || props.referencedSubjectNames.includes(row.name) || usageOf(row.name)) return ElMessage.warning(`「${row.name}」已被支出引用，建议停用而不是删除`)
  rows.value = rows.value.filter(x => x !== row)
  markDirty()
}

function save() {
  if (!canEdit.value || !props.canEdit()) return ElMessage.warning('项目、权限或科目已变化，请重新打开')
  if (new Set(props.subjects.map(item => item.id)).size !== props.subjects.length || new Set(rows.value.map(item => item.id)).size !== rows.value.length || new Set(rows.value.map(item => item.code)).size !== rows.value.length) return ElMessage.warning('科目标识或编码不唯一，请先核对')
  const removed = props.subjects.filter(item => !rows.value.some(row => row.id === item.id))
  if (removed.some(item => props.referencedSubjectCodes.includes(item.code) || props.referencedSubjectNames.includes(item.name))) return ElMessage.warning('已删除的科目新增了支出引用，请重新打开')
  if (!props.saveSubjects(rows.value.map(item => ({ ...item })), { ...context })) return
  context.snapshot = JSON.stringify(rows.value)
  dirty.value = false
  markBaseline({ rows: rows.value, form: { name: '', remark: '' } })
  ElMessage.success('经费科目已保存')
}
</script>

<template>
  <PageFrame class="management-table-wrap finance-subject-view">
    <PageHeader title="试验参与者费用" />
    <div class="project-table-toolbar finance-toolbar">
      <div class="project-table-toolbar-left">
        <strong>经费科目</strong>
        <span>共 {{ rows.length }} 个科目 · 用于经费入账 / 支出的科目归类与统计口径</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions">
        <el-button v-if="dirty" type="primary" :disabled="!canEdit" @click="save">保存变更</el-button>
        <el-button v-else disabled>已保存</el-button>
      </div>
    </div>

    <el-alert v-if="!canEdit" :title="!editable && !dirty && !form.name && !form.remark ? '当前角色仅可查看经费科目。' : '项目、角色或科目已变化，草稿已保留；恢复原上下文后可继续。'" type="warning" :closable="false" show-icon />
    <div class="panel no-top-margin">
      <div class="finance-inline-add">
        <el-input v-model="form.name" :disabled="!canEdit" placeholder="科目名称，如：检查费 / 试验参与者补贴" />
        <el-input v-model="form.remark" :disabled="!canEdit" placeholder="科目说明" />
        <el-button type="primary" :icon="Plus" :disabled="!canEdit" @click="addSubject">新增科目</el-button>
      </div>
      <TableScrollRegion label="经费科目">
      <el-table data-ctms-table-id="b965da26-1" :data="rows" border stripe size="small" max-height="420" empty-text="暂无经费科目">
        <el-table-column prop="code" label="科目编码" width="120" />
        <el-table-column prop="name" label="科目名称" width="180" />
        <el-table-column prop="remark" label="说明" min-width="260" show-overflow-tooltip />
        <el-table-column label="已引用" width="96" align="center">
          <template #default="scope">{{ usageOf(scope.row.name) }} 笔</template>
        </el-table-column>
        <el-table-column label="启用" width="90" align="center">
          <template #default="scope">
            <el-switch v-model="scope.row.enabled" :disabled="!canEdit" :aria-label="`启用科目 ${scope.row.name}`" @change="markDirty" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" :disabled="!canEdit" :aria-label="`删除科目 ${scope.row.name}`" @click="removeSubject(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>
  </PageFrame>
</template>

<style scoped>
.finance-inline-add {
  display: flex; gap: 10px; align-items: center;
  padding: 12px 14px; border-bottom: 1px solid #e6e6e7;
}
.finance-inline-add :deep(.el-input) { max-width: 300px; }
@media (max-width: 767px) {
  .finance-inline-add { flex-wrap: wrap; }
  .finance-inline-add :deep(.el-input) { max-width: none; flex: 1 1 180px; }
}
</style>
