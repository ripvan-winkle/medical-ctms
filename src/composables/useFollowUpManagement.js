import { computed, ref } from 'vue'
import { nowText } from '../utils/datetime.js'
import { initialFollowUpTasks, isFollowUpOverdue } from '../data/followUpManagement.js'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { useSubjectManagement } from './useSubjectManagement.js'
import { subjectBelongsToVisitProject, validVisitDate } from '../utils/visitScope.js'
import { FOLLOW_UP_CATEGORIES, FOLLOW_UP_OWNERS } from '../data/followUpManagement.js'

/**
 * 随访任务共享状态（模块级单例）
 *
 * 计划内 / 计划外两个子视图读同一份 tasks，完成一条任务后另一边也立刻反映。
 * 依赖路由的 computed 放在 useFollowUpManagement() 内（useRoute 需要 setup 上下文）。
 */
const tasks = ref(initialFollowUpTasks.map(t => ({ ...t })))

/** 下一个任务编号：FU-<年>-<三位序号> */
export function nextFollowUpNo() {
  const year = new Date().getFullYear()
  const prefix = `FU-${year}-`
  const used = tasks.value
    .map(t => String(t.taskNo || ''))
    .filter(no => no.startsWith(prefix))
    .map(no => Number(no.slice(prefix.length)))
    .filter(Number.isFinite)
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(3, '0')
}

export function useFollowUpManagement() {
  const { currentProject, projectId, projectNo } = useWorkspaceProject()
  const { subjects } = useSubjectManagement()
  const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))

  const projectTasks = computed(() => tasks.value.filter(t => validScope.value && t.projectNo === projectNo.value))
  const plannedTasks = computed(() => projectTasks.value.filter(t => t.type === '计划内'))
  const unplannedTasks = computed(() => projectTasks.value.filter(t => t.type === '计划外'))

  const kpis = computed(() => {
    const list = projectTasks.value
    return {
      total: list.length,
      pending: list.filter(t => ['待随访', '随访中'].includes(t.status)).length,
      overdue: list.filter(t => isFollowUpOverdue(t)).length,
      done: list.filter(t => t.status === '已完成').length
    }
  })

  /** 完成随访任务（默认完成日为今天） */
  function complete(task, { actualDate = '', remark = '' } = {}) {
    if (!task || task.projectNo !== projectNo.value) return null
    const matches = projectTasks.value.filter(row => String(row.id) === String(task.id) && row.taskNo === task.taskNo)
    const target = matches.length === 1 ? matches[0] : null
    if (!target || target !== task || !['待随访', '随访中'].includes(target.status)) return null
    task = target
    task.status = '已完成'
    task.actualDate = actualDate || nowText().slice(0, 10)
    if (remark) task.remark = remark
    return task
  }

  /** 新增计划外随访任务 */
  /**
   * 新增随访任务（2026-10-27）
   *
   * 原来只有 addUnplanned，`type` 写死「计划外」⇒ 计划内随访没法手工补录 ✗
   * 现在按 type 参数区分，两个包装函数保持对外接口不变。
   */
  function addTask(payload = {}, type = '计划外') {
    if (!validScope.value || !['计划内', '计划外'].includes(type) || !subjectBelongsToVisitProject(subjects.value, payload.screenNo, projectNo.value) || !validVisitDate(payload.plannedDate) || !FOLLOW_UP_CATEGORIES.includes(payload.category)) return null
    const owner = FOLLOW_UP_OWNERS.find(item => item.name === payload.owner)
    const subject = subjects.value.find(item => item.screenNo === payload.screenNo && item.projectNo === projectNo.value)
    if (!owner || !subject) return null
    let id = Date.now()
    while (tasks.value.some(item => item.id === id)) id++
    const project = currentProject.value
    const row = {
      id, taskNo: nextFollowUpNo(), projectNo: projectNo.value,
      projectName: project?.shortName || project?.name || '', type,
      source: type === '计划外' ? '计划外随访' : '计划内随访', status: '待随访', actualDate: '',
      screenNo: subject.screenNo, subjectName: subject.name || '', category: payload.category,
      plannedDate: payload.plannedDate, windowStart: payload.plannedDate, windowEnd: payload.plannedDate,
      owner: owner.name, ownerRole: owner.role, remark: String(payload.remark || '').trim()
    }
    tasks.value.push(row)
    return row
  }

  function addUnplanned(payload = {}) { return addTask(payload, '计划外') }
  function addPlanned(payload = {}) { return addTask(payload, '计划内') }

  return {
    tasks, projectTasks, plannedTasks, unplannedTasks, kpis,
    complete, addUnplanned, addPlanned, addTask,
    currentProject, projectNo, validScope
  }
}
