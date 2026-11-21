<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
/**
 * 新建 / 编辑监查计划
 *
 * 监查与质控任务**同源**（都写进 `records`），但计划信息是监查特有的：
 * 谁来（执行方）、什么时候来（计划日期）、什么方式（现场/远程/混合）、查什么（范围）。
 * 申办方监查还要定 **SDV 范围**（试验参与者 × 访视 × 比例）—— 稽查/监管检查不做 SDV。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { projectRows } from '../../../data/projectManagement.js'
import { teamRowsForProject } from '../../../data/studyTeam.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { monitoringTypeOptions, monitoringModeOptions, SDV_ITEMS, qcScopeOptions } from '../../../data/qualityManagement.js'
import { subjectRows } from '../../../data/subjectManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

const props = defineProps({
  modelValue: Boolean,
  available: Boolean,
  /** 编辑时传入既有监查任务 */
  task: { type: Object, default: null },
  /** 默认中心对接人 */
  defaultOwner: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'save'])

const { currentProject, projectId, projectNo } = useWorkspaceProject()
const projectTeam = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) ? teamRowsForProject(projectNo.value) : [])


const SDV_VISIT_OPTIONS = ['筛选期', 'C1D1', 'C2D1', 'C3D1', 'EOS']
const isEdit = computed(() => Boolean(props.task))

/** 把已存的「范围」字符串拆成多选项（兼容历史数据里的 、 ， ; 等分隔符） */
function splitScope(text) {
  return String(text || '').split(/[、,，;；]/).map(s => s.trim()).filter(Boolean)
}

/** 申办方 / 执行方：从项目主数据取，去重（原型里同一家公司会出现在多个项目上） */
const sponsorOptions = computed(() => [...new Set(projectRows.map(p => p.sponsor).filter(Boolean))])
const executorOptions = computed(() => [...new Set([
  ...projectRows.map(p => p.cro).filter(Boolean),
  ...projectTeam.value.map(t => t.org).filter(Boolean)
])])
/** 中心对接人 / 随行 CRA：取项目团队成员 */
const contactOptions = computed(() => projectTeam.value.map(t => t.name).filter(Boolean))
const craOptions = computed(() => [
  ...new Set([
    ...projectTeam.value.filter(t => t.role === 'CRA').map(t => t.name),
    ...projectTeam.value.filter(t => t.role === 'CRA').map(t => t.name)
  ])
])

const form = reactive({
  type: '申办方监查', sponsor: '', executor: '', mode: '现场',
  plannedDate: '', duration: '', scopeList: [], owner: '', cra: '', remark: '',
  sdvSubjects: [], sdvVisits: [], sdvRatio: 30
})

const { markBaseline } = useFormLeaveGuard(form, () => props.modelValue, () => {})
defineExpose({ markBaseline })

/** 试验参与者选项：当前项目的试验参与者 */
const subjectOptions = computed(() =>
  subjectRows.filter(x => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && x.projectNo === projectNo.value).map(x => x.screenNo))

/** SDV 只在申办方监查下有意义 */
const needSdv = computed(() => form.type === '申办方监查')

watch(() => props.modelValue, (v) => {
  if (!v) return
  const t = props.task
  if (t) {
    const m = t.monitoring || {}
    Object.assign(form, {
      type: m.type || '申办方监查', sponsor: m.sponsor || '', executor: m.executor || '', mode: m.mode || '现场',
      plannedDate: m.plannedDate || '', duration: m.duration || '', scopeList: splitScope(t.scope),
      owner: t.owner || '', cra: t.cra || '', remark: m.remark || '',
      sdvSubjects: [...(t.sdvPlan?.subjects || [])], sdvVisits: [...(t.sdvPlan?.visits || [])], sdvRatio: t.sdvPlan?.ratio || 30
    })
  } else {
    Object.assign(form, {
      type: '申办方监查', sponsor: '', executor: '', mode: '现场',
      plannedDate: '', duration: '', scopeList: [], owner: props.defaultOwner, cra: '', remark: '',
      sdvSubjects: [], sdvVisits: [], sdvRatio: 30
    })
  }
  markBaseline()
}, { immediate: true })

function save() {
  if (!props.available) return
  if (!form.executor.trim()) return ElMessage.warning('请填写执行方（谁来监查）')
  if (!form.plannedDate) return ElMessage.warning('请填写计划日期')
  const scopeText = form.scopeList.join('、')
  if (!scopeText) return ElMessage.warning('请选择监查范围')
  if (needSdv.value && !form.sdvSubjects.length) return ElMessage.warning('申办方监查请至少选择 1 例 SDV 试验参与者（或改为稽查 / 监管检查）')
  if (needSdv.value && form.sdvSubjects.some(subject => !subjectOptions.value.includes(subject))) return ElMessage.warning('参与者已不属于当前项目，请重新选择')
  emit('save', {
    id: props.task?.id,
    taskNo: props.task?.taskNo || '',
    projectNo: projectNo.value,
    projectName: currentProject.value?.shortName || currentProject.value?.name || '',
    checkStage: props.task?.checkStage || '按监查计划',
    scope: scopeText,
    owner: form.owner || props.defaultOwner,
    cra: form.cra,
    monitoring: {
      type: form.type, sponsor: form.sponsor, executor: form.executor.trim(), mode: form.mode,
      plannedDate: form.plannedDate, actualDate: props.task?.monitoring?.actualDate || '',
      duration: form.duration, contact: form.owner || props.defaultOwner, remark: form.remark
    },
    sdvSubjects: needSdv.value ? form.sdvSubjects : [],
    sdvVisits: needSdv.value ? form.sdvVisits : [],
    sdvRatio: form.sdvRatio
  })
}
</script>

<template>
  <PageFrame kind="workspace" class="monitoring-editor">
    <PageHeader :title="isEdit ? '编辑监查计划' : '新建监查计划'"><template #back><PageBackButton @click="emit('update:modelValue', false)">返回监查记录</PageBackButton></template></PageHeader>
    <el-form v-if="available" label-width="110px">
      <div class="mp-grid">
        <el-form-item label="监查类型" required>
          <el-select v-model="form.type" style="width:100%">
            <el-option v-for="t in monitoringTypeOptions" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="监查方式">
          <el-select v-model="form.mode" style="width:100%">
            <el-option v-for="m in monitoringModeOptions" :key="m" :label="m" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item label="申办方 / 发起方">
          <el-select v-model="form.sponsor" filterable allow-create default-first-option placeholder="选择或输入申办方" style="width:100%">
            <el-option v-for="o in sponsorOptions" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
        <el-form-item label="执行方" required>
          <el-select v-model="form.executor" filterable allow-create default-first-option placeholder="选择或输入执行方" style="width:100%">
            <el-option v-for="o in executorOptions" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
        <el-form-item label="计划日期" required><el-date-picker v-model="form.plannedDate" value-format="YYYY-MM-DD" type="date" style="width:100%" /></el-form-item>
        <el-form-item label="预计时长"><el-input v-model="form.duration" placeholder="如 2 天" /></el-form-item>
        <el-form-item label="中心对接人">
          <el-select v-model="form.owner" filterable allow-create default-first-option placeholder="选择对接人" style="width:100%">
            <el-option v-for="o in contactOptions" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
        <el-form-item label="随行 CRA">
          <el-select v-model="form.cra" filterable allow-create default-first-option placeholder="选择 CRA" style="width:100%">
            <el-option v-for="o in craOptions" :key="o" :label="o" :value="o" />
          </el-select>
        </el-form-item>
      </div>
      <el-form-item label="监查范围" required>
        <el-select v-model="form.scopeList" multiple filterable allow-create default-first-option collapse-tags collapse-tags-tooltip placeholder="选择监查范围（可多选，也可输入自定义项）" style="width:100%">
          <el-option v-for="s in qcScopeOptions" :key="s" :label="s" :value="s" />
        </el-select>
      </el-form-item>
      <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" placeholder="如 第 3 次例行监查，需提前准备 3 例试验参与者原始病历" /></el-form-item>

      <div class="mp-sdv">
        <div class="mp-sdv-title">
          <b>SDV 源数据核查范围</b>
          <span v-if="needSdv">试验参与者 × 访视 × 核查项（{{ SDV_ITEMS.length }} 项）会生成 SDV 明细表</span>
          <span v-else class="mp-sdv-off">{{ form.type }} 不做 SDV —— 按各自的检查表 / 检查意见执行</span>
        </div>
        <template v-if="needSdv">
          <el-form-item label="试验参与者">
            <el-select v-model="form.sdvSubjects" multiple filterable collapse-tags collapse-tags-tooltip placeholder="选择纳入 SDV 的试验参与者" style="width:100%">
              <el-option v-for="s in subjectOptions" :key="s" :label="s" :value="s" />
            </el-select>
          </el-form-item>
          <el-form-item label="覆盖访视">
            <el-select v-model="form.sdvVisits" multiple placeholder="选择覆盖的访视" style="width:100%">
              <el-option v-for="v in SDV_VISIT_OPTIONS" :key="v" :label="v" :value="v" />
            </el-select>
          </el-form-item>
          <el-form-item label="SDV 比例">
            <el-input-number v-model="form.sdvRatio" :min="10" :max="100" :step="10" />
            <span class="mp-unit">%（相对入组例数的核查比例，用于监查计划与报告）</span>
          </el-form-item>
        </template>
      </div>
    </el-form>
    <div class="monitoring-actions">
      <el-button @click="emit('update:modelValue', false)">返回</el-button>
      <el-button v-if="available" type="primary" @click="save">{{ isEdit ? '保存' : '创建监查计划' }}</el-button>
    </div>
    <el-empty v-if="!available" description="监查记录不存在、项目无法确认或无权访问" />
  </PageFrame>
</template>

<style scoped>
.monitoring-editor { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.monitoring-actions { display: flex; gap: 8px; margin-top: 20px; }
@media (max-width: 767px) { .mp-grid { grid-template-columns: 1fr !important; } }

.mp-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }
.mp-sdv { margin-top: 6px; padding: 12px; border: 1px solid #d9e6f5; background: #f0f6ff; }
.mp-sdv-title { display: flex; align-items: baseline; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.mp-sdv-title b { color: #1a5fb4; font-size: 13px; font-weight: 500; }
.mp-sdv-title span { color: #50505b; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.mp-sdv-off { color: #8a6d1f !important; }
.mp-sdv :deep(.el-form-item) { margin-bottom: 12px; }
.mp-sdv :deep(.el-form-item:last-child) { margin-bottom: 0; }
.mp-unit { margin-left: 8px; color: #7d8894; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
</style>
