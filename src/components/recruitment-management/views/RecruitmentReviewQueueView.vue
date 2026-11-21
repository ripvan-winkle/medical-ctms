<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MagicStick } from '@element-plus/icons-vue'
import { hisPatients, initialCriteriaGroups } from '../../../data/recruitmentManagement.js'
import { aiVerdict, CONCLUSION_META } from '../../../data/recruitmentAi.js'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { candidates, approveCandidate, rejectCandidate } from '../../../composables/useRecruitmentCandidates.js'
import { candidateInScope, candidateCriteriaGroup, uniqueReviewCandidate } from '../../../utils/recruitmentScope.js'
import { maskNo } from '../../../utils/mask.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import RecruitmentVerdictDrawer from '../dialogs/RecruitmentVerdictDrawer.vue'
import RecruitmentApproveProjectDialog from '../dialogs/RecruitmentApproveProjectDialog.vue'

const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()
const who = () => ({ operator: '钱某', role: role.value || 'PI' })
const route = useRoute()
const router = useRouter()
const detailOpen = computed(() => route.query.detail === 'recruitment-review')
const detailRecord = computed(() => route.query.record)
/** 审核通过时的「归属立项项目」选择弹窗 */
const approveVisible = ref(false)
const approveRow = ref(null)
let approvalContext = null
const canEdit = computed(() => props.scopeValid && (defaultRolePermissionKeys[role.value] || []).includes('recruitment.review.edit'))
const approvalAvailable = computed(() => {
  const candidate = approveRow.value?.raw
  return !!(approveVisible.value && canEdit.value && approvalContext && candidate && approvalContext.role === role.value && approvalContext.projectNo === props.projectNo && approvalContext.scoped === props.scoped && approvalContext.snapshot === JSON.stringify(candidate) && uniqueReviewCandidate(queue.value, candidate.candidateNo)?.raw === candidate && candidateInScope(candidate, props.projectNo, !props.scoped) && candidate.status === '待审核')
})

function openDetail(row) {
  if (uniqueReviewCandidate(queue.value, row?.candidateNo)?.raw !== row?.raw) return ElMessage.warning('候选不存在或编号不唯一')
  router.push({ query: { ...route.query, detail: 'recruitment-review', record: row.candidateNo } })
}
function closeDetail() {
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
watch(() => route.fullPath, () => { approveVisible.value = false })

const props = defineProps({ projectNo: { type: String, default: 'CTMS-2026-001' }, scoped: Boolean, scopeValid: { type: Boolean, default: true } })

function groupFor(candidate) {
  return candidateCriteriaGroup(candidate, initialCriteriaGroups)
}

/**
 * 审核队列 = 共享候选列表里本项目「待审核」的候选
 *
 * ⚠️ 改造前这里直接读 hisPatients 现算 判定结论，而「我推荐的患者」读的是
 *    initialRecruitmentRows —— 两份数据互不相通，审核结果落不到任何地方，
 *    招募到试验参与者管理因此断链。现在统一读 candidates。
 *
 * 候选行只存了推荐时的快照，判定详情仍按 patientId 回查 HIS 患者现算，
 * 保证抽屉里的逐条判定与筛选工作台一致。
 */
const queue = computed(() => candidates.value
  .filter(c => candidateInScope(c, props.projectNo, !props.scoped) && c.status === '待审核')
  .map(c => {
    const patient = hisPatients.find(p => p.patientId === c.patientId) || null
    const group = groupFor(c)
    const v = patient && group ? aiVerdict(patient, group) : null
    return {
      // ⚠️ 必须保留候选的**原始引用**：下面的 ...c 是浅拷贝，
      //    审核动作若改副本，状态不会落回 candidates（曾因此「试验参与者建了但候选仍是待审核」）
      raw: c,
      ...c,
      patient,
      group,
      conclusion: v?.conclusion || '',
      pending: v?.pendingCount || 0,
      fails: v?.fails || [],
      score: c.score ?? v?.score ?? 0,
      reason: v
        ? (v.conclusion === 'pass'
            ? '硬性标准均已满足，可直接进入知情同意流程'
            : `存在 ${v.pendingCount} 项待确认（如病理分型、知情同意），建议补充材料后确认`)
        : '患者信息或对应条件组缺失，无法计算规则判定'
    }
  })
  .sort((a, b) => b.score - a.score))

const detailRow = computed(() => detailOpen.value ? uniqueReviewCandidate(queue.value, detailRecord.value) : null)
watch(detailRow, row => {
  if (!row) return
  logAudit({
    ...who(), action: '查看患者病历', target: `${maskNo(row.patientId)} ${row.maskedName}`,
    detail: `从审核队列查看判定详情 · 候选 ${row.candidateNo} · 条件组 ${row.group?.name || '未配置'}`
  })
}, { immediate: true })

const pendingCount = computed(() => queue.value.length)

/**
 * 驳回前记录原因，并在确认后重新核对候选与权限。
 */
async function actReject(row) {
  if (!canEdit.value || !row) return
  const candidate = row.raw || row
  const validCandidate = () => uniqueReviewCandidate(queue.value, candidate.candidateNo)?.raw === candidate && candidateInScope(candidate, props.projectNo, !props.scoped) && candidate.status === '待审核'
  if (!validCandidate()) return ElMessage.warning('候选不存在、编号不唯一或不属于当前审核范围')
  const context = { role: role.value, projectNo: props.projectNo, scoped: props.scoped, snapshot: JSON.stringify(candidate) }
  let opinion
  try {
    const result = await ElMessageBox.prompt(`请输入候选 ${candidate.candidateNo} 的驳回原因。`, '驳回候选', {
      confirmButtonText: '确认驳回', cancelButtonText: '取消', inputType: 'textarea', inputPlaceholder: '请输入驳回原因',
      inputValidator: value => !!String(value || '').trim() || '请填写驳回原因', type: 'warning'
    })
    opinion = String(result.value || '').trim()
  } catch { return }
  if (!opinion || !canEdit.value || role.value !== context.role || props.projectNo !== context.projectNo || props.scoped !== context.scoped || JSON.stringify(candidate) !== context.snapshot || !validCandidate()) return ElMessage.warning('角色、项目或候选信息已变化，请重新审核')
  if (!rejectCandidate(candidate, { opinion, reviewer: who().operator })) return ElMessage.warning('候选已被处理，请重新审核')
  logAudit({
    ...who(),
    action: '驳回 推荐',
    target: `${maskNo(row.patientId)} ${row.maskedName}`,
    detail: `候选 ${row.candidateNo} 审核驳回；原因：${opinion}`
  })
  ElMessage.success(`${row.maskedName} 已驳回（仅当前演示会话）`)
  if (detailOpen.value && detailRecord.value === row.candidateNo) closeDetail()
}

/**
 * 通过：先弹「选择立项项目」，确认后才真正转入试验参与者管理
 *
 * 🔴 不能像以前那样点一下就直接 approve —— 候选是跨项目的，
 *    归属项目必须由审核人在**最后这一步**确认（需求：最后审核通过时选择已立项项目）。
 */
function actApprove(row) {
  if (!canEdit.value || !row) return
  const candidate = row.raw || row
  if (uniqueReviewCandidate(queue.value, candidate.candidateNo)?.raw !== candidate || !candidateInScope(candidate, props.projectNo, !props.scoped) || candidate.status !== '待审核') return ElMessage.warning('候选不存在、编号不唯一或不属于当前审核范围')
  approveRow.value = row
  approvalContext = { role: role.value, projectNo: props.projectNo, scoped: props.scoped, snapshot: JSON.stringify(candidate) }
  approveVisible.value = true
}

/** 弹窗确认 → 落项目、生成筛选号 */
function confirmApprove({ projectNo, project, opinion }) {
  const row = approveRow.value
  if (!approvalAvailable.value || !row) return
  const candidate = row.raw || row
  if (!approvalContext || uniqueReviewCandidate(queue.value, candidate.candidateNo)?.raw !== candidate || approvalContext.role !== role.value || approvalContext.projectNo !== props.projectNo || approvalContext.scoped !== props.scoped || approvalContext.snapshot !== JSON.stringify(candidate)) return ElMessage.warning('角色、项目或候选信息已变化，请重新打开审核')
  if (!candidateInScope(candidate, props.projectNo, !props.scoped) || (props.scoped && projectNo !== props.projectNo)) return ElMessage.warning('候选或归属项目不属于当前项目')
  const subject = approveCandidate(candidate, {
    opinion,
    reviewer: who().operator,
    projectNo,
    projectName: project?.shortName || project?.name || ''
  })
  if (!subject) return ElMessage.warning('该候选已被处理，请刷新后重试')
  const switched = candidate.switchedFromProjectNo
  logAudit({
    ...who(),
    action: '采纳 推荐',
    target: `${maskNo(row.patientId)} ${row.maskedName}`,
    detail: `候选 ${row.candidateNo} 审核通过，转入项目 ${projectNo} 的试验参与者管理，生成筛选号 ${subject.screenNo}`
      + (switched ? `（筛选来源项目 ${switched}，审核时改派至 ${projectNo}）` : '')
  })
  ElMessage.success(`${row.maskedName} 已通过，已转入「${projectNo}」试验参与者管理（${subject.screenNo}，仅当前演示会话）`)
  approveVisible.value = false
  approveRow.value = null
  if (detailOpen.value && detailRecord.value === row.candidateNo) closeDetail()
}

/** 抽屉回调给的是患者对象，需回查对应的候选行 */
function actByPatient(patient, action) {
  const row = detailRow.value
  if (row?.patientId !== patient?.patientId) return
  if (!row) return
  if (action === '通过') actApprove(row)
  else actReject(row)
}
</script>

<template>
  <div class="rq-view">
    <PageFrame v-show="!detailOpen" class="rq-list-content">
    <PageHeader title="待我审核" />
    <slot name="handoff" />
    <div class="rq-note">
      <el-icon><MagicStick /></el-icon>
      <div>
        <b>推荐待人工复核</b> —— 下列为模拟候选与本地工作台操作示例，未连接真实病历或模型；复核以示例记录为准。
        <b>{{ props.scoped ? '审核通过后归入当前已立项项目' : '审核通过时需选择该患者归属的已立项项目' }}</b>，随后转入该项目的试验参与者管理（生成筛选号）；驳回原因保留在当前演示会话的推荐记录中。
      </div>
    </div>

    <div class="rq-card">
      <div class="rq-card-head">
        <strong>审核队列</strong>
        <span>按候选对应条件组重新计算；推荐时分数为历史快照</span>
        <el-tag type="danger" effect="plain" size="small" class="rq-count">{{ pendingCount }} 项待处理</el-tag>
      </div>
      <TableScrollRegion label="招募审核队列">
      <el-table data-ctms-table-id="575d3edc-1"
        :data="queue"
        border
        stripe
        size="small"
        class="project-display-table review-queue-table"
        max-height="max(240px, calc(100vh - 260px))"
        @row-click="openDetail"
      >
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="candidateNo" label="候选编号" width="140" />
        <el-table-column label="患者编号" width="112">
          <template #default="scope">{{ maskNo(scope.row.patientId) }}</template>
        </el-table-column>
        <el-table-column prop="maskedName" label="姓名" width="68" align="center" />
        <!-- 数据源：该患者从院内哪条业务流被引擎捕获（住院 / 门诊 / 出院 / 体检 / 检验检查） -->
        <el-table-column label="数据源" width="84" align="center">
          <template #default="scope">
            <el-tag v-if="scope.row.source || scope.row.patient?.source" effect="plain" size="small" type="info">
              {{ scope.row.source || scope.row.patient?.source }}
            </el-tag>
            <span v-else class="rq-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="关键特征" min-width="230">
          <template #default="scope">
            {{ scope.row.age }}岁/{{ scope.row.sex }} · {{ scope.row.diagnosis }} · {{ scope.row.icd10 }}
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="判定理由" min-width="144" show-overflow-tooltip />
        <el-table-column label="推荐时符合度" width="110" align="center" fixed="right">
          <template #default="scope"><strong>{{ scope.row.score }}%</strong></template>
        </el-table-column>
        <el-table-column label="规则判定" width="84" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="CONCLUSION_META[scope.row.conclusion]?.type || 'info'" effect="plain" size="small">
              {{ CONCLUSION_META[scope.row.conclusion]?.short || '缺少依据' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="归属项目" width="124" show-overflow-tooltip fixed="right">
          <template #default="scope">
            <span class="rq-project">{{ scope.row.projectNo || '全院候选，待确定' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="审核" width="190" fixed="right" align="center">
          <template #default="scope">
            <el-button link type="primary" size="small" :aria-label="`查看候选 ${scope.row.candidateNo} 的详情`" @click.stop="openDetail(scope.row)">查看详情</el-button>
            <el-button v-if="canEdit" link type="primary" size="small" :aria-label="`通过候选 ${scope.row.candidateNo}`" @click.stop="actApprove(scope.row)">通过</el-button>
            <el-button v-if="canEdit" link type="danger" size="small" :aria-label="`驳回候选 ${scope.row.candidateNo}`" @click.stop="actReject(scope.row)">驳回</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

    </PageFrame>
    <PageFrame kind="workspace" v-if="detailOpen" class="rq-detail">
      <PageHeader title="候选判定详情">
        <template #back><PageBackButton @click="closeDetail">返回审核队列</PageBackButton></template>
      </PageHeader>
      <RecruitmentVerdictDrawer
        v-if="detailRow?.patient && detailRow.group"
        :patient="detailRow.patient"
        :group="detailRow.group"
        mode="review"
        :editable="canEdit"
        @close="closeDetail"
        @accept="p => actByPatient(p, '通过')"
        @reject="p => actByPatient(p, '驳回')"
      />
      <el-empty v-else :description="detailRow ? '候选缺少患者资料或判定依据，无法展示详情' : '候选不存在、编号不唯一、已处理或不属于当前审核范围'" />
    </PageFrame>

    <!-- 最后审核通过：选择已立项的项目（跨项目候选的归属确认） -->
    <RecruitmentApproveProjectDialog
      v-model="approveVisible"
      :candidate="approveRow"
      :fallback-project-no="props.projectNo"
      :fixed-project-no="props.scoped ? props.projectNo : ''"
      :available="approvalAvailable"
      @confirm="confirmApprove"
    />
  </div>
</template>

<style scoped>
.rq-list-content { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.rq-view { height: 100%; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; }
.rq-note {
  display: flex; gap: 9px; padding: 11px 13px; border-radius: 6px;
  background: linear-gradient(135deg, rgba(124, 92, 240, 0.08), rgba(15, 181, 164, 0.08));
  border: 1px solid #e4e0fb; color: #4a3f7a; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.rq-note .el-icon { margin-top: 3px; color: #7c5cf0; }
.rq-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.rq-card-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 13px; border-bottom: 1px solid #e6e6e7;
}
.rq-card-head strong { font-size: 13px; color: #24242d; }
.rq-card-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.rq-count { margin-left: auto; }
.rq-project { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; }
.rq-muted { color: #b4b7be; }
.review-queue-table :deep(.el-table__row) { cursor: pointer; }
</style>
