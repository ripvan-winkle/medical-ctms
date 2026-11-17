/**
 * Flowable REST 客户端
 *
 * 当前为 **Mock 实现**：内置一个轻量流程引擎模拟 Flowable 行为
 * （启动实例 → 生成任务 → 完成任务 → 流转到下一节点 → 实例结束），
 * 使前端原型具备真实的流程驱动能力，而非静态数据展示。
 *
 * 接入真实引擎时，只需：
 *   1. 将 USE_MOCK 置为 false
 *   2. 在 request() 中启用 axios 调用（每个方法已标注对应端点）
 *   3. 保持返回结构不变（本文件已按 Flowable REST 响应结构对齐）
 *
 * 网关前缀：/flowable-service → 转发至 Flowable REST（默认 /flowable-rest/service）
 */
import { nowTextSec } from '../utils/datetime.js'
import {
  flowableProcessDefinitions,
  flowableNodeConfigs,
  flowableProcessInstances,
  flowableTasks,
  buildBpmnXml
} from '../data/flowableWorkflow.js'
import { sharedNodeConfigs, sharedDefinitions, isPublishedDefinition } from '../data/flowableStore.js'

/** 是否使用内置 Mock 引擎 */
export const USE_MOCK = true

/** 网关前缀（真实环境由 Nginx / Spring Cloud Gateway 转发到 Flowable） */
export const BASE = '/flowable-service'

/** 端点常量 —— 与后端对齐时以此为准 */
export const EP = {
  processDefinitions: `${BASE}/repository/process-definitions`,
  processDefinition: id => `${BASE}/repository/process-definitions/${id}`,
  processDefinitionXml: id => `${BASE}/repository/process-definitions/${id}/resourcedata`,
  processDefinitionDiagram: id => `${BASE}/repository/process-definitions/${id}/diagram`,
  deployments: `${BASE}/repository/deployments`,
  processInstances: `${BASE}/runtime/process-instances`,
  processInstance: id => `${BASE}/runtime/process-instances/${id}`,
  historicProcessInstances: `${BASE}/history/historic-process-instances`,
  tasks: `${BASE}/runtime/tasks`,
  task: id => `${BASE}/runtime/tasks/${id}`,
  taskVariables: id => `${BASE}/runtime/tasks/${id}/variables`,
  historicTasks: `${BASE}/history/historic-task-instances`
}

/* ==========================================================================
 * 统一请求封装
 * 真实实现（示例）：
 *   import axios from 'axios'
 *   async function request(method, url, data, params) {
 *     const res = await axios({ method, url, data, params,
 *       headers: { Authorization: `Bearer ${getToken()}` } })
 *     return res.data
 *   }
 * ========================================================================== */
async function request(method, url, data, params) {
  if (!USE_MOCK) {
    // eslint-disable-next-line no-undef
    throw new Error('未接入真实 Flowable 引擎：请在 flowableApi.js 中实现 request()')
  }
  return mockEngine.handle(method, url, data, params)
}

/* ==========================================================================
 * 内置 Mock 流程引擎
 * 以 flowableNodeConfigs 作为流程定义的节点顺序，模拟 Flowable 运行时行为
 * ========================================================================== */
const now = () => nowTextSec()

let seq = 9000
const nextId = () => {
  const used = new Set([
    ...store.instances.map(row => row.id),
    ...store.tasks.map(row => row.id),
    ...store.historicTasks.map(row => row.id),
    ...store.definitions.map(row => row.deploymentId)
  ].filter(id => id != null).map(String))
  do { seq += 1 } while (used.has(String(seq)))
  return String(seq)
}

const store = {
  definitions: sharedDefinitions,
  instances: flowableProcessInstances.map(x => ({ ...x })),
  tasks: flowableTasks.map(x => ({ ...x })),
  /** 审批历史（对应 HistoricTaskInstance） */
  historicTasks: [
    { id: '8901', name: '机构办公室形式审查', taskDefinitionKey: 'formalReview', processInstanceId: '8125', assignee: '孙老师', startTime: '2026-08-27 09:18:50', endTime: '2026-08-27 14:32:10', durationInMillis: 18800000, outcome: 'approve', comment: '资料完整，形式审查通过' },
    { id: '8890', name: '申请人提交', taskDefinitionKey: 'submitApplication', processInstanceId: '8125', assignee: '曹某', startTime: '2026-08-27 09:18:42', endTime: '2026-08-27 09:18:50', durationInMillis: 8000, outcome: 'submit', comment: '提交立项申请' },
    /* SAE / SUSAR 上报流程：研究者已提交，当前停在 CRA 审核 */
    { id: '8905', name: '研究者提交事件报告', taskDefinitionKey: 'submitEvent', processInstanceId: '8910', assignee: '钱某', startTime: '2026-09-11 08:05:10', endTime: '2026-09-11 08:20:15', durationInMillis: 905000, outcome: 'submit', comment: '院内获知后 2 小时内提交，附病程记录与检验报告' }
  ]
}

/**
 * 节点定义注册表（key → nodes）
 * 初始值来自 flowableWorkflow.js；新建流程 / 增删节点时会被扩展，
 * 使引擎能驱动「运行时新建」的流程。真实环境中节点定义由 BPMN XML 承载。
 */
const nodeRegistry = sharedNodeConfigs

/** 取某流程定义的全部节点（含开始/结束事件） */
export function getFlowNodes(key) {
  return nodeRegistry[key] || []
}

/** 取某流程定义的节点顺序（排除开始/结束事件） */
function flowNodes(key) {
  return getFlowNodes(key).filter(n => n.type !== 'startEvent' && n.type !== 'endEvent')
}

/**
 * 按 ISO-8601 时长（P1D / P2D / P7D…）从基准时间推算到期时间
 * 对应 Flowable 对 flowable:dueDate 的处理：任务创建时按定义算出到期时刻
 */
function calcDueDate(base, iso) {
  const m = /^P(\d+)D$/.exec(String(iso || ''))
  if (!m) return ''
  const d = new Date(String(base).replace(/-/g, '/'))
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + Number(m[1]))
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** 由节点配置生成任务 */
function buildTask(node, instance, extra = {}) {
  const createTime = now()
  return {
    id: nextId(),
    name: node.name,
    taskDefinitionKey: node.id,
    processInstanceId: instance.id,
    processDefinitionId: instance.processDefinitionId,
    businessKey: instance.businessKey,
    businessName: instance.businessName,
    assignee: node.assignee && node.assignee.startsWith('${') ? (extra.initiator || '') : (node.assignee || ''),
    candidateGroups: [...(node.candidateGroups || [])],
    candidateUsers: [...(node.candidateUsers || [])],
    createTime,
    claimTime: '',
    dueDate: node.dueDate ? calcDueDate(createTime, node.dueDate) : '',
    priority: 50,
    formKey: node.formKey || '',
    status: node.assignee && node.assignee.startsWith('${') ? '已认领' : '待认领',
    multiInstance: !!node.multiInstance,
    owner: '',
    description: node.note || ''
  }
}

const mockEngine = {
  handle(method, url, data, params) {
    const path = url.replace(BASE, '')
    const q = params || {}
    const body = data || {}

    // ---------- 流程定义 ----------
    if (method === 'GET' && path === '/repository/process-definitions') {
      let list = store.definitions
      if (q.key) list = list.filter(d => d.key === q.key)
      if (q.latestVersion === true) list = list.filter(d => d.latest)
      if (q.category) list = list.filter(d => d.category === q.category)
      return { data: list, total: list.length, start: 0, size: list.length }
    }
    if (method === 'GET' && /^\/repository\/process-definitions\/[^/]+\/resourcedata$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[3])
      const def = store.definitions.find(d => d.id === id)
      if (!def) throw new Error(`流程定义不存在：${id}`)
      return { id: def.id, name: def.resourceName, xml: buildBpmnXml(def, getFlowNodes(def.key)) }
    }
    // 流程图（流程定义）：生产环境引擎返回 PNG，原型返回节点定义由前端渲染等效 SVG
    if (method === 'GET' && /^\/repository\/process-definitions\/[^/]+\/diagram$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[3])
      const def = store.definitions.find(d => d.id === id)
      if (!def) throw new Error(`流程定义不存在：${id}`)
      return {
        type: 'svg',
        processDefinitionId: def.id,
        processDefinitionKey: def.key,
        nodes: getFlowNodes(def.key),
        currentActivityId: '',
        doneKeys: []
      }
    }
    if (method === 'PUT' && /^\/repository\/process-definitions\/[^/]+$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[3])
      const def = store.definitions.find(d => d.id === id)
      if (def) def.suspended = body.action === 'suspend'
      return def
    }
    // ---------- 部署 ----------
    if (method === 'POST' && path === '/repository/deployments') {
      const key = body.key || 'CTMS_NewProcess'
      const same = store.definitions.filter(d => d.key === key)
      const version = same.length ? Math.max(...same.map(d => d.version)) + 1 : 1
      if (!body.pendingApproval) same.forEach(d => { d.latest = false })
      const def = {
        id: `${key}:${version}:${Date.now() % 10000}`,
        key, name: body.name || key, category: body.category || 'http://ctms/自定义',
        version, deploymentId: nextId(), resourceName: `${key}.bpmn20.xml`,
        diagramResourceName: `${key}.png`, deploymentTime: now(),
        suspended: false, latest: !body.pendingApproval, projectType: body.projectType || '全部类型',
        subTypes: Array.isArray(body.subTypes) ? [...body.subTypes] : [], sopVersion: body.sopVersion || '—',
        description: body.description || '',
        ...(body.pendingApproval ? { approvalStatus: '待审批', pendingNodes: JSON.parse(JSON.stringify(body.nodes || [])) } : {})
      }
      store.definitions.unshift(def)
      // 若随部署提交了节点定义（BPMN 元素），同步注册，使引擎可驱动该流程
      if (!body.pendingApproval && Array.isArray(body.nodes) && body.nodes.length) {
        nodeRegistry[key] = JSON.parse(JSON.stringify(body.nodes))
      }
      return { id: def.deploymentId, name: def.resourceName, deployedProcessDefinitions: [def] }
    }
    if (method === 'GET' && path === '/repository/deployments') {
      return { data: store.definitions.map(d => ({ id: d.deploymentId, name: d.resourceName, deploymentTime: d.deploymentTime })) }
    }

    // ---------- 流程实例 ----------
    if (method === 'POST' && path === '/runtime/process-instances') {
      // 支持指定具体版本：传 processDefinitionId（格式 {key}:{version}:{id}）优先；
      // 未传时按 key 取最新版本（Flowable 默认行为）。
      const def = body.processDefinitionId
        ? store.definitions.find(d => d.id === body.processDefinitionId)
        : store.definitions.find(d => d.key === body.processDefinitionKey && d.latest)
      if (!def) {
        throw new Error(`未找到流程定义：${body.processDefinitionId || body.processDefinitionKey}`)
      }
      if (!isPublishedDefinition(def)) throw new Error(`流程定义 ${def.key} 尚未发布，无法启动新实例`)
      if (def.suspended) throw new Error(`流程定义 ${def.key} 已挂起，无法启动新实例`)
      const nodes = flowNodes(def.key)
      const instance = {
        id: nextId(),
        processDefinitionId: def.id,
        processDefinitionKey: def.key,
        processDefinitionName: def.name,
        processDefinitionVersion: def.version,
        businessKey: body.businessKey || '',
        businessName: body.businessName || '',
        startUserId: body.variables?.initiator || '当前用户',
        startTime: now(), endTime: '', durationInMillis: 0,
        currentActivityId: nodes[0]?.id || '', currentActivityName: nodes[0]?.name || '',
        state: 'RUNNING', suspended: false, tenantId: ''
      }
      store.instances.unshift(instance)
      if (nodes[0]) store.tasks.unshift(buildTask(nodes[0], instance, body.variables || {}))
      return instance
    }
    if (method === 'GET' && path === '/runtime/process-instances') {
      let list = store.instances.filter(i => i.state === 'RUNNING')
      if (q.businessKey) list = list.filter(i => i.businessKey === q.businessKey)
      if (q.processDefinitionKey) list = list.filter(i => i.processDefinitionKey === q.processDefinitionKey)
      return { data: list, total: list.length }
    }
    if (method === 'GET' && path === '/history/historic-process-instances') {
      let list = store.instances
      if (q.businessKey) list = list.filter(i => i.businessKey === q.businessKey)
      if (q.processDefinitionKey) list = list.filter(i => i.processDefinitionKey === q.processDefinitionKey)
      return { data: list, total: list.length }
    }
    // 流程图（运行实例）：生产环境引擎返回带当前节点高亮的 PNG
    if (method === 'GET' && /^\/runtime\/process-instances\/[^/]+\/diagram$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[3])
      const ins = store.instances.find(i => i.id === id)
      if (!ins) throw new Error(`流程实例不存在：${id}`)
      const doneKeys = store.historicTasks
        .filter(h => h.processInstanceId === ins.id)
        .map(h => h.taskDefinitionKey)
      return {
        type: 'svg',
        processInstanceId: ins.id,
        processDefinitionKey: ins.processDefinitionKey,
        nodes: getFlowNodes(ins.processDefinitionKey),
        currentActivityId: ins.currentActivityId,
        state: ins.state,
        terminated: !!ins.terminated,
        doneKeys
      }
    }
    if (method === 'PUT' && /^\/runtime\/process-instances\/[^/]+$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[3])
      const ins = store.instances.find(i => i.id === id)
      if (ins) { ins.suspended = body.action === 'suspend'; ins.state = ins.suspended ? 'SUSPENDED' : 'RUNNING' }
      return ins
    }

    // ---------- 任务 ----------
    if (method === 'GET' && path === '/runtime/tasks') {
      let list = store.tasks
      if (q.processInstanceId) list = list.filter(t => t.processInstanceId === q.processInstanceId)
      if (q.assignee) list = list.filter(t => t.assignee === q.assignee)
      if (q.candidateGroup) list = list.filter(t => (t.candidateGroups || []).includes(q.candidateGroup))
      if (q.processDefinitionKey) list = list.filter(t => String(t.processDefinitionId).startsWith(q.processDefinitionKey + ':'))
      return { data: list, total: list.length }
    }
    if (method === 'POST' && /^\/runtime\/tasks\/[^/]+$/.test(path)) {
      const id = path.split('/')[3]
      const task = store.tasks.find(t => t.id === id)
      if (!task) throw new Error(`任务不存在：${id}`)

      if (body.action === 'claim') {
        task.assignee = body.assignee || '当前用户'
        task.status = '已认领'
        task.claimTime = now()
        return task
      }
      if (body.action === 'complete') {
        const instance = store.instances.find(i => i.id === task.processInstanceId)
        // 记入历史（对应 HistoricTaskInstance）
        store.historicTasks.unshift({
          id: nextId(), name: task.name, taskDefinitionKey: task.taskDefinitionKey,
          processInstanceId: task.processInstanceId, assignee: task.assignee || '当前用户',
          startTime: task.createTime, endTime: now(), durationInMillis: 3600000,
          outcome: body.variables?.outcome || 'approve', comment: body.variables?.comment || ''
        })
        // 从待办中移除
        store.tasks = store.tasks.filter(t => t.id !== task.id)

        if (!instance) return task

        // 退回：回到该流程定义的**首个节点**（发起人节点），并在该节点重新生成待办任务，
        // 使申请人可在「退回修改」中查看意见并重新提交
        if (body.variables?.outcome === 'reject' || body.variables?.outcome === 'supplement') {
          const flow = flowNodes(instance.processDefinitionKey)
          const first = flow[0]
          const suffix = body.variables.outcome === 'reject' ? '已退回，待修改' : '待补充资料'
          instance.currentActivityId = first ? first.id : ''
          instance.currentActivityName = first ? `${first.name}（${suffix}）` : suffix
          if (first) {
            const t = buildTask(first, instance, { initiator: instance.startUserId })
            t.status = '已认领'
            t.assignee = instance.startUserId || '申请人'
            store.tasks.unshift(t)
          }
          return task
        }
        // 终止：结论为「不通过」等否定性结论，流程直接结束（不再流转）
        if (body.variables?.outcome === 'terminate') {
          instance.state = 'COMPLETED'
          instance.endTime = now()
          instance.durationInMillis = 3600000
          instance.currentActivityId = ''
          instance.currentActivityName = ''
          instance.terminated = true
          return task
        }

        // 通过：流转到下一节点
        const nodes = flowNodes(instance.processDefinitionKey)
        const idx = nodes.findIndex(n => n.id === task.taskDefinitionKey)
        const next = nodes[idx + 1]
        if (next) {
          instance.currentActivityId = next.id
          instance.currentActivityName = next.name
          if (next.type === 'serviceTask') {
            // 服务任务：自动执行并继续流转
            const after = nodes[idx + 2]
            instance.currentActivityId = after ? after.id : ''
            instance.currentActivityName = after ? after.name : ''
            if (!after) { instance.state = 'COMPLETED'; instance.endTime = now(); instance.durationInMillis = 86400000 }
            else store.tasks.unshift(buildTask(after, instance))
          } else {
            store.tasks.unshift(buildTask(next, instance))
          }
        } else {
          instance.state = 'COMPLETED'
          instance.endTime = now()
          instance.durationInMillis = 86400000
          instance.currentActivityId = ''
          instance.currentActivityName = ''
        }
        return task
      }
    }
    if (method === 'GET' && /^\/runtime\/tasks\/[^/]+\/variables$/.test(path)) {
      return { data: [] }
    }
    if (method === 'GET' && path === '/history/historic-task-instances') {
      let list = store.historicTasks
      if (q.processInstanceId) list = list.filter(t => t.processInstanceId === q.processInstanceId)
      return { data: list, total: list.length }
    }

    throw new Error(`Mock 引擎未实现的端点：${method} ${path}`)
  }
}

/* ==========================================================================
 * 对外 API —— 每个方法对应一个 Flowable REST 端点
 * ========================================================================== */
export const flowableApi = {
  /** GET /repository/process-definitions */
  listProcessDefinitions(params) {
    return request('GET', EP.processDefinitions, null, params)
  },
  /** GET /repository/process-definitions/{id}/resourcedata */
  getProcessDefinitionXml(id) {
    return request('GET', EP.processDefinitionXml(encodeURIComponent(id)))
  },
  /** GET /repository/process-definitions/{id}/diagram —— 流程定义流程图 */
  getProcessDefinitionDiagram(id) {
    return request('GET', EP.processDefinitionDiagram(encodeURIComponent(id)))
  },
  /** PUT /repository/process-definitions/{id}  body: { action: 'suspend' | 'activate' } */
  suspendProcessDefinition(id, action) {
    return request('PUT', EP.processDefinition(encodeURIComponent(id)), { action })
  },
  /** POST /repository/deployments  （multipart 上传 .bpmn20.xml） */
  deploy(payload) {
    return request('POST', EP.deployments, payload)
  },
  /** POST /runtime/process-instances */
  /**
   * 启动流程实例。
   * 默认按 processDefinitionKey 走最新版本；
   * 如需指定版本，传 processDefinitionId（格式 {key}:{version}:{id}）。
   */
  startProcess({ processDefinitionKey, processDefinitionId, businessKey, businessName, variables }) {
    return request('POST', EP.processInstances, { processDefinitionKey, processDefinitionId, businessKey, businessName, variables })
  },
  /** GET /runtime/process-instances */
  listProcessInstances(params) {
    return request('GET', EP.processInstances, null, params)
  },
  /** GET /history/historic-process-instances */
  listHistoricProcessInstances(params) {
    return request('GET', EP.historicProcessInstances, null, params)
  },
  /** GET /runtime/process-instances/{id}/diagram —— 运行实例流程图（含当前节点高亮） */
  getProcessInstanceDiagram(id) {
    return request('GET', `${EP.processInstance(id)}/diagram`)
  },
  /** PUT /runtime/process-instances/{id}  body: { action: 'suspend' | 'activate' } */
  suspendProcessInstance(id, action) {
    return request('PUT', EP.processInstance(id), { action })
  },
  /** GET /runtime/tasks */
  listTasks(params) {
    return request('GET', EP.tasks, null, params)
  },
  /** POST /runtime/tasks/{id}  body: { action: 'claim', assignee } */
  claimTask(taskId, assignee) {
    return request('POST', EP.task(taskId), { action: 'claim', assignee })
  },
  /**
   * POST /runtime/tasks/{id}  body: { action: 'complete', variables }
   * variables 约定：outcome=approve|reject|supplement，comment=审批意见
   */
  completeTask(taskId, variables) {
    return request('POST', EP.task(taskId), { action: 'complete', variables })
  },
  /** GET /history/historic-task-instances */
  listHistoricTasks(params) {
    return request('GET', EP.historicTasks, null, params)
  }
}

export default flowableApi
