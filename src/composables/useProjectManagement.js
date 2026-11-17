import { ElMessage } from 'element-plus'
import { computed, reactive, ref } from 'vue'
import { getProjectDocumentChecklist } from '../data/projectTypeConfig.js'
import {
  projectRows,
  PROJECT_STAGES,
  intentionRows as intentionSeed,
  applicationRows as applicationSeed,
  documentChecklist as documentSeed,
  approvalQueue as approvalSeed,
  returnedRows as returnedSeed,
  workflowTemplates as workflowSeed,
  approvalDocuments,
  projectAuditRows,
  reportRows as reportSeed
} from '../data/projectManagement.js'
import { downloadText, filterRows } from '../utils/projectManagement.js'
import { filterReportRows, reportRowsCsv } from '../utils/reportStats.js'
import { applyProjectDocumentUploads } from '../utils/projectDocumentUpload.js'

/**
 * 机构 SOP 配置
 *
 * requireIntentionBeforeApplication：立项前是否必须完成意向洽谈。
 *   · 开启（默认）—— 「新建立项申请」必须关联一条**已通过**的意向洽谈记录；
 *     也可直接到「材料评审」页对已通过的记录点「发起立项」。
 *   · 关闭 —— 可直接凭空新建立项申请。
 */
const orgSop = reactive({
  requireIntentionBeforeApplication: true
})

/**
 * 立项申请表单 —— **模块级单例**
 *
 * 必须放在模块级：视图（ProjectManagementView）与弹窗（ApplicationDialog）
 * 必须操作同一个对象，否则「修改」时 composable 里 Object.assign 赋了值，
 * 弹窗拿到的却是另一份空表单（表现为「基本信息没带出来」）。
 */
const applicationForm = reactive({
  projectName: '',
  sponsor: '',
  cro: '',
  projectType: '药物临床试验',
  projectSubType: '注册类药物临床试验',
  phase: 'III期',
  // 审批流程：默认自动匹配；打开 flowOverride 后由 flowKey / flowVersion 指定
  flowOverride: false,
  flowKey: '',
  flowVersion: '',
  flowDefinitionId: '',
  flowName: '',
  drugName: '',
  indication: '',
  pi: '',
  department: '',
  plannedSubjects: 30,
  plannedMonths: 18,
  protocolNo: '',
  protocolVersion: 'V1.0',
  contact: '',
  phone: '',
  remark: '',
  uploadedDocuments: {}
})
const initialApplicationForm = { ...applicationForm, uploadedDocuments: {} }

export function resetApplicationForm() {
  for (const key of Object.keys(applicationForm)) delete applicationForm[key]
  Object.assign(applicationForm, initialApplicationForm, { uploadedDocuments: {} })
}

export function useProjectManagement() {
  const filters = reactive({
    overview: { keyword: '' },
    intention: { keyword: '', status: '' },
    application: { keyword: '', status: '' },
    approval: { keyword: '', status: '' },
    returned: { keyword: '', status: '' }
  })

  const selectedProject = ref(projectRows[0])
  const detailVisible = ref(false)
  const detailTitle = ref('记录详情')
  const detailData = ref({})
  const intentionDialog = ref(false)
  const applicationDialog = ref(false)
  const uploadDialog = ref(false)
  /** 项目概览「待办与审批」——直接操作 Flowable 引擎任务 */
  const overviewTask = ref(null)
  const overviewDrawer = ref(false)
  const workflowDialog = ref(false)
  const selectedWorkflow = ref(null)
  const exportDialog = ref(false)
  const toastLog = ref([])

  const intentions = ref(intentionSeed.map(x => ({ ...x })))
  const applications = ref(applicationSeed.map(x => ({ ...x })))

  /**
   * 生成下一个项目编号：CTMS-<年份>-<3 位序号>
   *
   * 编号在**机构办受理**时分配（不是提交时、也不是审批通过后）——
   * 后续伦理送审、合同起草、经费立项都要引用项目编号，等不到全部审批结束。
   * 取项目台账与立项申请中已用的同年前缀编号，最大值 +1。
   */
  function nextProjectNo() {
    const prefix = `CTMS-${new Date().getFullYear()}-`
    const used = [
      ...projectRows.map(x => x.projectNo),
      ...applications.value.map(x => x.projectNo)
    ]
      .filter(no => typeof no === 'string' && no.startsWith(prefix))
      .map(no => Number(no.slice(prefix.length)))
      .filter(n => Number.isFinite(n))
    const next = (used.length ? Math.max(...used) : 0) + 1
    return prefix + String(next).padStart(3, '0')
  }
  /* ---------- 立项资料：当前项目（下拉来自项目列表） ---------- */
  const docProjectNo = ref(projectRows[0]?.projectNo || '')
  /**
   * 立项资料的项目下拉：**项目台账 + 已受理的立项申请**
   *
   * 规则是「有正式项目编号就能进」—— 编号在机构办受理时生成，
   * 所以审批中 / 已退回 / 已通过的项目都能在这里维护资料
   * （形式审查要核对资料齐不齐、退回后要按意见补充）；
   * 尚未受理（projectNo 为「待生成」）的不进，因为还没有唯一标识。
   */
  const docProjects = computed(() => {
    const fromRows = projectRows.map(p => ({
      projectNo: p.projectNo, name: p.name, shortName: p.shortName, type: p.type, subType: p.subType, status: p.status
    }))
    const seen = new Set(fromRows.map(x => x.projectNo))
    const fromApps = applications.value
      .filter(a => a.projectNo && a.projectNo !== '待生成' && !seen.has(a.projectNo))
      .map(a => ({
        projectNo: a.projectNo,
        name: a.projectName,
        shortName: a.projectName,
        type: a.projectType,
        subType: a.projectSubType,
        status: a.status
      }))
    return [...fromRows, ...fromApps]
  })

  /**
   * 按项目类型/子类型生成资料清单
   * —— 原先这里用一份硬编码种子（方案类/药物资料/…），与「资料清单模板」里
   *    按项目类型维护的清单对不上，现在统一从清单配置生成。
   *
   * 演示上传状态（原型无真实附件）：
   *   · **已立项**的项目 → 必备项视为已上传（立项资料本来就是立项时交齐的，
   *     这样「同步至 TMF」才有东西可归档 —— 见 `data/applicationToTmf.js`）
   *   · **待审批 / 已退回** → 只标记前 3 项，体现「还在补资料」
   */
  function buildDocumentsFor(projectNo) {
    const p = docProjects.value.find(x => x.projectNo === projectNo)
    if (!p) return []
    const approved = !['待审批', '已退回', '已终止'].includes(String(p.status || ''))
    const list = getProjectDocumentChecklist(p.type, p.subType).map(item => ({
      key: item.key, category: item.category, name: item.name, required: item.required,
      version: '', fileName: '', uploader: '', updatedAt: '', status: '缺失',
      /** 版本历史：多次上传留痕（新→旧由组件倒序展示） */
      versions: []
    }))
    list.forEach((doc, i) => {
      if (approved ? !doc.required : i >= 3) return
      const v = i % 3
      // ⚠️ 清单名里有 `/`（如「病例报告表（CRF）/数据采集表」）——
      //    直接拼进文件名会产出非法路径，落库到文档库前统一换成下划线
      const safeName = String(doc.name).replace(/[/\\]/g, '_')
      doc.versions = [
        { version: 'V1.0', fileName: `${safeName}_V1.0.pdf`, size: `${(420 + i * 137)} KB`, uploader: '曹某', uploadedAt: `2026-08-1${v} 09:2${v}`, note: '首次上传' },
        { version: 'V2.0', fileName: `${safeName}_V2.0.pdf`, size: `${(520 + i * 137)} KB`, uploader: '曹某', uploadedAt: `2026-08-2${v} 10:3${v}`, note: '按机构办意见修订' }
      ]
      doc.version = 'V2.0'
      doc.fileName = `${safeName}_V2.0.pdf`
      doc.uploader = '曹某'
      doc.updatedAt = `2026-08-2${v} 10:3${v}`
      doc.status = '已上传'
    })
    return list
  }

  /**
   * 取某项目的立项资料（按需构建并缓存）
   *
   * 「立项批件 → 资料包」弹窗要用**该项目**的资料（批件列表里一行一个项目，
   * 和立项资料页当前选中的项目不是一回事），所以单独暴露一个按项目号取的入口。
   */
  function documentsOf(projectNo) {
    if (!projectNo) return []
    if (!docCache[projectNo]) docCache[projectNo] = buildDocumentsFor(projectNo)
    return docCache[projectNo]
  }

  /** 每个项目一份资料清单，切换时缓存，切回来不丢上传状态 */
  const docCache = { [projectRows[0]?.projectNo]: buildDocumentsFor(projectRows[0]?.projectNo) }
  const documents = ref(docCache[projectRows[0]?.projectNo].map(x => ({ ...x })))

  /** 切换立项资料页的当前项目 */
  function switchDocProject(projectNo) {
    docProjectNo.value = projectNo
    if (!docCache[projectNo]) docCache[projectNo] = buildDocumentsFor(projectNo)
    documents.value = docCache[projectNo].map(x => ({ ...x }))
  }
  function persistDocumentChange(projectNo, row) {
    if (!projectNo || projectNo !== docProjectNo.value || docProjects.value.filter(p => p.projectNo === projectNo).length !== 1 || documents.value.filter(item => item.key === row?.key).length !== 1 || !documents.value.includes(row)) return false
    docCache[projectNo] = documents.value.map(item => ({ ...item, versions: (item.versions || []).map(v => ({ ...v })) }))
    return true
  }
  const approvals = ref(approvalSeed.map(x => ({ ...x })))
  const returns = ref(returnedSeed.map(x => ({ ...x })))
  const workflows = ref(workflowSeed.map(x => ({ ...x, nodes: x.nodes.map(n => ({ ...n })) })))

  const intentionForm = reactive({
    projectName: '', sponsor: '', projectType: '注册类药物临床试验', contact: '', pi: '', department: '', remark: ''
  })

  const uploadForm = reactive({
    project: 'GLP-1长效制剂肥胖症III期研究',
    category: '保险合同',
    name: '试验参与者保险证明',
    fileName: 'Insurance_2026.pdf'
  })

  const workflowForm = reactive({
    name: '', projectType: '注册类药物临床试验', sopVersion: '', intentionRequired: true
  })

  const reportFilter = reactive({ dateRange: null, department: '', status: '' })
  const reportRows = computed(() => filterReportRows(reportSeed, reportFilter))

  /**
   * 顶部统计 —— **全部按当前数据实时计算**
   *
   * ⚠️ 原先这里是写死的示意数字（项目总数 42 / 待受理 7 …），而表格只有 5 行，
   *    两者对不上。现在一律从真实数据算，指标与下方表格同源。
   *
   * 「待审批」的数值由 ProjectOverviewSection 用**流程引擎的待办数**覆盖 ——
   * 立项审批页与「待办与审批」面板都读引擎，统计若另取一份就又会不一致。
   *
   * 原「阶段跟踪」菜单已并入本页：阶段统计并到上方指标，阶段流程并到表格的「阶段流程」列。
   */
  const projectStats = computed(() => {
    const apps = applications.value
    const approved = apps.filter(a => a.status === '已通过').length
    const active = projectRows.filter(p => p.status !== '已关闭').length
    const closed = projectRows.filter(p => p.status === '已关闭').length
    return [
      { label: '项目总数', value: projectRows.length, note: `在研 ${active} / 已关闭 ${closed}` },
      { label: '待受理', value: apps.filter(a => a.status === '待受理').length, note: `立项申请共 ${apps.length} 条` },
      { label: '待审批', value: 0, note: '来自流程引擎待办' },
      {
        label: '本月立项通过',
        value: approved,
        note: `通过率 ${apps.length ? Math.round(approved / apps.length * 100) : 0}%`
      },
      ...PROJECT_STAGES.map(s => ({
        label: s.name,
        value: projectRows.filter(p => p.phase === s.key).length,
        note: s.hint
      }))
    ]
  })

  const filteredProjects = computed(() => filterRows(projectRows, filters.overview.keyword))
  const filteredApplications = computed(() => filterRows(applications.value, filters.application.keyword, filters.application.status))

  const documentCompletion = computed(() => {
    const required = documents.value.filter(d => d.required)
    const done = required.filter(d => d.status === '已上传')
    return required.length ? Math.round(done.length / required.length * 100) : 0
  })

  const activeWorkflow = computed(() => selectedWorkflow.value || workflows.value[0])

  function resetFilter(section) {
    if (!filters[section]) return
    filters[section].keyword = ''
    if ('status' in filters[section]) filters[section].status = ''
  }

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function showDetail(title, data) {
    detailTitle.value = title
    detailData.value = data
    detailVisible.value = true
  }

  function submitIntention() {
    const id = `INT-260903-${String(intentions.value.length + 1).padStart(2, '0')}`
    intentions.value.unshift({
      id,
      projectName: intentionForm.projectName || '新建临床试验项目',
      sponsor: intentionForm.sponsor || '模拟申办方',
      projectType: intentionForm.projectType,
      contact: intentionForm.contact || '联系人 / 138****0000',
      pi: intentionForm.pi || '待确认',
      department: intentionForm.department || '待确认',
      submittedAt: '2026-09-03 10:26',
      status: '待机构评估',
      opinion: ''
    })
    intentionDialog.value = false
    pushLog(`已创建材料评审 ${id}`)
  }

  function startApplication(row) {
    applicationForm.projectName = row.projectName
    applicationForm.sponsor = row.sponsor
    applicationForm.projectType = row.projectType
    applicationForm.pi = row.pi
    applicationForm.department = row.department
    applicationDialog.value = true
  }

  /** 正在编辑的立项申请 id（为空 = 新建） */
  const editingApplicationId = ref('')

  /** 可修改的状态（与列表页「修改」按钮同一规则） */
  const EDITABLE_APP_STATUS = ['草稿', '待受理', '已退回']

  /**
   * 点击「修改」：可改则预填表单打开编辑，不可改则**明确说明原因**
   * —— 原先该按钮只 emit 一个没人监听的 `scroll-to`，点了完全没反应。
   */
  function editApplication(row) {
    if (!row) return false
    if (!EDITABLE_APP_STATUS.includes(row.status)) {
      ElMessage.warning(`当前状态为「${row.status}」，不可修改；如需修改请等待退回或联系机构办`)
      return false
    }
    editingApplicationId.value = row.id
    Object.assign(applicationForm, {
      projectName: row.projectName || '',
      sponsor: row.sponsor || '',
      projectType: row.projectType || '药物临床试验',
      projectSubType: row.projectSubType || '注册类药物临床试验',
      phase: row.phase || '',
      pi: row.pi || '',
      department: row.department || ''
    })
    // 注意：对话框的 v-model 由视图持有（applicationVisible），
    // composable 里另有同名的 applicationDialog，两者不是同一个 ref ——
    // 所以这里只负责「预填 + 标记编辑态」，开弹窗交给视图。
    pushLog(`修改立项申请 ${row.id}`)
    return true
  }

  function submitApplication() {
    // 编辑态：更新原行，不新增
    if (editingApplicationId.value) {
      const target = applications.value.find(a => a.id === editingApplicationId.value)
      if (target) {
        Object.assign(target, {
          projectName: applicationForm.projectName || target.projectName,
          sponsor: applicationForm.sponsor || target.sponsor,
          projectType: applicationForm.projectType || target.projectType,
          projectSubType: applicationForm.projectSubType || target.projectSubType,
          phase: applicationForm.phase || target.phase,
          pi: applicationForm.pi || target.pi,
          department: applicationForm.department || target.department,
          status: target.status === '已退回' ? '待受理' : target.status,
          submittedAt: '2026-09-03 10:32'
        })
        pushLog(`已更新立项申请 ${target.id}`)
      }
      editingApplicationId.value = ''
      applicationDialog.value = false
      return
    }
    const id = `APP-260903-${String(applications.value.length + 1).padStart(2, '0')}`
    applications.value.unshift({
      id,
      projectNo: '待生成',
      projectName: applicationForm.projectName || '新建立项申请',
      sponsor: applicationForm.sponsor || '模拟申办方',
      projectType: applicationForm.projectType,
      phase: applicationForm.phase,
      pi: applicationForm.pi || '待确认',
      department: applicationForm.department || '待确认',
      source: '外网申报',
      submittedAt: '2026-09-03 10:32',
      status: '待受理',
      completeness: 92
    })
    applicationDialog.value = false
    pushLog(`已提交立项申请 ${id}`)
  }

  function mockUpload(payload, context) {
    const matches = docProjects.value.filter(p => p.projectNo === docProjectNo.value)
    if (!context?.allowed || !docProjectNo.value || context.projectNo !== docProjectNo.value || matches.length !== 1 || JSON.stringify(matches[0]) !== context.projectSnapshot || JSON.stringify(documents.value) !== context.documentsSnapshot) return false
    if (!applyProjectDocumentUploads(documents.value, payload?.files)) return false
    docCache[docProjectNo.value] = documents.value.map(row => ({ ...row, versions: (row.versions || []).map(v => ({ ...v })) }))
    pushLog('立项资料模拟登记完成')
    return true
  }

  /**
   * 打开概览待办对应的引擎审批
   * 传入的是 Flowable 任务（含 taskDefinitionKey / processInstanceId），
   * 由 ApprovalDrawer 直接调用引擎完成流转。
   */
  function openApproval(task) {
    if (!task) return
    overviewTask.value = task
    overviewDrawer.value = true
  }

  function createWorkflow() {
    const id = `WF-${String(workflows.value.length + 1).padStart(3, '0')}`
    workflows.value.push({
      id,
      name: workflowForm.name || '新建项目立项流程',
      projectType: workflowForm.projectType,
      sopVersion: workflowForm.sopVersion || 'SOP 待绑定',
      enabled: true,
      intentionRequired: workflowForm.intentionRequired,
      nodes: [
        { id: 'start', name: '申请人提交', mode: '串行', role: '申请人', limit: '—' },
        { id: 'review', name: '机构办公室审核', mode: '串行', role: '机构办秘书', limit: '1工作日' },
        { id: 'end', name: '生成立项批件', mode: '系统', role: '系统自动', limit: '即时' }
      ]
    })
    workflowDialog.value = false
    selectedWorkflow.value = workflows.value[workflows.value.length - 1]
    pushLog(`已创建流程模板 ${id}`)
  }

  function downloadMockCertificate(row) {
    const text = `模拟立项批件摘要（非正式批件）\n批件编号：${row.approvalNo}\n项目编号：${row.projectNo}\n项目名称：${row.projectName}\n批准日期：${row.approvedAt}\n批准人：${row.approver}\n`
    downloadText(`模拟摘要-${row.approvalNo}.txt`, text, 'text/plain;charset=utf-8')
    pushLog(`下载模拟立项批件摘要 ${row.approvalNo}`)
  }

  function exportReport(groups) {
    if (!Array.isArray(groups) || !groups.length) return
    const csv = reportRowsCsv(reportRows.value, groups)
    downloadText('待受理项目统计_20260903.csv', csv, 'text/csv;charset=utf-8')
    exportDialog.value = false
    pushLog('已导出待受理项目统计表')
  }

  function pushLog(message) {
    toastLog.value.unshift({ time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), message })
  }

  return {
    projectStats,
    nextProjectNo,
    orgSop,
    projectRows,
    approvalDocuments,
    projectAuditRows,
    reportRows,
    filters,
    selectedProject,
    detailVisible,
    detailTitle,
    detailData,
    intentionDialog,
    applicationDialog,
    uploadDialog,
    overviewTask,
    overviewDrawer,
    workflowDialog,
    selectedWorkflow,
    exportDialog,
    toastLog,
    intentions,
    applications,
    documents,
    documentsOf,
    persistDocumentChange,
    docProjectNo,
    docProjects,
    switchDocProject,
    approvals,
    returns,
    workflows,
    intentionForm,
    applicationForm,
    editingApplicationId,
    editApplication,
    uploadForm,
    workflowForm,
    reportFilter,
    filteredProjects,
    filteredApplications,
    documentCompletion,
    activeWorkflow,
    resetFilter,
    scrollToSection,
    showDetail,
    submitIntention,
    startApplication,
    submitApplication,
    mockUpload,
    openApproval,
    createWorkflow,
    downloadMockCertificate,
    exportReport
  }
}
