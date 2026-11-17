import { reactive } from 'vue'
import { flowableNodeConfigs, flowableProcessDefinitions } from './flowableWorkflow.js'

/**
 * 流程配置共享状态
 *
 * 原先节点配置存在三份互不相干的副本：
 *   1. flowableWorkflow.js 的 flowableNodeConfigs（数据源）
 *   2. flowableApi.js 的 nodeRegistry（引擎，浅拷贝）
 *   3. WorkflowSection.vue 的本地 reactive 深拷贝（流程配置页）
 * 导致在「流程配置」里改节点后，**引擎与各业务页都看不到改动**，
 * 业务审批流与流程配置对不上。
 *
 * 这里统一为一份 reactive 状态：流程配置页改完，引擎与业务页立即生效。
 * 真实系统由后端 Flowable 的 ProcessDefinition / BPMN XML 承载，此处仅前端原型内共享。
 */
export const sharedNodeConfigs = reactive(JSON.parse(JSON.stringify(flowableNodeConfigs)))

/** 流程定义列表（共享，流程配置页可部署新版本 / 挂起激活） */
export const sharedDefinitions = reactive(flowableProcessDefinitions.map(x => ({ ...x })))

/** 历史数据未记录审批状态时沿用其已发布语义。 */
export function isPublishedDefinition(def) {
  return !!def && (!def.approvalStatus || def.approvalStatus === '已发布')
}

/** 取某流程定义的全部节点（含开始 / 结束事件） */
export function getFlowNodes(key) {
  return sharedNodeConfigs[key] || []
}

/** 取某流程定义的可执行节点（排除开始 / 结束事件） */
export function getExecutableNodes(key) {
  return getFlowNodes(key).filter(n => n.type !== 'startEvent' && n.type !== 'endEvent')
}

/**
 * 取业务对应的流程定义（优先最新版本）
 * 业务页用它展示「本业务走的哪条流程、版本号、绑定 SOP」，
 * 从而与「流程配置」页建立可见的关联。
 */
export function findDefinition(key) {
  if (!key) return null
  return sharedDefinitions.find(d => d.key === key && d.latest && isPublishedDefinition(d))
    || sharedDefinitions.find(d => d.key === key && isPublishedDefinition(d))
    || null
}

/** 取某流程 key 的全部版本（按版本号倒序，供「指定版本」下拉用） */
export function listVersions(key) {
  return sharedDefinitions
    .filter(d => d.key === key && isPublishedDefinition(d))
    .slice()
    .sort((a, b) => (b.version || 0) - (a.version || 0))
}

/**
 * 按项目类型自动匹配应走的流程定义。
 *
 * 匹配规则（自上而下，取第一个命中；同组内取最新版本）：
 *  1. 大类相符 **且** subTypes 命中项目子类型 —— 最精确
 *  2. 大类相符 **且** 未限定 subTypes —— 覆盖该大类下全部子类型
 *  3. projectType === '全部类型' —— 通用兜底
 * 已挂起（suspended）的流程不参与自动匹配。
 *
 * @param {string} majorType 项目大类（如「药物临床试验」）
 * @param {string} subType   项目子类型（如「上市后药物研究」）
 */
export function matchProcessDefinition(majorType, subType = '') {
  const usable = sharedDefinitions.filter(d => !d.suspended && isPublishedDefinition(d))
  const newest = list => list.slice().sort((a, b) =>
    (b.latest ? 1 : 0) - (a.latest ? 1 : 0) || (b.version || 0) - (a.version || 0))[0] || null

  return newest(usable.filter(d => d.projectType === majorType && subType && d.subTypes?.includes(subType)))
    || newest(usable.filter(d => d.projectType === majorType && (!d.subTypes || !d.subTypes.length)))
    || newest(usable.filter(d => d.projectType === '全部类型'))
}

/** 部署新版本（流程配置页用） */
export function deployDefinition(def) {
  sharedDefinitions.forEach(d => { if (d.key === def.key) d.latest = false })
  sharedDefinitions.unshift(def)
  return def
}

/** Create an independent draft; edits do not affect the shared mock engine until saved. */
export function cloneFlowNodes(nodes) {
  return JSON.parse(JSON.stringify(nodes || []))
}

/** 保存某流程的节点配置（流程配置页用） */
export function saveNodeConfigs(key, nodes) {
  sharedNodeConfigs[key] = cloneFlowNodes(nodes)
}
