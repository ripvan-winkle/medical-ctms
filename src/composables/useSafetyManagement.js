import { computed, ref } from 'vue'
import { nowText as fmtNowText } from '../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { safetyProjectRows, safetyRows } from '../data/safetyManagement.js'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { logSafetyAudit } from '../data/safetyAudit.js'
import flowableApi from '../api/flowableApi.js'
import { reportText, reportSections } from '../utils/susarReport.js'
import { publishedTemplateOf, templateFieldsOf, markTemplateUsed } from '../data/reportTemplates.js'

/**
 * 安全事件共享状态
 * 数据 ref 放模块级做单例；依赖路由的 computed 放 useSafetyManagement() 内。
 */
const records = ref(safetyRows.map(item => ({ ...item, history: (item.history || []).map(h => ({ ...h })) })))

/** 统一时间格式，见 utils/datetime.js —— 不要用 toLocaleString('zh-CN')，它产出斜杠且不补零 */
function nowText() { return fmtNowText() }

/* ==========================================================================
 * SAE / SUSAR 上报流程（流程配置：CTMS_SaeReporting）
 *
 * 流程定义与节点配置在 `data/flowableWorkflow.js`（「流程配置」页可查看 / 编辑节点角色与时限），
 * 这里只做两件事：
 *   ① 业务动作 → 推进引擎当前任务（advanceEngine）
 *   ② 引擎当前节点 → 回写业务状态（syncFromEngine）
 *
 * 5 个 userTask 与业务状态**一一对应**（见 flowableWorkflow.js 的节点注释），
 * 所以两边不会各说各话：
 *   submitEvent ↔ 待提交 · craReview ↔ 待CRA审核 · sponsorReview ↔ 待申办方审核
 *   reportSubmission ↔ 已上报 · followup ↔ 随访中 · 流程结束 ↔ 已结束
 * ========================================================================== */
const SAE_PROCESS_KEY = 'CTMS_SaeReporting'

/** 引擎当前节点 → 业务状态 */
const ENGINE_STATUS_BY_NODE = {
  submitEvent: '待提交',
  craReview: '待CRA审核',
  sponsorReview: '待申办方审核',
  reportSubmission: '已上报',
  followup: '随访中'
}

/** 业务动作 → 引擎节点 + 审批结论 */
const ENGINE_STEP_BY_ACTION = {
  submit: { node: 'submitEvent', outcome: 'submit' },
  craApprove: { node: 'craReview', outcome: 'approve' },
  craReject: { node: 'craReview', outcome: 'reject' },
  sponsorApprove: { node: 'sponsorReview', outcome: 'approve' },
  sponsorReject: { node: 'sponsorReview', outcome: 'reject' },
  startFollowup: { node: 'reportSubmission', outcome: 'approve' },
  close: { node: 'followup', outcome: 'approve' }
  // saveFollowup / convertSusar / DSUR 系列不推进节点
}

/** DSUR 走「上报 → 签收」另一套，暂不纳入本流程 */
const usesSaeProcess = row => !!row && row.eventType !== 'DSUR'

/** 取该事件的流程实例；没有则按事件编号发起（businessKey = 事件编号） */
async function ensureSaeInstance(row) {
  const found = await flowableApi.listProcessInstances({ businessKey: row.eventNo, processDefinitionKey: SAE_PROCESS_KEY })
  const running = (found.data || [])[0]
  if (running) return running
  return flowableApi.startProcess({
    processDefinitionKey: SAE_PROCESS_KEY,
    businessKey: row.eventNo,
    businessName: row.eventName,
    variables: {
      initiator: row.reporter || '研究者',
      subjectNo: row.subjectNo, severity: row.severity, relationship: row.relationship
    }
  })
}

/**
 * 业务动作推进引擎
 *
 * ⚠️ 引擎异常**不能影响业务动作**（后端未接入时原型仍要能用）⇒ 整体 try/catch 吞掉，
 *    只在 console 留一条 warn。
 */
async function advanceEngine(row, action, comment = '') {
  if (!usesSaeProcess(row)) return null
  const step = ENGINE_STEP_BY_ACTION[action]
  if (!step) return null
  try {
    const instance = await ensureSaeInstance(row)
    const res = await flowableApi.listTasks({ processInstanceId: instance.id })
    const open = (res.data || []).filter(t => t.status !== '已完成')
    const task = open.find(t => t.taskDefinitionKey === step.node) || open[0]
    if (!task) return null
    await flowableApi.completeTask(task.id, { outcome: step.outcome, comment, assignee: '当前用户' })
    return await syncFromEngine(row)
  } catch (e) {
    console.warn('[safety] 推进上报流程失败（已忽略，不影响业务动作）：', e?.message || e)
    return null
  }
}

/**
 * 引擎当前节点回写业务状态
 * @param {object} row 安全事件记录
 * @param {object} [instance] 已知实例（引擎面板 @processed 会回传，省一次查询）
 * @returns {string|null} 同步后的业务状态；未找到实例时返回 null（不动业务状态）
 */
export async function syncFromEngine(row, instance = null) {
  if (!usesSaeProcess(row)) return null
  try {
    let ins = instance
    if (!ins) {
      const res = await flowableApi.listProcessInstances({ businessKey: row.eventNo, processDefinitionKey: SAE_PROCESS_KEY })
      ins = (res.data || [])[0]
    }
    if (!ins) return null
    row.engineInstanceId = ins.id
    row.engineNode = ins.currentActivityName || ''
    if (ins.state === 'RUNNING') {
      const mapped = ENGINE_STATUS_BY_NODE[ins.currentActivityId]
      if (mapped) row.status = mapped
    } else {
      row.status = '已结束'
      row.deadlineStatus = '已完成'
      row.deadlineLevel = 'success'
    }
    return row.status
  } catch (e) {
    console.warn('[safety] 同步上报流程状态失败（已忽略）：', e?.message || e)
    return null
  }
}


function statusType(value) {
  if (['已结束', 'DSUR已签收'].includes(value)) return 'success'
  if (['待CRA审核', '待申办方审核', 'DSUR待签收'].includes(value)) return 'warning'
  if (['已上报', '随访中'].includes(value)) return 'primary'
  return 'info'
}
function deadlineType(row) {
  if (row.deadlineLevel === 'danger') return 'danger'
  if (row.deadlineLevel === 'warning') return 'warning'
  if (row.deadlineLevel === 'success') return 'success'
  return 'info'
}
function sevColor(name) {
  if (name === '死亡') return '#c0392b'
  if (name === '危及生命') return '#f56c6c'
  if (name === '重度') return '#e6a23c'
  if (name === '中度') return '#0065f2'
  return '#b9c2cc'
}
function relColor(name) {
  if (name === '肯定有关' || name === '很可能有关') return '#f56c6c'
  if (name === '可能有关') return '#e6a23c'
  if (name === '待评估') return '#b9c2cc'
  return '#67c23a'
}
function syncType(value) {
  if (value === '已同步') return 'success'
  if (value === '待同步') return 'warning'
  return 'info'
}
function eventNo(type) {
  const stamp = new Date().toISOString().slice(2, 10).replaceAll('-', '')
  const prefix = type === 'DSUR' ? `DSUR-${new Date().getFullYear()}-` : `${type}-${stamp}-`
  let index = records.value.filter(x => x.eventType === type).length + 1
  let no = prefix + String(index).padStart(3, '0')
  while (records.value.some(row => row.eventNo === no)) no = prefix + String(++index).padStart(3, '0')
  return no
}

export function useSafetyManagement() {
  const { currentProject, projectNo: workspaceProjectNo } = useWorkspaceProject()

  /** 本项目全量安全事件 */
  const projectRecords = computed(() => records.value.filter(x => x.projectNo === workspaceProjectNo.value))

  /* ---------------- 指标 ---------------- */
  const kpis = computed(() => {
    const list = projectRecords.value
    const reported = list.filter(x => ['已上报', '已结束', 'DSUR已签收'].includes(x.status)).length
    const closed = list.filter(x => ['已结束', 'DSUR已签收'].includes(x.status)).length
    return {
      total: list.length,
      sae: list.filter(x => x.eventType === 'SAE').length,
      susar: list.filter(x => x.eventType === 'SUSAR').length,
      dsur: list.filter(x => x.eventType === 'DSUR').length,
      warning: list.filter(x => ['warning', 'danger'].includes(x.deadlineLevel)).length,
      overdue: list.filter(x => x.deadlineLevel === 'danger').length,
      pending: list.filter(x => ['待CRA审核', '待申办方审核'].includes(x.status)).length,
      followup: list.filter(x => x.status === '随访中').length,
      closed,
      timelyRate: list.length ? Math.round(reported / list.length * 100) : 0,
      fatal: list.filter(x => x.severity === '危及生命' || x.severity === '死亡').length
    }
  })

  /** 严重程度分布 */
  const severityDist = computed(() => {
    const order = ['轻度', '中度', '重度', '危及生命', '死亡']
    const map = new Map(order.map(k => [k, 0]))
    projectRecords.value.forEach(x => { if (map.has(x.severity)) map.set(x.severity, map.get(x.severity) + 1) })
    return order.map(k => ({ name: k, value: map.get(k) }))
  })

  /** 与试验药物的关联性分布 */
  const relationDist = computed(() => {
    const order = ['肯定有关', '很可能有关', '可能有关', '可能无关', '肯定无关', '待评估']
    const map = new Map(order.map(k => [k, 0]))
    projectRecords.value.forEach(x => { if (map.has(x.relationship)) map.set(x.relationship, map.get(x.relationship) + 1) })
    return order.map(k => ({ name: k, value: map.get(k) }))
  })

  /** 需关注：超时限 / 时效预警 / 待审批 */
  const riskRecords = computed(() =>
    projectRecords.value
      .filter(x => ['danger', 'warning'].includes(x.deadlineLevel) || ['待CRA审核', '待申办方审核', '待提交'].includes(x.status))
      .slice()
      .sort((a, b) => {
        const rank = s => (s === 'danger' ? 0 : s === 'warning' ? 1 : 2)
        return rank(a.deadlineLevel) - rank(b.deadlineLevel)
      })
  )

  /** SAE 上报时效明细（监管第一顺位） */
  const saeRows = computed(() => projectRecords.value.filter(x => x.eventType === 'SAE'))
  const susarRows = computed(() => projectRecords.value.filter(x => x.eventType === 'SUSAR'))
  const dsurRows = computed(() => projectRecords.value.filter(x => x.eventType === 'DSUR'))

  /** 按事件类型汇总 */
  const typeStats = computed(() => {
    const map = new Map()
    projectRecords.value.forEach(x => {
      const k = x.eventType || '未分类'
      if (!map.has(k)) map.set(k, { type: k, total: 0, reported: 0, overdue: 0, closed: 0 })
      const r = map.get(k)
      r.total++
      if (['已上报', '已结束', 'DSUR已签收'].includes(x.status)) r.reported++
      if (x.deadlineLevel === 'danger') r.overdue++
      if (['已结束', 'DSUR已签收'].includes(x.status)) r.closed++
    })
    return [...map.values()].map(r => ({ ...r, timelyRate: r.total ? Math.round(r.reported / r.total * 100) : 0 }))
  })

  /* ---------------- 动作 ---------------- */
  const formVisible = ref(false)
  const processVisible = ref(false)
  const detailVisible = ref(false)
  const statsVisible = ref(false)
  const reportVisible = ref(false)
  const editing = ref(null)
  const selected = ref(null)

  function openAdd() { editing.value = null; formVisible.value = true }
  function openEdit(row) { editing.value = row; formVisible.value = true }
  function openDetail(row) { selected.value = row; detailVisible.value = true }
  function openProcess(row) { selected.value = row; processVisible.value = true }
  function openSusarReport(row) { selected.value = row; reportVisible.value = true }

  function saveRecord(payload) {
    const project = safetyProjectRows.find(x => x.projectNo === payload.projectNo)
    if (editing.value) {
      const beforeSev = editing.value.severity
      const beforeRel = editing.value.relationship
      Object.assign(editing.value, payload, {
        projectName: project?.projectName || editing.value.projectName,
        subjectNo: payload.eventType === 'DSUR' ? '-' : (payload.subjectNo || '-'),
        subjectName: payload.eventType === 'DSUR' ? '-' : (payload.subjectName || '-'),
        severity: payload.eventType === 'DSUR' ? '-' : payload.severity,
        relationship: payload.eventType === 'DSUR' ? '-' : payload.relationship,
        updatedAt: nowText()
      })
      editing.value.history.push({ time: editing.value.updatedAt, action: '修改安全事件信息', user: '当前用户' })
      logSafetyAudit({
        projectNo: editing.value.projectNo,
        action: '安全事件修改',
        target: `${editing.value.eventNo} / ${editing.value.subjectNo} ${editing.value.subjectName}`,
        detail: `修改安全事件信息：${Object.keys(payload).join('、')}`
      })
      if (beforeSev !== payload.severity) {
        logSafetyAudit({
          projectNo: editing.value.projectNo,
          action: '严重程度判定变更',
          target: `${editing.value.eventNo} / ${editing.value.subjectNo} ${editing.value.subjectName}`,
          detail: `严重程度由「${beforeSev}」变更为「${payload.severity}」。前后值已留存`
        })
      }
      if (beforeRel !== payload.relationship) {
        logSafetyAudit({
          projectNo: editing.value.projectNo,
          action: '相关性判定变更',
          target: `${editing.value.eventNo} / ${editing.value.subjectNo} ${editing.value.subjectName}`,
          detail: `与试验药物相关性由「${beforeRel}」变更为「${payload.relationship}」。前后值已留存`
        })
      }
      ElMessage.success('安全事件已修改')
    } else {
      const time = nowText()
      const isDsur = payload.eventType === 'DSUR'
      let id = Date.now()
      while (records.value.some(row => row.id === id)) id++
      const row = {
        ...payload,
        id, eventNo: eventNo(payload.eventType), projectName: project?.projectName || '',
        subjectNo: isDsur ? '-' : (payload.subjectNo || '-'), subjectName: isDsur ? '-' : (payload.subjectName || '-'),
        severity: isDsur ? '-' : payload.severity, relationship: isDsur ? '-' : payload.relationship,
        status: isDsur ? 'DSUR待上报' : '待提交', deadlineStatus: isDsur ? '-' : '倒计时中', deadlineLevel: 'info',
        edcSync: isDsur ? '不适用' : (payload.source === 'EDC同步' ? '已同步' : '待同步'), edcRecordNo: '',
        followup: '', craOpinion: '', sponsorOpinion: '', createdAt: time, updatedAt: time,
        history: [{ time, action: isDsur ? '申办方新增 DSUR 事件' : '研究者新增安全事件草稿', user: payload.reporter || '当前用户' }]
      }
      records.value.unshift(row)
      logSafetyAudit({
        projectNo: row.projectNo,
        action: '安全事件登记',
        target: `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`,
        detail: `${isDsur ? '新增 DSUR' : '登记新发安全事件'}：${row.eventName}，发生时间 ${row.occurredAt || '—'}，来源「${row.source || '—'}」`
      })
      ElMessage.success('安全事件已新建')
    }
    formVisible.value = false
  }

  function syncEdc(row, toast = true) {
    if (row.eventType === 'DSUR') return
    row.edcSync = '已同步'
    row.edcRecordNo = row.edcRecordNo || `EDC-${row.eventType}-${String(row.id).slice(-5)}`
    row.updatedAt = nowText()
    row.history.push({ time: row.updatedAt, action: 'CTMS 安全事件状态/数据同步至 EDC', user: '系统' })
    if (toast) ElMessage.success('已完成与 EDC 的 Mock 双向同步')
  }

  async function submitEvent(row) {
    if (!row || row.projectNo !== workspaceProjectNo.value || !records.value.includes(row) || row.status !== '待提交' || row.eventType === 'DSUR') return ElMessage.warning('事件状态或项目已变化，无法提交')
    row.status = '待CRA审核'
    row.updatedAt = nowText()
    row.history.push({ time: row.updatedAt, action: '提交至 CRA 审核', user: row.reporter || '研究者' })
    syncEdc(row, false)
    // 发起/推进「SAE / SUSAR 上报流程」（引擎节点 submitEvent）
    await advanceEngine(row, 'submit', `提交至 CRA 审核；事件「${row.eventName}」，严重程度「${row.severity}」`)
    logSafetyAudit({
      projectNo: row.projectNo,
      operator: row.reporter || '研究者', role: 'PI',
      action: row.eventType === 'SUSAR' ? 'SAE 首次上报' : '安全事件登记',
      target: `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`,
      detail: `提交至 CRA 审核；事件「${row.eventName}」，严重程度「${row.severity}」`
    })
    ElMessage.success('已模拟提交 CRA 审核，未发送至真实系统')
  }

  async function processAction(payload) {
    const row = selected.value
    if (!row || row.projectNo !== workspaceProjectNo.value || !records.value.includes(row)) { ElMessage.warning('事件不存在或不属于当前项目'); return false }
    if (payload.type === 'dsurReport' && (row.eventType !== 'DSUR' || row.status !== 'DSUR待上报')) { ElMessage.warning('当前状态不能执行 DSUR 上报'); return false }
    if (payload.type === 'dsurSign' && (row.eventType !== 'DSUR' || row.status !== 'DSUR待签收')) { ElMessage.warning('当前状态不能执行 DSUR 签收'); return false }
    if (payload.type === 'convertSusar' && row.eventType !== 'SAE') { ElMessage.warning('仅 SAE 可以升级为 SUSAR'); return false }
    if (payload.type === 'saveFollowup' && row.eventType === 'DSUR') { ElMessage.warning('DSUR 不使用事件随访'); return false }
    const time = nowText()
    const opinionRequired = ['craApprove', 'craReject', 'sponsorApprove', 'sponsorReject']
    if (opinionRequired.includes(payload.type) && !payload.opinion) {
      ElMessage.warning('请填写审批/评估意见')
      return
    }
    let auditAction = '事件流程处理'
    let auditDetail = ''
    switch (payload.type) {
      case 'craApprove':
        row.craOpinion = payload.opinion; row.status = '待申办方审核'
        row.history.push({ time, action: 'CRA 审核通过，流转至申办方', user: row.cra || 'CRA' })
        auditDetail = `CRA 审核通过并流转至申办方；意见：${payload.opinion}`
        break
      case 'craReject':
        row.craOpinion = payload.opinion; row.status = '待提交'
        row.history.push({ time, action: `CRA 退回：${payload.opinion}`, user: row.cra || 'CRA' })
        auditDetail = `CRA 退回研究者；意见：${payload.opinion}`
        break
      case 'sponsorApprove':
        row.sponsorOpinion = payload.opinion; row.status = '已上报'
        row.deadlineStatus = row.eventType === 'SUSAR' ? '模拟阈值内' : '已上报'; row.deadlineLevel = 'success'
        row.history.push({ time, action: row.eventType === 'SUSAR' ? '申办方审核并完成 SUSAR 上报' : '申办方审核通过并完成 SAE 上报', user: row.sponsorReviewer || '申办方' })
        auditAction = row.eventType === 'SUSAR' ? 'SUSAR 递交药监' : 'SAE 首次上报'
        auditDetail = `申办方审核通过并完成${row.eventType}上报；上报对象：${row.reportTarget || '—'}；意见：${payload.opinion}`
        break
      case 'sponsorReject':
        row.sponsorOpinion = payload.opinion; row.status = '待提交'
        row.history.push({ time, action: `申办方退回研究者：${payload.opinion}`, user: row.sponsorReviewer || '申办方' })
        auditDetail = `申办方退回研究者；意见：${payload.opinion}`
        break
      case 'startFollowup':
        row.followup = payload.followup || row.followup; row.status = '随访中'
        row.history.push({ time, action: '进入安全事件随访阶段', user: row.reporter || '研究者' })
        auditAction = 'SAE 随访报告'
        auditDetail = '进入随访阶段'
        break
      case 'convertSusar':
        // 「转SUSAR」原本错调 sponsorReject（与「申办方退回」同一个 type），这里补成独立动作
        row.eventType = 'SUSAR'
        row.history.push({ time, action: '申办方评估后升级为 SUSAR', user: row.sponsorReviewer || '申办方' })
        auditAction = 'SUSAR 判定'
        auditDetail = `事件升级为 SUSAR；上报对象：${row.reportTarget || '—'}`
        break
      case 'saveFollowup':
        row.followup = payload.followup
        row.history.push({ time, action: '更新安全事件随访信息', user: row.reporter || '研究者' })
        auditAction = 'SAE 随访报告'
        auditDetail = `更新随访信息：${payload.followup}`
        break
      case 'close':
        if (!payload.followup) { ElMessage.warning('结束事件前请填写末次随访信息'); return }
        row.followup = payload.followup; row.status = '已结束'; row.deadlineStatus = '已完成'; row.deadlineLevel = 'success'
        row.history.push({ time, action: '完成随访并结束安全事件', user: row.reporter || '研究者' })
        auditAction = '事件关闭'
        auditDetail = `完成随访并关闭事件；末次随访：${payload.followup}`
        break
      case 'dsurReport':
        row.status = 'DSUR待签收'
        row.history.push({ time, action: `DSUR 上报至 ${row.reportTarget}`, user: row.sponsorReviewer || row.reporter || '申办方' })
        auditAction = 'SUSAR 递交药监'
        auditDetail = `DSUR 上报至 ${row.reportTarget}`
        break
      case 'dsurSign':
        row.status = 'DSUR已签收'
        row.history.push({ time, action: '研究者/机构/伦理完成 DSUR 签收', user: '机构用户' })
        auditDetail = '研究者/机构/伦理完成 DSUR 签收'
        break
    }
    row.updatedAt = time
    if (row.eventType !== 'DSUR') syncEdc(row, false)
    // 业务动作跑完后推进引擎（引擎节点再回写业务状态，保证两边一致）
    if (row.eventType !== 'DSUR') await advanceEngine(row, payload.type, payload.opinion || payload.followup || '')
    logSafetyAudit({
      projectNo: row.projectNo,
      operator: row.sponsorReviewer || row.cra || row.reporter || '当前用户',
      action: auditAction,
      target: `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`,
      detail: auditDetail
    })
    processVisible.value = false
    const message = payload.type === 'saveFollowup'
      ? '随访信息已保存（模拟），流程节点未变化'
      : payload.type === 'convertSusar'
        ? '事件已升级为 SUSAR（模拟），流程节点未变化'
        : '流程状态已更新（模拟）'
    ElMessage.success(message)
    return true
  }

  function exportSusar(row) {
    // 字段清单来自「该事件类型当前生效的报告模板」，取值统一走 utils/susarReport.js ——
    // 与「预览」「打印」同一条链路，不再在这里另拼一份字段列表（改造前就是两套，迟早不一致）
    const template = publishedTemplateOf(row.eventType)
    const text = reportText(row, template)
    const fields = template ? templateFieldsOf(template) : undefined
    const filled = reportSections(row, fields).reduce((n, s) => n + s.rows.filter(r => r.value).length, 0)
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${row.eventNo}_${row.eventType}报告.txt`; a.click(); URL.revokeObjectURL(a.href)
    if (template) markTemplateUsed(template.id)
    logSafetyAudit({
      projectNo: row.projectNo,
      action: 'SUSAR 报告生成',
      target: `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`,
      // 报告要可追溯到**当时的模板版本** —— 模板改了以后旧报告仍能说清是用哪版出的
      detail: `导出 ${row.eventType} 报告文件 ${row.eventNo}_${row.eventType}报告.txt（模板「${template?.name || '默认字段集'}」${template?.version || ''}，已填 ${filled} 项）`
    })
    ElMessage.success(`${row.eventType} Mock 报告已导出`)
  }

  function removeDraft(row) {
    if (!row || row.projectNo !== workspaceProjectNo.value || !records.value.includes(row) || !['待提交', 'DSUR待上报'].includes(row.status)) return ElMessage.warning('事件不再是当前项目的可删除草稿')
    const target = `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`
    const projectNo = row.projectNo
    records.value = records.value.filter(x => x !== row)
    logSafetyAudit({
      projectNo,
      action: '安全事件修改',
      target,
      detail: '删除安全事件草稿（未上报状态，删除已留痕）'
    })
    ElMessage.success('草稿已删除')
  }

  /** 查看详情时记录隐私访问 */
  function logPrivacyView(row) {
    logSafetyAudit({
      projectNo: row.projectNo,
      action: '查看试验参与者隐私信息',
      target: `${row.subjectNo} ${row.subjectName}`,
      detail: `查看安全事件 ${row.eventNo} 相关试验参与者信息，含脱敏身份与联系方式`
    })
  }

  function mockEdcPull() {
    const exists = records.value.some(x => x.eventNo === 'SAE-260903-009')
    if (exists) { ElMessage.info('暂无新的 EDC 安全事件'); return }
    const time = nowText()
    const row = {
      id: Date.now(), eventNo: 'SAE-260903-009', eventType: 'SAE', projectNo: workspaceProjectNo.value,
      projectName: currentProject.value?.shortName || currentProject.value?.name || '',
      subjectNo: 'S002-011', subjectName: '郑**', source: 'EDC同步', eventName: '严重鼻出血', severity: '重度', relationship: '待评估',
      occurredAt: '2026-09-03 09:35', reporter: '研究者-蒋某', cra: 'CRA-何某', sponsorReviewer: '申办方PV-张某', status: '待提交',
      deadlineStatus: '倒计时中', deadlineLevel: 'info', edcSync: '已同步', edcRecordNo: 'EDC-SAE-00191', reportTarget: '申办方 / 机构',
      followup: '', craOpinion: '', sponsorOpinion: '', updatedAt: time,
      history: [{ time, action: '从 EDC 实时同步 SAE 完整信息', user: '系统' }]
    }
    records.value.unshift(row)
    logSafetyAudit({
      projectNo: row.projectNo,
      operator: '系统', role: '系统管理员',
      action: 'EDC 同步',
      target: `${row.eventNo} / ${row.subjectNo} ${row.subjectName}`,
      detail: `从 EDC 实时同步 SAE 完整信息（EDC 记录号 ${row.edcRecordNo}）`
    })
    ElMessage.success('已生成 1 条模拟 EDC 安全事件，未连接真实系统')
  }

  return {
    records, projectRecords, kpis, severityDist, relationDist, riskRecords,
    saeRows, susarRows, dsurRows, typeStats,
    statusType, deadlineType, sevColor, relColor, syncType,
    formVisible, processVisible, detailVisible, statsVisible, reportVisible,
    editing, selected,
    openAdd, openEdit, openDetail, openProcess, openSusarReport,
    saveRecord, submitEvent, processAction, exportSusar, removeDraft, logPrivacyView, mockEdcPull,
    workspaceProjectNo
  }
}
