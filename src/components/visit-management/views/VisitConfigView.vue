<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { visitConfigScope, matchesVisitConfigScope, isActiveVisitConfigScope, visitConfigSnapshot, nextVisitConfigId } from '../../../utils/visitConfigScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Upload } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import VisitVersionDialog from '../dialogs/VisitVersionDialog.vue'
import VisitPlanImportDialog from '../dialogs/VisitPlanImportDialog.vue'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const props = defineProps({ available: { type: Boolean, default: true } })

const {
  projectVersions, projectGroups, windowRules, projectActivities,
  versions, groups, schedules, activities, currentVersion, currentProject, workspaceProjectNo, validScope
} = useVisitManagement()

const route = useRoute()
const router = useRouter()
function scrollConfigHorizontally(event, distance) {
  const wrapper = event.currentTarget
  const target = wrapper.querySelector('.el-table__body-wrapper .el-scrollbar__wrap') || wrapper
  target.scrollBy({ left: distance })
}
const { role } = useRoleManagement()
const versionOpen = computed(() => route.query.detail === 'visit-version')
const versionAllowed = computed(() => props.available && validScope.value && keepItem(role.value, 'visit', { key: 'config' }, visitMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('visit.config.edit'))
const versionEditorMounted = ref(false)
const versionRole = ref('')
const versionCurrent = computed(() => versionAllowed.value && versionEditorMounted.value && versionRole.value === role.value)
watch([versionOpen, versionAllowed], ([open, allowed]) => {
  if (!open) { versionEditorMounted.value = false; versionRole.value = '' }
  else if (allowed && !versionEditorMounted.value) { versionEditorMounted.value = true; versionRole.value = role.value }
}, { immediate: true, flush: 'sync' })
function openVersion() { if (versionAllowed.value) router.push({ query: { ...route.query, detail: 'visit-version' } }) }
function closeVersion() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
/** 方案导入（EDC 方案骨架 + HIS 院内内容，在 CTMS 组装） */
const importOpen = computed(() => route.query.detail === 'visit-plan-import')
const importEditorMounted = ref(false)
const importRole = ref('')
const importCurrent = computed(() => versionAllowed.value && importEditorMounted.value && importRole.value === role.value)
watch([importOpen, versionAllowed], ([open, allowed]) => {
  if (!open) { importEditorMounted.value = false; importRole.value = '' }
  else if (allowed && !importEditorMounted.value) { importEditorMounted.value = true; importRole.value = role.value }
}, { immediate: true, flush: 'sync' })
function openImport() { if (versionAllowed.value) router.push({ query: { ...route.query, detail: 'visit-plan-import' } }) }

/** 每个版本下挂了多少访视组 / 规则 / 活动项，用于判断能否安全下线 */
const statOf = v => ({
  groups: projectGroups.value.filter(g => g.version === v.version).length,
  rules: schedules.value.filter(s => s.projectNo === v.projectNo && s.version === v.version).length,
  activities: activities.value.filter(a => a.projectNo === v.projectNo && a.version === v.version).length
})

const versionRows = computed(() => projectVersions.value.map(v => ({ ...v, ...statOf(v) })))

/**
 * 配置树：版本 → 访视组 → 访视（目标日 / 时间窗）→ 活动项
 *
 * **这是本页唯一的维护入口** —— 每个节点上都带新增 / 编辑 / 删除操作。
 * 之前这里是只读的，维护还得去「版本配置」「维护访视组」「时间窗规则」「访视活动项」
 * 四个入口，信息重叠、能力不一，用户分不清哪个能改。
 * 「版本配置」弹窗只保留一个职责：按快照机制**发布新版本**。
 */
const configTree = computed(() => {
  const ver = currentVersion.value || '—'
  let seq = 0
  const children = projectGroups.value
    .filter(g => g.version === ver)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(g => ({
      id: 'g-' + g.id,
      rawId: g.id,
      type: 'group',
      label: g.name,
      order: g.order,
      remark: g.remark,
      children: windowRules.value
        .filter(s => s.group === g.name)
        .map(s => ({
          id: 'v-' + s.id,
          rawId: s.id,
          type: 'visit',
          label: s.visit,
          targetDay: s.targetDay,
          windowBefore: s.windowBefore,
          windowAfter: s.windowAfter,
          remark: s.remark,
          group: g.name,
          children: projectActivities.value
            .filter(a => a.version === ver && a.group === g.name && a.visit === s.visit)
            .map(a => ({
              id: 'a-' + a.id,
              rawId: a.id,
              type: 'activity',
              label: a.name,
              code: a.code,
              required: a.required,
              group: g.name,
              visit: s.visit
            }))
        }))
    }))
  return { id: 'root', type: 'version', label: ver, children }
})

/** 树上各层统计 */
const treeStat = computed(() => {
  const root = configTree.value
  const groups = root.children.length
  const visits = root.children.reduce((n, g) => n + g.children.length, 0)
  const acts = root.children.reduce((n, g) => n + g.children.reduce((m, v) => m + v.children.length, 0), 0)
  return { groups, visits, acts }
})

/* ---------------- 节点维护（新增 / 编辑 / 删除） ---------------- */
const editVisible = ref(false)
const editType = ref('group')      // group | visit | activity
const editForm = ref({})
const editCtx = ref({})            // { group, visit }
const editScope = ref(null)
let editSnapshot = '', editRole = ''
const { markBaseline: markEditBaseline, close: closeEdit } = useFormLeaveGuard(() => editForm.value, () => editVisible.value, () => { editVisible.value = false })
const editorCurrent = computed(() => editVisible.value && scopeActive(editScope.value) && role.value === editRole && configSnapshot(editScope.value) === editSnapshot)
function configSnapshot(scope) { return visitConfigSnapshot(scope, groups.value, schedules.value, activities.value) }
function beginEdit() {
  const scope = visitConfigScope(pid(), ver())
  if (!scopeActive(scope)) return ElMessage.warning('当前项目或版本不可用')
  editScope.value = scope; editSnapshot = configSnapshot(scope); editRole = role.value
  markEditBaseline(); editVisible.value = true
}
const scopeActive = scope => isActiveVisitConfigScope(scope, pid(), ver(), versionAllowed.value)
const inScope = (row, scope = visitConfigScope(pid(), ver())) => matchesVisitConfigScope(row, scope)
const EDIT_TITLE = { group: '访视组', visit: '访视节点', activity: '活动项' }

/** 视图切换：树形（维护）/ 表格（预览全貌） */
const viewMode = ref('tree')

/** 表格预览：把配置树摊平成「访视 × 活动项」明细 */
const previewRows = computed(() => {
  const out = []
  /**
   * 🔴 根节点是 `version`，必须先展开它的 children 再往下走。
   *    之前漏了这一支，版本节点被当成活动项推了一条（表里只出现一行 V2.0），
   *    下面的分组/访视一个都没遍历到 ✗
   */
  const walk = (node, group, visit) => {
    if (!node) return
    if (node.type === 'version') (node.children || []).forEach(c => walk(c, group, visit))
    else if (node.type === 'group') (node.children || []).forEach(c => walk(c, node.label, ''))
    else if (node.type === 'visit') (node.children || []).forEach(c => walk(c, group, node.label))
    else out.push({ group, visit, ...node })
  }
  walk(configTree.value, '', '')
  return out
})

/* ---- 活动项拷贝：把某个访视的活动项整体复制到另一个访视 ---- */
const copyVisible = ref(false)
const copyTarget = ref(null)
const copySource = ref('')
let copySnapshot = '', copyRole = ''
const { markBaseline: markCopyBaseline, close: closeCopy } = useFormLeaveGuard(() => copySource.value, () => copyVisible.value, () => { copyVisible.value = false })
const copyCurrent = computed(() => copyVisible.value && !!copyTarget.value && scopeActive(copyTarget.value.scope) && role.value === copyRole && configSnapshot(copyTarget.value.scope) === copySnapshot)
/** 可选来源：当前版本下所有「访视组 · 访视」 */
const copyOptions = computed(() => previewRows.value
  .map(r => ({ value: `${r.group}||${r.visit}`, label: `${r.group} · ${r.visit}` }))
  .filter((o, i, arr) => arr.findIndex(x => x.value === o.value) === i))

function openCopyActivities(node) {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  copyTarget.value = { group: node.group, visit: node.label, scope: visitConfigScope(pid(), ver()) }
  if (!scopeActive(copyTarget.value.scope)) return ElMessage.warning('当前项目或版本不可用')
  copySnapshot = configSnapshot(copyTarget.value.scope); copyRole = role.value
  copySource.value = ''
  markCopyBaseline()
  copyVisible.value = true
}

function doCopy() {
  const t = copyTarget.value
  if (!t || !scopeActive(t.scope) || role.value !== copyRole || configSnapshot(t.scope) !== copySnapshot) return ElMessage.warning('项目、权限或配置已变化，请重新选择')
  if (schedules.value.filter(row => inScope(row, t.scope) && row.group === t.group && row.visit === t.visit).length !== 1) return ElMessage.warning('目标访视不存在或不唯一')
  if (!copySource.value) return ElMessage.warning('请选择要拷贝的来源访视')
  const [sg, sv] = copySource.value.split('||')
  if (sg === t.group && sv === t.visit) return ElMessage.warning('来源与目标不能是同一个访视')
  if (schedules.value.filter(row => inScope(row, t.scope) && row.group === sg && row.visit === sv).length !== 1) return ElMessage.warning('来源访视不存在或不唯一')
  const src = activities.value.filter(a => inScope(a, t.scope) && a.group === sg && a.visit === sv)
  if (!src.length) return ElMessage.warning('来源访视没有活动项可拷贝')
  src.forEach(a => {
    activities.value.push({
      ...a,
      id: nextVisitConfigId(activities.value),
      projectNo: pid(),
      version: ver(),
      group: t.group,
      visit: t.visit
    })
  })
  copyVisible.value = false
  ElMessage.success(`已从「${sg} · ${sv}」拷贝 ${src.length} 个活动项到「${t.visit}」`)
}

const ver = () => currentVersion.value
const pid = () => workspaceProjectNo.value

function openAddGroup() {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  editType.value = 'group'
  editCtx.value = {}
  editForm.value = { name: '', order: projectGroups.value.filter(g => g.version === ver()).length + 1, remark: '' }
  beginEdit()
}
function openEditGroup(node) {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  editType.value = 'group'
  editCtx.value = {}
  editForm.value = { id: node.rawId, name: node.label, order: node.order, remark: node.remark }
  beginEdit()
}
function openAddVisit(groupName) {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  editType.value = 'visit'
  editCtx.value = { group: groupName }
  editForm.value = { visit: '', targetDay: 'D0', windowBefore: 0, windowAfter: 0, remark: '' }
  beginEdit()
}
function openEditVisit(node) {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  editType.value = 'visit'
  editCtx.value = { group: node.group }
  editForm.value = {
    id: node.rawId, visit: node.label, targetDay: node.targetDay,
    windowBefore: node.windowBefore, windowAfter: node.windowAfter, remark: node.remark
  }
  beginEdit()
}
/**
 * 目标日规整
 *
 * 允许的书写差异自动纠正：小写 d、空格、各种破折号、纯数字（补 D）。
 * 无法识别的原样返回，交给校验给出提示 —— 不能让 `d0` / `第0天` 这类值
 * 静默存进去，引擎按 D<n> 解析取不到值，要到执行层才暴露。
 */
function normalizeTargetDay(raw) {
  let t = String(raw || '').trim().replace(/\s+/g, '')
  if (!t) return ''
  t = t.replace(/^d/i, 'D')                 // d0 → D0
  t = t.replace(/(\d)[–—−-](?=D)/gi, '$1~')  // D1-D8 → D1~D8（只在后面跟 D 时才当分隔符，否则会吃掉 D-14 的负号）
  t = t.replace(/^D?(\d)/, 'D$1')           // 1 → D1
  t = t.replace(/~(\d)/g, '~D$1')           // D1~8 → D1~D8（全局替换，否则只改第一处）
  return t
}

/** 目标日格式：D<n> 或 D<n>~D<m>（n/m 可带负号） */
const TARGET_DAY_RE = /^D-?\d+(~D-?\d+)?$/

/** 返回错误提示；通过则返回空串 */
function targetDayError(raw) {
  const t = normalizeTargetDay(raw)
  if (!t) return '请填写目标日'
  if (!TARGET_DAY_RE.test(t)) return '目标日格式应为 D0 / D1 / D-14~D-1（D 后为相对基线天数，区间用 ~ 连接）'
  const m = t.match(/^D(-?\d+)~D(-?\d+)$/)
  if (m && Number(m[1]) > Number(m[2])) return `区间起始日不能晚于结束日（当前 ${t}）`
  return ''
}

function openAddActivity(groupName, visitName) {
  if (!versionAllowed.value || editVisible.value || copyVisible.value) return
  editType.value = 'activity'
  editCtx.value = { group: groupName, visit: visitName }
  editForm.value = { name: '', code: '', required: true }
  beginEdit()
}

function submitEdit() {
  if (!scopeActive(editScope.value) || role.value !== editRole || configSnapshot(editScope.value) !== editSnapshot) return ElMessage.warning('项目、权限或配置已变化，请重新打开编辑')
  const f = editForm.value
  if (editType.value === 'group') {
    if (!f.name || !f.name.trim()) return ElMessage.warning('请填写访视组名称')
    if (groups.value.some(row => inScope(row, editScope.value) && row.name === f.name.trim() && row.id !== f.id)) return ElMessage.warning('该访视组名称已存在')
    if (f.id) {
      const matches = groups.value.filter(x => x.id === f.id && inScope(x, editScope.value))
      const t = matches.length === 1 ? matches[0] : null
      if (!t || groups.value.filter(x => inScope(x, editScope.value) && x.name === t.name).length !== 1) return ElMessage.warning('访视组不存在或不唯一')
      const oldName = t.name
      Object.assign(t, { name: f.name.trim(), order: Number(f.order) || t.order, remark: f.remark })
      if (oldName !== t.name) {
        schedules.value.forEach(s => { if (inScope(s, editScope.value) && s.group === oldName) s.group = t.name })
        activities.value.forEach(a => { if (inScope(a, editScope.value) && a.group === oldName) a.group = t.name })
      }
      ElMessage.success('访视组已更新')
    } else {
      groups.value.push({
        id: nextVisitConfigId(groups.value), projectNo: pid(), version: ver(),
        name: f.name.trim(), order: Number(f.order) || groups.value.length + 1, remark: f.remark
      })
      ElMessage.success('访视组已新增')
    }
  } else if (editType.value === 'visit') {
    if (!f.visit || !f.visit.trim()) return ElMessage.warning('请填写访视名称')
    const dayErr = targetDayError(f.targetDay)
    if (dayErr) return ElMessage.warning(dayErr)
    f.targetDay = normalizeTargetDay(f.targetDay)
    const g = editCtx.value.group
    if (groups.value.filter(row => inScope(row, editScope.value) && row.name === g).length !== 1) return ElMessage.warning('所属访视组不存在或不唯一')
    if (schedules.value.some(row => inScope(row, editScope.value) && row.group === g && row.visit === f.visit.trim() && row.id !== f.id)) return ElMessage.warning('该访视组下已存在同名节点')
    if (f.id) {
      const matches = schedules.value.filter(x => x.id === f.id && inScope(x, editScope.value))
      const t = matches.length === 1 ? matches[0] : null
      if (!t || t.group !== g || schedules.value.filter(x => inScope(x, editScope.value) && x.group === g && x.visit === t.visit).length !== 1) return ElMessage.warning('访视节点不存在或不唯一')
      const oldVisit = t.visit
      Object.assign(t, {
        visit: f.visit.trim(), targetDay: f.targetDay,
        windowBefore: Number(f.windowBefore) || 0, windowAfter: Number(f.windowAfter) || 0, remark: f.remark
      })
      if (oldVisit !== t.visit) {
        activities.value.forEach(a => { if (inScope(a, editScope.value) && a.group === g && a.visit === oldVisit) a.visit = t.visit })
      }
      ElMessage.success('访视节点已更新')
    } else {
      schedules.value.push({
        id: nextVisitConfigId(schedules.value), projectNo: pid(), version: ver(), group: g,
        visit: f.visit.trim(), targetDay: f.targetDay,
        windowBefore: Number(f.windowBefore) || 0, windowAfter: Number(f.windowAfter) || 0, remark: f.remark
      })
      ElMessage.success('访视节点已新增')
    }
  } else {
    if (!f.name || !f.name.trim()) return ElMessage.warning('请填写活动项名称')
    const { group, visit } = editCtx.value
    if (schedules.value.filter(row => inScope(row, editScope.value) && row.group === group && row.visit === visit).length !== 1) return ElMessage.warning('所属访视节点不存在或不唯一')
    activities.value.push({
      id: nextVisitConfigId(activities.value), projectNo: pid(), version: ver(), group, visit,
      name: f.name.trim(), code: (f.code || '').trim() || 'ACT', required: !!f.required
    })
    ElMessage.success('活动项已新增')
  }
  editVisible.value = false
}

async function removeGroup(node) {
  const scope = visitConfigScope(pid(), ver())
  if (!scopeActive(scope)) return ElMessage.warning('当前项目、版本或角色无权编辑')
  const snapshot = configSnapshot(scope), openedRole = role.value
  const visits = node.children.length
  const acts = node.children.reduce((n, v) => n + v.children.length, 0)
  try {
    await ElMessageBox.confirm(
      `删除访视组「${node.label}」将同时删除其下的 ${visits} 条访视与 ${acts} 个活动项，确认删除？`,
      '删除访视组', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!scopeActive(scope) || role.value !== openedRole || configSnapshot(scope) !== snapshot || groups.value.filter(x => x.id === node.rawId && inScope(x, scope)).length !== 1 || groups.value.filter(x => x.name === node.label && inScope(x, scope)).length !== 1 || !groups.value.some(x => x.id === node.rawId && x.name === node.label && inScope(x, scope))) return ElMessage.warning('项目、权限或访视组已变化')
  const name = node.label
  groups.value = groups.value.filter(x => !(x.id === node.rawId && inScope(x, scope)))
  schedules.value = schedules.value.filter(x => !(inScope(x, scope) && x.group === name))
  activities.value = activities.value.filter(x => !(inScope(x, scope) && x.group === name))
  ElMessage.success('访视组及其下级配置已删除')
}

async function removeVisit(node) {
  const scope = visitConfigScope(pid(), ver())
  if (!scopeActive(scope)) return ElMessage.warning('当前项目、版本或角色无权编辑')
  const snapshot = configSnapshot(scope), openedRole = role.value
  const acts = node.children.length
  try {
    await ElMessageBox.confirm(
      `删除访视「${node.label}」将同时删除其下 ${acts} 个活动项，确认删除？`,
      '删除访视节点', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!scopeActive(scope) || role.value !== openedRole || configSnapshot(scope) !== snapshot || schedules.value.filter(x => x.id === node.rawId && inScope(x, scope)).length !== 1 || schedules.value.filter(x => inScope(x, scope) && x.group === node.group && x.visit === node.label).length !== 1 || !schedules.value.some(x => x.id === node.rawId && inScope(x, scope) && x.group === node.group && x.visit === node.label)) return ElMessage.warning('项目、权限或访视节点已变化')
  schedules.value = schedules.value.filter(x => !(x.id === node.rawId && inScope(x, scope)))
  activities.value = activities.value.filter(x => !(inScope(x, scope) && x.group === node.group && x.visit === node.label))
  ElMessage.success('访视节点及其活动项已删除')
}

async function removeActivity(node) {
  const scope = visitConfigScope(pid(), ver())
  if (!scopeActive(scope)) return ElMessage.warning('当前项目、版本或角色无权编辑')
  const snapshot = configSnapshot(scope), openedRole = role.value
  try {
    await ElMessageBox.confirm(`确认删除活动项「${node.label}」？`, '删除活动项', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  if (!scopeActive(scope) || role.value !== openedRole || configSnapshot(scope) !== snapshot || activities.value.filter(x => x.id === node.rawId && inScope(x, scope)).length !== 1) return ElMessage.warning('项目、权限或活动项已变化')
  activities.value = activities.value.filter(x => !(x.id === node.rawId && inScope(x, scope)))
  ElMessage.success('活动项已删除')
}

function applyUpdates(payload) {
  if (!versionCurrent.value || payload.projectNo !== workspaceProjectNo.value) return ElMessage.warning('项目或角色已变化，请恢复原上下文')
  versions.value = payload.versions
  groups.value = payload.groups
  schedules.value = payload.schedules
  activities.value = payload.activities
  closeVersion()
}

</script>

<template>
  <div class="visit-config-root">
  <PageFrame v-show="!versionOpen && !importOpen" class="management-table-wrap visit-config-view">
    <PageHeader title="访视配置" />
    <el-alert v-if="editVisible && !editorCurrent" title="项目、角色、版本或配置已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="closeEdit()">放弃草稿</el-button></el-alert>
    <el-alert v-if="copyVisible && !copyCurrent" title="项目、角色、版本或配置已变化，拷贝选择已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="closeCopy()">放弃选择</el-button></el-alert>
    <div class="vcfg-note">
      访视配置随<b>方案版本</b>管理：每次方案修订（时间窗、访视组、活动项变化）应发布新版本，
      在跑试验参与者仍按<b>入组时的版本</b>判定，避免口径被中途改动。当前生效版本
      <b>{{ currentVersion || '—' }}</b>。
    </div>

    <div class="vcfg-split">
      <!-- 左：方案版本 -->
      <div class="panel vcfg-panel vcfg-col-left">
        <div class="vcfg-panel-head">
          <strong>方案版本</strong>
          <span>共 {{ versionRows.length }} 个</span>
          <el-button v-if="versionAllowed" size="small" type="primary" :icon="Plus" style="margin-left:auto" @click="openVersion">发布</el-button>
        </div>
        <div class="vcfg-versions">
          <div
            v-for="v in versionRows"
            :key="v.version"
            class="vcfg-version-item"
            :class="{ on: v.status === '当前版本' }"
          >
            <div class="vcfg-version-head">
              <b>{{ v.version }}</b>
              <el-tag :type="v.status === '当前版本' ? 'success' : 'info'" effect="plain" size="small">{{ v.status }}</el-tag>
            </div>
            <div class="vcfg-version-meta">{{ v.publishedAt }} · 来源 {{ v.sourceVersion || '—' }}</div>
            <div class="vcfg-version-stat">
              <span>组 {{ v.groups }}</span><span>访视 {{ v.rules }}</span><span>活动 {{ v.activities }}</span>
            </div>
            <div v-if="v.remark" class="vcfg-version-remark">{{ v.remark }}</div>
          </div>
        </div>
      </div>

      <!-- 右：配置树（唯一的维护入口） -->
      <div class="panel vcfg-panel vcfg-col-right">
      <div class="vcfg-panel-head">
        <strong>访视方案配置</strong>
        <span>
          {{ currentVersion || '—' }} ·
          {{ treeStat.groups }} 个访视组 · {{ treeStat.visits }} 条访视 · {{ treeStat.acts }} 个活动项
        </span>
        <div class="vcfg-head-actions">
          <el-radio-group v-model="viewMode" size="small" style="margin-right:8px">
            <el-radio-button value="tree">树形维护</el-radio-button>
            <el-radio-button value="table">表格预览</el-radio-button>
          </el-radio-group>
          <el-button v-if="versionAllowed" size="small" :icon="Upload" @click="openImport">方案导入</el-button>
          <el-button v-if="versionAllowed" size="small" :icon="Plus" @click="openAddGroup">新增访视组</el-button>
        </div>
      </div>
      <!-- 表格预览：一眼看全「哪条访视做哪些活动项」 -->
      <TableScrollRegion v-if="viewMode === 'table'" class="vcfg-tree-wrap" label="访视配置表">
        <el-table data-ctms-table-id="08dc83f9-1" :data="previewRows" border stripe size="small" class="project-display-table">
          <el-table-column prop="group" label="访视组" width="130" />
          <el-table-column prop="visit" label="访视" width="150" />
          <el-table-column prop="code" label="代码" width="100" />
          <el-table-column prop="label" label="活动项" min-width="200" />
          <el-table-column label="必做" width="80" align="center">
            <template #default="s"><el-tag v-if="s.row.required" type="warning" effect="plain" size="small">必做</el-tag><span v-else>—</span></template>
          </el-table-column>
        </el-table>
      </TableScrollRegion>

      <div v-else class="vcfg-tree-wrap" tabindex="0" aria-label="访视配置树，左右滚动查看更多操作" @keydown.left.self.prevent="scrollConfigHorizontally($event, -100)" @keydown.right.self.prevent="scrollConfigHorizontally($event, 100)">
        <el-tree
          :data="[configTree]"
          :props="{ label: 'label', children: 'children' }"
          node-key="id"
          default-expand-all
          :expand-on-click-node="false"
          empty-text="当前版本暂无配置"
        >
          <template #default="{ data }">
            <span class="vcfg-node" :class="`is-${data.type}`">
              <template v-if="data.type === 'version'">
                <b>{{ data.label }}</b>
                <em>当前生效版本</em>
              </template>

              <template v-else-if="data.type === 'group'">
                <span class="vcfg-node-idx">{{ data.order }}</span>
                <b>{{ data.label }}</b>
                <em>{{ data.remark }}</em>
                <span v-if="versionAllowed" class="vcfg-ops">
                  <el-button link type="primary" size="small" :aria-label="`在访视组 ${data.label} 中新增访视`" @click.stop="openAddVisit(data.label)">+ 访视</el-button>
                  <el-button link type="primary" size="small" :aria-label="`编辑访视组 ${data.label}`" @click.stop="openEditGroup(data)">编辑</el-button>
                  <el-button link type="danger" size="small" :aria-label="`删除访视组 ${data.label}`" @click.stop="removeGroup(data)">删除</el-button>
                </span>
              </template>

              <template v-else-if="data.type === 'visit'">
                <b>{{ data.label }}</b>
                <span class="vcfg-tag day">{{ data.targetDay }}</span>
                <span class="vcfg-tag win">时间窗 -{{ data.windowBefore }} / +{{ data.windowAfter }} 天</span>
                <em>{{ data.remark }}</em>
                <span v-if="versionAllowed" class="vcfg-ops">
                  <el-button link type="primary" size="small" :aria-label="`在 ${data.group} 的 ${data.label} 中新增活动项`" @click.stop="openAddActivity(data.group, data.label)">+ 活动项</el-button>
                  <el-button link type="primary" size="small" :aria-label="`向 ${data.group} 的 ${data.label} 拷贝活动项`" @click.stop="openCopyActivities(data)">拷贝活动项</el-button>
                  <el-button link type="primary" size="small" :aria-label="`编辑 ${data.group} 的访视 ${data.label}`" @click.stop="openEditVisit(data)">编辑</el-button>
                  <el-button link type="danger" size="small" :aria-label="`删除 ${data.group} 的访视 ${data.label}`" @click.stop="removeVisit(data)">删除</el-button>
                </span>
              </template>

              <template v-else>
                <span class="vcfg-code">{{ data.code }}</span>
                <span>{{ data.label }}</span>
                <span v-if="data.required" class="vcfg-tag req">必做</span>
                <span v-if="versionAllowed" class="vcfg-ops">
                  <el-button link type="danger" size="small" :aria-label="`删除 ${data.group} 的 ${data.visit} 活动项 ${data.label}`" @click.stop="removeActivity(data)">删除</el-button>
                </span>
              </template>
            </span>
          </template>
        </el-tree>
      </div>
    </div>

    </div>

    <!-- 活动项拷贝 -->
    <el-dialog :model-value="copyCurrent" @update:model-value="value => { if (copyCurrent) copyVisible = value }" :before-close="closeCopy" title="拷贝活动项" width="520px" destroy-on-close>
      <el-form label-width="96px">
        <el-form-item label="目标访视">
          <el-input :model-value="copyTarget ? `${copyTarget.group} · ${copyTarget.visit}` : ''" disabled />
        </el-form-item>
        <el-form-item label="来源访视" required>
          <el-select v-model="copySource" filterable placeholder="选择要复制活动项的访视" style="width:100%">
            <el-option v-for="o in copyOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <div class="vcfg-tip">把来源访视的全部活动项复制到目标访视，已存在的不会去重（按需再删）</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="closeCopy">取消</el-button>
        <el-button type="primary" @click="doCopy">拷贝</el-button>
      </template>
    </el-dialog>

    <!-- 节点编辑弹窗（访视组 / 访视 / 活动项） -->
    <el-dialog :model-value="editorCurrent" :before-close="closeEdit" @update:model-value="value => { if (editorCurrent) editVisible = value }" :title="`${editForm.id ? '编辑' : '新增'}${EDIT_TITLE[editType]}`" width="520px" destroy-on-close>
      <el-form label-width="96px">
        <template v-if="editType === 'group'">
          <el-form-item label="访视组名称" required>
            <el-input v-model="editForm.name" placeholder="如：筛选/基线、治疗期" />
          </el-form-item>
          <el-form-item label="顺序">
            <el-input-number v-model="editForm.order" :min="1" :max="99" style="width:100%" />
          </el-form-item>
          <el-form-item label="说明">
            <el-input v-model="editForm.remark" placeholder="如：筛选期与基线活动" />
          </el-form-item>
        </template>

        <template v-else-if="editType === 'visit'">
          <el-form-item label="所属访视组">
            <el-input :model-value="editCtx.group" disabled />
          </el-form-item>
          <el-form-item label="访视名称" required>
            <el-input v-model="editForm.visit" placeholder="如：筛选访视、C1D1" />
          </el-form-item>
          <el-form-item label="目标日" required>
            <el-input
              v-model="editForm.targetDay"
              placeholder="如：D0 / D1 / D-14~D-1"
              @blur="editForm.targetDay = normalizeTargetDay(editForm.targetDay)"
            />
            <div class="vcfg-tip">D 后为相对基线（D0）的天数，可用 ~ 表示区间，如 D-14~D-1</div>
          </el-form-item>
          <el-form-item label="允许时间窗">
            <div class="vcfg-window">
              <div class="vcfg-window-part"><span>前</span><el-input-number v-model="editForm.windowBefore" aria-label="允许提前天数" :min="0" :max="60" /><span>天</span></div>
              <div class="vcfg-window-part"><span>后</span><el-input-number v-model="editForm.windowAfter" aria-label="允许延后天数" :min="0" :max="60" /><span>天</span></div>
            </div>
          </el-form-item>
          <el-form-item label="说明">
            <el-input v-model="editForm.remark" placeholder="如：首次给药" />
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item label="所属访视">
            <el-input :model-value="`${editCtx.group} · ${editCtx.visit}`" disabled />
          </el-form-item>
          <el-form-item label="活动项名称" required>
            <el-input v-model="editForm.name" placeholder="如：生命体征、实验室检查" />
          </el-form-item>
          <el-form-item label="活动编码">
            <el-input v-model="editForm.code" placeholder="如：VS、LB、ICF" />
          </el-form-item>
          <el-form-item label="是否必做">
            <el-switch v-model="editForm.required" active-text="必做" inactive-text="选做" />
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="closeEdit()">取消</el-button>
        <el-button type="primary" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- EDC 方案骨架 + HIS 院内内容 → 在 CTMS 组装 -->
  </PageFrame>
  <VisitPlanImportDialog v-if="importOpen && importEditorMounted" v-show="importCurrent" :inert="!importCurrent || undefined" @close="closeVersion" />
  <section v-if="importOpen && !importCurrent" class="subject-detail-container"><el-button link type="primary" @click="closeVersion">← 返回访视配置</el-button><el-empty :description="importEditorMounted ? '项目或角色已变化，导入选择已保留；恢复原上下文后可继续。' : '当前项目无法确认或当前角色无权导入访视方案'" /></section>
  <VisitVersionDialog v-if="versionOpen && versionEditorMounted" v-show="versionCurrent" :allowed="versionCurrent" :versions="versions" :groups="groups" :schedules="schedules" :activities="activities" :project="currentProject" @close="closeVersion" @publish="applyUpdates" />
  <section v-if="versionOpen && !versionCurrent" class="subject-detail-container"><el-button link type="primary" @click="closeVersion">← 返回访视配置</el-button><el-empty :description="versionEditorMounted ? '项目或角色已变化，版本草稿已保留；恢复原上下文后可继续。' : '当前项目无法确认或当前角色无权配置访视版本'" /></section>
  </div>
</template>

<style scoped>
.visit-config-root { height: 100%; min-height: 0; }
.visit-config-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.vcfg-note {
  padding: 11px 13px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
/* 左右布局：左侧版本列表（窄、可滚动），右侧配置树（宽、主工作区） */
.vcfg-split { display: grid; grid-template-columns: 274px 1fr; gap: 12px; flex: 1; min-height: 0; }
.vcfg-col-left, .vcfg-col-right { display: flex; flex-direction: column; min-height: 0; }
.vcfg-panel { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }

/* 版本列表 */
.vcfg-versions { padding: 8px; overflow: auto; display: flex; flex-direction: column; gap: 8px; }
.vcfg-version-item {
  padding: 9px 11px; border-radius: 6px;
  background: #f7f7f8; border: 1px solid #e9ecf1;
}
.vcfg-version-item.on { background: #f0f6ff; border-color: #b8cdf5; }
.vcfg-version-head { display: flex; align-items: center; gap: 8px; }
.vcfg-version-head b { font-size: var(--ctms-fs-section-title); line-height: 24px; color: #24242d; }
.vcfg-version-meta { margin-top: 4px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vcfg-version-stat { display: flex; gap: 10px; margin-top: 5px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #6b7785; }
.vcfg-version-remark { margin-top: 5px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.vcfg-panel-head {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 13px; border-bottom: 1px solid #e6e6e7;
}
.vcfg-panel-head strong { font-size: 13px; }
.vcfg-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vcfg-head-actions { margin-left: auto; display: flex; gap: 8px; }
.vcfg-mini { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #6b7785; }

/* ---------- 配置树 ---------- */
.vcfg-tree-wrap { padding: 8px 12px 12px; min-height: 0; flex: 1; overflow: auto; }
.vcfg-tree-wrap :deep(.el-tree), .vcfg-tree-wrap :deep(.el-tree-node__content) { min-width: max-content; }
.vcfg-tree-wrap :deep(.el-tree-node__content) { height: 32px; }
.vcfg-node { display: inline-flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.vcfg-node b { font-weight: 500; color: #24242d; }
.vcfg-node em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vcfg-node.is-version b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #185FA5; }
.vcfg-node-idx {
  display: inline-flex; align-items: center; justify-content: center;
  width: 17px; height: 17px; border-radius: 50%;
  background: #f0f6ff; color: #378ADD; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 500;
}
.vcfg-code {
  display: inline-block; min-width: 38px; text-align: center;
  padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  background: #f1efe8; color: #5f5e5a;
}
.vcfg-tag { padding: 1px 6px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.vcfg-tag.day { background: #f0f6ff; color: #185FA5; }
.vcfg-tag.win { background: #f1efe8; color: #5f5e5a; }
.vcfg-tag.req { background: #fcebeb; color: #a01838; }
.vcfg-ops { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; opacity: 1; transition: opacity .15s; }
.vcfg-node:hover .vcfg-ops,
.el-tree-node__content:hover .vcfg-ops { opacity: 1; }
.vcfg-tip { margin-top: 3px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.vcfg-window { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.vcfg-window-part { display: inline-flex; align-items: center; gap: 6px; }
.vcfg-window span { font-size: 12px; color: var(--ctms-text-2); }
.vcfg-window :deep(.el-input-number) { width: 120px; }
@media (max-width: 1024px) {
  .visit-config-view { overflow: auto; }
  .vcfg-split { grid-template-columns: minmax(0, 1fr); flex: none; }
  .vcfg-panel-head, .vcfg-head-actions { flex-wrap: wrap; }
}
</style>
