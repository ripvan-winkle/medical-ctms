import { reactive } from 'vue'
import { ALL_ROLE_NAMES, userRows } from './platformManagement.js'

/**
 * 文档权限配置
 *
 * 三种权限（逐文件/目录可配）：
 *   · 数据权限 data   —— 查看文档元数据与内容摘要（不含原始文件）
 *   · 文件权限 file   —— 预览 / 下载原始文件
 *   · 管理权限 manage —— 上传、编辑、移动、删除、归档
 *
 * 授权对象分**角色**与**人员**两类：
 *   · 角色来自「角色管理」的 roleRows（`ALL_ROLE_NAMES`），**不另立名单**
 *   · 人员用账号（account）作稳定标识，展示时再解析成姓名
 *
 * 存储：`nodeId → { data:{users,roles}, file:{users,roles}, manage:{users,roles} }`
 *   · 没有自己的配置 ⇒ 视为**继承最近一级已配置的上级目录**
 *   · 显式「沿用上级」⇒ 删除本节点配置（`clearDocPermission`）
 */
export const DOC_PERM_TYPES = [
  { key: 'data', label: '数据权限', desc: '查看文档元数据与内容摘要（不含原始文件）' },
  { key: 'file', label: '文件权限', desc: '预览 / 下载原始文件' },
  { key: 'manage', label: '管理权限', desc: '上传、编辑、移动、删除、归档' }
]

/** 授权人员候选（账号唯一） */
export const docPermUsers = userRows
  .filter(u => u.status !== '停用')
  .map(u => ({ value: u.account, label: `${u.name}（${u.company || '—'}）` }))

/** 授权角色候选（来自角色管理） */
export const docPermRoles = ALL_ROLE_NAMES.slice()

const blank = () => ({ users: [], roles: [] })

/** 节点权限配置（模块级 reactive 单例） */
export const documentPermissions = reactive({
  'project-kx301': {
    data: { users: [], roles: ['PI', 'CRA', 'CRC', '质控管理员'] },
    file: { users: [], roles: ['PI', 'CRA', 'CRC'] },
    manage: { users: [], roles: ['资料管理员', '系统管理员'] }
  },
  'kx-protocol': {
    data: { users: [], roles: ['PI', 'CRA', 'CRC', '国家局监察员'] },
    file: { users: [], roles: ['PI', 'CRA'] },
    manage: { users: [], roles: ['资料管理员'] }
  },
  'file-kx-protocol': {
    data: { users: [], roles: ['PI', 'CRA', '国家局监察员'] },
    file: { users: ['user02'], roles: ['PI', 'CRA'] },
    manage: { users: [], roles: ['资料管理员', 'PI'] }
  }
})

export function blankDocPerm() {
  return { data: blank(), file: blank(), manage: blank() }
}

/** 保存某节点的**独立**配置（覆盖继承） */
export function saveDocPermission(nodeId, perm) {
  documentPermissions[nodeId] = {
    data: { users: [...(perm?.data?.users || [])], roles: [...(perm?.data?.roles || [])] },
    file: { users: [...(perm?.file?.users || [])], roles: [...(perm?.file?.roles || [])] },
    manage: { users: [...(perm?.manage?.users || [])], roles: [...(perm?.manage?.roles || [])] }
  }
}

/** 清除本节点配置 ⇒ 回到「继承上级」 */
export function clearDocPermission(nodeId) {
  delete documentPermissions[nodeId]
}
