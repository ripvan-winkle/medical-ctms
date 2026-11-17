import { roleRows } from './platformManagement.js'

/**
 * 流程配置 —— 对齐 Flowable 7.0.x+ 引擎数据模型
 *
 * 设计目标：让前端原型与 Flowable 引擎的实体/接口一一对应，
 * 后端接入时无需改造前端数据结构，直接替换数据源即可。
 *
 * 对应关系：
 *   flowableProcessDefinitions → Flowable ProcessDefinition（/repository/process-definitions）
 *   flowableDeployments        → Flowable Deployment（/repository/deployments）
 *   flowableNodeConfigs        → BPMN 元素（userTask / serviceTask / gateway）+ flowable: 扩展属性
 *   flowableProcessInstances   → Flowable ProcessInstance / HistoricProcessInstance
 *   flowableTasks              → Flowable Task（/runtime/tasks）
 */

/* ==========================================================================
 * 一、流程定义（ProcessDefinition）
 * processDefinitionId 采用 Flowable 的 `{key}:{version}:{id}` 格式
 * ========================================================================== */
export const flowableProcessDefinitions = [
  {
    id: 'CTMS_ProjectApproval:3:7503',
    key: 'CTMS_ProjectApproval',
    name: '注册类药物临床试验标准立项流程',
    category: 'http://ctms/立项审批',
    version: 3,
    deploymentId: '7501',
    resourceName: 'CTMS_ProjectApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_ProjectApproval.png',
    deploymentTime: '2026-07-15 10:20:36',
    suspended: false,
    latest: true,
    projectType: '药物临床试验',
    subTypes: ['注册类药物临床试验', '疫苗临床试验', '生物等效性试验（BE）'],
    sopVersion: 'SOP-CTMS-01 V3.2',
    description: '依据机构 SOP-CTMS-01：申请人提交 → 机构办形式审查 → 专业组与药品管理员并行审核 → 机构主任审批 → 自动生成立项批件'
  },
  {
    id: 'CTMS_PostMarketApproval:2:6902',
    key: 'CTMS_PostMarketApproval',
    name: '上市后研究简化立项流程',
    category: 'http://ctms/立项审批',
    version: 2,
    deploymentId: '6900',
    resourceName: 'CTMS_PostMarketApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_PostMarketApproval.png',
    deploymentTime: '2026-05-08 14:02:11',
    suspended: false,
    latest: true,
    projectType: '药物临床试验',
    subTypes: ['上市后药物研究'],
    sopVersion: 'SOP-CTMS-02 V2.0',
    description: '上市后研究适用简化流程：申请人提交 → 机构办审核 → 机构主任审批 → 生成立项批件'
  },
  {
    id: 'CTMS_ProjectApproval:2:6120',
    key: 'CTMS_ProjectApproval',
    name: '注册类药物临床试验标准立项流程',
    category: 'http://ctms/立项审批',
    version: 2,
    deploymentId: '6118',
    resourceName: 'CTMS_ProjectApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_ProjectApproval.png',
    deploymentTime: '2026-03-12 09:15:47',
    suspended: true,
    latest: false,
    projectType: '药物临床试验',
    sopVersion: 'SOP-CTMS-01 V3.0',
    description: '历史版本（V3.0），已挂起，仅供追溯；运行中实例仍沿用此版本'
  },
  {
    id: 'CTMS_IntentEvaluation:1:5820',
    key: 'CTMS_IntentEvaluation',
    name: '评审材料机构侧评估流程',
    category: 'http://ctms/材料评审',
    version: 1,
    deploymentId: '5818',
    resourceName: 'CTMS_IntentEvaluation.bpmn20.xml',
    diagramResourceName: 'CTMS_IntentEvaluation.png',
    deploymentTime: '2026-02-20 11:40:03',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-00 V1.4',
    description: '申办方提交材料 → 机构办形式审查 → 专业科室评估 → 药物/器械管理员评估（并行）→ 机构办综合结论'
  },

  /* ---------- 业务侧审批流程（启动管理 / 财务 / 结项等） ---------- */
  {
    id: 'CTMS_EthicsReview:1:8101',
    key: 'CTMS_EthicsReview',
    name: '伦理审查流程',
    category: 'http://ctms/伦理审查',
    version: 1,
    deploymentId: '8100',
    resourceName: 'CTMS_EthicsReview.bpmn20.xml',
    diagramResourceName: 'CTMS_EthicsReview.png',
    deploymentTime: '2026-06-02 09:30:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-05 V2.1',
    description: '伦理递交 → 伦理秘书形式审查 → 伦理委员会会议审查 → 主任委员签发批件。依据《涉及人的生命科学和医学研究伦理审查办法》，审查通过后方可开展试验。'
  },
  {
    id: 'CTMS_InstitutionReview:1:8151',
    key: 'CTMS_InstitutionReview',
    name: '机构立项与合规审查流程',
    category: 'http://ctms/机构审查',
    version: 1,
    deploymentId: '8150',
    resourceName: 'CTMS_InstitutionReview.bpmn20.xml',
    diagramResourceName: 'CTMS_InstitutionReview.png',
    deploymentTime: '2026-06-03 10:05:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-04 V2.0',
    description: '机构立项与合规审查：提交申请 → 机构办形式审查 → 机构主任审批 → 出具审查意见。涵盖机构立项批件、研究者资质备案、GCP 证书与机构合同审查。'
  },
  {
    id: 'CTMS_ProtocolApproval:1:8201',
    key: 'CTMS_ProtocolApproval',
    name: '临床试验方案审核流程',
    category: 'http://ctms/方案审核',
    version: 1,
    deploymentId: '8200',
    resourceName: 'CTMS_ProtocolApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_ProtocolApproval.png',
    deploymentTime: '2026-06-05 10:12:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-03 V1.8',
    description: '方案提交 → 医学部技术审核 → 统计与数据管理审核（并行）→ 申办方确认 → 方案生效。'
  },
  {
    id: 'CTMS_TeamAuthorization:1:8401',
    key: 'CTMS_TeamAuthorization',
    name: '研究团队授权分工流程',
    category: 'http://ctms/团队授权',
    version: 1,
    deploymentId: '8400',
    resourceName: 'CTMS_TeamAuthorization.bpmn20.xml',
    diagramResourceName: 'CTMS_TeamAuthorization.png',
    deploymentTime: '2026-06-12 09:05:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-07 V1.3',
    description: '提交授权申请 → PI 审核资质与分工 → 机构办备案 → 授权生效。未获授权人员不得参与试验相关操作。'
  },
  {
    id: 'CTMS_ContractApproval:1:8501',
    key: 'CTMS_ContractApproval',
    name: '临床试验合同审批流程',
    category: 'http://ctms/合同预算',
    version: 1,
    deploymentId: '8500',
    resourceName: 'CTMS_ContractApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_ContractApproval.png',
    deploymentTime: '2026-06-15 11:20:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-08 V2.4',
    description: '合同起草 → 法务审核 → 财务与预算审核（并行）→ 机构主任签署 → 合同生效。'
  },
  {
    id: 'CTMS_HgracApproval:1:8601',
    key: 'CTMS_HgracApproval',
    name: '人类遗传资源审批备案流程',
    category: 'http://ctms/遗传办申报',
    version: 1,
    deploymentId: '8600',
    resourceName: 'CTMS_HgracApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_HgracApproval.png',
    deploymentTime: '2026-06-18 15:30:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-09 V1.6',
    description: '申报提交 → 形式受理 → 技术审核 → 备案 / 行政许可决定。依据《人类遗传资源管理条例实施细则》（科技部令第 21 号）。'
  },
  {
    id: 'CTMS_StartupApproval:1:8701',
    key: 'CTMS_StartupApproval',
    name: '项目启动审批流程',
    category: 'http://ctms/启动准备',
    version: 1,
    deploymentId: '8700',
    resourceName: 'CTMS_StartupApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_StartupApproval.png',
    deploymentTime: '2026-06-20 08:50:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-10 V1.2',
    description: '启动清单核对 → 启动会（SIV）→ 项目启动审批 → 中心开放入组。'
  },
  {
    id: 'CTMS_MeetingApproval:1:9101',
    key: 'CTMS_MeetingApproval',
    name: '会议审批流程',
    category: 'http://ctms/会议管理',
    version: 1,
    deploymentId: '9100',
    resourceName: 'CTMS_MeetingApproval.bpmn20.xml',
    diagramResourceName: 'CTMS_MeetingApproval.png',
    deploymentTime: '2026-10-21 09:10:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-13 V1.0',
    description: '会议申请 → 会议秘书审核 → 机构主任审批 → 会议记录归档。审批通过后方可召开会议；会议记录与会议纪要须在会后归档留痕。'
  },
  {
    id: 'CTMS_ProjectClosing:1:8801',
    key: 'CTMS_ProjectClosing',
    name: '结题与关中心流程',
    category: 'http://ctms/结项管理',
    version: 1,
    deploymentId: '8800',
    resourceName: 'CTMS_ProjectClosing.bpmn20.xml',
    diagramResourceName: 'CTMS_ProjectClosing.png',
    deploymentTime: '2026-06-25 16:10:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-11 V1.9',
    description: '关中心申请 → 数据锁库 → 结题审查 → 原始资料归档。依据 GCP 要求，试验资料应保存至试验终止后 5 年。'
  },
  {
    id: 'CTMS_SaeReporting:1:8901',
    key: 'CTMS_SaeReporting',
    name: 'SAE / SUSAR 上报流程',
    category: 'http://ctms/安全事件',
    version: 1,
    deploymentId: '8900',
    resourceName: 'CTMS_SaeReporting.bpmn20.xml',
    diagramResourceName: 'CTMS_SaeReporting.png',
    deploymentTime: '2026-07-02 09:15:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-12 V1.4',
    description: '研究者提交 → CRA 审核 → 申办方评估与上报 → 上报递交 → 随访报告 → 结束事件。依据 GCP 与《药物警戒质量管理规范》：SAE 获知后 24 小时内首次报告，SUSAR 危及生命 / 死亡 7 日、其他 15 日内完成递交。'
  },
  {
    id: 'CTMS_PersonnelChange:1:9001',
    key: 'CTMS_PersonnelChange',
    name: '项目人员变更流程',
    category: 'http://ctms/团队授权',
    version: 1,
    deploymentId: '9000',
    resourceName: 'CTMS_PersonnelChange.bpmn20.xml',
    diagramResourceName: 'CTMS_PersonnelChange.png',
    deploymentTime: '2026-09-23 09:30:00',
    suspended: false,
    latest: true,
    projectType: '全部类型',
    sopVersion: 'SOP-CTMS-07 V1.4',
    description: '提交人员变更申请 → 机构办审核 → PI 更新授权分工表 → 变更生效。依据《CTMS 系统操作手册》「八．项目人员变更」：机构审核通过后人员方获得项目权限；离职未交接的须联系机构授权。'
  }  ,
  {
    id: 'CTMS_DemoParallel:1:9001',
    key: 'CTMS_DemoParallel',
    name: '【演示】并行分支流程',
    category: 'http://ctms/演示',
    version: 1,
    deploymentId: '9000',
    resourceName: 'CTMS_DemoParallel.bpmn20.xml',
    diagramResourceName: 'CTMS_DemoParallel.png',
    deploymentTime: '2026-10-20 21:20:00',
    suspended: false,
    latest: true,
    // ⚠️ 用「演示」这个不存在的项目大类 ⇒ matchProcessDefinition **永远不会**选中它 ✓
    //    只出现在「流程配置」列表里，供演示并行分支用 ✓
    projectType: '演示',
    subTypes: [],
    sopVersion: '',
    description: '演示用：机构办形式审查之后，三个部门**并行**审核（同一条泳道里堆叠、括号相连），全部完成后才进机构主任审批 —— 对应参考图里「验收确认」那种并行分支。'
  }
]

/* ==========================================================================
 * 二、部署记录（Deployment）
 * ========================================================================== */
export const flowableDeployments = [
  { id: '7501', name: 'CTMS_ProjectApproval.bpmn20.xml', category: 'http://ctms/立项审批', deploymentTime: '2026-07-15 10:20:36', tenantId: '', processDefinitionCount: 1 },
  { id: '6900', name: 'CTMS_PostMarketApproval.bpmn20.xml', category: 'http://ctms/立项审批', deploymentTime: '2026-05-08 14:02:11', tenantId: '', processDefinitionCount: 1 },
  { id: '6118', name: 'CTMS_ProjectApproval.bpmn20.xml', category: 'http://ctms/立项审批', deploymentTime: '2026-03-12 09:15:47', tenantId: '', processDefinitionCount: 1 },
  { id: '5818', name: 'CTMS_IntentEvaluation.bpmn20.xml', category: 'http://ctms/材料评审', deploymentTime: '2026-02-20 11:40:03', tenantId: '', processDefinitionCount: 1 },
  { id: '8100', name: 'CTMS_EthicsReview.bpmn20.xml', category: 'http://ctms/伦理审查', deploymentTime: '2026-06-02 09:30:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8150', name: 'CTMS_InstitutionReview.bpmn20.xml', category: 'http://ctms/机构审查', deploymentTime: '2026-06-03 10:05:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8200', name: 'CTMS_ProtocolApproval.bpmn20.xml', category: 'http://ctms/方案审核', deploymentTime: '2026-06-05 10:12:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8400', name: 'CTMS_TeamAuthorization.bpmn20.xml', category: 'http://ctms/团队授权', deploymentTime: '2026-06-12 09:05:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8500', name: 'CTMS_ContractApproval.bpmn20.xml', category: 'http://ctms/合同预算', deploymentTime: '2026-06-15 11:20:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8600', name: 'CTMS_HgracApproval.bpmn20.xml', category: 'http://ctms/遗传办申报', deploymentTime: '2026-06-18 15:30:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8700', name: 'CTMS_StartupApproval.bpmn20.xml', category: 'http://ctms/启动准备', deploymentTime: '2026-06-20 08:50:00', tenantId: '', processDefinitionCount: 1 },
  { id: '9100', name: 'CTMS_MeetingApproval.bpmn20.xml', category: 'http://ctms/会议管理', deploymentTime: '2026-10-21 09:10:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8800', name: 'CTMS_ProjectClosing.bpmn20.xml', category: 'http://ctms/结项管理', deploymentTime: '2026-06-25 16:10:00', tenantId: '', processDefinitionCount: 1 },
  { id: '8900', name: 'CTMS_SaeReporting.bpmn20.xml', category: 'http://ctms/安全事件', deploymentTime: '2026-07-02 09:15:00', tenantId: '', processDefinitionCount: 1 },
  { id: '9000', name: 'CTMS_PersonnelChange.bpmn20.xml', category: 'http://ctms/团队授权', deploymentTime: '2026-09-23 09:30:00', tenantId: '', processDefinitionCount: 1 }
]

/* ==========================================================================
 * 三、节点配置（BPMN 元素 + flowable: 扩展属性）
 *
 * type 取值对应 BPMN 元素：
 *   startEvent / userTask / serviceTask / exclusiveGateway / parallelGateway / endEvent
 * 会签（multiInstance）对应 <multiInstanceLoopCharacteristics>
 * ========================================================================== */
export const flowableNodeConfigs = {
  CTMS_ProjectApproval: [
    {
      id: 'startEvent', name: '开始', type: 'startEvent',
      assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '由申请人发起流程'
    },
    {
      id: 'submitApplication', name: '申请人提交', type: 'userTask',
      assignee: '${initiator}', candidateGroups: [], candidateUsers: [],
      multiInstance: null, formKey: 'form://project-application', dueDate: '', note: '发起人节点，assignee 使用表达式取流程发起人'
    },
      {
        id: 'materialUpload', name: '材料上传', type: 'userTask',
        assignee: '${initiator}', candidateGroups: [], candidateUsers: [],
        multiInstance: null, formKey: '', dueDate: '',
        note: '申请人上传立项申请材料（清单取「立项申请阶段」）。提交时后端会自动完成上一节点，流程停在这里等申请人传完再点通过'
      },
    {
      id: 'formalReview', name: '机构办公室形式审查', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [],
      multiInstance: null, formKey: 'form://formal-review', dueDate: 'P1D', note: '候选组：机构办秘书；时限 1 个工作日'
    },
    {
      id: 'professionalReview', name: '专业组审核', type: 'userTask',
      assignee: '${approver}', candidateGroups: ['ROLE_DEPT_LEADER', 'ROLE_DRUG_MANAGER'], candidateUsers: [],
      multiInstance: { type: 'parallel', collection: '${roleMembers}', elementVariable: 'approver', completionCondition: '${nrOfCompletedInstances == nrOfInstances}' },
      formKey: 'form://professional-review', dueDate: 'P2D', note: '并行会签：专业组长 + 药品管理员同时审批，全部通过才流转'
    },
    {
      id: 'directorApproval', name: '机构主任审批', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [],
      multiInstance: null, formKey: 'form://director-approval', dueDate: 'P2D', note: '候选组：机构主任；时限 2 个工作日'
    },
    {
      id: 'generateCertificate', name: '生成立项批件', type: 'serviceTask',
      assignee: '', candidateGroups: [], candidateUsers: [],
      multiInstance: null, formKey: '', dueDate: '',
      delegateExpression: '',
      note: '服务任务：生成立项批件并归档（批件号由立项受理逻辑生成，这里留空走空委托）'
    },
    {
      id: 'endEvent', name: '结束', type: 'endEvent',
      assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '流程结束'
    }
  ],
  CTMS_PostMarketApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '由申请人发起流程' },
    { id: 'submitApplication', name: '申请人提交', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://project-application', dueDate: '', note: '' },
    { id: 'materialUpload', name: '材料上传', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '申请人上传立项申请材料（清单取「立项申请阶段」）' },
    { id: 'orgReview', name: '机构办公室审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://formal-review', dueDate: 'P1D', note: '简化流程：合并形式审查与专业组审核' },
    { id: 'directorApproval', name: '机构主任审批', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://director-approval', dueDate: 'P2D', note: '' },
    { id: 'generateCertificate', name: '生成立项批件', type: 'serviceTask', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', delegateExpression: '', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_IntentEvaluation: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitIntent', name: '申办方提交材料', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://review-application', dueDate: '', note: '' },
    { id: 'formalReview', name: '机构办形式审查', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://review-formal', dueDate: 'P1D', note: '' },
    { id: 'deptEvaluation', name: '专业科室评估', type: 'userTask', assignee: '${approver}', candidateGroups: ['ROLE_DEPT_LEADER'], candidateUsers: [], multiInstance: { type: 'parallel', collection: '${roleMembers}', elementVariable: 'approver', completionCondition: '${nrOfCompletedInstances == nrOfInstances}' }, formKey: 'form://review-dept', dueDate: 'P2D', note: '' },
    { id: 'resourceEvaluation', name: '药物/器械管理员评估', type: 'userTask', assignee: '', candidateGroups: ['ROLE_DRUG_MANAGER'], candidateUsers: [], multiInstance: null, formKey: 'form://review-resource', dueDate: 'P2D', note: '药物/器械合规性评估' },
    { id: 'finalDecision', name: '机构办综合评估结论', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://review-decision', dueDate: 'P2D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],

  /* ---------- 业务侧流程节点 ---------- */
  CTMS_EthicsReview: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitEthics', name: '伦理递交', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://ethics-submit', dueDate: '', note: '提交伦理审查材料' },
    { id: 'secretaryReview', name: '伦理秘书形式审查', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ETHICS_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://ethics-formal', dueDate: 'P1D', note: '材料完整性审查' },
    { id: 'committeeReview', name: '伦理委员会会议审查', type: 'userTask', assignee: '${member}', candidateGroups: ['ROLE_ETHICS_COMMITTEE'], candidateUsers: [], multiInstance: { type: 'parallel', collection: '${roleMembers}', elementVariable: 'member' }, formKey: 'form://ethics-committee', dueDate: 'P7D', note: '会议审查，需委员表决' },
    { id: 'issueApproval', name: '主任委员签发批件', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ETHICS_CHAIR'], candidateUsers: [], multiInstance: null, formKey: 'form://ethics-approval', dueDate: 'P2D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_InstitutionReview: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitInstitution', name: '提交审查申请', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://institution-submit', dueDate: '', note: '' },
    { id: 'formalCheck', name: '机构办形式审查', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://institution-formal', dueDate: 'P2D', note: '核验立项材料、研究者资质与 GCP 证书' },
    { id: 'directorReview', name: '机构主任审批', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://institution-approve', dueDate: 'P3D', note: '' },
    { id: 'issueOpinion', name: '出具审查意见', type: 'serviceTask', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '系统生成审查意见书并归档' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_ProtocolApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitProtocol', name: '方案提交', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://protocol-submit', dueDate: '', note: '' },
    { id: 'medicalReview', name: '医学部技术审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_MEDICAL'], candidateUsers: [], multiInstance: null, formKey: 'form://protocol-medical', dueDate: 'P3D', note: '' },
    { id: 'biostatReview', name: '统计与数据管理审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_BIOSTAT'], candidateUsers: [], multiInstance: null, formKey: 'form://protocol-biostat', dueDate: 'P3D', note: '与医学部审核并行' },
    { id: 'sponsorConfirm', name: '申办方确认', type: 'userTask', assignee: '', candidateGroups: ['ROLE_SPONSOR'], candidateUsers: [], multiInstance: null, formKey: 'form://protocol-confirm', dueDate: 'P2D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_TeamAuthorization: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitAuthorization', name: '提交授权申请', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://team-submit', dueDate: '', note: '' },
    { id: 'piReview', name: 'PI 审核资质与分工', type: 'userTask', assignee: '', candidateGroups: ['ROLE_PI'], candidateUsers: [], multiInstance: null, formKey: 'form://team-pi-review', dueDate: 'P2D', note: '核验 GCP 证书与授权范围' },
    { id: 'orgFiling', name: '机构办备案', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://team-filing', dueDate: 'P2D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_ContractApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'draftContract', name: '合同起草', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://contract-draft', dueDate: '', note: '' },
    { id: 'legalReview', name: '法务审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_LEGAL'], candidateUsers: [], multiInstance: null, formKey: 'form://contract-legal', dueDate: 'P3D', note: '' },
    { id: 'financeReview', name: '财务与预算审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_FINANCE'], candidateUsers: [], multiInstance: null, formKey: 'form://contract-finance', dueDate: 'P3D', note: '与法务审核并行' },
    { id: 'directorSign', name: '机构主任签署', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://contract-sign', dueDate: 'P2D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_HgracApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'submitHgrac', name: '申报提交', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://hgrac-submit', dueDate: '', note: '' },
    { id: 'acceptReview', name: '形式受理', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://hgrac-accept', dueDate: 'P2D', note: '材料齐备性受理' },
    { id: 'techReview', name: '技术审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_MEDICAL'], candidateUsers: [], multiInstance: null, formKey: 'form://hgrac-tech', dueDate: 'P5D', note: '' },
    { id: 'decision', name: '备案 / 许可决定', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://hgrac-decision', dueDate: 'P3D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_StartupApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'checklistCheck', name: '启动清单核对', type: 'userTask', assignee: '', candidateGroups: ['ROLE_CRC'], candidateUsers: [], multiInstance: null, formKey: 'form://startup-checklist', dueDate: 'P2D', note: '伦理、合同、团队、方案、药品、启动会六项核对' },
    { id: 'sivMeeting', name: '启动会（SIV）', type: 'userTask', assignee: '', candidateGroups: ['ROLE_PI'], candidateUsers: [], multiInstance: null, formKey: 'form://startup-siv', dueDate: 'P3D', note: '' },
    { id: 'startupApproval', name: '项目启动审批', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://startup-approval', dueDate: 'P2D', note: '' },
    { id: 'openEnrollment', name: '中心开放入组', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://startup-open', dueDate: 'P1D', note: '' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],

  /* 会议审批流程（会议管理模块的统一审批流）
   * 链路：提交会议申请 → 会议秘书审核 → 机构主任审批 → 会议记录归档（服务任务）。
   * ⚠️ 审批通过后才可召开会议；会议记录与纪要由业务侧上传后归档（见 meetingManagement.js）。 */
  CTMS_MeetingApproval: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '由会议发起人发起' },
    { id: 'submitMeeting', name: '提交会议申请', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://meeting-submit', dueDate: '', note: '填写会议类型、时间、地点、议题与参会人员' },
    { id: 'secretaryReview', name: '会议秘书审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://meeting-review', dueDate: 'P1D', note: '核对会议必要性与资源安排' },
    { id: 'directorApproval', name: '机构主任审批', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://meeting-approve', dueDate: 'P2D', note: '审批通过后会议状态置为「已批准」' },
    { id: 'archiveMeeting', name: '会议记录归档', type: 'serviceTask', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '服务任务：提示上传会议记录与纪要，归档留痕' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],
  CTMS_ProjectClosing: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' },
    { id: 'applyClosing', name: '关中心申请', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://closing-apply', dueDate: '', note: '' },
    { id: 'dataLock', name: '数据锁库', type: 'userTask', assignee: '', candidateGroups: ['ROLE_BIOSTAT'], candidateUsers: [], multiInstance: null, formKey: 'form://closing-datalock', dueDate: 'P3D', note: '确认无未关闭的 AE/SAE 与方案偏离' },
    { id: 'closingReview', name: '结题审查', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null, formKey: 'form://closing-review', dueDate: 'P3D', note: '' },
    { id: 'archive', name: '原始资料归档', type: 'userTask', assignee: '', candidateGroups: ['ROLE_CRC'], candidateUsers: [], multiInstance: null, formKey: 'form://closing-archive', dueDate: 'P5D', note: '试验资料保存至试验终止后 5 年' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '' }
  ],

  /* SAE / SUSAR 上报流程
   * 5 个 userTask 与「安全事件」的业务状态**一一对应**（当前节点 ↔ 业务状态），
   * 所以业务动作推进引擎、引擎节点回写业务状态时不会出现两套口径：
   *   submitEvent      ↔ 待提交
   *   craReview        ↔ 待CRA审核
   *   sponsorReview    ↔ 待申办方审核
   *   reportSubmission ↔ 已上报
   *   followup         ↔ 随访中
   *   （流程结束）      ↔ 已结束
   * ⚠️ 改节点 id / 顺序时，useSafetyManagement 的 ENGINE_STATUS_BY_NODE 必须同步。 */
  CTMS_SaeReporting: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '研究者获知严重不良事件后发起' },
    { id: 'submitEvent', name: '研究者提交事件报告', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://sae-report', dueDate: 'P1D', note: 'SAE 获知之日起 24 小时内完成首次提交（法规时限）' },
    { id: 'craReview', name: 'CRA 审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_CRA'], candidateUsers: [], multiInstance: null, formKey: 'form://sae-cra-review', dueDate: 'P1D', note: '核对严重性、相关性判定与源数据一致性，确认是否升级为 SUSAR' },
    { id: 'sponsorReview', name: '申办方评估与上报', type: 'userTask', assignee: '', candidateGroups: ['ROLE_SPONSOR'], candidateUsers: [], multiInstance: null, formKey: 'form://sae-sponsor-review', dueDate: 'P1D', note: '评估是否符合 SUSAR 标准，确认上报对象与法规时限' },
    { id: 'reportSubmission', name: '上报递交与凭证留存', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://sae-submission', dueDate: 'P1D', note: '向机构 / 伦理 / 药监完成递交并留存递交凭证' },
    { id: 'followup', name: '随访报告', type: 'userTask', assignee: '', candidateGroups: ['ROLE_CRA'], candidateUsers: [], multiInstance: null, formKey: 'form://sae-followup', dueDate: 'P15D', note: '持续随访至事件转归，更新随访报告；完成后流程结束' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '事件转归确认并归档' }
  ],

  /* 项目人员变更流程（《CTMS 系统操作手册》「八．项目人员变更」）
   * 链路：提交变更申请 → 机构办审核 → PI 更新授权分工表 → 生效。
   * ⚠️ 机构办审核通过后人员才获得项目权限，并同步写入研究团队
   *    （见 personnelChange.js 的 applyChangeToTeam）。 */
  CTMS_PersonnelChange: [
    { id: 'startEvent', name: '开始', type: 'startEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '由项目组人员或机构发起' },
    { id: 'submitChange', name: '提交人员变更申请', type: 'userTask', assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: 'form://personnel-change', dueDate: '', note: '新增人员 / 信息变更 / 离职交接三类，须填写绑定邮箱与业务权限' },
    { id: 'orgReview', name: '机构办审核', type: 'userTask', assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null, formKey: 'form://personnel-org-review', dueDate: 'P2D', note: '核验人员资质与绑定邮箱；审核通过后该人员方获得项目权限' },
    { id: 'piFile', name: 'PI 更新授权分工表', type: 'userTask', assignee: '', candidateGroups: ['ROLE_PI'], candidateUsers: [], multiInstance: null, formKey: 'form://personnel-pi-file', dueDate: 'P2D', note: '更新 Delegation Log（GCP 授权活动）；离职交接须确认交接完成' },
    { id: 'endEvent', name: '结束', type: 'endEvent', assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null, formKey: '', dueDate: '', note: '变更生效并归档' }
  ]
  ,
  CTMS_DemoParallel: [
    {
      id: 'startEvent', name: '开始', type: 'startEvent',
      assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: '', note: '由申请人发起流程'
    },
    {
      id: 'submit', name: '申请人提交', type: 'userTask',
      assignee: '${initiator}', candidateGroups: [], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: '', note: '发起人节点'
    },
    {
      id: 'formalReview', name: '机构办形式审查', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: 'P1D', note: '并行组之前的串行节点'
    },
    // 🔴 并行组：三个节点共用 parallelGroup = 'pg-review'
    //    ⇒ 画布上堆在同一列、括号相连 ✓；BPMN 里生成 parallelGateway 分叉/汇合 ✓
    {
      id: 'deptReview', name: '专业组审核', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_DEPT_LEADER'], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: 'P2D', parallelGroup: 'pg-review', note: '并行分支 1 / 3'
    },
    {
      id: 'drugReview', name: '药品管理员审核', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_DRUG_MANAGER'], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: 'P2D', parallelGroup: 'pg-review', note: '并行分支 2 / 3'
    },
    {
      id: 'secretaryRecheck', name: '机构办复核', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: 'P2D', parallelGroup: 'pg-review', note: '并行分支 3 / 3'
    },
    {
      id: 'directorApproval', name: '机构主任审批', type: 'userTask',
      assignee: '', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: 'P2D', note: '并行组全部完成后才流转到这里'
    },
    {
      id: 'endEvent', name: '结束', type: 'endEvent',
      assignee: '', candidateGroups: [], candidateUsers: [], multiInstance: null,
      formKey: '', dueDate: '', note: '流程结束'
    }
  ]
}

/** 角色候选组字典（对应 Flowable 的 candidateGroup，实际对接机构角色表） */
/**
 * 流程引擎的用户组（flowable:candidateGroups）
 *
 * ⚠️ **不要在这里另立一份角色名单** —— 原先这里硬编码了 15 个组（机构办秘书 / 专业组长 /
 * 主要研究者 / 临床监查员…），与「系统平台 · 角色管理」的 13 个角色是两套名单，
 * 同一个概念在两处叫法都不同（如 PI ↔ 主要研究者）。
 *
 * 现在统一由「角色管理」的 roleRows 派生：带 `groupId` 的角色即是可参与流程节点分配的角色。
 * 新增/改名角色只改 platformManagement.js 一处。
 */
export const flowableGroups = roleRows
  .filter(r => r.groupId && r.enabled)
  .map(r => ({ id: r.groupId, name: r.name }))

/** groupId → 角色名（节点配置、审批面板展示用） */
export const flowableGroupName = id => {
  const g = flowableGroups.find(x => x.id === id)
  return g ? g.name : id
}

/* ==========================================================================
 * 四、流程实例（ProcessInstance / HistoricProcessInstance）
 * ========================================================================== */
export const flowableProcessInstances = [
  {
    id: '8125', processDefinitionId: 'CTMS_ProjectApproval:3:7503', processDefinitionKey: 'CTMS_ProjectApproval',
    processDefinitionName: '注册类药物临床试验标准立项流程', processDefinitionVersion: 3,
    businessKey: 'CTMS-2026-002', businessName: 'ABX-102联合标准治疗随机对照研究',
    startUserId: '曹某', startTime: '2026-08-27 09:18:42', endTime: '', durationInMillis: 0,
    currentActivityId: 'professionalReview', currentActivityName: '专业组审核',
    state: 'RUNNING', suspended: false, tenantId: ''
  },
  {
    id: '8118', processDefinitionId: 'CTMS_ProjectApproval:3:7503', processDefinitionKey: 'CTMS_ProjectApproval',
    processDefinitionName: '注册类药物临床试验标准立项流程', processDefinitionVersion: 3,
    businessKey: 'CTMS-2026-008', businessName: 'BTK-110复发难治CLL II期研究',
    startUserId: '孙某', startTime: '2026-09-02 16:12:08', endTime: '', durationInMillis: 0,
    currentActivityId: 'formalReview', currentActivityName: '机构办公室形式审查',
    state: 'RUNNING', suspended: false, tenantId: ''
  },
  {
    id: '8102', processDefinitionId: 'CTMS_ProjectApproval:2:6120', processDefinitionKey: 'CTMS_ProjectApproval',
    processDefinitionName: '注册类药物临床试验标准立项流程', processDefinitionVersion: 2,
    businessKey: 'CTMS-2026-005', businessName: '疫苗 A 免疫原性与安全性临床试验',
    startUserId: '曹某', startTime: '2026-02-20 09:05:31', endTime: '2026-02-24 15:40:12', durationInMillis: 369881000,
    currentActivityId: '', currentActivityName: '',
    state: 'COMPLETED', suspended: false, tenantId: ''
  },
  {
    id: '8095', processDefinitionId: 'CTMS_ProjectApproval:3:7503', processDefinitionKey: 'CTMS_ProjectApproval',
    processDefinitionName: '注册类药物临床试验标准立项流程', processDefinitionVersion: 3,
    businessKey: 'CTMS-2026-007', businessName: '多价肺炎疫苗研究',
    startUserId: '李某', startTime: '2026-09-01 14:35:20', endTime: '',
    currentActivityId: 'directorApproval', currentActivityName: '机构主任审批',
    state: 'RUNNING', suspended: true, tenantId: ''
  },
  {
    id: '8910', processDefinitionId: 'CTMS_SaeReporting:1:8901', processDefinitionKey: 'CTMS_SaeReporting',
    processDefinitionName: 'SAE / SUSAR 上报流程', processDefinitionVersion: 1,
    businessKey: 'SAE-260910-002', businessName: '肺炎（非预期住院）',
    startUserId: '钱某', startTime: '2026-09-11 08:20:15', endTime: '',
    currentActivityId: 'craReview', currentActivityName: 'CRA 审核',
    state: 'RUNNING', suspended: false, tenantId: ''
  }
]

/* ==========================================================================
 * 五、任务（Task）
 * ========================================================================== */
export const flowableTasks = [
  {
    id: '9001', name: '专业组审核', taskDefinitionKey: 'professionalReview',
    processInstanceId: '8125', processDefinitionId: 'CTMS_ProjectApproval:3:7503',
    businessKey: 'CTMS-2026-002', businessName: 'ABX-102联合标准治疗随机对照研究',
    assignee: '', candidateGroups: ['ROLE_DEPT_LEADER', 'ROLE_DRUG_MANAGER'], candidateUsers: [],
    createTime: '2026-08-28 10:26:15', claimTime: '', dueDate: '2026-09-16 10:26:15',
    priority: 50, formKey: 'form://professional-review', status: '待认领', multiInstance: true,
    owner: '', description: '并行会签：需专业组长与药品管理员全部通过'
  },
  {
    id: '9002', name: '机构办公室形式审查', taskDefinitionKey: 'formalReview',
    processInstanceId: '8118', processDefinitionId: 'CTMS_ProjectApproval:3:7503',
    businessKey: 'CTMS-2026-008', businessName: 'BTK-110复发难治CLL II期研究',
    assignee: '', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [],
    createTime: '2026-09-02 16:12:40', claimTime: '', dueDate: '2026-09-19 16:12:40',
    priority: 50, formKey: 'form://formal-review', status: '待认领', multiInstance: false,
    owner: '', description: '核对立项资料完整性与形式合规性'
  },
  {
    id: '9003', name: '机构主任审批', taskDefinitionKey: 'directorApproval',
    processInstanceId: '8095', processDefinitionId: 'CTMS_ProjectApproval:3:7503',
    businessKey: 'CTMS-2026-007', businessName: '多价肺炎疫苗研究',
    assignee: '褚主任', candidateGroups: ['ROLE_ORG_DIRECTOR'], candidateUsers: [],
    createTime: '2026-09-01 10:42:33', claimTime: '2026-09-01 11:02:10', dueDate: '2026-09-03 10:42:33',
    priority: 50, formKey: 'form://director-approval', status: '已认领', multiInstance: false,
    owner: '', description: '流程实例已挂起，需先激活'
  },
  {
    id: '9004', name: '机构办公室形式审查', taskDefinitionKey: 'formalReview',
    processInstanceId: '8125', processDefinitionId: 'CTMS_ProjectApproval:3:7503',
    businessKey: 'CTMS-2026-002', businessName: 'ABX-102联合标准治疗随机对照研究',
    assignee: '孙老师', candidateGroups: ['ROLE_ORG_SECRETARY'], candidateUsers: [],
    createTime: '2026-08-27 09:18:50', claimTime: '2026-08-27 09:30:00', dueDate: '2026-08-28 09:18:50',
    priority: 50, formKey: 'form://formal-review', status: '已完成', multiInstance: false,
    owner: '', description: '资料完整，形式审查通过'
  },
  {
    id: '9005', name: 'CRA 审核', taskDefinitionKey: 'craReview',
    processInstanceId: '8910', processDefinitionId: 'CTMS_SaeReporting:1:8901',
    businessKey: 'SAE-260910-002', businessName: '肺炎（非预期住院）',
    assignee: '', candidateGroups: ['ROLE_CRA'], candidateUsers: [],
    createTime: '2026-09-11 08:20:15', claimTime: '', dueDate: '2026-09-12 08:20:15',
    priority: 50, formKey: 'form://sae-cra-review', status: '待认领', multiInstance: false,
    owner: '', description: '核对严重性、相关性判定与源数据一致性，确认是否升级为 SUSAR'
  }
]

/* ==========================================================================
 * 六、前端调用的 Flowable REST 接口契约（落地对接清单）
 * ========================================================================== */
export const flowableApiContract = [
  { module: '流程定义', method: 'GET', path: '/flowable-service/repository/process-definitions', desc: '分页查询流程定义（支持 key/name/category/latestVersion 过滤）', used: '流程定义列表' },
  { module: '流程定义', method: 'GET', path: '/flowable-service/repository/process-definitions/{id}/resourcedata', desc: '获取流程定义的 BPMN 2.0 XML 资源', used: 'BPMN XML 预览' },
  { module: '流程定义', method: 'GET', path: '/flowable-service/repository/process-definitions/{id}/diagram', desc: '获取流程定义流程图（PNG）', used: '流程图展示' },
  { module: '流程定义', method: 'PUT', path: '/flowable-service/repository/process-definitions/{id}', desc: '挂起 / 激活流程定义（action=suspend|activate）', used: '流程定义启停' },
  { module: '部署', method: 'POST', path: '/flowable-service/repository/deployments', desc: 'multipart 上传 .bpmn20.xml 部署新版本', used: '发布新版本' },
  { module: '部署', method: 'GET', path: '/flowable-service/repository/deployments', desc: '查询部署记录', used: '部署历史' },
  { module: '流程实例', method: 'POST', path: '/flowable-service/runtime/process-instances', desc: '启动流程实例（body: processDefinitionKey, businessKey, variables）', used: '发起立项 / 发起意向评估' },
  { module: '流程实例', method: 'GET', path: '/flowable-service/runtime/process-instances', desc: '查询运行中实例（支持 businessKey / processDefinitionKey）', used: '运行实例列表' },
  { module: '流程实例', method: 'GET', path: '/flowable-service/history/historic-process-instances', desc: '查询历史实例（含结束时间与耗时）', used: '历史实例查询' },
  { module: '流程实例', method: 'PUT', path: '/flowable-service/runtime/process-instances/{id}', desc: '挂起 / 激活流程实例（action=suspend|activate）', used: '实例启停' },
  { module: '流程实例', method: 'DELETE', path: '/flowable-service/runtime/process-instances/{id}', desc: '删除流程实例（可级联删除历史）', used: '终止流程' },
  { module: '任务', method: 'GET', path: '/flowable-service/runtime/tasks', desc: '查询任务（assignee / candidateGroup / candidateUser / processInstanceId）', used: '待办任务列表' },
  { module: '任务', method: 'POST', path: '/flowable-service/runtime/tasks/{id}', desc: '认领任务（action=claim，body: assignee）', used: '认领任务' },
  { module: '任务', method: 'POST', path: '/flowable-service/runtime/tasks/{id}', desc: '完成任务（action=complete，body: variables, outcome）', used: '审批通过 / 退回' },
  { module: '任务', method: 'GET', path: '/flowable-service/runtime/tasks/{id}/variables', desc: '获取任务变量', used: '审批详情回显' },
  { module: '任务', method: 'GET', path: '/flowable-service/history/historic-task-instances', desc: '查询历史任务（含审批人、耗时、意见）', used: '审批历史留痕' }
]

/* ==========================================================================
 * 七、BPMN 2.0 XML 预览生成
 * ========================================================================== */

/** 转义 XML 文本 */
function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/** 生成单个节点的 XML 片段 */
function nodeXml(node) {
  const id = esc(node.id)
  const name = esc(node.name)

  if (node.type === 'startEvent') {
    return `  <startEvent id="${id}" name="${name}" />`
  }
  if (node.type === 'endEvent') {
    return `  <endEvent id="${id}" name="${name}" />`
  }
  if (node.type === 'serviceTask') {
    return [
      `  <serviceTask id="${id}" name="${name}"`,
      node.delegateExpression ? `    flowable:delegateExpression="${esc(node.delegateExpression)}" />` : ' />'
    ].join('\n')
  }
  if (node.type === 'exclusiveGateway' || node.type === 'parallelGateway') {
    return `  <${node.type} id="${id}" name="${name}" />`
  }
  if (node.type === 'meetingTask') {
    // 会议任务：BPMN 用 userTask 承载，依赖的会议类型写进 documentation。
    // 正式接入可换成 receiveTask + 消息事件（等「会议已召开」信号），业务语义不变。
    return [
      `  <userTask id="${id}" name="${name}">`,
      `    <documentation>依赖会议：${esc(node.meetingType || '未指定')}（会议管理 · 会议类型）</documentation>`,
      '  </userTask>'
    ].join('\n')
  }

  // userTask
  const attrs = [`id="${id}"`, `name="${name}"`]
  if (node.assignee) attrs.push(`flowable:assignee="${esc(node.assignee)}"`)
  if (node.candidateGroups?.length) attrs.push(`flowable:candidateGroups="${esc(node.candidateGroups.join(','))}"`)
  if (node.candidateUsers?.length) attrs.push(`flowable:candidateUsers="${esc(node.candidateUsers.join(','))}"`)
  if (node.formKey) attrs.push(`flowable:formKey="${esc(node.formKey)}"`)
  if (node.dueDate) attrs.push(`flowable:dueDate="${esc(node.dueDate)}"`)

  const mi = node.multiInstance
  if (!mi) {
    return `  <userTask ${attrs.join('\n            ')} />`
  }
  const miAttrs = [
    `isSequential="${mi.type === 'sequential'}"`,
    `flowable:collection="${esc(mi.collection)}"`,
    `flowable:elementVariable="${esc(mi.elementVariable)}"`
  ]
  return [
    `  <userTask ${attrs.join('\n            ')}>`,
    `    <multiInstanceLoopCharacteristics ${miAttrs.join(' ')}>`,
    `      <completionCondition>${esc(mi.completionCondition)}</completionCondition>`,
    '    </multiInstanceLoopCharacteristics>',
    '  </userTask>'
  ].join('\n')
}

/**
 * 由节点配置生成完整 BPMN 2.0 XML
 * @param {object} def    流程定义
 * @param {Array}  nodes  节点配置
 */
export function buildBpmnXml(def, nodes) {
  const flowNodes = (nodes || []).filter(n => n.type !== 'startEvent' && n.type !== 'endEvent')
  const lines = []

  lines.push('<?xml version="1.0" encoding="UTF-8"?>')
  lines.push('<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"')
  lines.push('             xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"')
  lines.push('             xmlns:flowable="http://flowable.org/bpmn"')
  lines.push('             xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"')
  lines.push('             targetNamespace="http://ctms/workflow">')
  lines.push('')
  lines.push(`  <process id="${esc(def.key)}" name="${esc(def.name)}" isExecutable="true">`)
  lines.push(`    <documentation>${esc(def.description || '')}</documentation>`)
  lines.push('')
  ;(nodes || []).forEach(n => {
    // 节点位于 <process> 内，整体再缩进一级，便于人工审阅
    lines.push(nodeXml(n).split('\n').map(l => (l ? '  ' + l : l)).join('\n'))
    lines.push('')
  })
  // 顺序流（SequenceFlow）
  // 🔴 连续且 parallelGroup 相同的节点 ⇒ 前后各插一个 parallelGateway（分叉 / 汇合）✓
  //    其它情况按顺序串行连接 ✓（并行会签仍由 multiInstance 承载 ✓，两者不冲突）
  lines.push('    <!-- 顺序流：同 parallelGroup 的连续节点用 parallelGateway 分叉/汇合，其余串行 -->')
  const seqNodes = nodes || []
  const gateways = []
  const flow = (from, to) => lines.push(
    `    <sequenceFlow id="flow_${esc(from)}_${esc(to)}" sourceRef="${esc(from)}" targetRef="${esc(to)}" />`)
  let prev = null
  for (let i = 0; i < seqNodes.length; i++) {
    const cur = seqNodes[i]
    const pg = cur.parallelGroup || ''
    if (!pg) {
      if (prev) flow(prev, cur.id)
      prev = cur.id
      continue
    }
    let j = i
    while (j + 1 < seqNodes.length && (seqNodes[j + 1].parallelGroup || '') === pg) j++
    const splitId = `gw_split_${pg}`
    const joinId = `gw_join_${pg}`
    gateways.push({ id: splitId, dir: 'diverging', name: `并行开始（${pg}）` })
    gateways.push({ id: joinId, dir: 'converging', name: `并行汇合（${pg}）` })
    if (prev) flow(prev, splitId)
    for (let k = i; k <= j; k++) {
      flow(splitId, seqNodes[k].id)
      flow(seqNodes[k].id, joinId)
    }
    prev = joinId
    i = j
  }
  gateways.forEach(gw => lines.push(
    `    <parallelGateway id="${esc(gw.id)}" name="${esc(gw.name)}" gatewayDirection="${gw.dir}" />`))
  lines.push('  </process>')
  lines.push('')
  lines.push('  <bpmndi:BPMNDiagram id="BPMNDiagram_1">')
  lines.push('    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="' + esc(def.key) + '" />')
  lines.push('  </bpmndi:BPMNDiagram>')
  lines.push('</definitions>')

  return lines.join('\n')
}
