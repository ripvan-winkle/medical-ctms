<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { approvedRecruitmentProjects } from '../../../composables/useRecruitmentProject.js'
import { projectRows } from '../../../data/projectManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'

/**
 * 最终审核通过 —— **选择立项项目**（2026-10-21）
 *
 * 招募模块移出项目工作区后，候选患者是**跨项目**的：同一个患者可能同时符合多个
 * 已立项项目的入排标准。真正把患者落到某个项目、生成筛选号并转入试验参与者管理的
 * 时点是**审核通过这一刻**，所以项目归属由审核人在这里选定，而不是在筛选时预设。
 *
 * 🔴 只列**已立项**项目（`isProjectApproved` 口径，排除 待审批 / 已退回 / 已终止）：
 *    立项阶段的项目尚无生效的入排标准与正式方案，不能作为试验参与者归属项目。
 *
 * 默认值：优先取候选原本的项目（若它已立项），否则取第一个已立项项目 ——
 * 这样「本来就在这个项目筛出来的候选」不需要审核人多点一次，但**仍可改**。
 */
const props = defineProps({
  modelValue: Boolean,
  available: { type: Boolean, default: true },
  candidate: { type: Object, default: null },
  /** 当前模块选中的项目，用于给默认值（仍可改） */
  fallbackProjectNo: { type: String, default: '' },
  fixedProjectNo: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'confirm'])

const projectNo = ref('')
const opinion = ref('')
const { markBaseline, close } = useFormLeaveGuard(() => ({ projectNo: projectNo.value, opinion: opinion.value }), () => props.modelValue, () => emit('update:modelValue', false))

const projectOptions = computed(() => approvedRecruitmentProjects().filter(p => p.projectNo && projectRows.filter(row => row.projectNo === p.projectNo).length === 1))
const selected = computed(() => projectOptions.value.find(p => p.projectNo === projectNo.value) || null)

watch(() => props.modelValue, v => {
  if (!v) return
  const c = props.candidate
  const candidateProject = c?.projectNo || ''
  // 候选原本的项目若已立项就作为默认值，否则回落到当前模块项目 / 第一个已立项项目
  const approved = projectOptions.value.map(p => p.projectNo)
  projectNo.value = props.fixedProjectNo ? (approved.includes(props.fixedProjectNo) ? props.fixedProjectNo : '') : approved.includes(candidateProject)
    ? candidateProject
    : (approved.includes(props.fallbackProjectNo) ? props.fallbackProjectNo : (approved[0] || ''))
  opinion.value = c?.reviewOpinion || ''
  markBaseline()
})

function confirm() {
  if (!props.available) return ElMessage.warning('项目、角色或候选已变化，请恢复后继续')
  if (!projectNo.value || !selected.value || (props.fixedProjectNo && projectNo.value !== props.fixedProjectNo)) return ElMessage.warning('请选择当前范围内已立项的项目')
  if (!opinion.value.trim()) return ElMessage.warning('请填写审核意见')
  emit('confirm', { projectNo: projectNo.value, project: selected.value, opinion: opinion.value.trim() })
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    title="审核通过 · 选择立项项目"
    width="640px"
    destroy-on-close
    class="recruitment-approve-dialog"
    :before-close="close"
    @close="emit('update:modelValue', false)"
  >
    <el-alert v-if="!available" title="项目、角色或候选信息已变化，审核草稿已保留；恢复后可继续。" type="warning" :closable="false" />
    <template v-if="candidate && available">
      <el-alert type="info" :closable="false" show-icon class="rad-alert">
        <template #title>审核通过后，该患者将转入{{ fixedProjectNo ? '当前项目' : '所选项目' }}的试验参与者管理并生成筛选号</template>
        <span v-if="fixedProjectNo">项目内候选仅能归入当前项目；当前项目须已立项。</span><span v-else>候选是在<b>跨项目</b>的候选池里筛出的，最终归属项目由审核人在此确认；仅<b>已立项</b>的项目可选。</span>
      </el-alert>

      <div class="recruitment-review-summary rad-summary">
        <div><span>候选编号</span><b>{{ candidate.candidateNo }}</b></div>
        <div><span>患者姓名</span><b>{{ candidate.maskedName }}</b></div>
        <div><span>年龄 / 性别</span><b>{{ candidate.age }} / {{ candidate.sex }}</b></div>
        <div><span>主要诊断</span><b>{{ candidate.diagnosis }}</b></div>
        <div><span>匹配度</span><b>{{ candidate.score }}%</b></div>
        <div><span>筛选来源</span><b>{{ candidate.projectNo || '全院（未绑定项目）' }}</b></div>
      </div>

      <el-form label-position="top" class="rad-form">
        <el-form-item label="归属立项项目" required>
          <el-select v-model="projectNo" :disabled="!!fixedProjectNo" filterable placeholder="请选择已立项的项目" class="rad-select">
            <el-option
              v-for="p in projectOptions"
              :key="p.projectNo"
              :label="`${p.projectNo} ${p.shortName || p.name}`"
              :value="p.projectNo"
            />
          </el-select>
          <div v-if="selected" class="rad-selected-meta">
            {{ selected.pi ? `PI ${selected.pi}` : '' }}
            <template v-if="selected.department"> · {{ selected.department }}</template>
            <template v-if="selected.phase"> · {{ selected.phase }}</template>
            <template v-if="selected.status"> · {{ selected.status }}</template>
          </div>
        </el-form-item>
        <el-form-item label="审核意见" required>
          <el-input
            v-model="opinion"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            placeholder="请结合入排标准与诊断信息填写审核意见"
          />
        </el-form-item>
      </el-form>
    </template>

    <template #footer>
      <div class="candidate-dialog-footer rad-footer">
        <span>{{ fixedProjectNo ? '归属当前项目' : `共 ${projectOptions.length} 个已立项项目可选` }}</span>
        <div>
          <el-button @click="close">取消</el-button>
          <el-button type="primary" :disabled="!available" @click="confirm">确认通过并转入</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.rad-alert { margin-bottom: 14px; }
.rad-alert span { font-size: 12px; line-height: 1.6; }
.rad-summary {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 14px;
  padding: 12px 14px; margin-bottom: 14px;
  background: #f7f7f8; border: 1px solid #e6e6e7; border-radius: 6px;
}
.rad-summary > div { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.rad-summary span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.rad-summary b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rad-select { width: 100%; }
.rad-selected-meta { margin-top: 6px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.rad-footer { width: 100%; display: flex; align-items: center; justify-content: space-between; }
.rad-footer > span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
@media (max-width: 767px) { .rad-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rad-footer { flex-wrap: wrap; gap: 8px; } }
</style>
