<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 新建 / 编辑稽查计划
 *
 * 稽查与质控·监查任务**同源**（都写进 `records`），但计划信息是稽查特有的：
 * 谁来查（稽查方）、依据什么查（法规 / SOP）、查什么范围、**是否独立于项目组**。
 * ⚠️ 独立性是 GCP 对稽查的硬要求 —— 表单里必须显式声明。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { auditTypeOptions, auditChecklist, auditItemTotal } from '../../../data/qualityManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
// 申办方 / 中心对接人 / 随行 CRA 都来自既有主数据，不该让人手敲
import { companyRows } from '../../../data/platformManagement.js'
import { centerRows } from '../../../data/centerManagement.js'
import { projectRows } from '../../../data/projectManagement.js'
import { teamRowsForProject } from '../../../data/studyTeam.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  task: { type: Object, default: null },
  defaultOwner: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'save'])

const { currentProject, projectId, projectNo } = useWorkspaceProject()
const projectTeam = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) ? teamRowsForProject(projectNo.value) : [])
const isEdit = computed(() => Boolean(props.task))

const form = reactive({
  type: '独立第三方稽查', auditor: '', sponsor: '', basis: 'GCP 2020 / ICH E6(R3)',
  mode: '现场', plannedDate: '', duration: '', scopeStatement: '', owner: '', cra: '', remark: '',
  independent: true
})

const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })
watch(() => props.modelValue, (v) => {
  if (!v) return
  const t = props.task
  if (t) {
    const a = t.audit || {}
    Object.assign(form, {
      type: a.type || '独立第三方稽查', auditor: a.auditor || '', sponsor: a.sponsor || '',
      basis: a.basis || 'GCP 2020 / ICH E6(R3)', mode: a.mode || '现场',
      plannedDate: a.plannedDate || '', duration: a.duration || '',
      scopeStatement: a.scopeStatement || '', owner: t.owner || '', cra: t.cra || '',
      remark: a.remark || '', independent: a.independent !== false
    })
  } else {
    Object.assign(form, {
      type: '独立第三方稽查', auditor: '', sponsor: '', basis: 'GCP 2020 / ICH E6(R3)',
      mode: '现场', plannedDate: '', duration: '', scopeStatement: '', owner: props.defaultOwner,
      cra: '', remark: '', independent: true
    })
  }
  markBaseline()
}, { immediate: true })

const topicText = computed(() => auditChecklist.map(g => g.topic).join(' / '))
const itemTotal = computed(() => auditItemTotal())

/* ---------- 下拉选项：全部取自主数据，避免手敲不一致 ---------- */
/** 申办方 / 发起方 —— 公司管理里的申办方 / CRO / SMO */
const sponsorOptions = computed(() => companyRows.map(c => ({ value: c.name, label: `${c.name}（${c.type}）` })))

/** 中心对接人 —— 中心管理里各中心的联系人 */
const contactOptions = computed(() => {
  const seen = new Set()
  const out = []
  for (const c of centerRows) {
    if (!c.contact || seen.has(c.contact)) continue
    seen.add(c.contact)
    out.push({ value: c.contact, label: `${c.contact} · ${c.centerName}` })
  }
  return out
})

/** 随行 CRA —— 项目团队里角色为 CRA 的成员 */
const craOptions = computed(() => projectTeam.value
  .filter(t => t.role === 'CRA')
  .map(t => ({ value: t.name, label: `${t.name}（${t.org}）` })))

function save() {
  if (!props.available) return
  if (!form.auditor.trim()) return ElMessage.warning('请填写稽查方（谁来查）')
  if (!form.basis.trim()) return ElMessage.warning('请填写稽查依据（法规 / SOP）')
  if (!form.plannedDate) return ElMessage.warning('请填写计划日期')
  if (!form.independent) return ElMessage.warning('稽查必须独立于项目组 —— 请确认独立性后再提交')
  emit('save', {
    id: props.task?.id,
    taskNo: props.task?.taskNo || '',
    projectNo: projectNo.value,
    projectName: currentProject.value?.shortName || currentProject.value?.name || '',
    checkStage: props.task?.checkStage || '按稽查计划',
    scope: form.scopeStatement || topicText.value,
    owner: form.owner || props.defaultOwner,
    cra: form.cra,
    audit: {
      type: form.type, auditor: form.auditor.trim(), sponsor: form.sponsor, basis: form.basis.trim(),
      mode: form.mode, plannedDate: form.plannedDate, actualDate: props.task?.audit?.actualDate || '',
      duration: form.duration, scopeStatement: form.scopeStatement, independent: form.independent,
      remark: form.remark
    }
  })
}
</script>

<template>
  <PageFrame kind="workspace" class="audit-plan-page">
    <PageHeader :title="isEdit ? '编辑稽查计划' : '新建稽查计划'"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回稽查记录</PageBackButton></template></PageHeader>
    <template v-if="available">
    <el-form label-width="112px">
      <div class="ap-grid">
        <el-form-item label="稽查类型" required>
          <el-select v-model="form.type" style="width:100%">
            <el-option v-for="t in auditTypeOptions" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="稽查方式">
          <el-select v-model="form.mode" style="width:100%">
            <el-option v-for="m in ['现场', '远程', '混合']" :key="m" :label="m" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item label="稽查方" required><el-input v-model="form.auditor" placeholder="如 第三方 · 泰格稽查部 / QA-华某" /></el-form-item>
        <el-form-item label="申办方 / 发起方">
          <el-select v-model="form.sponsor" clearable filterable placeholder="选择申办方 / CRO / SMO" style="width:100%">
            <el-option v-for="o in sponsorOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="计划日期" required><el-date-picker v-model="form.plannedDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        <el-form-item label="预计时长"><el-input v-model="form.duration" placeholder="如 2 天" /></el-form-item>
        <el-form-item label="中心对接人">
          <el-select v-model="form.owner" clearable filterable placeholder="选择中心联系人" style="width:100%">
            <el-option v-for="o in contactOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="随行 CRA">
          <el-select v-model="form.cra" clearable filterable placeholder="选择项目团队中的 CRA" style="width:100%">
            <el-option v-for="o in craOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
      </div>
      <el-form-item label="稽查依据" required><el-input v-model="form.basis" placeholder="如 GCP 2020 / ICH E6(R3) / 申办方 SOP-QA-003" /></el-form-item>
      <el-form-item label="稽查范围"><el-input v-model="form.scopeStatement" type="textarea" :rows="2" placeholder="如 本中心 2026 年度独立稽查，覆盖知情同意、数据可溯源与药品管理三条主线" /></el-form-item>
      <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      <el-form-item label="独立性声明" required>
        <el-checkbox v-model="form.independent">稽查方独立于本项目组（GCP 对稽查的硬要求，不勾选不可提交）</el-checkbox>
      </el-form-item>
    </el-form>

    <div class="ap-checklist">
      <div class="ap-checklist-title">
        <b>稽查检查表</b>
        <span>创建后自动生成 <b>{{ itemTotal }}</b> 项检查项（按主题），每项带法规 / SOP 依据；可在「配置 → 检查项字典」维护</span>
      </div>
      <div class="ap-topics">{{ topicText }}</div>
    </div>

    </template>
    <div class="audit-plan-actions"><el-button @click="emit('update:modelValue', false)">返回</el-button><el-button v-if="available" type="primary" @click="save">{{ isEdit ? '保存' : '创建稽查计划' }}</el-button></div>
    <el-empty v-if="!available" description="稽查记录不存在、项目无法确认或无权访问" />
  </PageFrame>
</template>

<style scoped>
.audit-plan-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.audit-plan-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .ap-grid { grid-template-columns: 1fr !important; } }

.ap-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
.ap-checklist { margin-top: 6px; padding: 12px; border: 1px solid #d9e6f5; background: #f0f6ff; }
.ap-checklist-title { display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.ap-checklist-title b { color: #1a5fb4; font-size: 13px; font-weight: 500; }
.ap-checklist-title span { color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.ap-topics { color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
