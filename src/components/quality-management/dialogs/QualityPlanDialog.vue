<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { qualityFrequencyOptions, qualityStageOptions, qualityTypeOptions, qcScopeOptions, qcOwnerOptions } from '../../../data/qualityManagement.js'

const props = defineProps({ modelValue: Boolean, allowed: Boolean, role: String, plans: { type: Array, default: () => [] }, projectNo: { type: String, default: '' }, sopTemplates: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue', 'update-plans', 'generate-task'])
const rows = ref([])
const editingId = ref(null)
const form = reactive({ qualityType: '阶段质控', checkStage: '入组过半', frequency: '按里程碑', triggerRule: '', scopeList: [], sopTemplateId: firstUsableSopId(), checker: '', owner: '', cra: '', enabled: true, nextTaskAt: '' })
const count = computed(() => rows.value.length)
const openedProject = ref(''), openedRole = ref(''), snapshot = ref('')
const mounted = ref(true)
onBeforeUnmount(() => { mounted.value = false })
const { markBaseline, close } = useFormLeaveGuard(() => ({ ...form, editingId: editingId.value }), () => props.modelValue, () => {})
const current = computed(() => mounted.value && props.modelValue && props.allowed && !!openedProject.value && openedProject.value === props.projectNo && openedRole.value === props.role && JSON.stringify(props.plans) === snapshot.value)
function canChange() {
  if (!current.value) {
    ElMessage.warning('项目、角色或计划数据已变化，请恢复原上下文')
    return false
  }
  return true
}


/** 第一个启用的模板 id（新建时的默认值，避免默认选中已停用的模板） */
function firstUsableSopId() {
  return (props.sopTemplates.find(t => t.enabled !== false) || {}).id || ''
}

/** 把已存的「质控范围」字符串拆成多选项（兼容历史数据里的 、 ， ; 等分隔符） */
function splitScope(text) {
  return String(text || '').split(/[、,，;；]/).map(s => s.trim()).filter(Boolean)
}

/**
 * 下拉数据源：过滤掉已停用的模板。
 * 仅在**编辑已有计划**且其绑定的正是已停用模板时，才保留该模板；新建时不保留。
 */
const usableSopTemplates = computed(() => {
  const list = props.sopTemplates.filter(t => t.enabled !== false)
  const cur = form.sopTemplateId
  if (editingId.value && cur && !list.some(t => t.id === cur)) {
    const hit = props.sopTemplates.find(t => t.id === cur)
    if (hit) return [hit, ...list]
  }
  return list
})


watch([() => props.modelValue, () => props.allowed], ([visible]) => { if (visible && props.allowed && !openedProject.value) { openedProject.value = props.projectNo; openedRole.value = props.role; rows.value = props.plans.map(x => ({ ...x })); snapshot.value = JSON.stringify(props.plans); reset() } }, { immediate: true })
function reset() { editingId.value = null; Object.assign(form, { qualityType: '阶段质控', checkStage: '入组过半', frequency: '按里程碑', triggerRule: '', scopeList: [], sopTemplateId: firstUsableSopId(), checker: '', owner: '', cra: '', enabled: true, nextTaskAt: '' }); markBaseline() }
function edit(row) { close(() => { if (!canChange()) return; reset(); editingId.value = row.id; Object.keys(form).forEach(key => { if (key !== 'scopeList') form[key] = row[key] ?? form[key] }); form.scopeList = splitScope(row.scope); markBaseline() }) }
function makePlanNo() { const prefix = `QCP-${new Date().toISOString().slice(2,7).replace('-', '')}-`; let n = rows.value.length + 1; while (rows.value.some(row => row.planNo === prefix + String(n).padStart(3, '0'))) n++; return prefix + String(n).padStart(3, '0') }
function sync() {
  const updated = rows.value.map(x => ({ ...x, projectNo: props.projectNo }))
  emit('update-plans', updated, snapshot.value, { project: openedProject.value, role: openedRole.value })
  snapshot.value = JSON.stringify(updated)
}
function save() {
  if (!canChange()) return
  if (!form.scopeList.length || !form.triggerRule || !form.checker || !form.owner) return ElMessage.warning('请完善质控范围、触发规则和责任人')
  // 多选项合并回单字符串，保持计划表与下游任务的 scope 字段口径不变
  const { scopeList, ...rest } = form
  const payload = { ...rest, scope: scopeList.join('、') }
  if (editingId.value) Object.assign(rows.value.find(x => x.id === editingId.value), payload)
  else rows.value.unshift({ id: Date.now(), planNo: makePlanNo(), projectNo: props.projectNo, ...payload })
  sync(); ElMessage.success(editingId.value ? '质控计划已修改' : '质控计划已新增'); reset()
}
function uniquePlan(row) {
  return !!row?.id && !!row.planNo && rows.value.filter(item => item.id === row.id).length === 1 && rows.value.filter(item => item.planNo === row.planNo).length === 1 && rows.value.find(item => item.id === row.id) === row
}
function remove(row) {
  return close(async () => {
    if (!canChange()) return
    if (!uniquePlan(row)) return ElMessage.warning('计划不存在或编号不唯一，请重新检查')
    const planSnapshot = JSON.stringify(row)
    try {
      await ElMessageBox.confirm(`确认删除质控计划「${row.planNo}」？已生成的任务不会删除。`, '删除质控计划', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消', closeOnHashChange: false })
    } catch { return }
    if (!canChange() || !uniquePlan(row) || JSON.stringify(row) !== planSnapshot) return ElMessage.warning('项目、角色或计划已变化，请重新检查')
    rows.value = rows.value.filter(x => x !== row); sync(); reset(); ElMessage.success('质控计划已删除')
  })
}
function generate(row) { if (!canChange()) return; emit('generate-task', { ...row }, { project: openedProject.value, role: openedRole.value }) }
function sopName(id) { const t = props.sopTemplates.find(x => x.id === id); return t ? `${t.code} ${t.name}` : '-' }
</script>

<template>
  <PageFrame kind="workspace" class="quality-plan-page">
    <PageHeader title="质控计划配置"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回质控计划</PageBackButton></template></PageHeader>
    <template v-if="current">
    <el-alert title="质控计划用于定义类型、阶段、频次、触发规则和 SOP 模板；计划触发后生成独立质控任务。Mock 中也可随时手动生成任务。" type="info" :closable="false" show-icon class="dialog-info-alert" />
    <div class="quality-plan-editor">
      <el-select v-model="form.qualityType" aria-label="质控类型" placeholder="质控类型"><el-option v-for="item in qualityTypeOptions" :key="item" :label="item" :value="item" /></el-select>
      <el-select v-model="form.checkStage" aria-label="核查阶段" placeholder="核查阶段"><el-option v-for="item in qualityStageOptions" :key="item" :label="item" :value="item" /></el-select>
      <el-select v-model="form.frequency" aria-label="频次" placeholder="频次"><el-option v-for="item in qualityFrequencyOptions" :key="item" :label="item" :value="item" /></el-select>
      <el-select v-model="form.sopTemplateId" aria-label="SOP 模板" placeholder="SOP模板"><el-option v-for="item in usableSopTemplates" :key="item.id" :label="`${item.code} ${item.name}`" :value="item.id" /></el-select>
      <el-input v-model="form.triggerRule" placeholder="触发规则，如：入组达到50%" />
      <el-select v-model="form.scopeList" aria-label="质控范围" multiple filterable allow-create default-first-option collapse-tags collapse-tags-tooltip placeholder="质控范围（可多选）">
        <el-option v-for="s in qcScopeOptions" :key="s" :label="s" :value="s" />
      </el-select>
      <el-input v-model="form.checker" placeholder="质控负责人" />
      <el-select v-model="form.owner" aria-label="整改责任人" filterable placeholder="整改责任人（选择具体责任人）" style="width:100%">
        <el-option v-for="o in qcOwnerOptions" :key="o.value" :label="o.label" :value="o.value" />
      </el-select>
      <el-input v-model="form.cra" placeholder="关联CRA" />
      <el-input v-model="form.nextTaskAt" placeholder="下次触发/计划时间" />
      <el-switch v-model="form.enabled" aria-label="启用计划" inline-prompt active-text="启" inactive-text="停" />
      <el-button type="primary" @click="save">{{ editingId ? '保存修改' : '新增计划' }}</el-button>
      <el-button v-if="editingId" @click="close(() => reset())">取消</el-button>
    </div>
    <div class="dialog-list-title"><strong>计划列表</strong><span>共 {{count}} 条</span></div>
    <TableScrollRegion label="质控计划列表">
    <el-table data-ctms-table-id="2e8e7333-1" :data="rows" border size="small">
      <el-table-column prop="planNo" label="计划编号" width="120" />
      <el-table-column prop="qualityType" label="类型" width="90" />
      <el-table-column prop="checkStage" label="阶段" width="90" />
      <el-table-column prop="frequency" label="频次" width="85" />
      <el-table-column prop="triggerRule" label="触发规则" min-width="190" show-overflow-tooltip />
      <el-table-column label="SOP模板" min-width="210" show-overflow-tooltip><template #default="s">{{sopName(s.row.sopTemplateId)}}</template></el-table-column>
      <el-table-column prop="checker" label="负责人" width="110" />
      <el-table-column prop="nextTaskAt" label="下次触发" width="120" />
      <el-table-column label="启用" width="65" align="center"><template #default="s">{{s.row.enabled ? '是' : '否'}}</template></el-table-column>
      <el-table-column label="操作" width="175" fixed="right"><template #default="s"><span class="qc-plan-action-id">{{ s.row.planNo }}</span><el-button type="primary" text   :aria-label="`编辑计划 ${s.row.planNo}`" @click="edit(s.row)">编辑</el-button><el-button type="primary" text   :aria-label="`按计划 ${s.row.planNo} 生成任务`" @click="generate(s.row)">生成任务</el-button><el-button type="primary" text   :aria-label="`删除计划 ${s.row.planNo}`" @click="remove(s.row)">删除</el-button></template></el-table-column>
    </el-table>
    </TableScrollRegion>
    </template>
    <el-empty v-else :description="openedProject ? '项目、角色或计划数据已变化，草稿已保留；恢复原上下文后可继续。' : '当前项目或角色无权维护质控计划。'" />
</PageFrame>
</template>

<style scoped>
.quality-plan-page { min-height: 0; height: 100%; overflow: auto; background: var(--ctms-page-bg); }
.qc-plan-action-id { display: none; }
@media (max-width: 1199px) { .quality-plan-editor { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 767px) { .quality-plan-editor { grid-template-columns: minmax(0, 1fr); } .qc-plan-action-id { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); } }
</style>
