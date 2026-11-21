import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseSfc } from '@vue/compiler-sfc'
import { NodeTypes } from '@vue/compiler-dom'
import postcss from 'postcss'
import { keepItem } from '../../src/composables/useMenuAccess.js'
import { sidebarMenuDefinitions } from '../../src/data/sidebarMenus.js'
import { ALL_ROLE_NAMES, platformMenus } from '../../src/data/platformManagement.js'
import { getFilteredModules, getFilteredPlatformNav } from '../../src/data/modules.js'
import { MODULE_LABEL } from '../../src/data/roleMenuMatrix.js'
import { resolveGuard } from '../../src/router/permissionGuard.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const read = file => readFileSync(join(root, file), 'utf8')
const all = directory => readdirSync(join(root, directory), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? all(join(directory, entry.name)) : [join(directory, entry.name)]).sort()
const srcFiles = all('src')
const componentFiles = srcFiles.filter(file => file.endsWith('.vue'))
const source = new Map(srcFiles.filter(file => /\.(vue|js|css)$/.test(file)).map(file => [file, read(file)]))
const slash = path => path.split('\\').join('/')
const component = name => name.replace(/-/g, '').toLowerCase()
const digest = text => createHash('sha256').update(text).digest('hex').slice(0, 12)
const uniq = list => [...new Set(list)]
const lineOf = (text, offset) => text.slice(0, offset).split('\n').length
const imported = file => {
  const hits = [...(source.get(file) || '').matchAll(/\bimport\s+(?:(\w+)\s+from\s+)?['"](\.[^'"]+)['"]/g)]
  return hits.map(([, alias, target]) => {
    const base = slash(relative(root, resolve(root, dirname(file), target)))
    return { alias, target: [base, base+'.js', base+'.vue', base+'/index.js'].find(x => source.has(x)) }
  }).filter(row => row.target)
}
const imports = new Map([...source.keys()].map(file => [file, imported(file)]))
const vue = new Map()
const parseWarnings = []
const props = node => Object.fromEntries(node.props.map(prop => prop.type === NodeTypes.ATTRIBUTE
  ? [prop.name, prop.value?.content ?? '']
  : [prop.name === 'bind' || prop.name === 'on' ? prop.name + ':' + (prop.arg?.content || '*') : 'v-' + prop.name, prop.exp?.content || '']))

for (const file of componentFiles) {
  const { descriptor, errors } = parseSfc(source.get(file), { filename: file })
  for (const error of errors) parseWarnings.push({ file, error: String(error) })
  const nodes = []
  const template = descriptor.template
  if (template) {
    const walk = (node, branches = []) => {
      const attrs = node.type === NodeTypes.ELEMENT ? props(node) : {}
      const branch = attrs['v-if'] || attrs['v-else-if'] || attrs['v-show']
      const current = branch ? [...branches, branch] : branches
      if (node.type === NodeTypes.ELEMENT) nodes.push({
        tag: node.tag, attrs, branches: current,
        line: node.loc.start.line
      })
      for (const child of node.children || []) walk(child, current)
    }
    try { walk(template.ast) }
    catch (error) { parseWarnings.push({ file, error: String(error) }) }
  }
  vue.set(file, { nodes, descriptor })
}

const routeFile = 'src/router/index.js'
const routeImports = new Map(imports.get(routeFile).map(row => [row.alias, row.target]))
const labels = {
  login: '根地址 → 登录', activate: '账号激活链接', 'system-home': '系统首页', my: '我的工作台',
  audit: '审计留痕', 'institution-templates': '机构表单模板', 'archive-completeness': '归档材料查验',
  'org-overview': '机构总览', 'access-scope-demo': '权限与数据范围对照', 'drug-dictionary': '系统平台 → 药品字典'
}
const auth = new Set(['login','activate'])
const routes = []
const redirects = []
for (const hit of read(routeFile).matchAll(/\{\s*path:\s*'([^']+)'\s*,\s*(component:\s*(\w+)|redirect:\s*([^\n]+))/g)) {
  const [, path, kind, name] = hit
  const canonical = '/' + path.replace(/^\/+/, '')
  if (kind.startsWith('redirect') || name === 'MainLayout') {
    redirects.push({ path: canonical, source: routeFile + ':' + lineOf(read(routeFile), hit.index), targetExpression: kind })
    continue
  }
  const mod = path.split('/').at(-1)
  const scoped = canonical.startsWith('/workspace/')
  const route = {
    canonical, module: mod, root: routeImports.get(name), scope: scoped ? '项目' : auth.has(mod) ? '认证' : '全院',
    menu: (scoped ? '项目列表 → 001 → ' : auth.has(mod) ? '' : '全院 → ') + (labels[mod] || MODULE_LABEL[mod] || mod),
    source: routeFile + ':' + lineOf(read(routeFile), hit.index),
    navigationRoles: ALL_ROLE_NAMES.filter(role => scoped
      ? getFilteredModules(role).some(item => item.key === mod)
      : getFilteredPlatformNav(role).some(item => item.key === mod))
  }
  if (route.root) routes.push(route)
}
function stylesFrom(file, visited = new Set()) {
  if (visited.has(file)) return []
  visited.add(file)
  return [...(source.get(file) || '').matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)].flatMap(([, reference]) => {
    const target = reference.startsWith('.') ? slash(relative(root, resolve(root, dirname(file), reference))) : reference
    return target.endsWith('.css') ? [target] : target.endsWith('.js') ? stylesFrom(target, visited) : []
  })
}
const baseStyles = ['src/main.js','src/styleguide/main.js'].map(file => ({ file, css: stylesFrom(file) }))
const routeKey = route => (route.scope === '项目' ? 'workspace-' : route.scope === '全院' ? 'hospital-' : '') + route.module
const shell = { canonical: '', module: 'shell', root: routeImports.get('MainLayout'), scope: '全院／项目', menu: '登录 → 左侧导航或顶部工具' }
const guide = { canonical: '', module: 'styleguide', root: 'src/styleguide/StyleguideApp.vue', scope: '开发预览', menu: '生产预览 → /styleguide.html' }

function routesFrom(route) {
  const pending = [[route.root, []]], visited = new Map()
  while (pending.length) {
    const [file, chain] = pending.shift()
    if (!file || visited.has(file)) continue
    visited.set(file, [...chain, file])
    for (const child of imports.get(file) || []) {
      if (child.target.endsWith('.vue')) pending.push([child.target, [...chain, file]])
    }
  }
  return visited
}
const graphs = new Map([...routes, shell, guide].map(route => [routeKey(route), routesFrom(route)]))
const memberships = new Map(componentFiles.map(file => [file, [...graphs].filter(([, graph]) => graph.has(file)).map(([id]) => id)]))
const rows = new Map()
const evidencePath = 'docs/ctms-element-plus-baseline-browser.json'
const evidence = existsSync(join(root, evidencePath)) ? JSON.parse(read(evidencePath)) : {}
const target = {
  route: '统一页框、导航和控件', view: '统一页型、筛选、表格与分页', tab: '统一标签与内容区并保留子状态',
  detail: '统一对象、回程、分区与编辑状态', overlay: '统一 EP 浮层、焦点和校验或改主内容页',
  print: '保留打印语义并复核版式', exception: '验证权限、空态和恢复', auxiliary: '核对独立入口与公共样式',
  local: '审核局部状态、控件及正常操作入口'
}
const packageByModule = {
  'S3-A': ['system-home','my','audit','institution-templates','archive-completeness','org-overview','access-scope-demo','platform'],
  'S3-B': ['project','workbench','startup','meeting'],
  'S3-C': ['recruitment','subject','visit','followup'],
  'S3-D': ['drug-dictionary','drug-batch','finance-overview','drug','sample','finance'],
  'S3-E': ['quality','remote','safety','document','closing'],
  'S3-F': ['activate','shell']
}
function add(route, kind, key, title, extra = {}) {
  const routeId = routeKey(route)
  const id = `${routeId}.${kind}.${key}`
  if (rows.has(id)) return
  const owners = extra.owners || (route.root ? [route.root] : [])
  const opts = sidebarMenuDefinitions[route.module]
  const menuKey = extra.menuKey || (kind === 'view' && !extra.hidden ? key : undefined)
  const roles = route.canonical ? ALL_ROLE_NAMES.filter(role =>
    resolveGuard({ path: route.canonical.replace(':projectId', '1') }, { role }) === true &&
    (!menuKey || keepItem(role, opts?.permissionModule || route.module, { key: menuKey }, opts?.roles))
  ) : []
  const sample = route.module === 'login' || route.module === 'workbench' && key === 'default'
    || route.module === 'project' && (key === 'project' || key === 'project-detail-missing' || owners.some(file => /(?:ProjectDisplayTable|ProjectDetailPanel)\.vue$/.test(file)))
    || route.module === 'recruitment' && route.scope === '全院' &&
      (['screening','recruitment-prescreen'].includes(key) || owners.some(file => /(?:RecruitmentPrescreenView|PrescreenRecordFacts)\.vue$/.test(file)))
  const packageId = route.module === 'styleguide' ? 'S1'
    : sample ? 'S2' : Object.keys(packageByModule).find(phase => packageByModule[phase].includes(route.module))
  if (!packageId && !extra.package) throw new Error('Unassigned route: ' + id)
  const coverageType = extra.coverageType || (kind === 'route' || kind === 'view' && !extra.hidden ? 'declared-entry'
    : kind === 'exception' ? 'exception' : extra.anchor || extra.hidden ? 'source-candidate' : 'declared-branch')
  const surface = extra.surface || (extra.anchor ? `${extra.anchor.file}:${kind}:${key}` : id)
  const browserEvidence = evidence[id] || []
  const status = browserEvidence.some(record => record.type !== 'independent-route-smoke') ? '浏览器操作或截图／待迁移'
    : browserEvidence.length ? '浏览器直达冒烟／待迁移' : '源码盘点／待复现'
  rows.set(id, {
    id, surface, route: route.canonical, scope: route.scope, kind, coverageType, title, owners,
    entry: extra.entry || route.menu, roles: extra.roles || (auth.has(route.module) ? ['登录前'] : roles),
    permission: extra.permission || (menuKey ? 'resolveGuard + keepItem；记录级操作仍需核对' : '路由守卫；详情、操作级条件见源码'),
    package: extra.package || packageId, target: target[kind],
    status, evidence: browserEvidence, ...(extra.anchor ? { anchor: extra.anchor } : {})
  })
}
const queryKey = /(?<!typeof )\b(?:route|r)\.query\.([A-Za-z][\w-]*)\s*(?:===|!==)\s*['"]([\w-]+)['"]|\bquery\[['"]([A-Za-z][\w-]*)['"]\]\s*===\s*['"]([\w-]+)['"]/g
const literalDetail = /\bdetail\s*:\s*['"]([a-z][\w-]+)['"]/g
const isRouteQuery = k => /^(detail|view|tab|mode|\w+Tab|\w+View|\w+Detail|evidence|menu|group)$/.test(k)
const overlayTags = new Set(['el-dialog','el-drawer','el-popover','el-popconfirm','el-dropdown'])
const itemRows = (opts) => opts?.items || opts?.groups?.flatMap(group => group.items || []) || []
for (const route of routes) {
  add(route, 'route', 'default', route.menu)
  const opts = sidebarMenuDefinitions[route.module]
  const menu = new Map((route.module === 'platform' ? platformMenus : itemRows(opts)).map(item => [item.key, item.label]))
  const published = new Set(menu.keys())
  const outer = source.get(route.root)
  for (const [, defaultView, keys] of outer.matchAll(/useInitialView\(\s*['"]([^'"]+)['"]\s*,\s*\[([^\]]+)\]/g)) {
    for (const [, key] of keys.matchAll(/['"]([\w-]+)['"]/g)) if (!menu.has(key)) menu.set(key, key + '（隐藏或模块内）')
    if (!menu.has(defaultView)) menu.set(defaultView, defaultView)
  }
  for (const [key,label] of menu) {
    if (route.module === 'platform' && key === 'drugDictionary') continue
    add(route, 'view', key, label, {
      hidden: !published.has(key),
      entry: `${route.menu} → ${label}（?view=${key}${route.module === 'platform' ? '；兼容旧 menu' : ''}）`
    })
  }
  for (const [file, chain] of graphs.get(routeKey(route))) {
    const data = vue.get(file)
    if (!data) continue
    const script = (data.descriptor.script?.content || '') + '\n' + (data.descriptor.scriptSetup?.content || '')
    for (const m of script.matchAll(queryKey)) {
      const field = m[1] || m[3], value = m[2] || m[4]
      if (!isRouteQuery(field) || (field === 'view' && menu.has(value))) continue
      const kind = field === 'detail' || /Detail$/.test(field) ? 'detail' : 'tab'
      add(route, kind, field === 'detail' ? value : field+'-'+value, value, {
        owners: chain, surface: `${file}:${field}=${value}`,
        entry: `${route.menu} → ${file.split('/').at(-1)} 中的 ${field}=${value} 分支（从该组件按钮、记录入口触发）`
      })
    }
    for (const [, value] of script.matchAll(literalDetail)) {
      add(route, 'detail', value, value, {
        owners: chain, coverageType: 'source-candidate', surface: `${file}:detail=${value}`,
        entry: `${route.menu} → ${file.split('/').at(-1)} 中设置 detail=${value} 的操作（目标可能是其他模块）`
      })
    }
  }
}
for (const route of [...routes, shell, guide]) {
  const graph = graphs.get(routeKey(route))
  for (const [file, chain] of graph) {
    const data = vue.get(file)
    if (!data) continue
    const counts = new Map()
    for (const node of data.nodes) {
      const { tag, attrs, branches, line } = node
      const descriptor = attrs.title || attrs['bind:title'] || attrs.label || attrs['bind:label'] || attrs.name || attrs['bind:name'] || attrs['v-model'] || attrs['bind:model-value'] || attrs['bind:is']
      const hint = descriptor || branches.at(-1) || attrs.class || tag
      const overlay = overlayTags.has(tag)
      const local = !overlay && (
        tag === 'el-tab-pane' || tag === 'component' && !!attrs['bind:is'] && !/\.icon|[Ii]con/.test(attrs['bind:is']) ||
        node.tag === 'el-empty' || !!attrs['v-if'] && /(?:detail|edit|editor|preview|create|[Ff]orm|[Dd]esign|[Pp]rint|\btab|active[A-Z]|current[A-Z])/i.test(attrs['v-if']) &&
        /(?:^[A-Z]|-view$|-panel$|-page$|^(?:section|main|template)$)/.test(tag)
      )
      if (!overlay && !local) continue
      const kind = overlay ? 'overlay' : tag === 'el-tab-pane' ? 'tab' : tag === 'el-empty' ? 'exception' : 'local'
      const raw = [file, tag, hint, branches.join('|')].join(':')
      const occurrence = (counts.get(raw) || 0) + 1
      counts.set(raw, occurrence)
      const anchor = {
        file, line, tag, condition: branches.join(' → '), binding: attrs['v-model'] || attrs['bind:model-value'] || '',
        portal: Object.hasOwn(attrs, 'append-to-body') || Object.hasOwn(attrs,'bind:append-to-body') ? '明确挂 body'
          : ['el-dropdown','el-popover','el-popconfirm'].includes(tag) ? 'EP 浮层默认；核查 teleported' : ''
      }
      if (file === 'src/components/common/TableColumnConfigurator.vue' && tag === 'el-popover') {
        add(route, kind, 'table-columns', '共享列配置', {
          owners: chain, anchor, surface: 'shared.table-columns',
          entry: '有表格工具条的业务列表 → 列配置 → 显隐、固定、排序或恢复默认'
        })
        continue
      }
      add(route, kind, digest(raw) + (occurrence > 1 ? '-'+occurrence : ''), hint, {
        owners: chain, anchor, entry: `${route.menu} → ${file.split('/').at(-1)} → ${hint}（源码入口候选）`
      })
    }
    const content = source.get(file)
    for (const [kind, pattern, title] of [
      ['print', /\b(?:window\.print|win\.print)\(/, '打印'],
      ['overlay', /\bElMessageBox\.(?:confirm|alert|prompt)\(/, '程序式确认／提示']
    ]) {
      for (const [index, hit] of [...content.matchAll(new RegExp(pattern.source, 'g'))].entries()) {
        const line = lineOf(content, hit.index)
        add(route, kind, digest(file + ':' + title + ':' + (index + 1)), title, {
          owners: chain, anchor: { file, line },
          entry: `${route.menu} → ${file.split('/').at(-1)} → ${title}（源码第 ${line} 行）`
        })
      }
    }
  }
}
const workspaceRecruitment = routes.find(r=>r.module==='recruitment'&&r.scope==='项目')
add(workspaceRecruitment, 'detail', 'recruitment-handoff', '001 合成候选交接／复核', {
  owners: ['src/views/RecruitmentManagementView.vue','src/components/recruitment-management/views/RecruitmentHandoffView.vue'],
  entry: '001 → 智能患者招募 → CRC 筛选工作台／PI 或 Sub-I 待我审核 → 打开 CAND-SYN-001-01',
  roles: ['CRC','PI','Sub-I'], permission: 'handoffAccess + 当前修订号'
})
const projectRoute = routes.find(r=>r.module==='project')
add(projectRoute, 'overlay', 'table-columns', '项目列表列配置', {
  package: 'S2', surface: 'shared.table-columns',
  owners: [projectRoute.root, 'src/components/common/TableColumnConfigurator.vue'],
  entry: '全院 → 项目管理 → 项目列表 → 列配置 → CRO 显隐 → 确认、刷新、恢复默认'
})
add(projectRoute,'exception','project-detail-missing','项目详情不存在', {
  owners:['src/views/ProjectManagementView.vue'], entry:'全院 → 项目列表 → 项目详情链接换为不存在的记录号'
})
const loginRoute = routes.find(r => r.module === 'login')
for (const [key, title] of [['forgot','忘记密码／身份认证'],['alternate','其他登录选项']]) {
  add(loginRoute, 'view', key, title, { hidden: true, entry: `根地址 → 登录 → ${title}` })
}
const hospitalRecruitment = routes.find(r => r.module === 'recruitment' && r.scope === '全院')
add(hospitalRecruitment, 'detail', 'prescreen-record-facts', '候选依据／单份记录事实核对', {
  package: 'S2', owners: [hospitalRecruitment.root, 'src/components/recruitment-management/views/PrescreenRecordFacts.vue'],
  entry: '全院 → 智能患者招募 → 患者筛选工作台 → 小样本预筛 → 人工确认并运行 → 候选依据 → 单份记录事实核对'
})
add(hospitalRecruitment, 'view', 'prescreen-replay', '预筛历史回放', {
  hidden: true, package: 'S2', owners: [hospitalRecruitment.root, 'src/components/recruitment-management/views/RecruitmentPrescreenView.vue'],
  entry: '全院 → 智能患者招募 → 患者筛选工作台 → 小样本预筛 → 历史回放'
})
const platformRoute = routes.find(route => route.module === 'platform')
for (const [key, label, editor] of [
  ['company','公司管理','CompanySettingDialog'],
  ['dictionary','数据字典','DictionarySettingDialog'],
  ['message','消息提醒','MessageSettingDialog']
]) {
  add(platformRoute, 'detail', 'platform-' + key, label + '编辑', {
    menuKey: key,
    owners: [platformRoute.root, 'src/components/platform-management/PlatformSettings.vue', `src/components/platform-management/dialogs/${editor}.vue`],
    entry: `全院 → 系统平台 → ${label} → 编辑记录或新建（?view=${key}&detail=platform-${key}&record=编号或new）`
  })
}
add(shell, 'auxiliary', 'root', '应用宿主与 RouterView', {
  owners: ['src/App.vue','src/main.js'], coverageType: 'structure'
})
add(guide, 'auxiliary', 'host', 'Styleguide 预览', {
  owners: ['styleguide.html', 'src/styleguide/main.js', guide.root], coverageType: 'declared-entry'
})
add(shell, 'exception', 'denied', '路由拒绝后导航提示', { owners:['src/router/permissionGuard.js','src/components/MainLayout.vue'], entry:'切无权角色 → 请求受限项目模块或全院模块 → 查看 denied 提示' })
add(shell, 'exception', 'unknown', '未知 Hash 路由', { owners:[routeFile,'src/App.vue'], entry:'输入任意不存在的 Hash 路径；当前路由表无 catch-all' })

const tally = (object, key, inc = 1) => { object[key] = (object[key] || 0) + inc }
const native = new Set(['button','input','select','textarea','table'])
const tagCounts = file => {
  const stats = { native: {}, ep: {}, candidateClasses: {}, inlineStyles: 0 }
  for (const { tag, attrs } of vue.get(file)?.nodes || []) {
    if (native.has(tag.toLowerCase())) tally(stats.native, tag.toLowerCase() + (tag === 'input' ? ':'+(attrs.type || 'text') : ''))
    if (tag.startsWith('el-')) tally(stats.ep, tag)
    if (Object.hasOwn(attrs, 'style') || Object.hasOwn(attrs, 'bind:style')) ++stats.inlineStyles
    if (!tag.startsWith('el-')) for (const cls of (attrs.class || '').split(/\s+/)) {
      if (/(^|-)(btn|button|input|select|checkbox|date|tag|badge|card|dialog|drawer|modal|table)(-|$)/i.test(cls)) tally(stats.candidateClasses, cls)
    }
  }
  return stats
}
const moduleOf = file => {
  const m = /^src\/components\/([^/]+)\//.exec(file)
  return m?.[1] || (file.startsWith('src/views/') ? routes.find(r=>r.root===file)?.module || 'views' : file.startsWith('src/styleguide/') ? 'styleguide' : 'shared')
}
const cssSources = [], cssWarnings = []
function css(file, block, scope, content) {
  const stat = { file, block, module: moduleOf(file), scope, rules: 0, selectorGroups: 0, declarations: 0, fontSizes: 0, halfPixelFontSizes: 0, important: 0, elementPlusRules: 0, deepRules: 0, skins: 0 }
  try {
    const ast = postcss.parse(content, { from: file })
    ast.walkRules(rule => {
      ++stat.rules
      stat.selectorGroups += rule.selectors.length
      if (/\.el-[\w-]+/.test(rule.selector)) ++stat.elementPlusRules
      if (/:deep\(|::v-deep/.test(rule.selector)) ++stat.deepRules
    })
    ast.walkDecls(decl => {
      ++stat.declarations
      if (decl.important) ++stat.important
      if (decl.prop === 'font-size' || /(?:fs-|font-size)/.test(decl.prop) && decl.prop.startsWith('--')) {
        ++stat.fontSizes
        if (/\d+\.5px\b/.test(decl.value)) ++stat.halfPixelFontSizes
      }
      if (/^(?:color|background(?:-[\w-]+)?|border(?:-[\w-]+)?|box-shadow|outline(?:-[\w-]+)?)$/.test(decl.prop)) ++stat.skins
    })
  } catch (error) { cssWarnings.push({ file, block, error: error.message }) }
  cssSources.push(stat)
}
for (const [file, data] of vue) data.descriptor.styles.forEach((block, index)=>css(file, index+1, block.scoped ? 'scoped' : 'global SFC', block.content))
for (const file of srcFiles.filter(x=>x.endsWith('.css'))) css(file, 1, 'global CSS', source.get(file))
const templateSources = componentFiles.map(file => ({ file, module: moduleOf(file), memberships: memberships.get(file), ...tagCounts(file) }))
const totals = { rows: rows.size, byKind: {}, byPackage: {}, browser: 0, routes: routes.length, redirects: redirects.length, css: {}, native: {}, ep: {}, byModule: {} }
for (const row of rows.values()) {
  tally(totals.byKind, row.kind); tally(totals.byPackage, row.package)
  if (row.evidence.length) ++totals.browser
}
for (const row of cssSources) {
  const module = totals.byModule[row.module] ??= { css:{},native:{},ep:{},inlineStyles:0,candidateClasses:0 }
  for (const [key,value] of Object.entries(row)) if (typeof value === 'number' && key !== 'block') {
    tally(totals.css,key,value); tally(module.css,key,value)
  }
}
for (const row of templateSources) {
  const module = totals.byModule[row.module] ??= { css:{},native:{},ep:{},inlineStyles:0,candidateClasses:0 }
  for (const key of ['native','ep']) for (const [tag,count] of Object.entries(row[key])) {
    tally(totals[key],tag,count); tally(module[key],tag,count)
  }
  module.inlineStyles += row.inlineStyles
  module.candidateClasses += Object.values(row.candidateClasses).reduce((a,b)=>a+b,0)
}
const unmapped = templateSources.filter(row => !row.memberships.length && row.file !== 'src/App.vue').map(row => ({
  file: row.file, importedBy: [...imports].filter(([,list])=>list.some(x=>x.target===row.file)).map(([file])=>file)
}))
const coverage = new Map()
totals.byCoverageType = {}
for (const row of rows.values()) {
  tally(totals.byCoverageType, row.coverageType)
  if (!coverage.has(row.surface)) coverage.set(row.surface, { surface: row.surface, entries: [], browserEntries: [] })
  const group = coverage.get(row.surface)
  group.entries.push(row.id)
  if (row.evidence.length) group.browserEntries.push(row.id)
}
const surfaces = [...coverage.values()]
totals.sourceSurfaceKeys = surfaces.length
totals.browserSurfaceKeys = surfaces.filter(group => group.browserEntries.length).length
const staleEvidence = Object.keys(evidence).filter(id=>!rows.has(id))
if (staleEvidence.length) throw new Error('Unknown evidence entry: ' + staleEvidence.join(', '))
for (const [id, records] of Object.entries(evidence)) {
  for (const record of records) {
    if (!existsSync(join(root, record.file))) throw new Error(`Missing evidence for ${id}: ${record.file}`)
  }
}
const handoffs = Object.fromEntries([...Object.keys(totals.byPackage), 'S4'].flatMap(phase => {
  const file = `docs/ctms-element-plus-${phase.toLowerCase()}-dev-check.md`
  return existsSync(join(root, file)) ? [[phase, file]] : []
}))
const output = { totals, routes, redirects, baseStyles, handoffs, parseWarnings, cssWarnings, unmapped, rows: [...rows.values()], surfaces, cssSources, templateSources }
const file = 'docs/ctms-element-plus-page-ledger.json'
const payload = JSON.stringify(output,null,2) + '\n'
if (process.argv.includes('--check')) {
  if (read(file) !== payload) throw new Error('Ledger differs; regenerate and review entries')
} else writeFileSync(join(root,file),payload)
console.log(JSON.stringify({ file, rows: totals.rows, routes: totals.routes, redirects: totals.redirects, byKind: totals.byKind, byPackage: totals.byPackage, byCoverageType: totals.byCoverageType, sourceSurfaceKeys: totals.sourceSurfaceKeys, browser: totals.browser, browserSurfaceKeys: totals.browserSurfaceKeys, unmapped: unmapped.length, parseWarnings, cssWarnings, css: totals.css, native: totals.native }, null, 2))
