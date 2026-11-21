import { serverAuth, serverAccount } from '../utils/publicAuth.js'
import { projectRows } from './projectManagement.js'
import {
  MODULE_ORDER, MODULE_LABEL, MODULE_MENUS, MENU_LABEL, MENU_PERM, ROLE_LIST,
  visibleMenusOfModule, canEdit
} from './roleMenuMatrix.js'

export const platformMenus = [
  { key: 'role', label: '角色管理', description: '系统级与项目级角色权限' },
  { key: 'user', label: '用户管理', description: '研究者、CRC、CRA、PM 人员档案' },
  { key: 'company', label: '公司管理', description: '申办方 / SMO / CRO 档案' },
  { key: 'dictionary', label: '数据字典', description: '常用字典在线维护' },
  { key: 'drugDictionary', label: '药品字典', description: '药品基础信息与分类维护（试验药/对照药/安慰剂）' },
  { key: 'message', label: '消息提醒', description: '任务与消息触发提醒' },
  { key: 'log', label: '日志管理', description: '操作日志记录与查询' }
]

export const platformOptions = {
  role: [
    {
      key: 'system-role',
      title: '系统级角色权限',
      description: '维护系统管理员、业务管理员、安全审计等系统级角色及功能权限。',
      badge: '系统级',
      summary: '6 个角色 · 42 项权限'
    },
    {
      key: 'project-role',
      title: '项目级角色权限',
      description: '按项目配置 PI、研究者、CRC、CRA、PM 等角色的访问和操作权限。',
      badge: '项目级',
      summary: '12 个角色 · 68 项权限'
    },
    {
      key: 'role-template',
      title: '角色权限模板',
      description: '保存常用权限组合，新建项目时可直接套用后再调整。',
      badge: '模板',
      summary: '5 套模板'
    }
  ],
  user: [
    {
      key: 'staff-profile',
      title: '人员档案管理',
      description: '维护研究者、CRC、CRA、PM 等人员的基本资料和所属机构。',
      badge: '档案',
      summary: '186 人'
    },
    {
      key: 'account-status',
      title: '账号与状态',
      description: '配置账号启停、登录名、有效期和账号状态。',
      badge: '账号',
      summary: '178 启用 · 8 停用'
    },
    {
      key: 'project-access',
      title: '项目授权',
      description: '为用户分配可访问项目以及项目内角色。',
      badge: '授权',
      summary: '36 个项目'
    }
  ],
  company: [
    {
      key: 'sponsor-company',
      title: '申办方档案',
      description: '维护申办方名称、联系人、联系方式和合作状态。',
      badge: 'Sponsor',
      summary: '28 家'
    },
    {
      key: 'cro-company',
      title: 'CRO 档案',
      description: '维护 CRO 公司档案、主要联系人及合作项目。',
      badge: 'CRO',
      summary: '16 家'
    },
    {
      key: 'smo-company',
      title: 'SMO 档案',
      description: '维护 SMO 公司档案、服务范围及合作状态。',
      badge: 'SMO',
      summary: '12 家'
    }
  ],
  drugDictionary: [
    {
      key: 'drug-dict',
      title: '药品字典维护',
      description: '维护药品通用名、英文名、商品名、规格、剂量及药品类型等基础信息，供库存管理引用。',
      badge: '基础',
      summary: '8 种药品 · 5 个类型'
    },
    {
      key: 'drug-type',
      title: '药品类型配置',
      description: '配置试验药、对照药、安慰剂、联合用药等药品分类标准。',
      badge: '分类',
      summary: '6 种类型'
    }
  ],
  dictionary: [
    {
      key: 'project-dict',
      title: '项目公共字典',
      description: '维护项目类型、项目阶段、研究分期等常用选项。',
      badge: '公共',
      summary: '24 个字典项'
    },
    {
      key: 'quality-dict',
      title: '质控与问题字典',
      description: '维护质控类型、问题等级、整改状态等常用字典。',
      badge: '质控',
      summary: '18 个字典项'
    },
    {
      key: 'safety-dict',
      title: '安全事件字典',
      description: '维护 SAE/SUSAR/DSUR 流程状态、严重程度等选项。',
      badge: '安全',
      summary: '21 个字典项'
    }
  ],
  workflow: [
    {
      key: 'flow-node',
      title: '流程节点配置',
      description: '配置审批流程节点顺序、串行/并行方式和节点名称。',
      badge: '节点',
      summary: '8 套流程'
    },
    {
      key: 'flow-time',
      title: '节点时限配置',
      description: '设置各审批节点办理时限以及超时后的处理方式。',
      badge: '时限',
      summary: '默认 24 小时'
    },
    {
      key: 'flow-approver',
      title: '审批人规则',
      description: '按角色、项目、机构或指定人员配置审批人。',
      badge: '审批人',
      summary: '13 条规则'
    }
  ],
  message: [
    {
      key: 'task-message',
      title: '任务提醒规则',
      description: '配置立项、质控、访视、安全事件等任务的触发提醒。',
      badge: '任务',
      summary: '16 条规则'
    },
    {
      key: 'timeout-message',
      title: '超时升级提醒',
      description: '配置任务临近超时、已超时后的提醒对象和升级规则。',
      badge: '超时',
      summary: '提前 4 小时提醒'
    },
    {
      key: 'message-channel',
      title: '消息发送方式',
      description: '配置站内消息、邮件等消息触达方式及启用状态。',
      badge: '渠道',
      summary: '站内消息已启用'
    }
  ],
  log: [
    {
      key: 'operation-log',
      title: '操作日志查询',
      description: '按用户、时间和操作类型查询系统关键操作日志。',
      badge: '查询',
      summary: '今日 1,628 条'
    },
    {
      key: 'log-scope',
      title: '日志记录范围',
      description: '设置需要记录的关键操作类型，包含新增、修改、删除、审批等。',
      badge: '范围',
      summary: '8 类操作'
    }
  ]
}

/* ==========================================================================
 * 角色权限树 —— 由 `roleMenuMatrix.js`（《CTMS角色菜单权限矩阵-优化版V2》）派生
 *
 * 每个模块下挂三类叶子：
 *   · `<模块>.access`     permissionType: 'access'      —— 访问该菜单
 *   · `<页面 key>`        permissionType: 'access'      —— 查看该页面
 *   · `<页面 key>.edit`   permissionType: 'operation'   —— 编辑该页面
 *
 * ⇒ `RoleSettingDialog` 与 `getPermissionSummary` 的既有逻辑
 *   （按 `module.access` 数菜单、按 `permissionType === 'operation'` 数操作）**无需改动**。
 *
 * ⚠️ **不要再手工维护权限 key** —— 改 `roleMenuMatrix.js` 里的 perm 字符串即可，
 *    这棵树和下面的 defaultRolePermissionKeys 都会跟着变。
 * ========================================================================== */
export const rolePermissionTree = MODULE_ORDER.map((moduleKey) => ({
  key: moduleKey,
  label: MODULE_LABEL[moduleKey],
  children: [
    { key: `${moduleKey}.access`, label: '访问菜单', permissionType: 'access' },
    ...(MODULE_MENUS[moduleKey] || []).flatMap((pageKey) => [
      { key: pageKey, label: MENU_LABEL[pageKey], permissionType: 'access' },
      { key: `${pageKey}.edit`, label: `${MENU_LABEL[pageKey]} · 编辑`, permissionType: 'operation' }
    ])
  ]
}))

/** 某矩阵角色的权限 key：可查看 ⇒ 模块 access + 页面 key；可编辑 ⇒ 再追加 `<页面>.edit` */
export function permissionKeysOfRole(role) {
  const keys = []
  for (const moduleKey of MODULE_ORDER) {
    const menus = visibleMenusOfModule(moduleKey, role)
    if (!menus.length) continue
    keys.push(`${moduleKey}.access`)
    for (const pageKey of menus) {
      keys.push(pageKey)
      if (canEdit(pageKey, role)) keys.push(`${pageKey}.edit`)
    }
  }
  return keys
}

/* --------------------------------------------------------------------------
 * 原型保留角色（**不在这版矩阵里**）—— 共 9 个，权限暂按「模块级」近似：
 *   可访问模块内的**全部页面**都算「查看」；若该模块内页面本身有写操作
 *   （perm 串里含 `E`），则一并给「编辑」（只读角色除外）。
 * ⚠️ 这是近似口径，不是逐页面精确授权 —— 等矩阵下一版覆盖这 9 个角色后应改为逐页面。
 * -------------------------------------------------------------------------- */
const LEGACY_ROLE_MODULES = {
  '业务管理员': ['project', 'platform', 'workbench', 'startup', 'meeting', 'recruitment', 'subject', 'visit',
    'drug', 'sample', 'finance', 'quality', 'remote', 'safety', 'document', 'closing'],
  '安全审计员': ['recruitment', 'document', 'closing'],
  '专业组长': ['project', 'startup', 'meeting', 'quality', 'document'],
  '医学部': ['project', 'meeting', 'safety', 'quality', 'document'],
  '伦理主任委员': ['project', 'startup', 'meeting', 'document'],
  'PM': ['workbench', 'startup', 'meeting', 'recruitment', 'subject', 'visit', 'drug', 'sample', 'finance',
    'quality', 'safety', 'document', 'closing'],
  'QC': ['workbench', 'startup', 'meeting', 'subject', 'visit', 'quality', 'remote', 'sample', 'document', 'closing'],
  '数据管理员': ['workbench', 'meeting', 'subject', 'visit', 'sample', 'quality', 'safety', 'document', 'closing'],
  '法务': ['project', 'finance', 'document']
}

/** 上述角色里保持只读的 */
const LEGACY_READONLY_ROLES = ['安全审计员']

function legacyPermissionKeys(role) {
  const keys = []
  const readonly = LEGACY_READONLY_ROLES.includes(role)
  for (const moduleKey of LEGACY_ROLE_MODULES[role] || []) {
    const menus = MODULE_MENUS[moduleKey] || []
    if (!menus.length) continue
    keys.push(`${moduleKey}.access`)
    for (const pageKey of menus) {
      keys.push(pageKey)
      // 页面本身没有写操作（perm 串里一个 E 都没有）⇒ 任何角色都不给编辑
      if (!readonly && /E/.test(MENU_PERM[pageKey] || '')) keys.push(`${pageKey}.edit`)
    }
  }
  return keys
}

export const defaultRolePermissionKeys = {
  // 18 个矩阵角色：完全由矩阵派生
  ...Object.fromEntries(ROLE_LIST.map((role) => [role, permissionKeysOfRole(role)])),
  // 9 个原型保留角色：模块级近似
  ...Object.fromEntries(Object.keys(LEGACY_ROLE_MODULES).map((role) => [role, legacyPermissionKeys(role)]))
}

export function getPermissionSummary(permissionKeys = []) {
  const selected = new Set(permissionKeys)
  let menuCount = 0
  let operationCount = 0
  rolePermissionTree.forEach((module) => {
    if (selected.has(`${module.key}.access`)) menuCount += 1
    module.children.forEach((child) => {
      if (child.permissionType === 'operation' && selected.has(child.key)) operationCount += 1
    })
  })
  if (!menuCount && !operationCount) return '未配置权限'
  return `${menuCount} 个菜单 / ${operationCount} 项操作`
}

export const roleRows = [
  /* groupId = 流程引擎（Flowable）的用户组 id，节点配置「审批角色」即按它派单。
   * 有 groupId 的角色会被 flowableWorkflow.js 派生为 flowableGroups —— 角色名单**只此一份**。
   * 无 groupId 的角色不参与流程节点分配（如管理员类、核查员类）。 */
  { name: '系统管理员', scope: '系统级', users: 2, permissionKeys: defaultRolePermissionKeys['系统管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['系统管理员']), enabled: true },
  { name: '业务管理员', scope: '系统级', users: 4, permissionKeys: defaultRolePermissionKeys['业务管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['业务管理员']), enabled: true },
  { name: '安全审计员', scope: '系统级', users: 2, permissionKeys: defaultRolePermissionKeys['安全审计员'], permissions: getPermissionSummary(defaultRolePermissionKeys['安全审计员']), enabled: true },

  /* ---------- 机构级：机构办与伦理办人员，跨项目 ---------- */
  { name: '机构办秘书', scope: '机构级', groupId: 'ROLE_ORG_SECRETARY', users: 3, permissionKeys: defaultRolePermissionKeys['机构办秘书'], permissions: getPermissionSummary(defaultRolePermissionKeys['机构办秘书']), enabled: true },
  { name: '专业组长', scope: '机构级', groupId: 'ROLE_DEPT_LEADER', users: 9, permissionKeys: defaultRolePermissionKeys['专业组长'], permissions: getPermissionSummary(defaultRolePermissionKeys['专业组长']), enabled: true },
  { name: '机构主任', scope: '机构级', groupId: 'ROLE_ORG_DIRECTOR', users: 1, permissionKeys: defaultRolePermissionKeys['机构主任'], permissions: getPermissionSummary(defaultRolePermissionKeys['机构主任']), enabled: true },
  { name: '医学部', scope: '机构级', groupId: 'ROLE_MEDICAL', users: 5, permissionKeys: defaultRolePermissionKeys['医学部'], permissions: getPermissionSummary(defaultRolePermissionKeys['医学部']), enabled: true },
  { name: '伦理秘书', scope: '机构级', groupId: 'ROLE_ETHICS_SECRETARY', users: 2, permissionKeys: defaultRolePermissionKeys['伦理秘书'], permissions: getPermissionSummary(defaultRolePermissionKeys['伦理秘书']), enabled: true },
  { name: '伦理委员', scope: '机构级', groupId: 'ROLE_ETHICS_COMMITTEE', users: 12, permissionKeys: defaultRolePermissionKeys['伦理委员'], permissions: getPermissionSummary(defaultRolePermissionKeys['伦理委员']), enabled: true },
  { name: '伦理主任委员', scope: '机构级', groupId: 'ROLE_ETHICS_CHAIR', users: 1, permissionKeys: defaultRolePermissionKeys['伦理主任委员'], permissions: getPermissionSummary(defaultRolePermissionKeys['伦理主任委员']), enabled: true },
  { name: '科研处', scope: '机构级', users: 6, permissionKeys: defaultRolePermissionKeys['科研处'], permissions: getPermissionSummary(defaultRolePermissionKeys['科研处']), enabled: true },

  /* ---------- 项目级 ---------- */
  { name: 'PI', scope: '项目级', groupId: 'ROLE_PI', users: 32, permissionKeys: defaultRolePermissionKeys.PI, permissions: getPermissionSummary(defaultRolePermissionKeys.PI), enabled: true },
  { name: 'CRC', scope: '项目级', groupId: 'ROLE_CRC', users: 68, permissionKeys: defaultRolePermissionKeys.CRC, permissions: getPermissionSummary(defaultRolePermissionKeys.CRC), enabled: true },
  { name: 'CRA', scope: '项目级', groupId: 'ROLE_CRA', users: 41, permissionKeys: defaultRolePermissionKeys.CRA, permissions: getPermissionSummary(defaultRolePermissionKeys.CRA), enabled: true },
  { name: 'Sub-I', scope: '项目级', users: 26, permissionKeys: defaultRolePermissionKeys['Sub-I'], permissions: getPermissionSummary(defaultRolePermissionKeys['Sub-I']), enabled: true },
  { name: '执行护士', scope: '项目级', users: 24, permissionKeys: defaultRolePermissionKeys['执行护士'], permissions: getPermissionSummary(defaultRolePermissionKeys['执行护士']), enabled: true },
  { name: '样本管理员', scope: '项目级', users: 11, permissionKeys: defaultRolePermissionKeys['样本管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['样本管理员']), enabled: true },
  { name: '资料管理员', scope: '项目级', users: 7, permissionKeys: defaultRolePermissionKeys['资料管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['资料管理员']), enabled: true },
  { name: 'PM', scope: '项目级', users: 18, permissionKeys: defaultRolePermissionKeys.PM, permissions: getPermissionSummary(defaultRolePermissionKeys.PM), enabled: true },
  { name: 'QC', scope: '项目级', users: 25, permissionKeys: defaultRolePermissionKeys.QC, permissions: getPermissionSummary(defaultRolePermissionKeys.QC), enabled: true },
  { name: '数据管理员', scope: '项目级', groupId: 'ROLE_BIOSTAT', users: 14, permissionKeys: defaultRolePermissionKeys['数据管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['数据管理员']), enabled: true },
  { name: '质控管理员', scope: '项目级', users: 12, permissionKeys: defaultRolePermissionKeys.质控管理员, permissions: getPermissionSummary(defaultRolePermissionKeys.质控管理员), enabled: true },
  { name: '国家局监察员', scope: '项目级', users: 8, permissionKeys: defaultRolePermissionKeys['国家局监察员'], permissions: getPermissionSummary(defaultRolePermissionKeys['国家局监察员']), enabled: true },
  { name: '药品管理员', scope: '项目级', groupId: 'ROLE_DRUG_MANAGER', users: 15, permissionKeys: defaultRolePermissionKeys['药品管理员'], permissions: getPermissionSummary(defaultRolePermissionKeys['药品管理员']), enabled: true },
  { name: '财务人员', scope: '项目级', groupId: 'ROLE_FINANCE', users: 10, permissionKeys: defaultRolePermissionKeys['财务人员'], permissions: getPermissionSummary(defaultRolePermissionKeys['财务人员']), enabled: true },

  /* ---------- 外部级：申办方 / CRO 等外部单位人员 ---------- */
  { name: '申办方', scope: '外部级', groupId: 'ROLE_SPONSOR', users: 21, permissionKeys: defaultRolePermissionKeys['申办方'], permissions: getPermissionSummary(defaultRolePermissionKeys['申办方']), enabled: true },
  { name: '法务', scope: '外部级', groupId: 'ROLE_LEGAL', users: 4, permissionKeys: defaultRolePermissionKeys['法务'], permissions: getPermissionSummary(defaultRolePermissionKeys['法务']), enabled: true }
]

/** 角色范围（用于筛选与表单下拉） */
export const ROLE_SCOPES = ['系统级', '机构级', '项目级', '外部级']

// 当前操作用户（mock 固定为 钱某）
/**
 * 全部角色名（**单一来源**）
 * 既是未知账号的兜底，也是演示账号授予的角色集合。
 * ⚠️ 新增角色时改这里 + `useRoleManagement.js` 的 allRoles（两处需一致）。
 */
/**
 * 全部角色名（**单一来源：角色管理**）
 *
 * 原先这里手抄了一份 13 个角色的名单，与 roleRows 重复 —— 角色管理里加/改角色时
 * 很容易漏改。现在直接由 roleRows 派生，杜绝两份名单不一致。
 */
export const ALL_ROLE_NAMES = roleRows.filter(r => r.enabled).map(r => r.name)

/**
 * 当前登录账号
 *
 * 登录页（views/LoginView.vue）会把账号写进 localStorage 的 `ctms_current_account`，
 * 这里在模块加载时读取。
 *
 * ⚠️ 模块级常量只在加载时求值一次 —— 登录成功后必须**整页刷新**才能切到新账号，
 *    所以 doLogin() 用的是 location.reload() 而不是 router.push()。
 */
const CURRENT_ACCOUNT = serverAuth ? serverAccount : globalThis.localStorage?.getItem('ctms_current_account') || 'user01'

const localAdminRoles = new Map([
  ['superadmin', '系统管理员'],
  ['adminuser', '业务管理员']
])

export function resolveLocalDemoLogin(username, password) {
  if (!username || !password) return null
  const account = username.toLowerCase()
  if (!localAdminRoles.has(account)) return username
  return username === account && password === account ? account : null
}

export const userRows = [
  { name: '钱某', account: 'user01', email: 'user01@ctms-demo.cn', company: '医药**附属医院', status: '启用', projectRoles: [
    // 注：额外授予「系统管理员」是为了让演示账号能在角色切换器里切到管理侧，
    // 从而演示「智能招募」配置类菜单的按角色可见性；如不需要可删掉该项。
    // 演示账号：在项目 1 授予全部角色，便于演示各角色视角；
    // 项目 2/3/4 保持单一角色，用于演示「同一用户在不同项目角色不同」。
    { projectId: 'CTMS-2026-001', roles: ALL_ROLE_NAMES, centerIds: ['CTR-001'] },
    { projectId: 'CTMS-2026-002', roles: ['PI'], centerIds: ['CTR-002'] },
    { projectId: 'CTMS-2026-003', roles: ['CRA'], centerIds: ['CTR-002', 'CTR-003'] },
    { projectId: 'CTMS-2026-004', roles: ['CRA'], centerIds: ['CTR-004', 'CTR-006'] }
  ]},
  { name: '赵某', account: 'user02', email: 'user02@ctms-demo.cn', company: '华**临床服务', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['CRC'], centerIds: ['CTR-001', 'CTR-002'] },
    { projectId: 'CTMS-2026-002', roles: ['CRC'], centerIds: ['CTR-002'] },
    { projectId: 'CTMS-2026-003', roles: ['CRC'], centerIds: ['CTR-003'] },
    { projectId: 'CTMS-2026-004', roles: ['CRC'], centerIds: ['CTR-004'] },
    { projectId: 'CTMS-2026-005', roles: ['CRC'], centerIds: ['CTR-005'] }
  ]},
  { name: '褚某', account: 'user03', email: 'user03@ctms-demo.cn', company: '启****服务有限公司', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['CRA'], centerIds: ['CTR-001', 'CTR-002', 'CTR-003'] },
    { projectId: 'CTMS-2026-002', roles: ['CRA'], centerIds: ['CTR-002', 'CTR-004'] },
    { projectId: 'CTMS-2026-003', roles: ['QC'], centerIds: [] },
    { projectId: 'CTMS-2026-004', roles: ['CRA'], centerIds: ['CTR-004', 'CTR-006'] },
    { projectId: 'CTMS-2026-005', roles: ['CRA'], centerIds: ['CTR-005'] }
  ]},
  { name: '示例受试者020', account: 'user04', email: 'user04@ctms-demo.cn', company: '华**医药有限公司', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['PM'], centerIds: [] },
    { projectId: 'CTMS-2026-002', roles: ['PM'], centerIds: [] },
    { projectId: 'CTMS-2026-003', roles: ['PM'], centerIds: [] }
  ]},

  /* ---------- 研究团队成员对应的账号 ----------
   * 原先「启动管理 · 研究团队」可以手填姓名加入团队，但那个人在系统里没有账号 ——
   * 授权了也登不进来，也查不到「这个账号在哪些项目被授权了什么」。
   * 这里补齐研究团队里其余成员对应的账号。
   */
  { name: '沈某', account: 'user05', email: 'user05@ctms-demo.cn', company: '医药**附属医院', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['Sub-I'], centerIds: ['CTR-001'] }
  ]},
  { name: '郑某', account: 'user06', email: 'user06@ctms-demo.cn', company: '启****服务有限公司', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['CRA'], centerIds: [] }
  ]},
  { name: '金某', account: 'user07', email: 'user07@ctms-demo.cn', company: '医药**附属医院', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['样本管理员'], centerIds: ['CTR-001'] }
  ]},
  { name: '姜某', account: 'user08', email: 'user08@ctms-demo.cn', company: '益**生物统计', status: '启用', projectRoles: [
    { projectId: 'CTMS-2026-001', roles: ['数据管理员'], centerIds: [] }
  ]},

  /* 已建账号但尚未被授权进任何研究团队 —— 用于演示「研究团队从已有账号中选人」 */
  { name: '柏某', account: 'user09', email: 'user09@ctms-demo.cn', company: '医药**附属医院', status: '启用', projectRoles: [] },
  ...Array.from(localAdminRoles, ([account, role]) => ({
    name: account, account, email: `${account}@ctms-demo.cn`, company: '医药**附属医院',
    status: '启用', projectRoles: [], systemRoles: [role]
  }))
]

/**
 * 根据账号和项目编号，返回该用户在该项目中的角色列表。
 * 用于角色切换下拉框展示可用角色。
 */

/**
 * 把路由参数（项目 id，如 '1'）解析成项目编号（如 'CTMS-2026-001'）。
 * 账号数据里的 projectRoles 用的是**项目编号**，而路由参数是**项目 id** ——
 * 不统一就会匹配不上（此前因此永远走兜底，三元权限模型形同虚设）。
 */
function toProjectNo(projectId) {
  const id = String(projectId || '')
  if (!id) return id
  if (/^CTMS-/.test(id)) return id            // 已经是编号
  const row = projectRows.find(p => String(p.id) === id)
  return row ? row.projectNo : id
}

export function getUserProjectRoles(account, projectId) {
  const user = userRows.find(u => u.account === account)
  // ⚠️ 未知账号也给全部角色：登录页允许任意账号登录（原型便利），
  //    若这里返回 [] 会导致 role 为 null ⇒ 顶部模块导航**整条变空**，系统进去就是死的。
  if (!user) return ALL_ROLE_NAMES
  const projectNo = toProjectNo(projectId)
  // 兼容两种写法：projectRoles 里写项目编号或项目 id 都能匹配
  const roles = user.projectRoles
    .filter(pr => String(pr.projectId) === projectNo || String(pr.projectId) === String(projectId))
    .flatMap(pr => Array.isArray(pr.roles) ? pr.roles : [pr.role])
  // ⚠️ 兜底角色列表（与 useRoleManagement 的 allRoles 保持一致）
  // 注意：当前路由参数是项目 id（如 '1'），而 projectRoles 里的 projectId 是
  // 项目编号（如 'CTMS-2026-001'），两者匹配不上 → 实际**总是走这个兜底**。
  // 新增角色时这里必须同步，否则角色切换器里看不到新角色。
    // 未知账号/未配置项目的兜底：给全部角色（演示友好）。
  return roles.length > 0 ? roles : user.systemRoles ?? ALL_ROLE_NAMES
}

/**
 * 获取用户在指定项目的活跃角色（优先从 localStorage 读取上次选择）
 */
export function getUserRoleInProject(account, projectId) {
  const roles = getUserProjectRoles(account, projectId)
  if (roles.length === 0) return null
  const stored = globalThis.localStorage?.getItem('ctms_current_role')
  if (stored && roles.includes(stored)) return stored
  // 优先取第一个项目的第一个角色
  return roles[0]
}

export const currentAccount = CURRENT_ACCOUNT

export const companyRows = [
  { name: '华**医药有限公司', type: '申办方', contact: '韦某', phone: '138****8821', projects: 6, status: '合作中' },
  { name: '启****服务有限公司', type: 'CRO', contact: '郑某', phone: '139****3172', projects: 8, status: '合作中' },
  { name: '华**临床服务', type: 'SMO', contact: '李某', phone: '137****5632', projects: 5, status: '合作中' }
]

export const dictionaryRows = [
  { code: 'PROJECT_STAGE', name: '项目阶段', value: '立项阶段', order: 1, enabled: true },
  { code: 'PROJECT_STAGE', name: '项目阶段', value: '实施阶段', order: 2, enabled: true },
  { code: 'PROJECT_STAGE', name: '项目阶段', value: '关中心阶段', order: 3, enabled: true },
  { code: 'QC_LEVEL', name: '质控问题等级', value: '重大', order: 1, enabled: true },
  { code: 'QC_LEVEL', name: '质控问题等级', value: '一般', order: 2, enabled: true }
]

/**
 * 系统操作日志（**技术/安全视角**）
 *
 * ⚠️ 与各模块的「审计留痕」不是一回事 ✗：
 *   · 这里记的是**请求级**事实：谁、什么时候、调了哪个接口、耗时多久、成功还是失败、报什么错；
 *     面向**系统管理员 / 安全审计员**，用于排障、安全事件追踪、异常登录排查。
 *   · 审计留痕记的是**业务事件级**事实：谁对哪个业务对象做了什么、改前改后是什么、依据是什么；
 *     面向**质控 / 稽查员**，用于 GCP 稽查与数据溯源。
 * 所以这里**不记** before/after 业务值 —— 那是审计留痕的活 ✓
 */
export const logRows = [
  { id: 'PL-001', time: '2026-09-03 10:36:18', user: '朱某', role: '机构办主任', module: '项目管理', action: '立项审批通过', method: 'POST', path: '/projects/application/approve', ip: '10.20.8.21', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 236, params: '{"applicationId":1024}', response: '{"code":200,"msg":"操作成功"}', error: '' },
  { id: 'PL-002', time: '2026-09-03 10:31:42', user: '赵某', role: 'CRC', module: '试验参与者管理', action: '受试者状态变更', method: 'PUT', path: '/subjects/S001-018/status', ip: '10.20.8.56', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 118, params: '{"status":"随访中"}', response: '{"code":200}', error: '' },
  { id: 'PL-003', time: '2026-09-03 10:26:03', user: '褚某', role: '质控管理员', module: '质控管理', action: '登记质控问题', method: 'POST', path: '/quality/issue', ip: '10.20.9.18', browser: 'Edge 128 / Windows 11', status: '成功', elapsed: 92, params: '{"issueNo":"QC-260903-01"}', response: '{"code":200}', error: '' },
  { id: 'PL-004', time: '2026-09-03 10:18:55', user: '系统', role: '—', module: '安全事件管理', action: 'EDC 同步', method: 'POST', path: '/integration/edc/sync', ip: '127.0.0.1', browser: '服务端任务', status: '成功', elapsed: 1840, params: '{"batch":"SAE-260903-001"}', response: '{"synced":1}', error: '' },
  { id: 'PL-005', time: '2026-09-03 10:12:30', user: '曹某', role: '资料管理员', module: '文档管理', action: '上传文档', method: 'POST', path: '/documents', ip: '10.20.8.77', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 3560, params: '{"fileName":"知情同意书_V2.0.pdf"}', response: '{"docId":912}', error: '' },
  { id: 'PL-006', time: '2026-09-03 09:58:11', user: '孙某', role: 'CRA', module: '文档管理', action: '下载文档', method: 'GET', path: '/documents/882/download', ip: '10.20.7.34', browser: 'Chrome 128 / macOS 15', status: '成功', elapsed: 420, params: '{}', response: 'application/pdf 2.1MB', error: '' },
  { id: 'PL-007', time: '2026-09-03 09:51:07', user: '李某', role: 'PI', module: '试验参与者管理', action: '查看受试者详情（脱敏）', method: 'GET', path: '/subjects/S001-018', ip: '10.20.6.12', browser: 'Safari / iOS 18', status: '成功', elapsed: 88, params: '{"mask":true}', response: '{"code":200}', error: '' },
  { id: 'PL-008', time: '2026-09-03 09:47:33', user: '王某', role: '药品管理员', module: '药品管理', action: '发放药品', method: 'POST', path: '/drug/dispense', ip: '10.20.8.90', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 210, params: '{"batchNo":"B-2609-03"}', response: '{"code":200}', error: '' },
  { id: 'PL-009', time: '2026-09-03 09:40:19', user: '未知', role: '—', module: '登录认证', action: '登录失败', method: 'POST', path: '/auth/login', ip: '10.20.11.203', browser: 'Chrome 128 / Windows 10', status: '失败', elapsed: 1560, params: '{"account":"zh****"}', response: '', error: '密码错误（连续第 3 次，已触发账号锁定）' },
  { id: 'PL-010', time: '2026-09-03 09:39:02', user: '张某', role: '财务人员', module: '财务管理', action: '导出费用明细', method: 'GET', path: '/finance/export', ip: '10.20.8.44', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 780, params: '{"projectNo":"CTMS-2026-003"}', response: 'xlsx 148KB', error: '' },
  { id: 'PL-011', time: '2026-09-03 09:33:48', user: '周某', role: '质控管理员', module: '质控管理', action: '关闭质控问题', method: 'PUT', path: '/quality/issue/close', ip: '10.20.9.18', browser: 'Edge 128 / Windows 11', status: '成功', elapsed: 134, params: '{"issueNo":"QC-260826-04"}', response: '{"code":200}', error: '' },
  { id: 'PL-012', time: '2026-09-03 09:28:16', user: '朱某', role: '机构办主任', module: '系统管理', action: '导出用户列表', method: 'GET', path: '/system/user/export', ip: '10.20.8.21', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 1120, params: '{}', response: 'xlsx 96KB', error: '' },
  { id: 'PL-013', time: '2026-09-03 09:21:05', user: '陈某', role: '研究者', module: '试验参与者管理', action: '修改访视记录', method: 'PUT', path: '/visits/5560', ip: '10.20.6.31', browser: 'Chrome 128 / Windows 11', status: '失败', elapsed: 220, params: '{"visitId":5560}', response: '', error: '403 无权操作该中心数据（跨中心越权）' },
  { id: 'PL-014', time: '2026-09-03 09:15:39', user: '系统', role: '—', module: '项目管理', action: '里程碑自动判定（末例入组）', method: 'POST', path: '/milestones/lpi/auto', ip: '127.0.0.1', browser: '服务端任务', status: '成功', elapsed: 640, params: '{"projectNo":"CTMS-2026-001"}', response: '{"reached":true}', error: '' },
  { id: 'PL-015', time: '2026-09-03 09:08:22', user: '何某', role: 'CRA', module: '远程监查', action: '查看源数据', method: 'GET', path: '/remote/sdv/subject/S001-011', ip: '10.20.7.34', browser: 'Chrome 128 / macOS 15', status: '成功', elapsed: 305, params: '{}', response: '{"code":200}', error: '' },
  { id: 'PL-016', time: '2026-09-03 08:56:47', user: '赵某', role: 'CRC', module: '访视管理', action: '访视改期', method: 'PUT', path: '/visits/reschedule', ip: '10.20.8.56', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 145, params: '{"visitId":5571,"to":"2026-09-10"}', response: '{"code":200}', error: '' },
  { id: 'PL-017', time: '2026-09-03 08:49:12', user: '系统', role: '—', module: '质控管理', action: '自动巡检生成质控任务', method: 'POST', path: '/quality/trigger/scan', ip: '127.0.0.1', browser: '服务端任务', status: '成功', elapsed: 890, params: '{"projectNo":"CTMS-2026-001"}', response: '{"created":2}', error: '' },
  { id: 'PL-018', time: '2026-09-03 08:41:33', user: '吴某', role: '申办方', module: '文档管理', action: '查看文档（未授权目录）', method: 'GET', path: '/documents/901', ip: '10.20.12.66', browser: 'Chrome 128 / Windows 11', status: '失败', elapsed: 95, params: '{}', response: '', error: '403 无权访问该目录（研究者文件夹）' },
  { id: 'PL-019', time: '2026-09-03 08:33:20', user: '朱某', role: '机构办主任', module: '登录认证', action: '登录', method: 'POST', path: '/auth/login', ip: '10.20.8.21', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 320, params: '{"account":"zh***"}', response: '{"token":"***"}', error: '' },
  { id: 'PL-020', time: '2026-09-03 08:30:05', user: '郑某', role: '系统管理员', module: '系统管理', action: '修改角色权限', method: 'PUT', path: '/system/role/12', ip: '10.20.8.10', browser: 'Chrome 128 / Windows 11', status: '成功', elapsed: 210, params: '{"roleId":12}', response: '{"code":200}', error: '' }
]

/** 日志模块筛选项（从数据派生，新增模块不用改这里） */
export const LOG_MODULES = [...new Set(logRows.map(r => r.module))]


export const messageRows = [
  { id: 1, name: 'SAE 上报时效提醒', event: 'SAE发生', advanceHours: 4, receivers: '研究者、CRA', channels: '站内消息、邮件', status: '启用' },
  { id: 2, name: '访视超窗提醒', event: '访视即将超窗', advanceHours: 24, receivers: 'CRC、研究者', channels: '站内消息', status: '启用' },
  { id: 3, name: '质控整改到期提醒', event: '整改即将到期', advanceHours: 24, receivers: '整改责任人、质控管理员', channels: '站内消息、邮件', status: '启用' },
  { id: 4, name: '审批任务提醒', event: '审批任务创建', advanceHours: 0, receivers: '审批人', channels: '站内消息', status: '启用' }
]
