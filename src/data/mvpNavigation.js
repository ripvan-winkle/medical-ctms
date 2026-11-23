import { keepItem } from '../composables/useMenuAccess.js'
import { getFilteredModules, getFilteredPlatformNav } from './modules.js'
import { sidebarMenuDefinitions } from './sidebarMenus.js'

const hospital = [
  { key: 'org-overview', label: '机构总览' },
  { key: 'project', label: '项目管理', views: ['project', 'application', 'approval'] },
  { key: 'recruitment', label: '智能招募' },
  { key: 'archive-completeness', label: '归档核查' }
]

const workspace = [
  { key: 'workbench', label: '项目工作台' },
  { key: 'startup', label: '研究启动', views: ['institution-review', 'ethics-review', 'contract-budget', 'startup-prep'] },
  { key: 'recruitment', label: '智能招募', views: ['screening', 'review'] },
  { key: 'subject', label: '试验参与者', views: ['subjects'] },
  { key: 'visit', label: '访视', views: ['schedule'] },
  { key: 'drug', label: '试验用药', views: ['dispense', 'recover'] },
  { key: 'closing', label: '关中心', views: ['stage'], query: { stageTab: 'closing' } }
]

export function mvpNavigation(role, projectId = '') {
  const allowed = projectId ? getFilteredModules(role) : getFilteredPlatformNav(role)
  return (projectId ? workspace : hospital).flatMap(item => {
    const module = allowed.find(entry => entry.key === item.key)
    if (!module) return []
    const definition = sidebarMenuDefinitions[item.key]
    const items = definition?.items || definition?.groups.flatMap(group => group.items) || []
    const children = (item.views || []).map(key => items.find(sub => sub.key === key))
      .filter(sub => sub && keepItem(role, item.key, sub, definition.roles))
    if (item.views && !children.length) return []
    const navigationChildren = projectId === '1' && item.key === 'recruitment'
      ? children.map(sub => ({ ...sub, label: sub.key === 'screening' ? 'AI 预筛' : '候选复核' }))
      : children
    return [{ key: item.key, label: item.label, children: navigationChildren, query: item.query,
      path: projectId ? `/workspace/${projectId}/${module.segment}` : module.path }]
  })
}

export function mvpHospitalLanding(role) {
  const first = mvpNavigation(role)[0]
  return first ? { path: first.path, query: first.children.length ? { view: first.children[0].key } : {} }
    : { path: '/org-overview' }
}
