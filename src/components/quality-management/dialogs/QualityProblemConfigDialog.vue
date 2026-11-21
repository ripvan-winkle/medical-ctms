<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { qualityLevelOptions } from '../../../data/qualityManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({ modelValue: Boolean, available: Boolean, projectNo: String, role: String, catalog: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue', 'update-catalog'])
const rows = ref([]), editingId = ref(null), openedProject = ref(''), openedRole = ref(''), snapshot = ref('')
const form = reactive({ code: '', category: '', level: '一般', title: '', description: '', suggestedAction: '', enabled: true })
const { markBaseline, close } = useFormLeaveGuard(() => ({ form, editingId: editingId.value }), () => props.modelValue, () => {})
const count = computed(() => rows.value.length)
const initialized = ref(false)
watch([() => props.modelValue, () => props.available], ([visible]) => {
  if (!visible || !props.available || initialized.value) return
  initialized.value = true; openedProject.value = props.projectNo; openedRole.value = props.role
  rows.value = props.catalog.map(x => ({ ...x })); snapshot.value = JSON.stringify(props.catalog); reset()
}, { immediate: true })
function reset() { editingId.value = null; Object.assign(form, { code: '', category: '', level: '一般', title: '', description: '', suggestedAction: '', enabled: true }); markBaseline() }
const current = computed(() => initialized.value && props.available && openedProject.value === props.projectNo && openedRole.value === props.role && JSON.stringify(props.catalog) === snapshot.value)
function canChange() {
  if (!current.value) {
    ElMessage.warning('项目、角色或目录已变化，请恢复原上下文'); return false
  }
  return true
}
function edit(row) { close(() => { if (!canChange()) return; reset(); editingId.value = row.id; Object.keys(form).forEach(key => { form[key] = row[key] ?? form[key] }); markBaseline() }) }
function sync() { const updated = rows.value.map(x => ({ ...x })); emit('update-catalog', updated, snapshot.value, { project: openedProject.value, role: openedRole.value }); snapshot.value = JSON.stringify(updated) }
function save() {
  if (!canChange()) return
  if (![form.code, form.category, form.title, form.description].every(value => String(value || '').trim())) return ElMessage.warning('请完善问题编码、分类、标题和问题描述')
  if (rows.value.some(row => row.code === form.code.trim() && row.id !== editingId.value)) return ElMessage.warning('问题编码已存在')
  const payload = { ...form, code: form.code.trim(), category: form.category.trim(), title: form.title.trim(), description: form.description.trim() }
  if (editingId.value != null) {
    const target = rows.value.find(row => row.id === editingId.value)
    if (!target) return ElMessage.warning('问题配置已不存在')
    Object.assign(target, payload)
  } else {
    let id = Date.now()
    while (rows.value.some(row => row.id === id)) id++
    rows.value.unshift({ id, ...payload })
  }
  const wasEdit = editingId.value != null
  sync(); reset(); ElMessage.success(wasEdit ? '问题配置已修改' : '问题配置已新增')
}
function remove(row) { close(() => { if (!canChange()) return; rows.value = rows.value.filter(x => x.id !== row.id); sync(); reset(); ElMessage.success('问题配置已删除') }) }
</script>
<template>
  <PageFrame kind="workspace" class="quality-problem-page">
    <PageHeader title="质控问题配置"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回问题目录</PageBackButton></template></PageHeader>
    <template v-if="current">
      <el-alert title="问题目录为共享配置，维护后对所有项目生效。" type="info" :closable="false" show-icon class="dialog-info-alert" />
      <div class="quality-problem-editor">
        <el-input v-model="form.code" placeholder="问题编码" />
        <el-input v-model="form.category" placeholder="问题分类" />
        <el-select v-model="form.level" placeholder="等级"><el-option v-for="item in qualityLevelOptions" :key="item" :label="item" :value="item" /></el-select>
        <el-input v-model="form.title" placeholder="问题标题" />
        <el-input v-model="form.description" placeholder="问题描述" />
        <el-input v-model="form.suggestedAction" placeholder="建议整改措施" />
        <el-switch v-model="form.enabled" inline-prompt active-text="启" inactive-text="停" />
        <el-button type="primary" @click="save">{{ editingId != null ? '保存修改' : '新增问题' }}</el-button>
        <el-button v-if="editingId != null" @click="close(() => reset())">取消编辑</el-button>
      </div>
      <div class="dialog-list-title"><strong>问题库</strong><span>共 {{ count }} 条</span></div>
      <TableScrollRegion label="质控问题配置">
      <el-table data-ctms-table-id="dc52a717-1" :data="rows" border size="small">
        <el-table-column prop="code" label="问题编码" width="120" />
        <el-table-column prop="category" label="分类" width="100" />
        <el-table-column prop="level" label="等级" width="80" />
        <el-table-column prop="title" label="问题标题" min-width="180" />
        <el-table-column prop="description" label="标准描述" min-width="220" show-overflow-tooltip />
        <el-table-column prop="suggestedAction" label="建议整改措施" min-width="210" show-overflow-tooltip />
        <el-table-column label="启用" width="65"><template #default="s">{{ s.row.enabled ? '是' : '否' }}</template></el-table-column>
        <el-table-column label="操作" width="110" fixed="right"><template #default="s"><el-button type="primary" text   @click="edit(s.row)">编辑</el-button><el-button type="primary" text   @click="remove(s.row)">删除</el-button></template></el-table-column>
      </el-table>
      </TableScrollRegion>
    </template>
    <el-empty v-else :description="openedRole ? '项目、角色或目录已变化，草稿已保留；恢复原上下文后可继续。' : '当前项目或角色无权维护问题目录。'" />
  </PageFrame>
</template>
<style scoped>
.quality-problem-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) { .quality-problem-editor { grid-template-columns: 1fr !important; } }
</style>
