<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { qualityFrequencyOptions, qualityLevelOptions, qualityStageOptions, qcTaskTypeOptions, qcOwnerOptions, qcScopeOptions } from '../../../data/qualityManagement.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  record: Object,
  projectNo: { type: String, default: '' },
  plans: { type: Array, default: () => [] },
  sopTemplates: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'save'])

const form = reactive({ projectNo: '', planNo: '', qualityType: '阶段质控', checkStage: '首例入组', frequency: '按里程碑', scopeList: [], checker: '', owner: '', cra: '', dueDate: '', sopTemplateId: 'SOP-QC-GENERAL' })

/** 把已存的「质控范围」字符串拆成多选项（兼容历史数据里的 、 ， ; 等分隔符） */
function splitScope(text) {
  return String(text || '').split(/[、,，;；]/).map(s => s.trim()).filter(Boolean)
}

/** 第一个启用的模板 id（新建时的默认值，避免默认选中已停用的模板） */
function firstUsableSopId() {
  return (props.sopTemplates.find(t => t.enabled !== false) || {}).id || ''
}

/**
 * 下拉数据源：过滤掉已停用的模板。
 * 仅在**编辑已有记录**且其绑定的正是已停用模板时，才保留该模板（否则下拉会空白、丢失原有绑定）；
 * 新建时不保留 —— 停用的模板不应作为新任务的候选。
 */
const usableSopTemplates = computed(() => {
  const list = props.sopTemplates.filter(t => t.enabled !== false)
  const editing = !!(props.record && props.record.sopTemplateId)
  const cur = form.sopTemplateId
  if (editing && cur && !list.some(t => t.id === cur)) {
    const hit = props.sopTemplates.find(t => t.id === cur)
    if (hit) return [hit, ...list]
  }
  return list
})
const rules = {
  qualityType: [{ required: true, message: '请选择质控类型', trigger: 'change' }],
  checkStage: [{ required: true, message: '请选择核查阶段', trigger: 'change' }],
  scopeList: [{ required: true, type: 'array', message: '请选择质控范围', trigger: 'change' }],
  checker: [{ required: true, message: '请输入质控负责人', trigger: 'blur' }],
  owner: [{ required: true, message: '请选择整改责任人', trigger: 'change' }],
  dueDate: [{ required: true, message: '请选择完成期限', trigger: 'change' }],
  sopTemplateId: [{ required: true, message: '请选择SOP模板', trigger: 'change' }]
}
const formRef = ref(null)
const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

watch(() => props.modelValue, visible => {
  if (!visible) return
  const source = props.record || {}
  Object.assign(form, {
    projectNo: source.projectNo || props.projectNo,
    planNo: source.planNo || '',
    qualityType: source.qualityType || '阶段质控',
    checkStage: source.checkStage || '首例入组',
    frequency: source.frequency || '按里程碑',
    scopeList: splitScope(source.scope),
    checker: source.checker || '',
    owner: source.owner || '',
    cra: source.cra || '',
    dueDate: source.dueDate || '',
    sopTemplateId: source.sopTemplateId || firstUsableSopId()
  })
  markBaseline()
}, { immediate: true })

function applyPlan(planNo) {
  const plan = props.plans.find(x => x.planNo === planNo)
  if (!plan) return
  Object.assign(form, {
    qualityType: plan.qualityType,
    checkStage: plan.checkStage,
    frequency: plan.frequency,
    scopeList: splitScope(plan.scope),
    checker: plan.checker,
    owner: plan.owner,
    cra: plan.cra,
    sopTemplateId: plan.sopTemplateId
  })
}
async function submit() {
  const valid = formRef.value ? await formRef.value.validate().catch(() => false) : false
  if (!valid || !props.available) return
  // 多选项合并回单字符串，保持任务 scope 字段口径不变（表格/导出/Checklist 都按字符串用）
  const { scopeList, ...rest } = form
  emit('save', { ...rest, scope: scopeList.join('、') })
}
</script>

<template>
  <PageFrame kind="workspace" class="quality-task-editor">
    <PageHeader :title="record ? '修改质控任务' : '新建质控任务'"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回质控任务</PageBackButton></template></PageHeader>
    <el-form v-if="available" ref="formRef" :model="form" :rules="rules" label-width="96px" class="management-form">
      <div class="form-grid-2">
        <el-form-item class="span-2" label="来源计划">
          <el-select v-model="form.planNo" clearable placeholder="可选：从质控计划带入配置" style="width:100%" @change="applyPlan">
            <el-option v-for="item in plans.filter(x => x.projectNo === projectNo)" :key="item.planNo" :label="`${item.planNo} · ${item.qualityType} · ${item.checkStage}`" :value="item.planNo" />
          </el-select>
        </el-form-item>
        <el-form-item label="质控类型" prop="qualityType"><el-select v-model="form.qualityType" style="width:100%"><el-option v-for="item in qcTaskTypeOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="核查阶段" prop="checkStage"><el-select v-model="form.checkStage" style="width:100%"><el-option v-for="item in qualityStageOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="执行频次"><el-select v-model="form.frequency" style="width:100%"><el-option v-for="item in qualityFrequencyOptions" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item class="span-2" label="SOP模板" prop="sopTemplateId"><el-select v-model="form.sopTemplateId" style="width:100%"><el-option v-for="item in usableSopTemplates" :key="item.id" :label="`${item.code} · ${item.name} · ${item.version}`" :value="item.id" /></el-select></el-form-item>
        <el-form-item label="质控负责人" prop="checker"><el-input v-model="form.checker" placeholder="如：质控管理员-周某" /></el-form-item>
        <el-form-item label="整改责任人" prop="owner">
          <el-select v-model="form.owner" filterable placeholder="选择具体责任人（项目团队成员）" style="width:100%">
            <el-option v-for="o in qcOwnerOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联 CRA"><el-input v-model="form.cra" placeholder="选填" /></el-form-item>
        <el-form-item label="完成期限" prop="dueDate"><el-date-picker v-model="form.dueDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        <el-form-item class="span-2" label="质控范围" prop="scopeList">
          <el-select v-model="form.scopeList" multiple filterable allow-create default-first-option collapse-tags collapse-tags-tooltip placeholder="选择质控范围（可多选，也可输入自定义项）" style="width:100%">
            <el-option v-for="s in qcScopeOptions" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
      </div>
    </el-form>
    <div class="quality-task-actions"><el-button @click="emit('update:modelValue', false)">返回</el-button><el-button v-if="available" type="primary" @click="submit">保存</el-button></div>
    <el-empty v-if="!available" description="项目、角色或任务已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。" />
  </PageFrame>
</template>


<style scoped>
.quality-task-editor { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.quality-task-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .quality-task-editor :deep(.form-grid-2) { grid-template-columns: 1fr; } .quality-task-editor :deep(.form-grid-2 .span-2) { grid-column: auto; } }
</style>
