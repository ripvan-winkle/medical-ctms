import { computed, ref, watch } from 'vue'
import { projectRows } from '../data/projectManagement.js'
import { isProjectApproved } from '../data/applicationToTmf.js'

/**
 * 智能患者招募 —— **项目外模块**的项目上下文（2026-10-21）
 *
 * ## 为什么需要它
 * 招募原先挂在 `/workspace/:projectId/recruitment` 下，项目上下文由 `useWorkspaceProject()`
 * 从路由派生。现在它是**项目外顶级路由**（`/recruitment`），路由里没有 projectId，
 * `useWorkspaceProject()` 会返回空 —— 于是所有视图的 `projectNo` 兜底成 CTMS-2026-001，
 * 等于无论从哪个项目点进来，看到的都是同一个项目的数据（静默串项目，最难发现的那类）。
 *
 * 这里补一个模块级单例：默认落在「最近用过的已立项项目」，没有则取第一个已立项项目。
 *
 * ## 为什么只允许「已立项」项目
 * 招募的前提是项目已通过立项审批、有正式方案与纳排标准 ——
 * 立项阶段（待审批）的项目还没有生效的入排标准，拿它做筛选没有依据。
 * 判定复用 `isProjectApproved`（排除 待审批 / 已退回 / 已终止），与
 * 「立项批准后归档 TMF」用的是**同一个函数**，避免两处口径漂移。
 *
 * ⚠️ 候选本身**先不带项目归属**：审核通过时才由审核人选定落哪个项目
 *    （见 `useRecruitmentCandidates.approveCandidate` 与审核弹窗）。
 */

const STORAGE_KEY = 'ctms_recruitment_project'

/** 可选项目 = 已立项的项目（有序：立项日期倒序 → 与项目列表展示一致） */
export function approvedRecruitmentProjects() {
  return projectRows
    .filter(p => isProjectApproved(p))
    .slice()
    .sort((a, b) => String(b.startupDate || '').localeCompare(String(a.startupDate || '')))
}

/** 模块级单例：当前招募项目编号 */
const currentProjectNo = ref('')

/** 兜底：localStorage 里的项目若已不存在（删除 / 变成未立项），退回第一个已立项项目 */
function resolveStored(stored) {
  const list = approvedRecruitmentProjects()
  if (stored && list.some(p => p.projectNo === stored)) return stored
  return list[0]?.projectNo || ''
}

// 初始化时读一次；列表后续可能变化，故用 watch 保证「当前项目」始终落在合法集合内
if (!currentProjectNo.value) currentProjectNo.value = resolveStored(localStorage.getItem(STORAGE_KEY) || '')

watch(
  () => approvedRecruitmentProjects().map(p => p.projectNo).join(','),
  () => {
    const next = resolveStored(currentProjectNo.value)
    if (next !== currentProjectNo.value) currentProjectNo.value = next
  }
)

watch(currentProjectNo, (v) => {
  if (v) localStorage.setItem(STORAGE_KEY, v)
  else localStorage.removeItem(STORAGE_KEY)
})

export function useRecruitmentProject() {
  /** 可选项目清单（已立项） */
  const projectOptions = computed(() => approvedRecruitmentProjects())

  /** 当前项目对象 */
  const currentProject = computed(() =>
    projectOptions.value.find(p => p.projectNo === currentProjectNo.value) || projectOptions.value[0] || null
  )

  function setProject(projectNo) {
    if (projectOptions.value.some(p => p.projectNo === projectNo)) currentProjectNo.value = projectNo
  }

  return { currentProjectNo, currentProject, projectOptions, setProject }
}