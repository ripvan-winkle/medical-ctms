<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
// 计划例数的**唯一来源**是「启动管理 · 方案与研究设计」的分组设计；
// 本页只负责登记本项目的计划总量 / 实际入组，不再按中心分配
import { groupDesignOf } from '../../../data/groupDesign.js'
import { enrollmentProgress } from '../../../utils/subjectOverviewStats.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

/**
 * 入组计划（多中心设计已移除 · jack 2026-10-21）
 *
 * 🔴 单中心（本院）设计 ⇒ 没有「把总量分配到各中心」这一步 ✗
 *    本页只做：① 登记计划总量（与方案分组例数总和核对）② 看实际入组进度
 */
const {
  currentPlan, centerStats, kpis,
  savePlan, workspaceProjectNo
} = useSubjectManagement()


const props = defineProps({ allowed: { type: Boolean, default: false } })
const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const ownerProjectId = projectId.value
const { role } = useRoleManagement()
const editOpen = computed(() => projectId.value === ownerProjectId && route.query.view === 'enrollment' && route.query.detail === 'enrollment-plan-edit')
const draft = ref(null)
let editContext = null
const { markBaseline } = useFormLeaveGuard(() => draft.value, () => editOpen.value && !!draft.value, () => {})
watch(editOpen, open => {
  if (!open) { draft.value = null; editContext = null; return }
  if (!props.allowed || !currentPlan.value || !workspaceProjectNo.value) return
  editContext = { projectNo: workspaceProjectNo.value, role: role.value, snapshot: JSON.stringify(currentPlan.value) }
  draft.value = JSON.parse(JSON.stringify(currentPlan.value))
  draft.value.months ||= []
  markBaseline()
}, { immediate: true })
const editAvailable = computed(() => !!draft.value && !!editContext && props.allowed && workspaceProjectNo.value === editContext.projectNo && role.value === editContext.role && !!currentPlan.value && JSON.stringify(currentPlan.value) === editContext.snapshot)
function openPlan() { if (props.allowed && currentPlan.value) router.push({ query: { ...route.query, detail: 'enrollment-plan-edit' } }) }
function closePlan() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }

const planned = computed(() => Number(currentPlan.value?.planned) || 0)
const enrolled = computed(() => Number(currentPlan.value?.enrolled) || 0)
const overallRate = computed(() => enrollmentProgress(planned.value, enrolled.value).rate)

/** 方案层面的计划总量（来自分组设计，只读基准） */
const protocolTotal = computed(() => {
  const d = groupDesignOf(currentPlan.value?.projectNo)
  return d ? (d.arms || []).reduce((s, a) => s + (Number(a.planned) || 0), 0) : 0
})
const allocDiff = computed(() => (protocolTotal.value ? planned.value - protocolTotal.value : 0))

/** 月度计划行：带累计与当月/累计达成率 */
const monthRows = computed(() => {
  let cp = 0
  let ce = 0
  return (currentPlan.value?.months || []).map(m => {
    const p = Number(m.planned || 0)
    const e = Number(m.enrolled || 0)
    cp += p
    ce += e
    return { ...m, cumPlanned: cp, rate: enrollmentProgress(p, e).rate, cumRate: enrollmentProgress(cp, ce).rate }
  })
})

/** 添加下一个月（月份自动 +1） */
function addMonth() {
  const ms = draft.value?.months
  if (!ms) return
  const last = String(ms[ms.length - 1]?.month || '2026-01')
  const [y, m] = last.split('-').map(Number)
  const next = m >= 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
  ms.push({ month: next, planned: 0, enrolled: 0 })
}

/** 保存前按月度汇总回写合计，避免两处数字打架 */
function savePlanWithSum() {
  if (!draft.value) return
  const next = JSON.parse(JSON.stringify(draft.value))
  if (next.months?.length) {
    next.planned = next.months.reduce((a, m) => a + Number(m.planned || 0), 0)
    next.enrolled = next.months.reduce((a, m) => a + Number(m.enrolled || 0), 0)
  }
  if (!savePlan(next, { ...editContext, allowed: props.allowed && role.value === editContext?.role })) return
  markBaseline()
  closePlan()
}
</script>

<template>
  <div class="management-table-wrap subj-enroll-view">
    <PageFrame v-show="!editOpen" class="subj-enroll-list">
    <PageHeader title="入组计划" />
    <div class="subj-enroll-note">
      本页登记<b>本项目的计划入组总量与实际入组</b>，<b>不涉及分组</b> ——
      分组与各组计划例数以「启动管理 · 方案与研究设计」为准，避免两处各设一套。
      计划总量须与方案总量一致，<b>变更会写入审计留痕</b>。
    </div>

    <template v-if="currentPlan">
      <div class="enrollment-plan-bar">
        <div class="enrollment-plan-title">
          <span class="warning-label">入组计划</span>
          <span class="subj-enroll-summary">已入组 <b>{{ enrolled }}</b> / {{ planned }} 例（{{ overallRate === null ? '—' : `${overallRate}%` }}）</span>
          <span v-if="protocolTotal" class="subj-plan-source">
            方案计划总量 <b>{{ protocolTotal }}</b> 例
            <template v-if="allocDiff === 0">· 登记一致</template>
            <template v-else>· <b class="subj-over-text">登记 {{ planned }} 例，差 {{ Math.abs(allocDiff) }} 例</b></template>
          </span>
          <el-button type="primary" text size="small" style="margin-left:auto" @click="openPlan">编辑计划</el-button>
        </div>
      </div>

      <!-- 按月入组计划：只登记总量看不出推进节奏，按月才是能拿去对进度的口径 -->
      <div class="panel subj-enroll-panel">
        <div class="subj-enroll-head">
          <strong>月度入组计划</strong>
          <span>共 {{ currentPlan.months?.length || 0 }} 个月 · 计划 {{ planned }} 例 / 实际 {{ enrolled }} 例</span>
        </div>
        <TableScrollRegion label="月度入组计划">
        <el-table data-ctms-table-id="e7b44ba4-1" :data="monthRows" border stripe size="small" class="project-display-table">
          <el-table-column prop="month" label="月份" width="110" align="center" fixed="left" />
          <el-table-column prop="planned" label="计划入组" width="110" align="center" />
          <el-table-column prop="enrolled" label="实际入组" width="110" align="center" />
          <el-table-column prop="cumPlanned" label="累计计划" width="110" align="center" />
          <el-table-column label="当月达成" width="110" align="center">
            <template #default="s">
              <span :class="s.row.rate === null ? '' : (s.row.rate >= 100 ? 'subj-ok-text' : (s.row.rate >= 60 ? '' : 'subj-over-text'))">{{ s.row.rate === null ? '—' : `${s.row.rate}%` }}</span>
            </template>
          </el-table-column>
          <el-table-column label="累计达成" min-width="180" fixed="right">
            <template #default="s">
              <div class="subj-rate">
                <el-progress v-if="s.row.cumRate !== null" :percentage="Math.min(100, s.row.cumRate)" :stroke-width="8" :show-text="false" :color="s.row.cumRate >= 100 ? '#67c23a' : s.row.cumRate >= 60 ? '#0065f2' : '#f56c6c'" />
                <span>{{ s.row.cumRate === null ? '—' : `${s.row.cumRate}%` }}</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <div class="panel subj-enroll-panel">
        <div class="subj-enroll-head">
          <strong>入组进度</strong>
          <span>计划 {{ planned }} 例 · 实际入组 {{ enrolled }} 例</span>
        </div>
        <TableScrollRegion label="入组进度">
        <el-table data-ctms-table-id="e7b44ba4-2" :data="centerStats" border stripe size="small" class="project-display-table" max-height="420">
          <el-table-column prop="centerName" label="范围" width="120" align="center" fixed="left" />
          <el-table-column prop="planned" label="计划入组" width="120" align="center" />
          <el-table-column prop="enrolled" label="实际入组" width="120" align="center" />
          <el-table-column label="缺口 / 超额" width="140" align="center">
            <template #default="s">
              <span v-if="s.row.over" class="subj-over-text">超 {{ s.row.over }}</span>
              <span v-else-if="s.row.gap">差 {{ s.row.gap }}</span>
              <span v-else-if="s.row.rate !== null" class="subj-ok-text">已达标</span>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="完成率" min-width="200" fixed="right">
            <template #default="s">
              <div class="subj-rate">
                <el-progress v-if="s.row.rate !== null" :percentage="s.row.barRate" :stroke-width="8" :show-text="false" :color="s.row.rate > 100 ? '#e6a23c' : s.row.rate >= 100 ? '#67c23a' : s.row.rate >= 60 ? '#0065f2' : '#f56c6c'" />
                <span :class="{ 'subj-over-text': s.row.rate > 100 }">{{ s.row.rate === null ? '—' : `${s.row.rate}%` }}</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>

      <!-- 关联指标：让计划页同时能一眼看到整体试验参与者状态 -->
      <div class="panel subj-enroll-panel">
        <div class="subj-enroll-head"><strong>试验参与者概览</strong><span>共 {{ kpis.screened }} 例 · 随机入组 {{ kpis.randomized }} 例</span></div>
        <div class="subj-kpi-row">
          <div v-for="k in [
            { label: '筛选登记', value: kpis.screened },
            { label: '签署 ICF', value: kpis.icf },
            { label: '随机入组', value: kpis.randomized },
            { label: '筛选失败', value: kpis.screenFail },
            { label: '退出', value: kpis.dropOut }
          ]" :key="k.label" class="subj-kpi">
            <b>{{ k.value }}</b><span>{{ k.label }}</span>
          </div>
        </div>
      </div>
    </template>

    <el-empty v-else description="当前项目暂无入组计划" />

    </PageFrame>
    <PageFrame kind="workspace" v-if="editOpen" class="enrollment-edit-page">
      <PageHeader title="编辑入组计划"><template #back><PageBackButton @click="closePlan">返回入组计划</PageBackButton></template></PageHeader>
      <div v-if="draft" v-show="editAvailable">
        <div class="plan-edit-header">
          <span>{{ draft.projectName }}</span>
          <span v-if="protocolTotal" class="plan-edit-source">
            方案计划总量 <b>{{ protocolTotal }}</b> 例
            <b v-if="allocDiff !== 0" class="subj-over-text">· 当前登记 {{ planned }} 例，差 {{ Math.abs(allocDiff) }} 例</b>
          </span>
        </div>
        <el-form label-width="110px">
          <el-form-item label="计划入组">
            <el-input-number v-model="draft.planned" :disabled="!!draft.months.length" :min="1" :max="999" />
          </el-form-item>
          <el-form-item label="实际入组">
            <el-input-number v-model="draft.enrolled" :disabled="!!draft.months.length" :min="0" :max="999" />
          </el-form-item>
        </el-form>
        <div class="plan-month-head">
          <span>按月排计划（合计会按月份自动汇总）</span>
          <el-button link type="primary" size="small" @click="addMonth">+ 添加月份</el-button>
        </div>
        <TableScrollRegion label="编辑月度入组计划">
        <el-table data-ctms-table-id="e7b44ba4-3" :data="draft.months || []" size="small" border max-height="300">
          <el-table-column label="月份" width="120" fixed="left">
            <template #default="s"><el-input v-model="s.row.month" size="small" placeholder="2026-10" :aria-label="`第 ${s.$index + 1} 行月份`" /></template>
          </el-table-column>
          <el-table-column label="计划入组" width="130">
            <template #default="s"><el-input-number v-model="s.row.planned" :min="0" :max="999" size="small" controls-position="right" style="width:100%" :aria-label="`${s.row.month} 计划入组`" /></template>
          </el-table-column>
          <el-table-column label="实际入组" width="130">
            <template #default="s"><el-input-number v-model="s.row.enrolled" :min="0" :max="999" size="small" controls-position="right" style="width:100%" :aria-label="`${s.row.month} 实际入组`" /></template>
          </el-table-column>
          <el-table-column label="操作" width="70" align="center" fixed="right">
            <template #default="s"><el-button type="primary" text   size="small" :aria-label="`删除 ${s.row.month} 入组计划`" @click="draft.months.splice(s.$index, 1)">删除</el-button></template>
          </el-table-column>
        </el-table>
        </TableScrollRegion>
      </div>
      <div v-if="editAvailable" class="enrollment-edit-actions">
        <el-button @click="closePlan">取消</el-button>
        <el-button type="primary" @click="savePlanWithSum">保存计划</el-button>
      </div>
      <el-empty v-else description="入组计划不存在、项目或角色已变化，或当前无权访问" />
    </PageFrame>
  </div>
</template>

<style scoped>
.subj-enroll-list { display: flex; flex-direction: column; gap: 12px; min-height: 0; overflow: auto; }
.enrollment-edit-page { overflow: auto; background: #fff; }
.enrollment-edit-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
.subj-enroll-view { display: flex; flex-direction: column; gap: 12px; height: 100%; min-height: 0; }
.subj-plan-source { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 12px; }
.subj-plan-source b { color: #24242d; }
.plan-edit-source { margin-left: 12px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); font-weight: 400; }
.plan-edit-source b { color: #24242d; }
.subj-enroll-note {
  padding: 11px 13px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.enrollment-plan-title { flex-wrap: wrap; gap: 8px; }
.subj-enroll-summary { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.subj-enroll-summary b { color: #24242d; }
.subj-over-text { color: #a01838; font-weight: 600; }
.subj-ok-text { color: var(--el-color-success); }
.subj-enroll-panel { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; flex: 0 0 auto; min-height: 0; display: flex; flex-direction: column; }
.subj-enroll-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; padding: 9px 13px; border-bottom: 1px solid #e6e6e7; }
.subj-enroll-head strong { font-size: 13px; }
.subj-enroll-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.plan-edit-header { margin-bottom: 10px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; }
.subj-rate { display: flex; align-items: center; gap: 8px; }
.subj-kpi-row { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px; }
.subj-kpi { flex: 1 1 120px; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; }
.subj-kpi b { display: block; font-size: 20px; line-height: 1.2; }
.subj-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
@media (max-width: 767px) {
  .subj-enroll-view :deep(.el-table__cell.el-table-fixed-column--left),
  .subj-enroll-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
}
</style>
