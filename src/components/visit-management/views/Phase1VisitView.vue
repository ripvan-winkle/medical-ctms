<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { visitMenuRoles } from '../../../data/sidebarMenus.js'
import { defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const {
  phase1Groups, phase1Schedules, phase1Activities,
  currentVersion, currentProject, workspaceProjectNo, validScope
} = useVisitManagement()

const ver = () => currentVersion.value || '—'
const pid = () => workspaceProjectNo.value
const { role } = useRoleManagement()
const canEdit = computed(() => validScope.value && keepItem(role.value, 'visit', { key: 'phase1' }, visitMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('visit.phase1.edit'))

/** 小时显示：0h / +0.5h / -1h */
function hourText(h) {
  const n = Number(h) || 0
  if (n === 0) return '0h'
  return `${n > 0 ? '+' : ''}${n}h`
}
/** 时间窗显示：0h 不带负号 */
function windowText(row) {
  const before = Number(row.windowBeforeHours) || 0
  const after = Number(row.windowAfterHours) || 0
  return `${before === 0 ? '0' : '−' + before}h / +${after}h`
}

const groupRows = computed(() =>
  phase1Groups.value
    .filter(g => g.projectNo === pid() && g.version === ver())
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0))
)

function visitsOf(groupName) {
  return phase1Schedules.value
    .filter(s => s.projectNo === pid() && s.version === ver() && s.group === groupName)
    .slice()
    .sort((a, b) => (Number(a.hourOffset) || 0) - (Number(b.hourOffset) || 0))
}

function activitiesOf(groupName, visitName) {
  return phase1Activities.value
    .filter(a => a.projectNo === pid() && a.version === ver() && a.group === groupName && a.visit === visitName)
}

/**
 * 配置树：版本 → 访视组 → 访视（相对小时 / 时间窗）→ 活动项
 * 与「方案版本与访视组」同构，只是访视的时间字段从「目标日」换成「相对小时」。
 */
const configTree = computed(() => ({
  id: 'root',
  type: 'version',
  label: ver(),
  children: groupRows.value.map(g => ({
    id: 'g-' + g.id,
    rawId: g.id,
    type: 'group',
    label: g.name,
    order: g.order,
    remark: g.remark,
    children: visitsOf(g.name).map(s => ({
      id: 'v-' + s.id,
      rawId: s.id,
      type: 'visit',
      label: s.visit,
      hourOffset: s.hourOffset,
      windowBeforeHours: s.windowBeforeHours,
      windowAfterHours: s.windowAfterHours,
      remark: s.remark,
      group: g.name,
      children: activitiesOf(g.name, s.visit).map(a => ({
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
}))

const treeStat = computed(() => {
  const groups = configTree.value.children
  const visits = groups.reduce((n, g) => n + g.children.length, 0)
  const acts = groups.reduce((n, g) => n + g.children.reduce((m, v) => m + v.children.length, 0), 0)
  return { groups: groups.length, visits, acts }
})

/* ---------------- 节点维护（与方案版本与访视组同一套操作） ---------------- */
const editVisible = ref(false)
const editType = ref('group')      // group | visit | activity
const editForm = ref({})
const editCtx = ref({})            // { group, visit }
const EDIT_TITLE = { group: '访视组', visit: '访视节点', activity: '活动项' }
const scopeRows = rows => rows.filter(row => row.projectNo === pid() && row.version === ver())
const snapshot = () => JSON.stringify([scopeRows(phase1Groups.value), scopeRows(phase1Schedules.value), scopeRows(phase1Activities.value)])
const capture = () => ({ projectNo: pid(), version: currentVersion.value, role: role.value, snapshot: snapshot() })
const unchanged = context => !!context && canEdit.value && context.role === role.value && !!context.version && context.projectNo === pid() && context.version === currentVersion.value && context.snapshot === snapshot()
const editCapture = ref(null)
const editorCurrent = computed(() => editVisible.value && unchanged(editCapture.value))
const { markBaseline, close: closeEdit } = useFormLeaveGuard(() => editForm.value, () => editVisible.value, () => { editVisible.value = false })
function showEditor() {
  if (!canEdit.value || !currentVersion.value) return ElMessage.warning('当前项目、版本或角色无权编辑')
  editCapture.value = capture()
  editVisible.value = true
  markBaseline()
}
function nextId(rows) {
  let id = Date.now()
  while (rows.some(row => row.id === id)) id++
  return id
}

function openAddGroup() {
  if (!canEdit.value || editVisible.value) return
  editType.value = 'group'
  editCtx.value = {}
  editForm.value = { name: '', order: groupRows.value.length + 1, remark: '' }
  showEditor()
}
function openEditGroup(node) {
  if (!canEdit.value || editVisible.value) return
  editType.value = 'group'
  editCtx.value = {}
  editForm.value = { id: node.rawId, name: node.label, order: node.order, remark: node.remark }
  showEditor()
}
function openAddVisit(groupName) {
  if (!canEdit.value || editVisible.value) return
  editType.value = 'visit'
  editCtx.value = { group: groupName }
  editForm.value = { visit: '', hourOffset: 0, windowBeforeHours: 0, windowAfterHours: 0.25, remark: '' }
  showEditor()
}
function openEditVisit(node) {
  if (!canEdit.value || editVisible.value) return
  editType.value = 'visit'
  editCtx.value = { group: node.group }
  editForm.value = {
    id: node.rawId, visit: node.label, hourOffset: node.hourOffset,
    windowBeforeHours: node.windowBeforeHours, windowAfterHours: node.windowAfterHours, remark: node.remark
  }
  showEditor()
}
function openAddActivity(groupName, visitName) {
  if (!canEdit.value || editVisible.value) return
  editType.value = 'activity'
  editCtx.value = { group: groupName, visit: visitName }
  editForm.value = { name: '', code: '', required: true }
  showEditor()
}

function submitEdit() {
  if (!editorCurrent.value) return ElMessage.warning('项目、角色、版本或配置已变化，请恢复原上下文')
  const f = editForm.value
  if (editType.value === 'group') {
    if (!f.name || !f.name.trim()) return ElMessage.warning('请填写访视组名称')
    if (scopeRows(phase1Groups.value).some(x => x.name === f.name.trim() && x.id !== f.id)) return ElMessage.warning('访视组名称已存在')
    if (f.id) {
      const matches = scopeRows(phase1Groups.value).filter(x => x.id === f.id)
      const t = matches.length === 1 ? matches[0] : null
      if (!t || groupRows.value.filter(x => x.name === t.name).length !== 1) return ElMessage.warning('访视组不存在或名称不唯一')
      const oldName = t.name
      Object.assign(t, { name: f.name.trim(), order: Number(f.order) || t.order, remark: f.remark })
      if (oldName !== t.name) {
        phase1Schedules.value.forEach(s => { if (s.projectNo === pid() && s.version === ver() && s.group === oldName) s.group = t.name })
        phase1Activities.value.forEach(a => { if (a.projectNo === pid() && a.version === ver() && a.group === oldName) a.group = t.name })
      }
      ElMessage.success('访视组已更新')
    } else {
      phase1Groups.value.push({
        id: nextId(phase1Groups.value), projectNo: pid(), version: ver(),
        name: f.name.trim(), order: Number(f.order) || groupRows.value.length + 1, remark: f.remark
      })
      ElMessage.success('访视组已新增')
    }
  } else if (editType.value === 'visit') {
    if (!f.visit || !f.visit.trim()) return ElMessage.warning('请填写访视名称')
    if (f.hourOffset === '' || f.hourOffset === null || Number.isNaN(Number(f.hourOffset))) {
      return ElMessage.warning('请填写相对时间（小时）')
    }
    const g = editCtx.value.group
    if (groupRows.value.filter(x => x.name === g).length !== 1) return ElMessage.warning('所属访视组不存在或不唯一')
    if (visitsOf(g).some(x => x.visit === f.visit.trim() && x.id !== f.id)) return ElMessage.warning('该访视组已存在同名访视')
    const payload = {
      visit: f.visit.trim(),
      hourOffset: Number(f.hourOffset),
      windowBeforeHours: Number(f.windowBeforeHours) || 0,
      windowAfterHours: Number(f.windowAfterHours) || 0,
      remark: f.remark || ''
    }
    if (f.id) {
      const matches = scopeRows(phase1Schedules.value).filter(x => x.id === f.id && x.group === g)
      const t = matches.length === 1 ? matches[0] : null
      if (!t || visitsOf(g).filter(x => x.visit === t.visit).length !== 1) return ElMessage.warning('访视节点不存在或名称不唯一')
      const oldVisit = t.visit
      Object.assign(t, payload)
      if (oldVisit !== t.visit) {
        phase1Activities.value.forEach(a => { if (a.projectNo === pid() && a.version === ver() && a.group === g && a.visit === oldVisit) a.visit = t.visit })
      }
      ElMessage.success('访视节点已更新')
    } else {
      phase1Schedules.value.push({ id: nextId(phase1Schedules.value), projectNo: pid(), version: ver(), group: g, ...payload })
      ElMessage.success('访视节点已新增')
    }
  } else {
    if (!f.name || !f.name.trim()) return ElMessage.warning('请填写活动项名称')
    const { group, visit } = editCtx.value
    if (groupRows.value.filter(x => x.name === group).length !== 1 || visitsOf(group).filter(x => x.visit === visit).length !== 1) return ElMessage.warning('所属访视不存在或不唯一')
    phase1Activities.value.push({
      id: nextId(phase1Activities.value), projectNo: pid(), version: ver(), group, visit,
      name: f.name.trim(), code: (f.code || '').trim() || 'ACT', required: !!f.required
    })
    ElMessage.success('活动项已新增')
  }
  editVisible.value = false
}

async function removeGroup(node) {
  const context = capture()
  if (!canEdit.value || !currentVersion.value) return ElMessage.warning('当前项目、版本或角色无权编辑')
  const visits = node.children.length
  const acts = node.children.reduce((n, v) => n + v.children.length, 0)
  try {
    await ElMessageBox.confirm(
      `删除访视组「${node.label}」将同时删除其下的 ${visits} 条访视与 ${acts} 个活动项，确认删除？`,
      '删除访视组', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!unchanged(context) || scopeRows(phase1Groups.value).filter(x => x.id === node.rawId).length !== 1 || groupRows.value.filter(x => x.name === node.label && x.id === node.rawId).length !== 1 || groupRows.value.filter(x => x.name === node.label).length !== 1) return ElMessage.warning('项目、版本或配置已变化，请重新确认')
  const name = node.label
  phase1Groups.value = phase1Groups.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.id === node.rawId))
  phase1Schedules.value = phase1Schedules.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.group === name))
  phase1Activities.value = phase1Activities.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.group === name))
  ElMessage.success('访视组及其下级配置已删除')
}

async function removeVisit(node) {
  const context = capture()
  if (!canEdit.value || !currentVersion.value) return ElMessage.warning('当前项目、版本或角色无权编辑')
  const acts = node.children.length
  try {
    await ElMessageBox.confirm(
      `删除访视「${node.label}」将同时删除其下 ${acts} 个活动项，确认删除？`,
      '删除访视节点', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch { return }
  if (!unchanged(context) || scopeRows(phase1Schedules.value).filter(x => x.id === node.rawId).length !== 1 || visitsOf(node.group).filter(x => x.id === node.rawId && x.visit === node.label).length !== 1 || visitsOf(node.group).filter(x => x.visit === node.label).length !== 1) return ElMessage.warning('项目、版本或配置已变化，请重新确认')
  phase1Schedules.value = phase1Schedules.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.id === node.rawId))
  phase1Activities.value = phase1Activities.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.group === node.group && x.visit === node.label))
  ElMessage.success('访视节点及其活动项已删除')
}

async function removeActivity(node) {
  const context = capture()
  if (!canEdit.value || !currentVersion.value) return ElMessage.warning('当前项目、版本或角色无权编辑')
  try {
    await ElMessageBox.confirm(`确认删除活动项「${node.label}」？`, '删除活动项', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch { return }
  if (!unchanged(context) || scopeRows(phase1Activities.value).filter(x => x.id === node.rawId).length !== 1 || scopeRows(phase1Activities.value).filter(x => x.id === node.rawId && x.group === node.group && x.visit === node.visit && x.name === node.label).length !== 1) return ElMessage.warning('项目、版本或配置已变化，请重新确认')
  phase1Activities.value = phase1Activities.value.filter(x => !(x.projectNo === pid() && x.version === ver() && x.id === node.rawId))
  ElMessage.success('活动项已删除')
}
</script>

<template>
  <PageFrame class="management-table-wrap phase1-config-view">
    <PageHeader title="I 期密集访视" />
    <el-alert v-if="editVisible && !editorCurrent" title="项目、角色、版本或配置已变化，草稿已保留；恢复原上下文后可继续。" type="warning" :closable="false" show-icon><el-button link type="primary" @click="closeEdit()">放弃草稿</el-button></el-alert>
    <div class="p1c-note">
      临床一期访视与「方案版本与访视组」<b>同一套配置操作</b>（版本 → 访视组 → 访视 → 活动项），
      区别只在时间粒度：访视以<b>给药时点 = 0h</b> 为锚，按<b>小时</b>配置（支持 0.5h），时间窗单位也是小时。
      当前方案版本 <b>{{ currentVersion || '—' }}</b>
      <template v-if="currentProject"> · {{ currentProject.projectNo }}</template>。
    </div>

    <div class="p1c-panel">
      <div class="p1c-panel-head">
        <strong>临床一期访视方案配置</strong>
        <span>
          {{ currentVersion || '—' }} ·
          {{ treeStat.groups }} 个访视组 · {{ treeStat.visits }} 条访视 · {{ treeStat.acts }} 个活动项
        </span>
        <el-button v-if="canEdit" size="small" :icon="Plus" style="margin-left:auto" @click="openAddGroup">新增访视组</el-button>
      </div>
      <div class="p1c-tree-wrap" tabindex="0" aria-label="临床一期访视配置树，左右滚动查看更多操作" @keydown.left.self.prevent="$event.currentTarget.scrollBy({ left: -100 })" @keydown.right.self.prevent="$event.currentTarget.scrollBy({ left: 100 })">
        <el-tree
          :data="[configTree]"
          :props="{ label: 'label', children: 'children' }"
          node-key="id"
          default-expand-all
          :expand-on-click-node="false"
          empty-text="当前版本暂无配置"
        >
          <template #default="{ data }">
            <span class="p1c-node" :class="`is-${data.type}`">
              <template v-if="data.type === 'version'">
                <b>{{ data.label }}</b>
                <em>当前生效版本 · 小时制</em>
              </template>

              <template v-else-if="data.type === 'group'">
                <span class="p1c-node-idx">{{ data.order }}</span>
                <b>{{ data.label }}</b>
                <em>{{ data.remark }}</em>
                <span v-if="canEdit" class="p1c-ops">
                  <el-button link type="primary" size="small" :aria-label="`在访视组 ${data.label} 中新增访视`" @click.stop="openAddVisit(data.label)">+ 访视</el-button>
                  <el-button link type="primary" size="small" :aria-label="`编辑访视组 ${data.label}`" @click.stop="openEditGroup(data)">编辑</el-button>
                  <el-button link type="danger" size="small" :aria-label="`删除访视组 ${data.label}`" @click.stop="removeGroup(data)">删除</el-button>
                </span>
              </template>

              <template v-else-if="data.type === 'visit'">
                <b>{{ data.label }}</b>
                <span class="p1c-tag hour">{{ hourText(data.hourOffset) }}</span>
                <span class="p1c-tag win">时间窗 {{ windowText(data) }}</span>
                <em>{{ data.remark }}</em>
                <span v-if="canEdit" class="p1c-ops">
                  <el-button link type="primary" size="small" :aria-label="`在 ${data.group} 的 ${data.label} 中新增活动项`" @click.stop="openAddActivity(data.group, data.label)">+ 活动项</el-button>
                  <el-button link type="primary" size="small" :aria-label="`编辑 ${data.group} 的访视 ${data.label}`" @click.stop="openEditVisit(data)">编辑</el-button>
                  <el-button link type="danger" size="small" :aria-label="`删除 ${data.group} 的访视 ${data.label}`" @click.stop="removeVisit(data)">删除</el-button>
                </span>
              </template>

              <template v-else>
                <span class="p1c-code">{{ data.code }}</span>
                <span>{{ data.label }}</span>
                <span v-if="data.required" class="p1c-tag req">必做</span>
                <span v-if="canEdit" class="p1c-ops">
                  <el-button link type="danger" size="small" :aria-label="`删除 ${data.group} 的 ${data.visit} 活动项 ${data.label}`" @click.stop="removeActivity(data)">删除</el-button>
                </span>
              </template>
            </span>
          </template>
        </el-tree>
      </div>
    </div>

    <!-- 节点编辑弹窗（访视组 / 访视 / 活动项） -->
    <el-dialog :model-value="editVisible && editorCurrent" :before-close="closeEdit" @update:model-value="value => { if (editorCurrent) editVisible = value }" :title="`${editForm.id ? '编辑' : '新增'}${EDIT_TITLE[editType]}`" width="540px" destroy-on-close>
      <el-form label-width="120px">
        <template v-if="editType === 'group'">
          <el-form-item label="访视组名称" required>
            <el-input v-model="editForm.name" placeholder="如：首次给药（D1）、第二周期（D22）" />
          </el-form-item>
          <el-form-item label="顺序">
            <el-input-number v-model="editForm.order" :min="1" :max="99" style="width:100%" />
          </el-form-item>
          <el-form-item label="说明">
            <el-input v-model="editForm.remark" placeholder="如：单次给药 PK 密集采血" />
          </el-form-item>
        </template>

        <template v-else-if="editType === 'visit'">
          <el-form-item label="所属访视组">
            <el-input :model-value="editCtx.group" disabled />
          </el-form-item>
          <el-form-item label="访视名称" required>
            <el-input v-model="editForm.visit" placeholder="如：给药前 0h、给药后 0.5h" />
          </el-form-item>
          <el-form-item label="相对时间（小时）" required>
            <el-input-number
              v-model="editForm.hourOffset"
              :step="0.5"
              :precision="1"
              :min="-168"
              :max="1000"
              style="width:100%"
            />
            <div class="p1c-tip">以给药时点为 0h；给药前为负数，给药后为正数，支持 0.5 小时。</div>
          </el-form-item>
          <el-form-item label="允许时间窗">
            <div class="p1c-window">
              <div class="p1c-window-part"><span>前</span><el-input-number v-model="editForm.windowBeforeHours" aria-label="允许提前小时数" :step="0.25" :precision="2" :min="0" :max="48" /><span>小时</span></div>
              <div class="p1c-window-part"><span>后</span><el-input-number v-model="editForm.windowAfterHours" aria-label="允许延后小时数" :step="0.25" :precision="2" :min="0" :max="48" /><span>小时</span></div>
            </div>
          </el-form-item>
          <el-form-item label="说明">
            <el-input v-model="editForm.remark" placeholder="如：PK 0.5h + 生命体征" />
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item label="所属访视">
            <el-input :model-value="`${editCtx.group} · ${editCtx.visit}`" disabled />
          </el-form-item>
          <el-form-item label="活动项名称" required>
            <el-input v-model="editForm.name" placeholder="如：PK 采血、生命体征" />
          </el-form-item>
          <el-form-item label="活动编码">
            <el-input v-model="editForm.code" placeholder="如：PK、VS、LB" />
          </el-form-item>
          <el-form-item label="是否必做">
            <el-switch v-model="editForm.required" active-text="必做" inactive-text="选做" />
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="closeEdit">取消</el-button>
        <el-button type="primary" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<style scoped>
.phase1-config-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.p1c-note {
  padding: 11px 13px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.p1c-panel { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; flex: 1; min-height: 0; }
.p1c-panel-head { display: flex; align-items: center; gap: 10px; padding: 9px 13px; border-bottom: 1px solid #e6e6e7; }
.p1c-panel-head strong { font-size: 13px; color: #24242d; }
.p1c-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.p1c-tree-wrap { padding: 8px 12px 12px; overflow: auto; flex: 1; min-height: 0; }
.p1c-tree-wrap :deep(.el-tree), .p1c-tree-wrap :deep(.el-tree-node__content) { min-width: max-content; }
.p1c-tree-wrap :deep(.el-tree-node__content) { height: 32px; }
.p1c-node { display: inline-flex; align-items: center; gap: 8px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.p1c-node b { font-weight: 500; color: #24242d; }
.p1c-node em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.p1c-node.is-version b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #185fa5; }
.p1c-node-idx {
  display: inline-flex; align-items: center; justify-content: center;
  width: 17px; height: 17px; border-radius: 50%;
  background: #f0f6ff; color: #378add; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 500;
}
.p1c-code {
  display: inline-block; min-width: 38px; text-align: center;
  padding: 1px 5px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
  background: #f1efe8; color: #5f5e5a;
}
.p1c-tag { padding: 1px 6px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.p1c-tag.hour { background: #f0f6ff; color: #185fa5; }
.p1c-tag.win { background: #f1efe8; color: #5f5e5a; }
.p1c-tag.req { background: #fcebeb; color: #a01838; }
.p1c-ops { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; opacity: 1; transition: opacity .15s; }
.p1c-node:hover .p1c-ops,
.el-tree-node__content:hover .p1c-ops { opacity: 1; }
.p1c-tip { margin-top: 3px; font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); }
.p1c-window { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.p1c-window-part { display: inline-flex; align-items: center; gap: 6px; }
@media (max-width: 1024px) {
  .p1c-panel-head { flex-wrap: wrap; }
}
.p1c-window span { font-size: 12px; color: var(--ctms-text-2); }
.p1c-window :deep(.el-input-number) { width: 120px; }
</style>
