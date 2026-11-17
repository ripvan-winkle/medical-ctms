import { computed, ref } from 'vue'
import { nowText as fmtNowText } from '../utils/datetime.js'
import { projectRows } from '../data/projectManagement.js'
import { isProjectApproved } from '../data/applicationToTmf.js'
import { initialRecruitmentRows } from '../data/recruitmentManagement.js'
import { enrollFromRecruitment } from './useSubjectManagement.js'

/**
 * 智能招募候选患者 —— 跨页面共享的**单一数据源**
 *
 * 改造前三个页面各读各的，导致链路断在审核这一步：
 * - 患者筛选工作台 → `hisPatients` 的本地拷贝（改了不落库）
 * - 待我审核       → `hisPatients`，每行现算 判定结论（与候选列表无关）
 * - 我推荐的患者   → `initialRecruitmentRows`（静态只读，无写入入口）
 * ⇒ 点「通过」只改组件内的局部标记，**没有任何共享数据被写入**，
 *   招募到试验参与者管理是断头路。
 *
 * 现在统一成一条链：
 * ```
 * HIS 患者 → 筛选工作台「推荐至审核」→ candidates（待审核）
 *          → 待我审核 → 通过 → 转入试验参与者管理（生成筛选号）
 *                     └ 驳回 → 已驳回
 * ```
 * 三个页面共用本文件里的 `candidates`。
 */

/** 候选状态：待审核 → 已通过 / 已驳回 */
export const CANDIDATE_STATUS = ['待审核', '已通过', '已驳回']

/** 旧种子里的状态值 → 新状态值（'审核通过'/'已提交PI' 都归为「已通过」） */
const LEGACY_STATUS = { '审核通过': '已通过', '已提交PI': '已通过', '审核驳回': '已驳回' }

/**
 * 候选列表（模块级单例）
 *
 * ⚠️ 种子里的「已通过」记录**没有** subjectScreenNo —— 它们是本功能上线前的历史数据，
 *    对应的试验参与者不是经本链路转入的。不编造关联，UI 只在有编号时才展示。
 */
const candidates = ref(initialRecruitmentRows.map(x => ({
  ...x,
  status: LEGACY_STATUS[x.status] || x.status,
  subjectScreenNo: x.subjectScreenNo || ''
})))

export { candidates }

/** 统一时间格式，见 utils/datetime.js —— 不要用 toLocaleString('zh-CN')，它产出斜杠且不补零 */
function nowText() { return fmtNowText() }

/** 候选编号：REC-<年月日>-<两位序号> */
function nextCandidateNo() {
  const d = new Date()
  const prefix = `REC-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-`
  const used = candidates.value
    .map(c => String(c.candidateNo || ''))
    .filter(no => no.startsWith(prefix))
    .map(no => Number(no.slice(prefix.length)))
    .filter(n => Number.isFinite(n))
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(3, '0')
}

/**
 * 筛选工作台「推荐至审核」：把 HIS 患者写入候选列表
 * 同一患者待审核时刷新匹配信息；已审核或归属不唯一时不覆盖历史结果。
 */
export function recommendCandidate({ patient, group, projectNo, projectName, score = 0, matchSummary = '', matchReasons = [] }) {
  const matches = candidates.value.filter(c => c.patientId === patient.patientId && c.projectNo === projectNo)
  if (matches.length > 1 || (matches[0] && matches[0].status !== '待审核')) return null
  const exists = matches[0]
  if (exists) {
    Object.assign(exists, {
      score, matchSummary, matchReasons,
      criteriaGroupId: group?.id || exists.criteriaGroupId,
      criteriaGroupName: group?.name || exists.criteriaGroupName,
      status: '待审核', reviewResult: '', reviewOpinion: '', reviewer: '', reviewedAt: '',
      addedAt: nowText()
    })
    return exists
  }
  const row = {
    candidateNo: nextCandidateNo(),
    patientId: patient.patientId,
    maskedName: patient.maskedName,
    hospitalNo: patient.hospitalNo || '',
    source: patient.source || '',
    age: patient.age,
    sex: patient.sex,
    projectNo,
    projectName,
    criteriaGroupId: group?.id || '',
    criteriaGroupName: group?.name || '',
    diagnosis: patient.diagnosis || '',
    icd10: patient.icd10 || '',
    score,
    matchSummary,
    matchReasons,
    status: '待审核',
    reviewResult: '', reviewOpinion: '', reviewer: '', reviewedAt: '',
    addedAt: nowText(),
    pi: group?.pi || '',
    subjectScreenNo: ''
  }
  candidates.value.unshift(row)
  return row
}

/**
 * 待我审核「通过」→ 生成试验参与者，真正转入试验参与者管理
 *
 * 🔴 `projectNo` 是**最终归属项目**（2026-10-21 起由审核人在通过时选定）。
 *    招募移出项目工作区后候选是跨项目的，同一患者可能符合多个已立项项目 ——
 *    所以归属不能沿用筛选时的项目，必须由审核人确认，否则患者会被静默挂到错项目下。
 *    不传时回退到候选原项目（保持旧调用点可用）。
 *
 * @returns 新建的试验参与者行；状态不允许时返回 null
 */
export function approveCandidate(row, { opinion = '', reviewer = '', projectNo = '', projectName = '' } = {}) {
  if (!row || row.status !== '待审核') return null
  const targetNo = projectNo || row.projectNo
  const matches = projectRows.filter(project => project.projectNo === targetNo)
  if (!targetNo || matches.length !== 1 || !isProjectApproved(matches[0])) return null
  const targetProject = matches[0]
  row.status = '已通过'
  row.reviewResult = '审核通过'
  row.reviewOpinion = opinion
  row.reviewer = reviewer
  row.reviewedAt = nowText()

  const targetName = projectName || targetProject.shortName || targetProject.name
  // 归属项目被改写 ⇒ 原筛选项目要留痕，否则事后无法解释「为什么这条候选换了项目」
  const switched = targetNo !== row.projectNo
  row.enrolledProjectNo = targetNo
  if (switched) row.switchedFromProjectNo = row.projectNo

  const subject = enrollFromRecruitment({
    projectNo: targetNo,
    projectName: targetName,
    name: row.maskedName,
    hospitalNo: row.hospitalNo,
    candidateNo: row.candidateNo,
    patientId: row.patientId
  })
  row.subjectScreenNo = subject.screenNo
  return subject
}

/** 待我审核「驳回」 */
export function rejectCandidate(row, { opinion = '', reviewer = '' } = {}) {
  if (!row || row.status !== '待审核') return null
  row.status = '已驳回'
  row.reviewResult = '审核驳回'
  row.reviewOpinion = opinion
  row.reviewer = reviewer
  row.reviewedAt = nowText()
  return row
}

export function useRecruitmentCandidates() {
  /** 某项目下的候选（可按状态过滤） */
  const candidatesOf = (projectNo, status = '') =>
    computed(() => candidates.value.filter(c => c.projectNo === projectNo && (!status || c.status === status)))

  return { candidates, candidatesOf, nextCandidateNo, recommendCandidate, approveCandidate, rejectCandidate }
}
